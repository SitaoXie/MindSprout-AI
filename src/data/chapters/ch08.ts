import type { Chapter } from '../../types/learning';

export const ch08: Chapter = {
  id: 'ch08',
  order: 8,
  moduleId: 'inference-signals',
  moduleTitle: '模块三 · 统计推断与信号频谱',
  code: 'CH 08',
  title: '数字信号处理之一：傅里叶分析与频谱',
  subtitle: '谐波叠加与傅里叶级数、连续傅里叶变换性质、时频对偶与 AI 频域前沿',
  prerequisites: ['ch01'],
  slides: [
    {
      label: 'Lect.08 信号处理之一 — 傅里叶分析',
      pdfPath: '/assets/aistudio/Lect.08-_______edfc91dc.pdf',
      pageHint: '48页 · 傅里叶级数 / 变换性质 / AI前沿',
    },
  ],
  units: [
    {
      id: 'ch08-u1',
      title: '信号数字化与复指数傅里叶级数',
      subtitle: '为什么需要负频率？从实三角展开到复振幅与相位谱',
      difficulty: 2,
      estimatedMinutes: 12,
      oneLiner: '任何周期信号都可拆解为复指数旋转矢量 $e^{i2\\pi n f_0 t}$ 的线性叠加，模长 $|c_n|$ 是幅度谱，辐角 $\\text{Arg}(c_n)$ 是相位谱。',
      intuition: '把一段复杂音乐想成一碗汤，傅里叶分析就是把汤里的盐、糖、醋含量一一测出来：时域看波形是一团乱麻，换到频域瞬间变成几根干干净净的谱线——滤波降噪就变成了直接切掉高频杂音！',
      formalContent: `### 1. 模拟信号数字化（ADC）
连续模拟信号 $\\xrightarrow{\\text{抽样（时间离散）}} \\xrightarrow{\\text{量化（幅值离散）}}$ 数字信号。数字信号具备强抗干扰、易存储、可编程与容错优势；1965 年 Cooley-Tukey **FFT** 将复杂度从 $O(N^2)$ 降至 $O(N\\log N)$，引爆现代数字信号处理。

### 2. 复指数傅里叶级数（周期 $T = 1/f_0$）
利用欧拉公式 $\\cos\\theta = \\frac{e^{i\\theta}+e^{-i\\theta}}{2}$、$\\sin\\theta = \\frac{e^{i\\theta}-e^{-i\\theta}}{2i}$，周期信号展开为：
$$x(t) = \\sum_{n=-\\infty}^{\\infty} c_n e^{i 2\\pi n f_0 t}, \\qquad c_n = \\frac{1}{T}\\int_{-T/2}^{T/2} x(t) e^{-i 2\\pi n f_0 t}\\,dt$$
- **为什么出现负频率 $n<0$？** 实信号 $\\cos(2\\pi f_0 t)$ 是顺时针（$-f_0$）与逆时针（$+f_0$）两个等速复旋转矢量叠加的结果，虚部刚好抵消只留实部！
- **双边谱**：$|c_n|$ 为离散幅度谱，$\\phi_n = \\text{Arg}(c_n)$ 为相位谱；实信号必然满足共轭对称 $c_{-n} = \\overline{c_n}$（幅度偶对称，相位奇对称）。`,
      boundaryTraps: [
        '千万不要轻视**相位谱**！对图像或语音做实验会发现：保留相位谱+替换幅度谱往往仍能辨认轮廓结构，而保留幅度谱+打乱相位谱会完全变成雪花噪声。',
        '负频率并非“物理上每秒震动负三次”，而是复平面中**顺时针旋转**的数学记号，让微分和移位运算全部变成纯代数乘法。',
      ],
      feynmanPrompt: '请用“复平面旋转矢量”的直觉解释：为什么明明现实中的声音信号都是实数，傅里叶级数和变换却要引入复数和负频率？',
      feynmanRubric: [
        '利用欧拉公式说明单个实余弦波等价于一对共轭、反向旋转的复指数之和（正负频率虚部抵消）',
        '说明复指数形式把三角恒等式和时移/求导运算统一成了极简的指数乘法',
      ],
      tags: ['傅里叶级数', '频谱', 'ADC'],
    },
    {
      id: 'ch08-u2',
      title: '连续傅里叶变换（FT）、核心性质与 AI 频域前沿',
      subtitle: '时频尺度反比律、对偶性，以及 NeurIPS/KDD 傅里叶神经网络',
      difficulty: 2,
      estimatedMinutes: 15,
      oneLiner: '令周期 $T\\to\\infty$ 即得连续傅里叶变换，其灵魂是“时域压得越窄，频域展得越宽”的尺度对偶律与卷积-乘积转换。',
      intuition: '短促的一声拍手（时域极窄的脉冲）在频谱仪上覆盖极宽频率；而绵长纯净的音叉（时域极宽）在频谱上只占一根细针。这种“时域与频域不可同时无限窄”的跷跷板正是缩放性质 $x(at)\\leftrightarrow\\frac{1}{|a|}X(f/a)$ 的直观写照！',
      formalContent: `### 1. 连续傅里叶变换对（Lect.08）
$$X(f) = \\int_{-\\infty}^{\\infty} x(t)e^{-i2\\pi ft}\\,dt, \\qquad x(t) = \\int_{-\\infty}^{\\infty} X(f)e^{i2\\pi ft}\\,df$$

### 2. 必考经典变换对与核心性质表
- **矩形窗（半宽 $\\delta$，高 $1$）**：$\\text{rect}\\!\\left(\\frac{t}{2\\delta}\\right) \\longleftrightarrow \\frac{\\sin(2\\pi\\delta f)}{\\pi f} = 2\\delta\\,\\text{sinc}(2\\delta f)$
- **三角窗**：$\\Lambda(t/\\delta) \\longleftrightarrow \\frac{\\sin^2(\\pi\\delta f)}{\\pi^2\\delta f^2}$（恒非负，衰减更快 $O(f^{-2})$）
- **高斯钟形**：$e^{-\\pi t^2} \\longleftrightarrow e^{-\\pi f^2}$（傅里叶变换特征函数，形式不变！）

| 性质名称 | 时域操作 | 频域变化 | 物理直觉 |
| :--- | :--- | :--- | :--- |
| 共轭对称（实信号） | $x(t)\\in\\mathbb{R}$ | $X(f) = \\overline{X(-f)}$ | 幅度偶对称，相位奇对称 |
| 时移性质 | $x(t - t_0)$ | $e^{-i2\\pi f t_0} X(f)$ | **不改变幅度谱**，仅引入线性相移 |
| 频移/调制 | $e^{i2\\pi f_0 t} x(t)$ | $X(f - f_0)$ | 无线电载波搬移频段 |
| 尺度变换 | $x(at)\\,(a\\neq 0)$ | $\\frac{1}{|a|} X(f/a)$ | 时域压缩 $\\leftrightarrow$ 频域展宽 |
| 对偶性（Symmetry） | $X(t)$ | $x(-f)$ | 时域 sinc $\\leftrightarrow$ 频域理想低通矩形 |
| 时域微分 | $\\frac{d}{dt}x(t)$ | $i2\\pi f\\cdot X(f)$ | 微分放大高频分量（边缘检测/噪声敏感） |

### 3. 前沿交叉：傅里叶分析 × 深度学习（课件精选）
- **FAN（Fourier Analysis Networks, NeurIPS 2025）**：在神经元层直接引入显式周期三角基，克服 MLP 对周期规律外推失败的顽疾。
- **时序预测与频域表征（KDD 2025 / Scale-Equivariant Nets）**：在频域做低通滤波去噪、提取多尺度周期特征，大幅降低长序列注意力计算开销。`,
      boundaryTraps: [
        '时移 $x(t-t_0)$ 乘上的因子 $e^{-i2\\pi f t_0}$ 模长恒等于 1，因此**幅度谱 $|X(f)|$ 完全不变**，变化全部藏在相位谱里！',
        '使用对偶性 $X(t)\\leftrightarrow x(-f)$ 时，别漏掉负号 $-f$（仅当 $x$ 为偶函数时才等于 $x(f)$）；使用尺度变换 $x(at)\\leftrightarrow\\frac{1}{|a|}X(f/a)$ 时，别漏掉绝对值 $|a|$！',
      ],
      feynmanPrompt: '请结合矩形脉冲的傅里叶变换和尺度性质，解释为什么通信中传输脉冲越短（波特率越高），所占用的信道带宽必然越宽？',
      feynmanRubric: [
        '指出矩形脉冲宽度 $2\\delta$ 对应的主瓣宽度为 $1/\\delta$（首个零点在 $f=1/(2\\delta)$）',
        '引用尺度变换性质 $x(at)\\leftrightarrow\\frac{1}{|a|}X(f/a)$ 说明时域压缩导致频谱同比例展宽',
      ],
      widgetId: 'fourier-pulse',
      tags: ['傅里叶变换', '时频对偶', '尺度性质', '频谱'],
    },
  ],
  exercises: [
    {
      id: 'ch08-ex1',
      chapterId: 'ch08',
      unitId: 'ch08-u2',
      type: 'choice',
      difficulty: 2,
      title: '时移与尺度变换对幅度谱的影响',
      prompt: '已知实信号 $x(t)$ 的傅里叶变换为 $X(f)$。现构造新信号 $y(t) = x(2t - 6)$，则其幅度谱 $|Y(f)|$ 等于：',
      options: [
        { id: 'A', text: '$\\frac{1}{2}|X(f/2)|$' },
        { id: 'B', text: '$2|X(2f)|$' },
        { id: 'C', text: '$\\frac{1}{2}|X(f/2)| \\cdot e^{-6\\pi f}$' },
        { id: 'D', text: '$|X(f/2)|$' },
      ],
      correctOptionIds: ['A'],
      referenceAnswer:
        '选 **A**。将 $y(t) = x(2(t-3))$ 拆为先缩放到 $x(2t)$（频谱 $\\frac{1}{2}X(f/2)$）再右移 $3$ 秒（乘以相移因子 $e^{-i6\\pi f}$）。因 $|e^{-i6\\pi f}| = 1$，取模后相位因子消失，故 $|Y(f)| = \\frac{1}{2}|X(f/2)|$。',
      rubricPoints: ['正确分解 $2t-6=2(t-3)$', '应用尺度性质得因子 $1/2$ 与 $f/2$', '知道时移相因子模长为 1'],
      hint: '先写成 $x(2(t-3))$，注意幅度谱要取复数模长 $|e^{-i2\\pi f t_0}|=1$。',
      tags: ['傅里叶变换', '尺度性质', '时移性质'],
    },
    {
      id: 'ch08-ex2',
      chapterId: 'ch08',
      unitId: 'ch08-u2',
      type: 'calculation',
      difficulty: 2,
      title: '利用对偶性与频移推导调幅 sinc 信号频谱',
      prompt:
        '已知宽度为 $2\\delta$ 的矩形窗变换对为 $\\text{rect}\\!\\left(\\frac{t}{2\\delta}\\right) \\longleftrightarrow \\frac{\\sin(2\\pi\\delta f)}{\\pi f}$。\n1. 利用对偶性，求理想低通冲激响应 $g(t) = \\frac{\\sin(2\\pi B t)}{\\pi t}$ 的傅里叶变换 $G(f)$；\n2. 求调制信号 $h(t) = g(t)\\cos(2\\pi f_0 t)$ 的傅里叶变换 $H(f)$（假设 $f_0 > B$）。',
      referenceAnswer:
        '1. 由对偶性 $X(t)\\leftrightarrow x(-f)$ 且矩形窗为偶函数，令 $\\delta = B$ 得：\n$$G(f) = \\text{rect}\\!\\left(\\frac{f}{2B}\\right) = \\begin{cases} 1, & |f| \\le B \\\\ 0, & |f| > B \\end{cases}$$\n2. 利用欧拉公式 $\\cos(2\\pi f_0 t) = \\frac{1}{2}(e^{i2\\pi f_0 t} + e^{-i2\\pi f_0 t})$ 及频移性质：\n$$H(f) = \\frac{1}{2}G(f - f_0) + \\frac{1}{2}G(f + f_0)$$\n即在 $+f_0$ 与 $-f_0$ 附近各形成一个宽度为 $2B$、高度为 $1/2$ 的带通矩形窗。',
      rubricPoints: [
        '正确运用对偶性得出 $G(f)$ 为 $[-B, B]$ 上高为 1 的矩形窗',
        '展开余弦并运用频移性质得出 $\\frac{1}{2}[G(f-f_0)+G(f+f_0)]$',
      ],
      hint: '把 $\\cos(2\\pi f_0 t)$ 用欧拉公式写成两个复指数的平均值，再套频移性质！',
      tags: ['傅里叶变换', '时频对偶', '调制'],
    },
    {
      id: 'ch08-ex3',
      chapterId: 'ch08',
      unitId: 'ch08-u1',
      type: 'multi',
      difficulty: 2,
      title: '傅里叶分析与深度学习交叉性质判断',
      prompt: '关于傅里叶变换性质及工程/AI 应用，以下哪些说法是正确的？（多选）',
      options: [
        { id: 'A', text: '实信号的连续傅里叶变换满足 $X(-f) = \\overline{X(f)}$，故幅度谱是偶函数' },
        { id: 'B', text: '对信号求一次时间导数 $x\'(t)$，频域相当于乘以 $i2\\pi f$，会显著放大高频分量' },
        { id: 'C', text: '快速傅里叶变换（FFT）改变了离散傅里叶变换的数学定义，因此引入了近似误差' },
        { id: 'D', text: 'FAN（Fourier Analysis Networks）在网络中显式融入周期傅里叶基，可增强周期函数的外推能力' },
      ],
      correctOptionIds: ['A', 'B', 'D'],
      referenceAnswer:
        '选 **A、B、D**。FFT 是 DFT 的精确快速分解算法（利用蝶形对称性把复杂度从 $O(N^2)$ 降到 $O(N\\log N)$），并不改变数学定义，没有算法原理误差，故 C 错。',
      rubricPoints: ['掌握实信号共轭对称性', '理解微分高频放大效应', '区分 FFT 精确算法与近似方法'],
      hint: 'FFT 之所以伟大，是因为它算出的结果与暴力 DFT 在数学上完全一致！',
      tags: ['傅里叶变换', '频谱', 'FFT'],
    },
    {
      id: 'ch08-ex4',
      chapterId: 'ch08',
      unitId: 'ch08-u2',
      type: 'calculation',
      difficulty: 2,
      title: '【闭卷易考】单边/双边指数衰减信号的傅里叶变换推导',
      prompt:
        '设常数 $a > 0$，单位阶跃函数 $u(t) = \\mathbb{I}(t \\ge 0)$。\n1. 从定义积分出发，计算单边指数信号 $x_1(t) = e^{-at}u(t)$ 的连续傅里叶变换 $X_1(f)$；\n2. 利用共轭对称与反转性质，直接写出双边指数信号 $x_2(t) = e^{-a|t|}$ 的傅里叶变换 $X_2(f)$，并验证其为纯实偶函数。',
      referenceAnswer:
        '1. **单边指数**：\n$$X_1(f) = \\int_0^\\infty e^{-at}e^{-i2\\pi f t}\\,dt = \\left.\\frac{e^{-(a+i2\\pi f)t}}{-(a+i2\\pi f)}\\right|_0^\\infty = \\frac{1}{a + i2\\pi f}$$\n2. **双边指数**：分解为 $x_2(t) = e^{-at}u(t) + e^{at}u(-t) = x_1(t) + x_1(-t)$。由时间反转性质 $x_1(-t)\\leftrightarrow X_1(-f)$ 得：\n$$X_2(f) = \\frac{1}{a+i2\\pi f} + \\frac{1}{a-i2\\pi f} = \\frac{2a}{a^2 + 4\\pi^2 f^2}$$\n可见 $X_2(f)$ 为纯实数且关于 $f$ 偶对称（对应实偶信号必有实偶频谱）。',
      rubricPoints: [
        '正确积分求出 $X_1(f)=\\frac{1}{a+i2\\pi f}$',
        '将双边指数拆为 $x_1(t)+x_1(-t)$ 并应用反转性质求和',
        '化简得到 $\\frac{2a}{a^2+4\\pi^2 f^2}$ 并说明实偶对称性',
      ],
      hint: '将 $e^{-a|t|}$ 拆成 $t\\ge 0$ 与 $t<0$ 两段，利用反转性质 $x(-t)\\leftrightarrow X(-f)$ 无需重复积分！',
      tags: ['傅里叶变换', '频谱'],
    },
  ],
};
