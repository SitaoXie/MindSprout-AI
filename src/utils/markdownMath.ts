/**
 * Pure Markdown + LaTeX (KaTeX) preprocessor that normalizes LLM-generated math syntax
 * so remark-math + rehype-katex render reliably without swallowing surrounding Markdown.
 *
 * Key failure modes solved:
 * 1. Multi-line `$$\begin{aligned} ... \end{aligned}$$` where opening/closing `$$` share a line
 *    with LaTeX tokens (remark-math treats text after opening `$$` as a fence meta string and
 *    ignores closing `$$` unless it sits on its own line, swallowing the entire rest of the message!).
 * 2. Blockquote-prefixed multi-line display math (`> $$\begin{aligned}\n> ...\n> \end{aligned}$$`).
 * 3. `\[ ... \]` and `\( ... \)` delimiters (without corrupting `\\[4pt]` row-spacing breaks).
 * 4. Display math inside GFM table cells (`| $$H(X)$$ |`) converted to inline math so tables don't break.
 * 5. Bare top-level LaTeX environments (`\begin{align*}...\end{align*}`, `\begin{aligned}...\end{aligned}`, etc.)
 *    emitted without `$`/`$$` wrappers.
 * 6. Full protection of fenced code blocks (``` / ~~~) and inline code spans (`...`).
 */

const STANDALONE_MATH_ENVS = [
  'aligned',
  'align',
  'align*',
  'equation',
  'equation*',
  'gather',
  'gather*',
  'cases',
  'dcases',
  'pmatrix',
  'bmatrix',
  'vmatrix',
  'Bmatrix',
  'Vmatrix',
  'matrix',
  'split',
  'array',
];

const STANDALONE_ENV_PATTERN = new RegExp(
  `\\\\begin\\{(${STANDALONE_MATH_ENVS.map((e) => e.replace('*', '\\*')).join('|')})\\}([\\s\\S]*?)\\\\end\\{\\1\\}`,
  'g',
);

interface Segment {
  type: 'code' | 'prose';
  text: string;
}

/**
 * Split Markdown into protected code segments (fenced blocks & inline backtick spans)
 * and mutable prose segments so math normalization never mutates code examples.
 */
