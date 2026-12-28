import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { normalizeMarkdownMath } from './markdownMath';
import { MarkdownMath } from '../components/MarkdownMath';

test('renders multi-line $$\\begin{aligned}...\\end{aligned}$$ followed by bold, hr, headings, table, and lists without KaTeX errors', () => {
  const sampleFromScreenshot = `### 🗂️ 模板 2 速记卡（考前 1 分钟默写用）

$$\\begin{aligned}
&I(X;Y,Z) = I(X;Y) + \\underbrace{I(X;Z\\mid Y)}_{=0\\ (\\text{马尔可夫})} = I(X;Z) + \\underbrace{I(X;Y\\mid Z)}_{\\ge 0} \\\\
&\\Rightarrow\\ I(X;Z) \\le I(X;Y),\\quad \\text{等号}\\iff X\\to Z\\to Y\\ (Z\\text{ 为充分统计量})
\\end{aligned}$$

**常见推论**：对任意函数 $g$，有 $I(X;g(Y)) \\le I(X;Y)$，即"数据处理不会增加信息"。考试可能会直接让你写出这个推论。

---

## 📊 今日战果

| 模板 | 状态 |
|---|---|
| 1 · 联合分布表计算 | ✅ 已掌握 |
| 2 · DPI 证明 + 等号条件 | ✅ 已掌握 |
| 3 · 信道容量 | ⏳ 下一个 |

你已经搞定了两个 ⭐⭐⭐ 模板。考虑到你的科研节奏，接下来有两个选择：

- **A. 继续**：进入模板 3（BSC / BEC 信道容量），约 20 分钟。它直接用到模板 1 的 $I(X;Y)$ 计算，现在趁热做衔接最顺。
- **B. 暂停**：今天到此为止。下次开场我会先让你**闭卷默写上面的速记卡**（约 2 分钟），确认记住了再往下推进。

回复 **A** 或 **B** 就行。时间紧的话选 B 完全没问题，**稳定的小步推进比一次熬夜突击更适合你**。`;

  const html = renderToStaticMarkup(React.createElement(MarkdownMath, { content: sampleFromScreenshot }));

  // Must have zero KaTeX parse errors (no red error spans)
  assert.equal(html.includes('katex-error'), false, `Unexpected KaTeX error in HTML: ${html.slice(0, 600)}`);
  assert.equal(html.includes('#cc0000'), false);

  // Must render aligned display math properly
  assert.ok(html.includes('katex-display'), 'Expected .katex-display block');
  assert.ok(html.includes('马尔可夫'), 'Expected Chinese \\text{} inside display math');

  // Surrounding Markdown after the aligned block must NOT be swallowed into math
  assert.ok(html.includes('<strong'), 'Expected bold text after aligned math');
  assert.ok(html.includes('常见推论'), 'Expected bold heading text');
  assert.ok(html.includes('<hr'), 'Expected horizontal rule');
  assert.ok(html.includes('<h2'), 'Expected H2 heading');
  assert.ok(html.includes('<table'), 'Expected GFM table');
  assert.ok(html.includes('<ul'), 'Expected bullet list');
  const visibleHtml = html.replace(/<annotation[^>]*>[\s\S]*?<\/annotation>/g, '');
  assert.equal(visibleHtml.includes('\\end{aligned}'), false, 'Raw \\end{aligned} must not leak');
});

test('handles single-line same-paragraph $$\\begin{aligned}...\\end{aligned}$$ followed immediately on next line by text', () => {
  const tight = `### 模板 2
$$\\begin{aligned}
&a = b \\\\
&c = d
\\end{aligned}$$
**紧邻段落**：公式 $x+y=z$。`;

  const html = renderToStaticMarkup(React.createElement(MarkdownMath, { content: tight }));
  assert.equal(html.includes('katex-error'), false);
  assert.ok(html.includes('katex-display'));
  assert.ok(html.includes('<strong'));
  assert.ok(html.includes('紧邻段落'));
});

test('handles blockquote-prefixed multi-line display math cleanly without leaking > into KaTeX', () => {
  const quoted = `> 推导过程如下：
> $$\\begin{aligned}
> &H(X,Y) = H(X) + H(Y\\mid X) \\\\
> &I(X;Y) = H(X) - H(X\\mid Y)
> \\end{aligned}$$
> **结论**：条件熵不增。`;

  const html = renderToStaticMarkup(React.createElement(MarkdownMath, { content: quoted }));
  assert.equal(html.includes('katex-error'), false);
  assert.ok(html.includes('<blockquote'));
  assert.ok(html.includes('katex-display'));
  assert.ok(html.includes('结论'));
});

