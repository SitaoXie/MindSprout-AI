import { all, create } from 'mathjs';
import type { AgentPythonResult } from '../types/agent';

const math = create(all, {});

const PYODIDE_INDEX_URL = 'https://cdn.jsdelivr.net/pyodide/v0.27.5/full/';
const PYODIDE_MJS_URL = `${PYODIDE_INDEX_URL}pyodide.mjs`;

interface PyodideInstance {
  loadPackage: (pkgs: string | string[]) => Promise<void>;
  runPythonAsync: (code: string) => Promise<unknown>;
  setStdout: (opts: { batched: (line: string) => void }) => void;
  setStderr: (opts: { batched: (line: string) => void }) => void;
}

let pyodideSingletonPromise: Promise<PyodideInstance> | null = null;
let loadedPackages = new Set<string>();

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(message)), ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

async function getPyodideInstance(timeoutMs = 15_000): Promise<PyodideInstance> {
  if (typeof window === 'undefined') {
    throw new Error('Pyodide 仅在浏览器环境可用');
  }
  if (!pyodideSingletonPromise) {
    pyodideSingletonPromise = (async () => {
      // Dynamic ESM import from official jsDelivr Pyodide CDN (skipped by Vite bundler via /* @vite-ignore */)
      const mod = (await import(/* @vite-ignore */ PYODIDE_MJS_URL)) as {
        loadPyodide: (config: { indexURL: string }) => Promise<PyodideInstance>;
      };
      return mod.loadPyodide({ indexURL: PYODIDE_INDEX_URL });
    })();
    pyodideSingletonPromise.catch(() => {
      pyodideSingletonPromise = null;
      loadedPackages = new Set<string>();
    });
  }
  return withTimeout(
    pyodideSingletonPromise,
    timeoutMs,
    '加载浏览器 Pyodide 运行时超时（可能处于离线环境）',
  );
}

function detectNeededPyodidePackages(code: string): string[] {
  const pkgs: string[] = [];
  if (/\b(?:import\s+numpy|from\s+numpy\b|np\.)/.test(code)) {
    pkgs.push('numpy');
  }
  if (/\b(?:import\s+scipy|from\s+scipy\b)/.test(code)) {
    pkgs.push('scipy');
  }
  return pkgs.filter((p) => !loadedPackages.has(p));
}

function formatScalarOutput(val: unknown): string {
  if (val === undefined || val === null) return '';
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return String(val);
    return Math.abs(val) < 1e-12 ? '0' : Number(val.toPrecision(10)).toString();
  }
  if (typeof val === 'boolean' || typeof val === 'string') return String(val);
  if (Array.isArray(val)) {
    return `[${val.map(formatScalarOutput).join(', ')}]`;
  }
  if (typeof val === 'object') {
    const obj = val as { re?: number; im?: number; toArray?: () => unknown[] };
    if (typeof obj.toArray === 'function') {
      return formatScalarOutput(obj.toArray());
    }
    if (typeof obj.re === 'number' && typeof obj.im === 'number') {
      const re = Math.abs(obj.re) < 1e-12 ? 0 : Number(obj.re.toPrecision(8));
      const im = Math.abs(obj.im) < 1e-12 ? 0 : Number(obj.im.toPrecision(8));
      if (im === 0) return String(re);
      return `${re}${im >= 0 ? '+' : ''}${im}j`;
    }
    try {
      return JSON.stringify(val);
    } catch {
      return String(val);
    }
  }
  return String(val);
}

/**
 * Pure TypeScript / mathjs local numerical fallback evaluator.
 * Used in Node unit tests and gracefully when Pyodide CDN is unreachable/offline.
 * Supports simple Python numerical scripts (assignments, math.log2/sin/cos/exp/sqrt,
 * complex arithmetic, sum([...]), dft_mag([...]), and print(...) statements).
 */
