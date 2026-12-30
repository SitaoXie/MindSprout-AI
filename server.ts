import dns from 'node:dns/promises';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isPrivateOrReservedIp, validateProxyTargetUrl } from './src/utils/proxyValidation.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_FORWARD_HEADERS = new Set([
  'accept',
  'anthropic-beta',
  'anthropic-version',
  'authorization',
  'content-type',
  'x-api-key',
  'x-goog-api-key',
]);

const PROXY_IDLE_TIMEOUT_MS = 300_000; // 5 minutes waiting for upstream headers or between stream chunks
const PROXY_MAX_TOTAL_TIMEOUT_MS = 900_000; // 15 minutes total hard ceiling for long reasoning streams

async function resolveAndVerifyPublicHost(hostname: string): Promise<{ ok: boolean; reason?: string }> {
  try {
    const cleanHost = hostname.replace(/^\[|\]$/g, '');
    const records = await dns.lookup(cleanHost, { all: true });
    if (!records.length) {
      return { ok: false, reason: `无法解析目标域名：${cleanHost}` };
    }
    for (const rec of records) {
      if (isPrivateOrReservedIp(rec.address)) {
        return {
          ok: false,
          reason: '目标域名解析到了本机或内网保留地址，应用服务端已拒绝转发。',
        };
      }
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      reason: `域名解析失败：${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '30mb' }));

  // Same-origin CORS-safe AI relay for public third-party APIs that lack CORS headers
  app.post('/api/ai-proxy', async (req, res) => {
    // Require custom header and verify same-origin when Origin header is present
    if (req.header('x-requested-with') !== 'infosci-workbench') {
      res.status(403).json({ error: '禁止跨站调用转发接口。' });
      return;
    }

    const originHeader = req.header('origin');
    const expectedHost = (req.header('x-forwarded-host') || req.header('host') || '').split(',')[0].trim();
    if (originHeader && expectedHost) {
      try {
        const originHost = new URL(originHeader).host;
        if (originHost !== expectedHost) {
          res.status(403).json({ error: '请求来源与当前站点不匹配。' });
          return;
        }
      } catch {
        res.status(403).json({ error: '无效的请求来源。' });
        return;
      }
    }

    const { url, method, headers, body } = (req.body ?? {}) as {
      url?: unknown;
      method?: unknown;
      headers?: Record<string, unknown>;
      body?: unknown;
    };

    const safeMethod = method === 'GET' ? 'GET' : method === 'POST' ? 'POST' : null;
    if (!safeMethod) {
      res.status(400).json({ error: '仅支持 GET 或 POST 请求方法。' });
      return;
    }

    const validation = validateProxyTargetUrl(typeof url === 'string' ? url : '');
    if (!validation.valid || !validation.parsed) {
      res.status(400).json({ error: validation.reason ?? '目标地址校验未通过。' });
      return;
    }

    const dnsCheck = await resolveAndVerifyPublicHost(validation.parsed.hostname);
    if (!dnsCheck.ok) {
      res.status(403).json({ error: dnsCheck.reason ?? '目标地址不允许转发。' });
      return;
    }

    const forwardHeaders: Record<string, string> = {};
    if (headers && typeof headers === 'object') {
      for (const [key, val] of Object.entries(headers)) {
        const lower = key.toLowerCase();
        if (ALLOWED_FORWARD_HEADERS.has(lower) && typeof val === 'string' && val.trim()) {
          forwardHeaders[key] = val;
        }
      }
    }
    if (safeMethod === 'POST' && !Object.keys(forwardHeaders).some((k) => k.toLowerCase() === 'content-type')) {
      forwardHeaders['Content-Type'] = 'application/json';
    }

    const controller = new AbortController();
    let idleTimeout: ReturnType<typeof setTimeout> | null = null;
    const resetIdleTimeout = () => {
      if (idleTimeout) clearTimeout(idleTimeout);
      idleTimeout = setTimeout(() => controller.abort(), PROXY_IDLE_TIMEOUT_MS);
    };
    resetIdleTimeout();
    const totalTimeout = setTimeout(() => controller.abort(), PROXY_MAX_TOTAL_TIMEOUT_MS);

    res.on('close', () => {
      if (!res.writableEnded) {
        controller.abort();
      }
    });

    try {
      const upstream = await fetch(validation.parsed.toString(), {
        method: safeMethod,
        headers: forwardHeaders,
        body:
          safeMethod === 'POST' && body !== undefined
            ? typeof body === 'string'
              ? body
              : JSON.stringify(body)
            : undefined,
        redirect: 'error',
        signal: controller.signal,
      });

      resetIdleTimeout();
      req.setTimeout(0);
      res.setTimeout(0);
      res.status(upstream.status);
      const upstreamContentType = upstream.headers.get('content-type');
      if (upstreamContentType) {
        res.setHeader('Content-Type', upstreamContentType);
      }
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('X-Accel-Buffering', 'no');
      res.setHeader('X-Proxy-Transport', 'same-origin-relay');

      if (!upstream.body) {
        const text = await upstream.text().catch(() => '');
        res.send(text);
        return;
      }

      if (typeof res.flushHeaders === 'function') {
        res.flushHeaders();
      }

      const reader = upstream.body.getReader();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        resetIdleTimeout();
        if (value) {
          res.write(Buffer.from(value));
        }
      }
      res.end();
    } catch (err) {
      const isAbort = err instanceof Error && err.name === 'AbortError';
      if (isAbort && res.writableEnded) return;
      if (!res.headersSent) {
        const message = isAbort
          ? '上游 AI 接口响应超时或连接已取消。'
          : `同源转发连接上游接口失败：${err instanceof Error ? err.message : String(err)}`;
        res.status(502).json({ error: message });
      } else {
        res.end();
      }
    } finally {
      if (idleTimeout) clearTimeout(idleTimeout);
      clearTimeout(totalTimeout);
    }
  });

  app.get('/api/health', (_req, res) => {
    res.status(200).json({ ok: true });
  });

  const distDir = path.resolve(__dirname, 'dist');
  const isProd =
    process.env.NODE_ENV === 'production' ||
    (Boolean(process.env.K_SERVICE) && fs.existsSync(distDir));

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true as const,
        hmr: !disableHmr,
        watch: disableHmr ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  const server = app.listen(port, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${port}`);
  });
  // Prevent Node's default 300s requestTimeout from cutting off long streaming AI responses
  server.requestTimeout = 0;
  server.headersTimeout = 310_000;
  server.keepAliveTimeout = 65_000;
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
