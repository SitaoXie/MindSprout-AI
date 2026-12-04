import net from 'node:net';

const ALLOWED_AI_PATH_PATTERNS: RegExp[] = [
  /\/chat\/completions\/?$/i,
  /\/completions\/?$/i,
  /\/models\/?$/i,
  /\/responses\/?$/i,
  /\/messages\/?$/i,
  /\/api\/tags\/?$/i,
  /\/api\/chat\/?$/i,
  /\/models\/[^/]+:(?:generateContent|streamGenerateContent)\/?$/i,
];

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata',
  'metadata.google.internal',
  'metadata.goog',
  '169.254.169.254',
  '0.0.0.0',
  '::',
  '::1',
]);

/**
 * Checks whether an IPv4 or IPv6 literal belongs to loopback, private RFC1918,
 * link-local (cloud metadata 169.254.169.254), CGNAT, or unspecified ranges.
 */
export function isPrivateOrReservedIp(ipRaw: string): boolean {
  const ip = ipRaw.trim().replace(/^\[|\]$/g, '').toLowerCase();
  if (!ip) return true;

  // Unwrap IPv4-mapped IPv6 addresses like ::ffff:127.0.0.1 or ::ffff:7f00:1
  if (ip.startsWith('::ffff:')) {
    const tail = ip.slice(7);
    if (net.isIPv4(tail)) {
      return isPrivateOrReservedIp(tail);
    }
    const hexParts = tail.split(':');
    if (hexParts.length === 2) {
      const hi = parseInt(hexParts[0], 16);
      const lo = parseInt(hexParts[1], 16);
      if (!Number.isNaN(hi) && !Number.isNaN(lo)) {
        const ipv4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
        return isPrivateOrReservedIp(ipv4);
      }
    }
    return true;
  }

  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
      return true;
    }
    const [a, b] = parts;
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 127) return true; // 127.0.0.0/8 loopback
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local & cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
    if (a >= 224) return true; // multicast & reserved
    return false;
  }

  if (net.isIPv6(ip)) {
    if (ip === '::' || ip === '::1') return true;
    if (ip.startsWith('fc') || ip.startsWith('fd')) return true; // Unique local fc00::/7
    if (ip.startsWith('fe8') || ip.startsWith('fe9') || ip.startsWith('fea') || ip.startsWith('feb')) {
      return true; // Link-local fe80::/10
    }
    if (ip.startsWith('ff')) return true; // Multicast
    return false;
  }

  return false;
}

export function isBlockedHostname(hostnameRaw: string): boolean {
  const host = hostnameRaw.trim().replace(/^\[|\]$/g, '').toLowerCase();
  if (!host) return true;
  if (BLOCKED_HOSTNAMES.has(host)) return true;
  if (host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) {
    return true;
  }
  if (net.isIP(host)) {
    return isPrivateOrReservedIp(host);
  }
  // Reject obfuscated single-integer or octal IPv4 forms like http://2130706433 or 0177.0.0.1
  if (/^\d+$/.test(host) || /^0x[0-9a-f]+$/i.test(host)) {
    return true;
  }
  return false;
}

export function isAllowedAIPath(pathname: string): boolean {
  return ALLOWED_AI_PATH_PATTERNS.some((pattern) => pattern.test(pathname));
}

export interface ProxyUrlValidationResult {
  valid: boolean;
  parsed?: URL;
  reason?: string;
}

/**
 * Pure static validation for target URLs sent to /api/ai-proxy.
 * Enforces http/https only, no embedded credentials, public non-metadata hosts,
 * and AI inference / model-discovery endpoint paths only.
 */
export function validateProxyTargetUrl(rawUrl: string): ProxyUrlValidationResult {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return { valid: false, reason: '缺少目标接口地址。' };
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { valid: false, reason: '目标接口地址格式无效。' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { valid: false, reason: '仅支持 http:// 或 https:// 协议的 AI 接口。' };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, reason: '不允许在接口 URL 中内嵌用户名或密码。' };
  }

  if (isBlockedHostname(parsed.hostname)) {
    return {
      valid: false,
      reason: '本机/内网地址（如 localhost、127.0.0.1、192.168.x.x）需由浏览器直接访问，无法经由应用服务端转发。',
    };
  }

  if (!isAllowedAIPath(parsed.pathname)) {
    return {
      valid: false,
      reason: `目标路径 ${parsed.pathname} 不属于受支持的 AI 对话或模型列表接口。`,
    };
  }

  return { valid: true, parsed };
}