export function runLocalMathFallback(
  code: string,
  meta?: { title?: string; purpose?: string },
): AgentPythonResult {
  const started = Date.now();
  const stdoutLines: string[] = [];
  let lastVal: unknown = undefined;

  const scope: Record<string, unknown> = {
    pi: Math.PI,
    e: Math.E,
    j: math.complex(0, 1),
    log2: (x: number) => Math.log2(x),
    log10: (x: number) => Math.log10(x),
    ln: (x: number) => Math.log(x),
    H2: (p: number) => (p <= 0 || p >= 1 ? 0 : -p * Math.log2(p) - (1 - p) * Math.log2(1 - p)),
    sinc: (x: number) => (Math.abs(x) < 1e-12 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x)),
    sum: (arr: unknown) => {
      const list = Array.isArray(arr)
        ? arr
        : arr && typeof (arr as { toArray?: () => unknown[] }).toArray === 'function'
          ? (arr as { toArray: () => unknown[] }).toArray()
          : [arr];
      return list.reduce<number>((acc, v) => acc + Number(v), 0);
    },
    len: (arr: unknown) => {
      if (Array.isArray(arr)) return arr.length;
      if (arr && typeof (arr as { toArray?: () => unknown[] }).toArray === 'function') {
        return (arr as { toArray: () => unknown[] }).toArray().length;
      }
      return 0;
    },
    dft_mag: (arr: unknown) => {
      const list = (
        Array.isArray(arr)
          ? arr
          : arr && typeof (arr as { toArray?: () => unknown[] }).toArray === 'function'
            ? (arr as { toArray: () => unknown[] }).toArray()
            : []
      ).map(Number);
      const N = list.length;
      if (N === 0) return [];
      const mags: number[] = [];
      for (let k = 0; k < N; k += 1) {
        let re = 0;
        let im = 0;
        for (let n = 0; n < N; n += 1) {
          const angle = (-2 * Math.PI * k * n) / N;
          re += list[n] * Math.cos(angle);
          im += list[n] * Math.sin(angle);
        }
        mags.push(Number(Math.hypot(re, im).toFixed(6)));
      }
      return mags;
    },
  };

  const preprocessExpr = (expr: string): string =>
    expr
      .trim()
      .replace(/\b(?:math|np|numpy|cmath)\./g, '')
      .replace(/\*\*/g, '^')
      .replace(/\bTrue\b/g, 'true')
      .replace(/\bFalse\b/g, 'false')
      .replace(/(\d+(?:\.\d+)?)j\b/g, '($1 * j)');

  const splitTopLevelArgs = (raw: string): string[] => {
    const out: string[] = [];
    let cur = '';
    let depth = 0;
    let quote: string | null = null;
    for (let i = 0; i < raw.length; i += 1) {
      const ch = raw[i];
      if (quote) {
        cur += ch;
        if (ch === quote && raw[i - 1] !== '\\') quote = null;
        continue;
      }
      if (ch === '"' || ch === "'") {
        quote = ch;
        cur += ch;
        continue;
      }
      if (ch === '(' || ch === '[' || ch === '{') depth += 1;
      else if (ch === ')' || ch === ']' || ch === '}') depth -= 1;
      if (ch === ',' && depth === 0) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  };

  const evalSingleExpr = (expr: string): unknown => {
    const trimmed = expr.trim();
    // Handle Python f-strings like f"H = {val:.4f}"
    const fStr = trimmed.match(/^f(["'])([\s\S]*)\1$/);
    if (fStr) {
      return fStr[2].replace(/\{([^}]+)\}/g, (_, inner) => {
        const [ePart, fmtPart] = String(inner).split(':');
        const val = evalSingleExpr(ePart);
        if (fmtPart && typeof val === 'number') {
          const decMatch = fmtPart.match(/\.(\d+)f/);
          if (decMatch) return val.toFixed(Number(decMatch[1]));
        }
        return formatScalarOutput(val);
      });
    }
    // Plain quoted string
    const qStr = trimmed.match(/^(["'])([\s\S]*)\1$/);
    if (qStr) return qStr[2];

    // Simple Python list comprehension: [expr for var in [list]] or range(N)
    const listComp = trimmed.match(
      /^\[(.+?)\s+for\s+([a-zA-Z_]\w*)\s+in\s+(.+)\]$/,
    );
    if (listComp) {
      const bodyExpr = listComp[1].trim();
      const iterVar = listComp[2].trim();
      const iterSourceRaw = listComp[3].trim();
      let items: unknown[] = [];
      const rangeMatch = iterSourceRaw.match(/^range\(([^)]+)\)$/);
      if (rangeMatch) {
        const parts = splitTopLevelArgs(rangeMatch[1]).map((p) => Number(evalSingleExpr(p)));
        const start = parts.length >= 2 ? parts[0] : 0;
        const stop = parts.length >= 2 ? parts[1] : parts[0];
        const step = parts.length >= 3 ? parts[2] : 1;
        for (let v = start; step > 0 ? v < stop : v > stop; v += step) items.push(v);
      } else {
        const evaluated = evalSingleExpr(iterSourceRaw);
        items = Array.isArray(evaluated)
          ? evaluated
          : evaluated && typeof (evaluated as { toArray?: () => unknown[] }).toArray === 'function'
            ? (evaluated as { toArray: () => unknown[] }).toArray()
            : [];
      }
      const prev = scope[iterVar];
      const out = items.map((item) => {
        scope[iterVar] = item;
        return evalSingleExpr(bodyExpr);
      });
      if (prev === undefined) delete scope[iterVar];
      else scope[iterVar] = prev;
      return out;
    }

    // Handle sum(expr for var in iter) anywhere inside a larger expression (e.g. sum(...) / len(x))
    const embeddedSumGen = trimmed.match(
      /sum\(([^()]+?)\s+for\s+([a-zA-Z_]\w*)\s+in\s+([a-zA-Z_]\w*|\[[^\]]*\]|range\([^)]*\))\)/,
    );
    if (embeddedSumGen) {
      const arr = evalSingleExpr(
        `[${embeddedSumGen[1]} for ${embeddedSumGen[2]} in ${embeddedSumGen[3]}]`,
      ) as unknown[];
      const sumVal = arr.reduce<number>((acc, v) => acc + Number(v), 0);
      const replaced = trimmed.replace(embeddedSumGen[0], `(${sumVal})`);
      return evalSingleExpr(replaced);
    }

    // Handle np.abs(np.fft.fft(x)) or np.fft.fft(x)
    const absFftMatch = trimmed.match(/^(?:np\.|numpy\.)?abs\(\s*(?:np\.fft\.|numpy\.fft\.|fft\.)?fft\((.+)\)\s*\)$/);
    if (absFftMatch) {
      const arr = evalSingleExpr(absFftMatch[1]);
      return (scope.dft_mag as (a: unknown) => number[])(arr);
    }
    const fftMatch = trimmed.match(/^(?:np\.fft\.|numpy\.fft\.|fft\.)?fft\((.+)\)$/);
    if (fftMatch) {
      const arr = evalSingleExpr(fftMatch[1]);
      return (scope.dft_mag as (a: unknown) => number[])(arr);
    }

    // Handle round(val, digits)
    const roundMatch = trimmed.match(/^round\((.+)\)$/);
    if (roundMatch) {
      const args = splitTopLevelArgs(roundMatch[1]);
      const v = Number(evalSingleExpr(args[0]));
      const d = args.length > 1 ? Number(evalSingleExpr(args[1])) : 0;
      const factor = Math.pow(10, d);
      return Math.round(v * factor) / factor;
    }

    return math.evaluate(preprocessExpr(trimmed), scope);
  };

  try {
    const lines = code.split(/\r?\n/);
    for (const rawLine of lines) {
      const line = rawLine.replace(/#.*$/, '').trim();
      if (!line) continue;
      if (/^(?:import|from)\s+/.test(line)) continue;

      const printMatch = line.match(/^print\(([\s\S]*)\)$/);
      if (printMatch) {
        const argList = splitTopLevelArgs(printMatch[1]);
        const evaluated = argList.map((a) => formatScalarOutput(evalSingleExpr(a)));
        stdoutLines.push(evaluated.join(' '));
        continue;
      }

      const assignMatch = line.match(/^([a-zA-Z_]\w*)\s*=\s*([\s\S]+)$/);
      if (assignMatch && !assignMatch[2].startsWith('=')) {
        const val = evalSingleExpr(assignMatch[2]);
        scope[assignMatch[1]] = val;
        lastVal = val;
        continue;
      }

      lastVal = evalSingleExpr(line);
    }

    const resultText =
      stdoutLines.length === 0 && lastVal !== undefined ? formatScalarOutput(lastVal) : undefined;

    return {
      id: `py-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: meta?.title || '数值验算沙箱',
      purpose: meta?.purpose,
      code: code.trim(),
      stdout: stdoutLines.join('\n'),
      resultText,
      ok: true,
      engine: 'local-mathjs',
      durationMs: Date.now() - started,
    };
  } catch (err) {
    return {
      id: `py-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: meta?.title || '数值验算沙箱',
      purpose: meta?.purpose,
      code: code.trim(),
      stdout: stdoutLines.join('\n'),
      stderr: err instanceof Error ? err.message : String(err),
      ok: false,
      engine: 'local-mathjs',
      durationMs: Date.now() - started,
    };
  }
}

/**
 * Execute Python code in the browser via Pyodide (WebAssembly sandbox, zero server risk),
 * with automatic fallback to local mathjs numerical evaluation if Pyodide CDN is unavailable.
 */
export async function runPythonInBrowser(
  code: string,
  options?: {
    title?: string;
    purpose?: string;
    preferLocalOnly?: boolean;
    timeoutMs?: number;
  },
): Promise<AgentPythonResult> {
  const trimmedCode = code.trim();
  const started = Date.now();
  if (!trimmedCode) {
    return {
      id: `py-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: options?.title || 'Python 数值验算',
      purpose: options?.purpose,
      code: '',
      stdout: '',
      stderr: 'Python 代码为空，无法执行。',
      ok: false,
      engine: 'local-mathjs',
      durationMs: 0,
    };
  }

  if (options?.preferLocalOnly || typeof window === 'undefined') {
    return runLocalMathFallback(trimmedCode, options);
  }

  try {
    const pyodide = await getPyodideInstance(options?.timeoutMs ?? 15_000);
    const needed = detectNeededPyodidePackages(trimmedCode);
    if (needed.length > 0) {
      await withTimeout(
        pyodide.loadPackage(needed),
        15_000,
        `加载 Python 科学计算包 (${needed.join(', ')}) 超时`,
      );
      needed.forEach((p) => loadedPackages.add(p));
    }

    const stdoutBuf: string[] = [];
    const stderrBuf: string[] = [];
    pyodide.setStdout({
      batched: (line) => stdoutBuf.push(line),
    });
    pyodide.setStderr({
      batched: (line) => stderrBuf.push(line),
    });

    const rawReturn = await withTimeout(
      pyodide.runPythonAsync(trimmedCode),
      8_000,
      'Python 脚本执行超过 8 秒超时限制',
    );
    const resultText =
      rawReturn !== undefined && rawReturn !== null ? String(rawReturn) : undefined;

    return {
      id: `py-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: options?.title || 'Python 数值验算',
      purpose: options?.purpose,
      code: trimmedCode,
      stdout: stdoutBuf.join('\n').trim(),
      stderr: stderrBuf.join('\n').trim() || undefined,
      resultText: stdoutBuf.length === 0 ? resultText : undefined,
      ok: true,
      engine: 'pyodide',
      durationMs: Date.now() - started,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    // If Pyodide runtime failed to load (e.g. offline/blocked CDN), gracefully try local mathjs fallback
    const isRuntimeLoadFailure =
      /Pyodide|超时|Failed to fetch|NetworkError|dynamically imported module|loadPyodide/i.test(msg);
    if (isRuntimeLoadFailure) {
      const localRes = runLocalMathFallback(trimmedCode, options);
      if (localRes.ok) {
        return localRes;
      }
    }
    return {
      id: `py-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: options?.title || 'Python 数值验算',
      purpose: options?.purpose,
      code: trimmedCode,
      stdout: '',
      stderr: msg,
      ok: false,
      engine: isRuntimeLoadFailure ? 'local-mathjs' : 'pyodide',
      durationMs: Date.now() - started,
    };
  }
}