function splitProtectedCodeSegments(input: string): Segment[] {
  const segments: Segment[] = [];
  const len = input.length;
  let i = 0;
  let proseStart = 0;

  const flushProse = (end: number) => {
    if (end > proseStart) {
      segments.push({ type: 'prose', text: input.slice(proseStart, end) });
    }
  };

  while (i < len) {
    const atLineStart = i === 0 || input[i - 1] === '\n';

    // 1. Check fenced code block at start of line (allowing up to 3 spaces or blockquote prefixes)
    if (atLineStart) {
      const lineEndIdx = input.indexOf('\n', i);
      const lineEnd = lineEndIdx === -1 ? len : lineEndIdx;
      const line = input.slice(i, lineEnd);
      const fenceMatch = line.match(/^([ \t>]*)?(`{3,}|~{3,})/);
      if (fenceMatch) {
        const fencePrefix = fenceMatch[1] ?? '';
        const fenceChars = fenceMatch[2];
        const fenceChar = fenceChars[0];
        const fenceLen = fenceChars.length;

        flushProse(i);

        let scan = lineEndIdx === -1 ? len : lineEndIdx + 1;
        let blockEnd = len;
        while (scan < len) {
          const nextNl = input.indexOf('\n', scan);
          const nextLineEnd = nextNl === -1 ? len : nextNl;
          const candidateLine = input.slice(scan, nextLineEnd);
          const stripped = fencePrefix
            ? candidateLine.replace(/^[ \t>]+/, '')
            : candidateLine.replace(/^[ \t]*/, '');
          if (
            stripped.startsWith(fenceChar.repeat(fenceLen)) &&
            new RegExp(`^${fenceChar}{${fenceLen},}[ \\t]*$`).test(stripped)
          ) {
            blockEnd = nextNl === -1 ? len : nextNl + 1;
            break;
          }
          scan = nextNl === -1 ? len : nextNl + 1;
        }

        segments.push({ type: 'code', text: input.slice(i, blockEnd) });
        i = blockEnd;
        proseStart = i;
        continue;
      }
    }

    // 2. Check inline code span (`...` or ``...``)
    if (input[i] === '`') {
      let tickCount = 0;
      while (i + tickCount < len && input[i + tickCount] === '`') {
        tickCount += 1;
      }
      const closer = '`'.repeat(tickCount);
      let searchIdx = i + tickCount;
      let foundEnd = -1;
      while (searchIdx < len) {
        const hit = input.indexOf(closer, searchIdx);
        if (hit === -1) break;
        // Ensure exact backtick run length
        const beforeOk = hit === 0 || input[hit - 1] !== '`';
        const afterOk = hit + tickCount >= len || input[hit + tickCount] !== '`';
        if (beforeOk && afterOk) {
          foundEnd = hit + tickCount;
          break;
        }
        searchIdx = hit + tickCount;
      }

      if (foundEnd !== -1) {
        flushProse(i);
        segments.push({ type: 'code', text: input.slice(i, foundEnd) });
        i = foundEnd;
        proseStart = i;
        continue;
      }
      i += tickCount;
      continue;
    }

    i += 1;
  }

  flushProse(len);
  return segments;
}

function isEscaped(text: string, index: number): boolean {
  let backslashes = 0;
  let pos = index - 1;
  while (pos >= 0 && text[pos] === '\\') {
    backslashes += 1;
    pos -= 1;
  }
  return backslashes % 2 === 1;
}

function getLineContext(text: string, index: number): {
  lineStart: number;
  lineEnd: number;
  beforeOnLine: string;
  fullLine: string;
  blockquotePrefix: string;
  indentPrefix: string;
  isTableRow: boolean;
} {
  const prevNl = text.lastIndexOf('\n', Math.max(0, index - 1));
  const lineStart = prevNl === -1 ? 0 : prevNl + 1;
  const nextNl = text.indexOf('\n', index);
  const lineEnd = nextNl === -1 ? text.length : nextNl;
  const beforeOnLine = text.slice(lineStart, index);
  const fullLine = text.slice(lineStart, lineEnd);

  const bqMatch = beforeOnLine.match(/^([ \t]*(?:>[ \t]?)+)/);
  const blockquotePrefix = bqMatch ? bqMatch[1] : '';
  const indentMatch = beforeOnLine.match(/^([ \t]*)$/);
  const indentPrefix = indentMatch ? indentMatch[1] : '';

  const trimmedLine = fullLine.replace(/^[ \t]*(?:>[ \t]?)*/, '').trim();
  const isTableRow = trimmedLine.startsWith('|') && trimmedLine.includes('|', 1);

  return {
    lineStart,
    lineEnd,
    beforeOnLine,
    fullLine,
    blockquotePrefix,
    indentPrefix,
    isTableRow,
  };
}

function formatDisplayBlock(
  rawExpr: string,
  options: {
    blockquotePrefix: string;
    indentPrefix: string;
    isTableRow: boolean;
    needsLeadingNewline: boolean;
    needsTrailingNewline: boolean;
  },
): string {
  const { blockquotePrefix, indentPrefix, isTableRow, needsLeadingNewline, needsTrailingNewline } =
    options;

  // Strip leading blockquote markers from inner lines if we are inside a blockquote
  const cleanedLines = rawExpr
    .split('\n')
    .map((line) => (blockquotePrefix ? line.replace(/^[ \t]*(?:>[ \t]?)+/, '') : line));

  const trimmedExpr = cleanedLines.join('\n').trim();
  if (!trimmedExpr) return '';

  // Inside a Markdown table cell, multi-line display blocks break the table structure;
  // collapse cleanly to inline math so the table stays valid.
  if (isTableRow) {
    const singleLine = trimmedExpr.replace(/\s*\n\s*/g, ' ');
    return `$${singleLine}$`;
  }

  if (blockquotePrefix) {
    const bq = blockquotePrefix.endsWith(' ') ? blockquotePrefix : `${blockquotePrefix} `;
    const indentedBody = trimmedExpr
      .split('\n')
      .map((line) => `${bq}${line}`)
      .join('\n');
    const lead = needsLeadingNewline ? `\n${bq}\n${bq}` : '';
    const trail = needsTrailingNewline ? `\n${bq}\n${bq}` : '';
    return `${lead}$$\n${indentedBody}\n${bq}$$${trail}`;
  }

  // Only keep safe small indentation (<= 3 spaces) so remark never treats math as an indented code block
  const safeIndent = indentPrefix.length <= 3 ? indentPrefix : '';
  const bodyLines = trimmedExpr
    .split('\n')
    .map((line) => `${safeIndent}${line}`)
    .join('\n');

  const lead = needsLeadingNewline ? `\n\n${safeIndent}` : '';
  const trail = needsTrailingNewline ? '\n\n' : '';
  return `${lead}$$\n${bodyLines}\n${safeIndent}$$${trail}`;
}

/**
 * Convert unescaped `\[ ... \]` and `\( ... \)` delimiters cleanly without breaking `\\[4pt]`.
 */
function normalizeBracketAndParenMath(prose: string): string {
  let out = '';
  let i = 0;
  const len = prose.length;

  while (i < len) {
    if (prose[i] === '\\' && !isEscaped(prose, i) && i + 1 < len) {
      const next = prose[i + 1];

      // Display math: \[ ... \]
      if (next === '[') {
        let j = i + 2;
        let closeIdx = -1;
        while (j < len - 1) {
          if (prose[j] === '\\' && prose[j + 1] === ']' && !isEscaped(prose, j)) {
            closeIdx = j;
            break;
          }
          j += 1;
        }
        if (closeIdx !== -1) {
          const ctx = getLineContext(prose, i);
          const inner = prose.slice(i + 2, closeIdx);
          const afterSlice = prose.slice(closeIdx + 2);
          const hasTextBefore = ctx.beforeOnLine.replace(/^[ \t]*(?:>[ \t]?)*/, '').trim().length > 0;
          const hasTextAfterOnLine =
            afterSlice.length > 0 && !/^[ \t]*(?:\n|$)/.test(afterSlice);

          out += formatDisplayBlock(inner, {
            blockquotePrefix: ctx.blockquotePrefix,
            indentPrefix: ctx.indentPrefix,
            isTableRow: ctx.isTableRow,
            needsLeadingNewline: hasTextBefore || (out.length > 0 && !out.endsWith('\n\n') && !ctx.blockquotePrefix),
            needsTrailingNewline: hasTextAfterOnLine || (afterSlice.length > 0 && !afterSlice.startsWith('\n\n') && !ctx.blockquotePrefix),
          });
          i = closeIdx + 2;
          continue;
        }
      }

      // Inline math: \( ... \)
      if (next === '(') {
        let j = i + 2;
        let closeIdx = -1;
        while (j < len - 1) {
          if (prose[j] === '\\' && prose[j + 1] === ')' && !isEscaped(prose, j)) {
            closeIdx = j;
            break;
          }
          j += 1;
        }
        if (closeIdx !== -1) {
          const inner = prose.slice(i + 2, closeIdx).trim();
          out += inner ? `$${inner}$` : '';
          i = closeIdx + 2;
          continue;
        }
      }
    }

    out += prose[i];
    i += 1;
  }

  return out;
}

/**
 * Normalize all `$$ ... $$` blocks (both single-line and multi-line) so opening and closing `$$`
 * fences ALWAYS sit cleanly on their own lines (never allowing `\begin{aligned}` to become a fence
 * meta string or `\end{aligned}$$` to remain unclosed and swallow the rest of the document).
 */
function normalizeDollarDisplayBlocks(prose: string): string {
  let out = '';
  let i = 0;
  const len = prose.length;

  while (i < len) {
    if (prose[i] === '$' && prose[i + 1] === '$' && !isEscaped(prose, i)) {
      // Find matching unescaped closing $$
      let j = i + 2;
      let closeIdx = -1;
      while (j < len - 1) {
        if (prose[j] === '$' && prose[j + 1] === '$' && !isEscaped(prose, j)) {
          closeIdx = j;
          break;
        }
        j += 1;
      }

      const ctx = getLineContext(prose, i);

      if (closeIdx !== -1) {
        const inner = prose.slice(i + 2, closeIdx);
        const afterSlice = prose.slice(closeIdx + 2);
        const hasTextBefore =
          ctx.beforeOnLine.replace(/^[ \t]*(?:>[ \t]?)*/, '').trim().length > 0;
        const hasTextAfterOnLine =
          afterSlice.length > 0 && !/^[ \t]*(?:\n|$)/.test(afterSlice);

        const formatted = formatDisplayBlock(inner, {
          blockquotePrefix: ctx.blockquotePrefix,
          indentPrefix: ctx.indentPrefix,
          isTableRow: ctx.isTableRow,
          needsLeadingNewline:
            hasTextBefore || (!ctx.blockquotePrefix && out.length > 0 && !out.endsWith('\n\n')),
          needsTrailingNewline:
            hasTextAfterOnLine || (!ctx.blockquotePrefix && afterSlice.length > 0 && !afterSlice.startsWith('\n\n')),
        });

        out += formatted;
        i = closeIdx + 2;
        continue;
      } else {
        // Unclosed trailing $$ (e.g. during live streaming):
        // Insert a newline right after opening $$ if non-whitespace follows on the same line
        // so remark-math won't swallow `\begin{aligned}` as a meta string mid-stream.
        const restOfLineEnd = prose.indexOf('\n', i + 2);
        const restOfLine = prose.slice(i + 2, restOfLineEnd === -1 ? len : restOfLineEnd);
        if (restOfLine.trim().length > 0) {
          out += '$$\n';
          i += 2;
          continue;
        }
      }
    }

    out += prose[i];
    i += 1;
  }

  return out;
}

/**
 * Wrap bare top-level LaTeX display environments (e.g. `\begin{align*}...\end{align*}`)
 * that an LLM occasionally emits without enclosing `$$ ... $$`.
 */
function wrapBareMathEnvironments(prose: string): string {
  // Split prose around existing $$...$$ and $...$ math spans so we never double-wrap
  const mathProtected: Segment[] = [];
  let i = 0;
  let textStart = 0;
  const len = prose.length;

  const flushText = (end: number) => {
    if (end > textStart) {
      mathProtected.push({ type: 'prose', text: prose.slice(textStart, end) });
    }
  };

  while (i < len) {
    if (prose[i] === '$' && !isEscaped(prose, i)) {
      const isDouble = prose[i + 1] === '$';
      const delim = isDouble ? '$$' : '$';
      let j = i + delim.length;
      let closeIdx = -1;
      while (j < len) {
        if (
          prose[j] === '$' &&
          !isEscaped(prose, j) &&
          (!isDouble || prose[j + 1] === '$')
        ) {
          closeIdx = j;
          break;
        }
        // Single-dollar inline math should not cross double newlines
        if (!isDouble && prose[j] === '\n' && prose[j + 1] === '\n') {
          break;
        }
        j += 1;
      }
      if (closeIdx !== -1) {
        flushText(i);
        const endPos = closeIdx + delim.length;
        mathProtected.push({ type: 'code', text: prose.slice(i, endPos) });
        i = endPos;
        textStart = i;
        continue;
      }
    }
    i += 1;
  }
  flushText(len);

  return mathProtected
    .map((seg) => {
      if (seg.type === 'code') return seg.text;
      return seg.text.replace(STANDALONE_ENV_PATTERN, (match) => `\n\n$$\n${match.trim()}\n$$\n\n`);
    })
    .join('');
}

/**
 * Normalize full Markdown + LaTeX document before passing to ReactMarkdown + remarkMath + rehypeKatex.
 */
export function normalizeMarkdownMath(content: string): string {
  if (!content) return '';
  const unifiedNewlines = content.replace(/\r\n?/g, '\n');
  const segments = splitProtectedCodeSegments(unifiedNewlines);

  return segments
    .map((seg) => {
      if (seg.type === 'code') return seg.text;
      let processed = normalizeBracketAndParenMath(seg.text);
      processed = normalizeDollarDisplayBlocks(processed);
      processed = wrapBareMathEnvironments(processed);
      return processed;
    })
    .join('');
}
