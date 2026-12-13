import type { Chapter } from '../../types/learning';

export const ch08: Chapter = {
  id: 'ch08',
  order: 8,
  moduleId: 'inference-signals',
  moduleTitle: '模块三 · 统计推断与信号频谱',
  code: 'CH 08',
  title: '数字信号处理之一：傅里叶分析与频谱',
  subtitle: '谐波叠加与傅里叶级数、连续傅里叶变换性质、卷积/帕塞瓦尔定理与 AI 频域前沿',
  prerequisites: ['ch01'],
  slides: [],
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
- **双边谱与帕塞瓦尔功率**：$|c_n|$ 为离散幅度谱，$\\phi_n = \\text{Arg}(c_n)$ 为相位谱；实信号必然满足共轭对称 $c_{-n} = \\overline{c_n}$（幅度偶对称，相位奇对称），平均功率满足 $\\frac{1}{T}\\int_{-T/2}^{T/2}|x(t)|^2dt = \\sum_{n=-\\infty}^\\infty |c_n|^2$。`,
      workedExample: {
        title: '用欧拉公式秒写实周期信号的复傅里叶系数 $c_n$ 与平均功率',
        question:
          '已知周期信号 $x(t) = 3 + 4\\cos(2\\pi\\cdot 5t) - 2\\sin(2\\pi\\cdot 10t)$，基频 $f_0 = 5\\text{ Hz}$。不用算积分，直接写出全部非零复傅里叶系数 $c_n$ 并求平均功率。',
        steps: [
          '直接用欧拉公式展开每一项：\n$x(t) = 3 + 2(e^{i2\\pi\\cdot 5t}+e^{-i2\\pi\\cdot 5t}) - \\frac{2}{2i}(e^{i2\\pi\\cdot 10t}-e^{-i2\\pi\\cdot 10t})$。',
          '利用 $-\\frac{1}{i} = i$ 化简并对照 $n f_0$ 读出系数：\n- $c_0 = 3$；\n- $c_1 = 2,\\; c_{-1} = 2$；\n- $c_2 = i,\\; c_{-2} = -i$（正好验证共轭对称 $c_{-2} = \\overline{c_2}$！）。',
          '由周期帕塞瓦尔关系求平均功率：$P = \\sum |c_n|^2 = 3^2 + 2^2 + 2^2 + |i|^2 + |-i|^2 = 9 + 4 + 4 + 1 + 1 = 19$。',
        ],
        takeaway: '考场遇到三角函数线性组合求 $c_n$，**千万别硬套定义积分！直接用欧拉公式展开对照 $e^{i2\\pi n f_0 t}$ 读系数**，10 秒搞定且绝不算错正负号！',
      },
      memoryCards: [
        {
          name: '复指数傅里叶级数对',
          formula: '$$x(t)=\\sum_{n=-\\infty}^\\infty c_n e^{i2\\pi n f_0 t}, \\quad c_n = \\frac{1}{T}\\int_{-T/2}^{T/2}x(t)e^{-i2\\pi n f_0 t}dt$$',
          condition: '$T=1/f_0$，实信号满足 $c_{-n} = \\overline{c_n}$',
        },
        {
          name: '周期信号帕塞瓦尔功率恒等式',
          formula: '$$\\frac{1}{T}\\int_{-T/2}^{T/2}|x(t)|^2 dt = \\sum_{n=-\\infty}^\\infty |c_n|^2$$',
          condition: '时域平均功率 = 各谐波双边谱模平方之和',
        },
        {
          name: 'FFT 算法复杂度飞跃',
          formula: '暴力 DFT $O(N^2) \\longrightarrow$ Cooley-Tukey FFT $O(N\\log N)$',
          condition: '精确等价算法，不引入任何原理近似误差',
        },
      ],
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
      widgetId: 'fourier-synth',
    },
    {
      id: 'ch08-u2',
      title: '连续傅里叶变换（FT）、核心性质与 AI 频域前沿',
      subtitle: '时频尺度反比律、卷积定理、帕塞瓦尔能量守恒与 NeurIPS/KDD 前沿',
      difficulty: 2,
      estimatedMinutes: 15,
      oneLiner: '令周期 $T\\to\\infty$ 即得连续傅里叶变换，其灵魂是“时域压得越窄、频域展得越宽”的尺度对偶律，以及“时域卷积 $\\leftrightarrow$ 频域乘积”和能量守恒。',
      intuition: '短促的一声拍手（时域极窄的脉冲）在频谱仪上覆盖极宽频率；而绵长纯净的音叉（时域极宽）在频谱上只占一根细针。更妙的是，线性时不变（LTI）滤波器的繁琐时域卷积，换到频域瞬间退化为小学乘法 $Y(f)=X(f)H(f)$！',
      formalContent: `### 1. 连续傅里叶变换对（Lect.08）
$$X(f) = \\int_{-\\infty}^{\\infty} x(t)e^{-i2\\pi ft}\\,dt, \\qquad x(t) = \\int_{-\\infty}^{\\infty} X(f)e^{i2\\pi ft}\\,df$$

### 2. 必考经典变换对与八大核心性质表
- **矩形窗（半宽 $\\delta$，高 $1$）**：$\\text{rect}\\!\\left(\\frac{t}{2\\delta}\\right) \\longleftrightarrow \\frac{\\sin(2\\pi\\delta f)}{\\pi f} = 2\\delta\\,\\text{sinc}(2\\delta f)$
- **三角窗**：$\\Lambda(t/\\delta) \\longleftrightarrow \\frac{\\sin^2(\\pi\\delta f)}{\\pi^2\\delta f^2}$（两矩形窗自卷积 $\\implies$ 频谱平方，恒非负且 $O(f^{-2})$ 快衰减）
- **高斯钟形**：$e^{-\\pi t^2} \\longleftrightarrow e^{-\\pi f^2}$（傅里叶变换特征函数，形式不变！）

| 性质名称 | 时域操作 | 频域变化 | 物理直觉 / 闭卷用途 |
| :--- | :--- | :--- | :--- |
| 共轭对称（实信号） | $x(t)\\in\\mathbb{R}$ | $X(f) = \\overline{X(-f)}$ | 幅度偶对称，相位奇对称 |
| 时移性质 | $x(t - t_0)$ | $e^{-i2\\pi f t_0} X(f)$ | **不改变幅度谱**，仅引入线性相移 |
| 频移/调制 | $e^{i2\\pi f_0 t} x(t)$ | $X(f - f_0)$ | 无线电载波搬移频段 |
| 尺度变换 | $x(at)\\,(a\\neq 0)$ | $\\frac{1}{|a|} X(f/a)$ | 时域压缩 $\\leftrightarrow$ 频域展宽 |
| 对偶性（Symmetry） | $X(t)$ | $x(-f)$ | 时域 sinc $\\leftrightarrow$ 频域理想低通矩形 |
| 时域微分 | $\\frac{d}{dt}x(t)$ | $i2\\pi f\\cdot X(f)$ | 微分放大高频分量（边缘检测/噪声敏感） |
| **卷积定理（核心）** | $(x * h)(t)$ | $X(f)\\cdot H(f)$ | 复杂滤波卷积化为频域直接相乘 |
| **帕塞瓦尔定理（核心）** | $\\int_{-\\infty}^\\infty |x(t)|^2 dt$ | $\\int_{-\\infty}^\\infty |X(f)|^2 df$ | 时频总能量严格守恒（不用硬算 sinc 平方积分！） |

### 3. 前沿交叉：傅里叶分析 × 深度学习（课件精选）
- **FAN（Fourier Analysis Networks, NeurIPS 2025）**：在神经元层直接引入显式周期三角基，克服 MLP 对周期规律外推失败的顽疾。
- **时序预测与频域表征（KDD 2025 / Scale-Equivariant Nets）**：在频域做低通滤波去噪、提取多尺度周期特征，大幅降低长序列注意力计算开销。`,
      widgetId: 'fourier-pulse',
      workedExample: {
        title: '用帕塞瓦尔定理 10 秒算出难缠积分 $\\int_{-\\infty}^\\infty \\text{sinc}^2(t)\\,dt$',
        question:
          '已知矩形窗 $\\text{rect}(t) = \\mathbb{I}(|t|\\le 1/2)$ 的傅里叶变换为 $\\text{sinc}(f) = \\frac{\\sin(\\pi f)}{\\pi f}$。利用帕塞瓦尔定理计算积分 $I = \\int_{-\\infty}^{\\infty} \\left(\\frac{\\sin(\\pi f)}{\\pi f}\\right)^2 df$，并用卷积定理求三角窗的频谱。',
        steps: [
          '直接套帕塞瓦尔能量守恒：$\\int_{-\\infty}^\\infty |X(f)|^2 df = \\int_{-\\infty}^\\infty |x(t)|^2 dt$。',
          '右边时域矩形窗在 $[-1/2, 1/2]$ 上恒等于 1，积分心算即得：$\\int_{-1/2}^{1/2} 1^2 dt = 1$！所以 $\\int_{-\\infty}^\\infty \\text{sinc}^2(f)df = 1$。',
          '再看三角窗 $\\Lambda(t) = (\\text{rect} * \\text{rect})(t)$：由卷积定理，时域两个矩形窗卷积对应频域直接平方，立刻得 $\\Lambda(t) \\longleftrightarrow \\text{sinc}^2(f)$！',
        ],
        takeaway: '闭卷遇到 $\\text{sinc}^2$ 积分或三角窗求频谱，**绝对不要展开分部积分！立刻想到“矩形窗自卷积 = 三角窗”与“帕塞瓦尔转到时域算面积”**，瞬间秒杀！',
      },
      memoryCards: [
        {
          name: '尺度变换与时移性质',
          formula: '$x(at)\\leftrightarrow\\frac{1}{|a|}X(f/a), \\quad x(t-t_0)\\leftrightarrow e^{-i2\\pi ft_0}X(f)$',
          condition: '切勿漏掉绝对值 $|a|$；时移不改变幅度谱',
        },
        {
          name: '对偶性（Symmetry）',
          formula: '$$x(t)\\leftrightarrow X(f) \\implies X(t)\\leftrightarrow x(-f)$$',
          condition: '偶函数时负号可去；非偶函数绝不可漏 $-f$',
        },
        {
          name: '卷积定理',
          formula: '$$(x * h)(t) \\longleftrightarrow X(f)H(f), \\quad x(t)h(t) \\longleftrightarrow (X * H)(f)$$',
          condition: '时域卷积变频域乘积，时域乘积变频域卷积',
        },
        {
          name: '帕塞瓦尔能量守恒定理',
          formula: '$$\\int_{-\\infty}^\\infty |x(t)|^2 dt = \\int_{-\\infty}^\\infty |X(f)|^2 df$$',
          condition: '用 $f$（Hz）形式无 $1/(2\\pi)$ 系数，极易记忆',
        },
      ],
      boundaryTraps: [
        '时移 $x(t-t_0)$ 乘上的因子 $e^{-i2\\pi f t_0}$ 模长恒等于 1，因此**幅度谱 $|X(f)|$ 完全不变**，变化全部藏在相位谱里！',
        '使用对偶性 $X(t)\\leftrightarrow x(-f)$ 时，别漏掉负号 $-f$（仅当 $x$ 为偶函数时才等于 $x(f)$）；使用尺度变换 $x(at)\\leftrightarrow\\frac{1}{|a|}X(f/a)$ 时，别漏掉绝对值 $|a|$！',
      ],
      feynmanPrompt: '请结合矩形脉冲的傅里叶变换和尺度性质，解释为什么通信中传输脉冲越短（波特率越高），所占用的信道带宽必然越宽？',
      feynmanRubric: [
        '指出矩形脉冲宽度 $2\\delta$ 对应的主瓣宽度为 $1/\\delta$（首个零点在 $f=1/(2\\delta)$）',
        '引用尺度变换性质 $x(at)\\leftrightarrow\\frac{1}{|a|}X(f/a)$ 说明时域压缩导致频谱同比例展宽',
      ],
      tags: ['傅里叶变换', '卷积定理', '帕塞瓦尔定理', '时频对偶'],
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
    {
      id: 'ch08-ex5',
      chapterId: 'ch08',
      unitId: 'ch08-u2',
      type: 'calculation',
      difficulty: 2,
      title: '【闭卷易考】帕塞瓦尔能量守恒与理想低通卷积滤波',
      prompt:
        '设带限信号 $x(t) = \\frac{\\sin(6\\pi t)}{\\pi t}$ 通过频率响应为 $H(f) = \\text{rect}\\!\\left(\\frac{f}{4}\\right)$（即 $|f|\\le 2\\text{ Hz}$ 通过，否则截断）的理想低通滤波器，输出 $y(t) = (x * h)(t)$。\n1. 利用卷积定理求输出频谱 $Y(f)$ 与输出时域信号 $y(t)$；\n2. 利用帕塞瓦尔定理计算输入总能量 $E_x$ 与滤波后输出总能量 $E_y$。',
      referenceAnswer:
        '1. **卷积定理求输出**：由对偶性，$x(t) = \\frac{\\sin(2\\pi\\cdot 3 t)}{\\pi t}$ 的频谱为 $X(f) = \\text{rect}\\!\\left(\\frac{f}{6}\\right)$（即 $[-3, 3]\\text{ Hz}$ 上为 1）。\n时域卷积对应频域相乘：\n$$Y(f) = X(f)\\cdot H(f) = \\text{rect}\\!\\left(\\frac{f}{6}\\right)\\cdot\\text{rect}\\!\\left(\\frac{f}{4}\\right) = \\text{rect}\\!\\left(\\frac{f}{4}\\right)$$\n逆变换回时域得 $y(t) = \\frac{\\sin(4\\pi t)}{\\pi t}$。\n2. **帕塞瓦尔算能量**：\n$$E_x = \\int_{-\\infty}^\\infty |X(f)|^2 df = \\int_{-3}^{3} 1^2 df = 6, \\qquad E_y = \\int_{-2}^{2} 1^2 df = 4$$',
      rubricPoints: [
        '正确识别 $X(f) = \\text{rect}(f/6)$（带宽 $[-3,3]$）',
        '由频域相乘得 $Y(f) = \\text{rect}(f/4)$ 与 $y(t)=\\frac{\\sin(4\\pi t)}{\\pi t}$',
        '用帕塞瓦尔定理算出 $E_x = 6,\\, E_y = 4$',
      ],
      hint: '把 $6\\pi t$ 写成 $2\\pi\\cdot 3t$ 找到带宽 $B=3$ Hz，再在频域把两个矩形窗相乘！',
      tags: ['卷积定理', '帕塞瓦尔定理', '傅里叶变换'],
    },
  ],
};