test('handles \\[...\\] with \\\\[6pt] row breaks, \\(...\\), GFM table cell math, and bare LaTeX environments', () => {
  const mixed = `行内公式 \\( H(X) = -\\sum p_i \\log_2 p_i \\) 与块级公式：
\\[
\\begin{aligned}
a &= b \\\\[6pt]
c &= d
\\end{aligned}
\\]

| 指标 | 公式 |
|---|---|
| 香农熵 | $$H(X)$$ |

\\begin{align*}
D(p\\|q) &\\ge 0
\\end{align*}`;

  const html = renderToStaticMarkup(React.createElement(MarkdownMath, { content: mixed }));
  assert.equal(html.includes('katex-error'), false);
  assert.ok(html.includes('<table'));
  assert.ok(html.includes('katex-display'));
  const visibleHtml = html.replace(/<annotation[^>]*>[\s\S]*?<\/annotation>/g, '');
  assert.equal(visibleHtml.includes('\\begin{align*}'), false);
});

test('never mutates fenced code blocks or inline code spans containing $$ or \\[', () => {
  const withCode = '行内代码 `$$a+b$$` 保持原样。\n\n```latex\n$$\\begin{aligned}\nx &= 1\n\\end{aligned}$$\n```\n\n正文 $E=mc^2$。';
  const normalized = normalizeMarkdownMath(withCode);
  assert.ok(normalized.includes('`$$a+b$$`'));
  assert.ok(normalized.includes('```latex\n$$\\begin{aligned}\nx &= 1\n\\end{aligned}$$\n```'));

  const html = renderToStaticMarkup(React.createElement(MarkdownMath, { content: withCode }));
  assert.equal(html.includes('katex-error'), false);
  assert.ok(html.includes('<code'));
});

test('streaming unclosed $$\\begin{aligned} inserts newline so remark-math does not drop \\begin{aligned}', () => {
  const partial = '$$\\begin{aligned}\n&I(X;Y) = H(X) - H(X\\mid Y)';
  const normalized = normalizeMarkdownMath(partial);
  assert.ok(normalized.startsWith('$$\n\\begin{aligned}'));
});

test('GFM table cells with |a|, |x(t)|^2, D(p||q), D(p\\|q), H(Y|X), and bra-ket render cleanly without splitting columns', () => {
  const ftTable = `| 性质 | 时域 | 频域 | 闭卷陷阱 |
|---|---|---|---|
| 时移 | $x(t - t_0)$ | $e^{-i2\\pi f t_0} X(f)$ | 因子模长为1 $\\Rightarrow$ 幅度谱不变 |
| 尺度 | $x(at)$ | $\\dfrac{1}{|a|} X\\left(\\dfrac{f}{a}\\right)$ | 别漏绝对值 $|a|$；时域压缩 $\\Leftrightarrow$ 频域展宽 |
| 能量守恒 | $\\int |x(t)|^2 dt$ | $\\int |X(f)|^2 df$ | 帕塞瓦尔定理 |
| KL 散度 | $D(p||q)$ | $D(p\\|q) \\ge 0$ | 条件熵 $H(Y|X)$ 与范数 $\\|x\\|_2$ |
| 采样与量子 | \`a|b\` 与 $|f - k f_s|$ | $|\\psi\\rangle, \\langle 0|1\\rangle = 0$ | 完整保留 4 列 |
| 价格对照 | $5 | $10 | 货币不误判为公式 |`;

  const html = renderToStaticMarkup(React.createElement(MarkdownMath, { content: ftTable }));
  const visibleHtml = html.replace(/<annotation[^>]*>[\s\S]*?<\/annotation>/g, '');

  // Zero KaTeX parse errors and zero raw leaked LaTeX fragments from broken table splits
  assert.equal(html.includes('katex-error'), false, `Unexpected KaTeX error in table HTML`);
  assert.equal(visibleHtml.includes('$\\dfrac{1}{'), false, 'Broken $\\dfrac{1}{ fragment must not appear');
  assert.equal(visibleHtml.includes('$\\int'), false, 'Broken $\\int fragment must not appear');
  assert.equal(visibleHtml.includes('^2dt$'), false, 'Broken ^2dt$ fragment must not appear');

  // Verify every body row preserves its 4th column (nothing truncated by stray | splits)
  assert.ok(visibleHtml.includes('时域压缩'), 'Scaling row 4th column must be preserved');
  assert.ok(visibleHtml.includes('帕塞瓦尔定理'), 'Parseval row 4th column must be preserved');
  assert.ok(visibleHtml.includes('条件熵'), 'KL row 4th column must be preserved');
  assert.ok(visibleHtml.includes('完整保留 4 列'), 'Quantum/code row 4th column must be preserved');
  assert.ok(visibleHtml.includes('货币不误判为公式'), 'Currency row 4th column must be preserved');
  assert.ok(visibleHtml.includes('$5') && visibleHtml.includes('$10'), 'Currency amounts must remain intact');

  // Count rendered <td> cells: 6 body rows * 4 columns = 24 cells
  const tdCount = (html.match(/<td[\s>]/g) ?? []).length;
  assert.equal(tdCount, 24, `Expected 24 table cells (6x4), got ${tdCount}`);
});

