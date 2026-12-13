import type { Chapter } from '../../types/learning';

export const ch09: Chapter = {
  id: 'ch09',
  order: 9,
  moduleId: 'signals-filtering',
  moduleTitle: '阶段四 · 信号频谱、抽样与最优滤波',
  code: 'U09',
  title: '数字信号处理之二：离散信号、抽样定理与 FFT',
  subtitle: '离散周期判别、正弦与带限奈奎斯特抽样定理、频谱混叠与重抽样、卷积滤波与 DFT/FFT',
  prerequisites: ['ch08'],
  slides: [],
  units: [
    {
      id: 'ch09-u1',
      title: '离散信号基础、周期性判别与正弦波抽样定理',
      subtitle: '单位脉冲/阶跃筛选表示、离散周期陷阱与 3 点唯一确定正弦波的严格边界',
      difficulty: 2,
      estimatedMinutes: 12,
      oneLiner: '离散正弦序列未必具有周期性（需角频率为 $\\pi$ 的有理倍），而连续正弦波 $A\\sin(2\\pi f t+\\varphi)$ 欲由等间隔样本唯一确定，抽样间隔必须严格满足 $\\Delta < \\frac{1}{2f}$。',
      intuition: '电影里高速旋转的车轮有时看起来静止甚至倒转，正是因为相机帧率不够高，落入了 $\\Delta \\ge \\frac{1}{2f}$ 的频率混叠区——快转的正弦波“伪装”成了慢转甚至反向旋转的正弦波！',
      formalContent: `### 1. 基本离散信号与筛选表示（Lect.09）
设离散时间变量 $n \\in \\mathbb{Z}$：
- **离散 $\\delta$ 函数（单位脉冲 / 单位抽样函数）**：
  $$\\delta(n) = \\begin{cases} 1, & n = 0 \\\\ 0, & n \\neq 0 \\end{cases}$$
  任何离散信号 $x(n)$ 都可表示为移位脉冲的线性加权（**筛选表示**）：
  $$x(n) = \\sum_{k=-\\infty}^{+\\infty} x(k)\\,\\delta(n - k)$$
- **离散单位阶跃信号**：$u(n) = 1\\;(n \\ge 0),\\; 0\\;(n < 0)$。它与脉冲函数的互表示（闭卷必背）：
  $$u(n) = \\sum_{k=0}^{+\\infty} \\delta(n - k) = \\sum_{m=-\\infty}^{n} \\delta(m), \\qquad \\delta(n) = u(n) - u(n - 1)$$
- **指数与复指数信号**：$x(n) = a^n$；当 $a = \\rho e^{i\\omega_0}$ 时，$x(n) = \\rho^n e^{i n\\omega_0} = \\rho^n(\\cos n\\omega_0 + i\\sin n\\omega_0)$。
- **对称分解定理**：任意离散信号唯一分解为偶部与奇部之和 $x(n) = x_e(n) + x_o(n)$，其中
  $$x_e(n) = \\frac{1}{2}[x(n) + x(-n)], \\qquad x_o(n) = \\frac{1}{2}[x(n) - x(-n)]$$

### 2. 离散周期信号判别（高频闭卷陷阱）
存在**非零整数** $N$ 使 $x(n+N) = x(n)$ 对一切 $n\\in\\mathbb{Z}$ 成立时称为周期信号，最小正整数 $N$ 为基本周期。
- 对 $x(n) = A\\sin(\\omega_0 n + \\varphi)$ 或 $e^{i\\omega_0 n}$，周期充要条件是 $\\omega_0 N = 2k\\pi$ 存在正整数解 $(N, k)$，即 **$\\frac{\\omega_0}{2\\pi}$ 必须是有理数**！
- **课件经典三例对照**：
  1. $A\\sin\\!\\left(\\frac{5\\pi}{11}n - \\frac{\\pi}{7}\\right)$：$\\frac{5\\pi N}{11} = 2k\\pi \\Rightarrow N = \\frac{22k}{5}$，取 $k=5$ 得基本周期 $N = 22$；
  2. $B\\cos\\!\\left(\\frac{n}{7} - \\frac{\\pi}{3}\\right)$：$\\frac{N}{7} = 2k\\pi \\Rightarrow N = 14k\\pi$ 无整数解 $\\Rightarrow$ **非周期信号**！
  3. $e^{i(\\frac{2\\pi}{9}n - \\frac{\\pi}{3})}$：$\\frac{2\\pi N}{9} = 2k\\pi \\Rightarrow N = 9k$，取 $k=1$ 得 $N = 9$。

### 3. 正弦波抽样定理（严格不等式的证明逻辑）
对正弦波 $s(t) = A\\sin(2\\pi f t + \\varphi)\\;(A>0, f>0)$ 以间隔 $\\Delta > 0$ 抽样得 $s(n\\Delta) = A\\sin(2\\pi f n\\Delta + \\varphi)$，分三种情形讨论：
1. **临界半周期 $\\Delta = \\frac{1}{2f}$**（$f = \\frac{1}{2\\Delta}$）：$s(n\\Delta) = (-1)^n A\\sin\\varphi$。只要 $A_1\\sin\\varphi_1 = A\\sin\\varphi$ 便有完全相同的采样值（特别 $\\varphi=0$ 时全零），**不能唯一确定**！
2. **欠抽样 $\\Delta > \\frac{1}{2f}$**（$f > \\frac{1}{2\\Delta}$）：必存在正整数 $m \\ge 1$ 使 $-\\frac{1}{2\\Delta} < f - \\frac{m}{\\Delta} \\le \\frac{1}{2\\Delta}$：
   - 若 $f - \\frac{m}{\\Delta} \\ge 0$，构造低频波 $f_1 = f - \\frac{m}{\\Delta},\\; \\varphi_1 = \\varphi$；
   - 若 $f - \\frac{m}{\\Delta} < 0$，构造低频波 $f_1 = \\frac{m}{\\Delta} - f,\\; \\varphi_1 = \\pi - \\varphi$；
   均有 $s_1(n\\Delta) = s(n\\Delta)$（频率混叠），**不能唯一确定**！
3. **过抽样 $\\Delta < \\frac{1}{2f}$**（严格小于！$0 < 2\\pi f\\Delta < \\pi$）：**仅需 3 个连续样点即可唯一确定 $(A, f, \\varphi)$**！
   - 若 $s(0) \\neq 0$：由和差化积 $s(-\\Delta) + s(\\Delta) = 2s(0)\\cos(2\\pi f\\Delta)$ 及 $\\cos$ 在 $(0, \\pi)$ 上严格单调唯一解出 $f$，再由 $s(\\Delta) - s(-\\Delta) = 2A\\cos\\varphi\\sin(2\\pi f\\Delta)$ 与 $s(0) = A\\sin\\varphi$ 解出 $(A, \\varphi)$；
   - 若 $s(0) = 0$：由 $s(\\Delta)$ 的正负定 $\\varphi \\in \\{0, \\pi\\}$，再由 $s(2\\Delta) = 2s(\\Delta)\\cos(2\\pi f\\Delta)$ 唯一解出 $f$ 与 $A$。`,
      workedExample: {
        title: '用 3 个抽样点唯一反推未知正弦波参数，并构造欠抽样混叠伪装波',
        question:
          '1. 已知正弦波 $s(t) = A\\sin(2\\pi f t + \\varphi)$ 满足 $\\Delta = 0.1\\text{ s}$ 且 $f < 5\\text{ Hz}$，测得三个连续样点 $s(-\\Delta) = 0,\\; s(0) = 1,\\; s(\\Delta) = 1$，求频率 $f$。\n2. 若另一正弦波 $s_{\\text{hi}}(t) = 2\\sin(2\\pi\\cdot 8t + \\frac{\\pi}{6})$ 仍以 $\\Delta = 0.1\\text{ s}$（$f_s = 10\\text{ Hz}$）抽样，写出一个满足 $0 \\le f_1 \\le 5\\text{ Hz}$ 且所有采样点完全一致的低频混叠正弦波 $s_1(t)$。',
        steps: [
          '第 1 问：因 $s(0) = 1 \\neq 0$，套用三点恒等式 $s(-\\Delta) + s(\\Delta) = 2s(0)\\cos(2\\pi f\\Delta)$，代入得 $0 + 1 = 2\\cdot 1\\cdot\\cos(0.2\\pi f) \\implies \\cos(0.2\\pi f) = \\frac{1}{2}$。',
          '因严格满足 $f < \\frac{1}{2\\Delta} = 5\\text{ Hz}$，角度 $0.2\\pi f \\in (0, \\pi)$，唯一解为 $0.2\\pi f = \\frac{\\pi}{3} \\implies f = \\frac{5}{3}\\text{ Hz}$。',
          '第 2 问：$f = 8\\text{ Hz} > 5\\text{ Hz}$，取 $m = 1$ 得 $f - \\frac{m}{\\Delta} = 8 - 10 = -2 < 0$；按负差公式取 $f_1 = \\frac{m}{\\Delta} - f = 2\\text{ Hz}$、相位翻转 $\\varphi_1 = \\pi - \\frac{\\pi}{6} = \\frac{5\\pi}{6}$，故 $s_1(t) = 2\\sin(4\\pi t + \\frac{5\\pi}{6})$（检验：$s_1(0.1n) = 2\\sin(0.4\\pi n + \\pi - \\frac{\\pi}{6}) = 2\\sin(\\pi - (1.6\\pi n + \\frac{\\pi}{6}) + 2\\pi n) = 2\\sin(1.6\\pi n + \\frac{\\pi}{6}) = s_{\\text{hi}}(0.1n)$）。',
        ],
        takeaway: '记住正弦波混叠的相位口诀：**当 $f - m f_s < 0$ 折返取正频率 $f_1 = m f_s - f$ 时，正弦波相位必须变为 $\\pi - \\varphi$**（若写成余弦波则相位取反为 $-\\varphi$）！',
      },
      memoryCards: [
        {
          name: '脉冲与阶跃互表示',
          formula: '$$u(n) = \\sum_{k=0}^{+\\infty}\\delta(n-k), \\qquad \\delta(n) = u(n) - u(n-1)$$',
          condition: '任意信号筛选：$x(n) = \\sum_{k=-\\infty}^{+\\infty} x(k)\\delta(n-k)$',
        },
        {
          name: '离散正弦/复指数周期充要条件',
          formula: '$$\\omega_0 N = 2k\\pi \\iff \\frac{\\omega_0}{2\\pi} \\in \\mathbb{Q}$$',
          condition: '无 $\\pi$ 因子的 $\\cos(n/7)$ 必然是非周期序列！',
        },
        {
          name: '正弦波唯一重构条件与三点公式',
          formula: '$$\\Delta < \\frac{1}{2f}, \\qquad s(-\\Delta) + s(\\Delta) = 2s(0)\\cos(2\\pi f\\Delta)$$',
          condition: '严格不等号！$= \\frac{1}{2f}$ 时无法唯一确定振幅与相位',
        },
      ],
      boundaryTraps: [
        '连续信号 $\\cos(t/7)$ 是周期信号（周期 $14\\pi$），但离散化后的 $\\cos(n/7)$ 因为 $N$ 必须是整数而 $14k\\pi$ 是无理数，**彻底变成非周期信号**！这是闭卷选择/判断题头号杀手。',
        '正弦波抽样定理要求**严格不等式 $\\Delta < \\frac{1}{2f}$**（$f_s > 2f$），千万不能写成 $\\le$！当 $\\Delta = \\frac{1}{2f}$ 且 $\\varphi=0$ 时，所有采样点全部落在过零点 $s(n\\Delta) \\equiv 0$，振幅信息完全湮灭。',
      ],
      feynmanPrompt: '请向同学解释：为什么对正弦波 $s(t)=A\\sin(2\\pi f t+\\varphi)$ 抽样时，条件必须是严格不等式 $\\Delta < \\frac{1}{2f}$ 而不能取等号？如果恰好取 $\\Delta = \\frac{1}{2f}$ 会发生什么？',
      feynmanRubric: [
        '代入 $\\Delta = \\frac{1}{2f}$ 得出 $s(n\\Delta) = (-1)^n A\\sin\\varphi$',
        '指出不同 $(A,\\varphi)$ 只要 $A\\sin\\varphi$ 相同就会产生一模一样的样点（特别是 $\\varphi=0$ 时全零）',
        '说明在 $\\Delta < \\frac{1}{2f}$ 下 $2\\pi f\\Delta \\in (0,\\pi)$ 保证 $\\cos(2\\pi f\\Delta)$ 单调从而可由 3 个点唯一反推 $(A,f,\\varphi)$',
      ],
      tags: ['离散信号', '周期判别', '正弦波抽样定理'],
    },
    {
      id: 'ch09-u2',
      title: '带限信号、奈奎斯特抽样定理、频谱混叠与重抽样',
      subtitle: '从带限频谱傅里叶展开到 sinc 重构、周期延拓叠加公式与抽取/插值重抽样',
      difficulty: 3,
      estimatedMinutes: 15,
      oneLiner: '时域以间隔 $\\Delta$ 抽样等价于把原频谱 $X(f)$ 以 $1/\\Delta$ 为周期平移叠加：$X_\\Delta(f) = \\sum_{m=-\\infty}^{+\\infty} X(f + m/\\Delta)$；只要 $f_s = 1/\\Delta > 2f_N$，频谱拷贝互不交叠，即可经 sinc 内插无失真重构。',
      intuition: '把连续信号的频谱想象成画在纸带上的一座山峰（宽 $2f_N$）。抽样就是每隔距离 $f_s = 1/\\Delta$ 把这座山峰克隆一份叠在一起：只要间距 $f_s > 2f_N$，相邻山峰泾渭分明，用一把宽度为 $f_s$ 的理想低通剪刀一剪就完璧归赵；一旦 $f_s < 2f_N$，山脚彼此撞车叠加（混叠），就再也分不开了！',
      formalContent: `> **不用死背！做题只抓 2 条主线**：① 记住“时域抽样 = 频谱按 $f_s=1/\\Delta$ 周期平移叠加”；② 只要考“会不会混叠 / 最大抽取倍数”，立刻套 $f_s > 2f_N$（抽取时 $f_s/m > 2f_N$）。下面推导帮你知其所以然：

### 1. 一般带限信号与复带限重构公式（Lect.09）
若 $X(f) = 0$ 当 $f \\le f_0$ 或 $f \\ge f_0 + L$（带宽 $L$），将有限区间 $[f_0, f_0 + L]$ 上的 $X(f)$ 作傅里叶级数展开，取抽样间隔 $\\Delta = \\frac{1}{L}$，利用 $x(t)$ 为 $X(f)$ 的逆变换，立得：
$$X(f) = \\Delta \\sum_{n=-\\infty}^{+\\infty} x(n\\Delta) e^{-i 2\\pi n\\Delta f}, \\quad f \\in [f_0, f_0 + L]$$
$$x(t) = \\Delta \\sum_{n=-\\infty}^{+\\infty} x(n\\Delta) \\frac{e^{i 2\\pi(t - n\\Delta)f_0}\\left[e^{i 2\\pi(t - n\\Delta)L} - 1\\right]}{i 2\\pi (t - n\\Delta)}$$

### 2. 实信号奈奎斯特频率与奈奎斯特抽样定理
实信号满足 $|X(f)| = |X(-f)|$、$\\Phi_x(-f) = -\\Phi_x(f)$，频谱关于原点对称，故带限区间取 $[-f_c, f_c]$（$f_0 = -f_c,\\; L = 2f_c$）。
- **奈奎斯特频率定理**：定义非负支撑上确界与零区下确界，两者严格相等：
  $$f_N = \\sup\\{f_0 \\ge 0 : X(f_0) \\neq 0\\} = \\inf\\{f_c \\ge 0 : X(f) = 0,\\; \\forall f > f_c\\}$$
  注意在临界点 $f_N$ 处，$X(f_N)$ **既可能非零（如纯正弦脉冲谱），也可能为零（如三角谱 $X(f) = 1 - |f|$ 在 $f_N = 1$ 处为零）**。
- **奈奎斯特抽样定理（严格大于！）**：若抽样频率 $f_s = \\frac{1}{\\Delta} > 2 f_N$（即 $f_N < \\frac{1}{2\\Delta}$），则频谱与时域信号均可无失真恢复：
  $$X(f) = \\Delta \\sum_{n=-\\infty}^{+\\infty} x(n\\Delta) e^{-i 2\\pi n\\Delta f}, \\quad |f| \\le \\frac{1}{2\\Delta}$$
  $$x(t) = \\sum_{n=-\\infty}^{+\\infty} x(n\\Delta) \\frac{\\sin\\!\\left[(t - n\\Delta)\\frac{\\pi}{\\Delta}\\right]}{(t - n\\Delta)\\frac{\\pi}{\\Delta}}$$

### 3. 一般离散信号频谱与频谱混叠定理
对任意离散抽样序列 $x(n\\Delta)$，定义周期为 $1/\\Delta$ 的**离散信号频谱**（DTFT）及其逆公式：
$$X_\\Delta(f) = \\Delta \\sum_{n=-\\infty}^{+\\infty} x(n\\Delta) e^{-i 2\\pi n\\Delta f}, \\qquad x(n\\Delta) = \\int_{-\\frac{1}{2\\Delta}}^{\\frac{1}{2\\Delta}} X_\\Delta(f) e^{i 2\\pi n\\Delta f}\\,df$$
将原连续信号 $x(n\\Delta) = \\int_{-\\infty}^{+\\infty} X(f) e^{i 2\\pi n\\Delta f}\\,df$ 按区间长度 $1/\\Delta$ 分段折叠，得**一般抽样定理（周期延拓叠加公式）**：
$$X_\\Delta(f) = \\sum_{m=-\\infty}^{+\\infty} X\\!\\left(f + \\frac{m}{\\Delta}\\right)$$
- **混叠（Aliasing）本质**：若原信号最高频率超过折叠频率（Nyquist 折叠边界）$\\frac{1}{2\\Delta}$，相邻搬移项 $X(f + m/\\Delta)$ 就会落入 $[-\\frac{1}{2\\Delta}, \\frac{1}{2\\Delta}]$ 内叠加污染真实频谱。

### 4. 重抽样定理（抽取 Decimation 与插值 Interpolation）
设已有间隔为 $\\Delta$ 的离散序列 $x(n\\Delta)$（频谱 $X_\\Delta(f)$），现改变抽样间隔为 $\\Delta_1$：
- **减抽样 / 抽取（$\\Delta_1 = m\\Delta,\\; m \\in \\mathbb{Z}^+$，每隔 $m$ 点取 1 点）**：
  - **重抽样定理 1**：$X_{\\Delta_1}(f) = \\sum_{n=-\\infty}^{+\\infty} \\tilde{X}\\!\\left(f + \\frac{n}{\\Delta_1}\\right)$（$\\tilde{X}$ 为 $X_\\Delta$ 截断到 $[-\\frac{1}{2\\Delta}, \\frac{1}{2\\Delta}]$）；
  - **重抽样定理 2（有限和形式，利用 $n = km + l$ 分组证明）**：
    $$X_{\\Delta_1}(f) = \\sum_{l=0}^{m-1} X_\\Delta\\!\\left(f + \\frac{l}{m\\Delta}\\right)$$
- **加密重抽样 / 插值（$\\Delta_1 = \\Delta / m$，两点间插 $m-1$ 点）**：
  - **重抽样定理 3**：保持原频带 $|f| \\le \\frac{1}{2\\Delta}$ 上 $X_{\\Delta_1}(f) = X_\\Delta(f)$，在新增高频带 $\\frac{1}{2\\Delta} < |f| \\le \\frac{1}{2\\Delta_1}$ 上补零，则时域直接由 sinc 精确内插：
    $$x(n\\Delta_1) = \\sum_{k=-\\infty}^{+\\infty} x(k\\Delta) \\frac{\\sin\\!\\left[(n\\Delta_1 - k\\Delta)\\frac{\\pi}{\\Delta}\\right]}{(n\\Delta_1 - k\\Delta)\\frac{\\pi}{\\Delta}}$$`,
      widgetId: 'sampling-aliasing',
      workedExample: {
        title: '用周期延拓叠加公式证明重抽样定理 2，并检验抽取混叠边界',
        question:
          '已知离散序列 $x(n\\Delta)$ 满足原带限信号的无混叠条件，现做 $m$ 倍抽取 $\\Delta_1 = m\\Delta$（即保留 $y(k) = x(km\\Delta)$）。\n1. 从 $X_{\\Delta_1}(f) = \\sum_{n=-\\infty}^{+\\infty} X\\!\\left(f + \\frac{n}{m\\Delta}\\right)$ 出发，推导出有限和形式的重抽样定理 2；\n2. 若原连续信号最高频率 $f_N = 1.5\\text{ kHz}$，原采样率 $f_s = 8\\text{ kHz}$，最多能做几倍抽取（整数 $m$）而不发生混叠？',
        steps: [
          '第 1 问：将任意整数 $n \\in \\mathbb{Z}$ 按模 $m$ 分解为 $n = km + l$，其中 $k \\in \\mathbb{Z}$ 且余数 $l \\in \\{0, 1, \\dots, m-1\\}$。',
          '代入双层求和：$\\frac{n}{m\\Delta} = \\frac{k}{\\Delta} + \\frac{l}{m\\Delta}$，于是\n$$X_{\\Delta_1}(f) = \\sum_{l=0}^{m-1} \\sum_{k=-\\infty}^{+\\infty} X\\!\\left(f + \\frac{l}{m\\Delta} + \\frac{k}{\\Delta}\\right) = \\sum_{l=0}^{m-1} X_\\Delta\\!\\left(f + \\frac{l}{m\\Delta}\\right)$$（内层正是 $X_\\Delta$ 在频率 $f + \\frac{l}{m\\Delta}$ 处的周期延拓和！）。',
          '第 2 问：抽取后新采样率为 $f_{s1} = \\frac{f_s}{m} = \\frac{8}{m}\\text{ kHz}$。要求严格无混叠即 $f_{s1} > 2f_N = 3\\text{ kHz} \\implies \\frac{8}{m} > 3 \\implies m < \\frac{8}{3} \\approx 2.67$，故最大整数抽取倍数为 $m = 2$（此时 $f_{s1} = 4\\text{ kHz} > 3\\text{ kHz}$）。',
        ],
        takeaway: '重抽样定理 2 的核心证明技巧就是**整数带余除法 $n = km + l$**，把无穷和拆成外层 $m$ 项有限和与内层 $X_\\Delta$ 的定义！抽取前务必检查 $f_s / m > 2f_N$，否则必须先过低通抗混叠滤波器。',
      },
      memoryCards: [
        {
          name: '奈奎斯特抽样定理（严格条件与 sinc 重构）',
          formula: '$$f_s = \\frac{1}{\\Delta} > 2f_N, \\qquad x(t) = \\sum_{n=-\\infty}^{+\\infty} x(n\\Delta)\\frac{\\sin\\!\\left[(t-n\\Delta)\\frac{\\pi}{\\Delta}\\right]}{(t-n\\Delta)\\frac{\\pi}{\\Delta}}$$',
          condition: '实带限信号，最高频率 $f_N$；$\\Delta = 1/f_s$',
        },
        {
          name: '一般抽样频谱周期延拓公式（混叠根源）',
          formula: '$$X_\\Delta(f) = \\Delta \\sum_{n=-\\infty}^{+\\infty} x(n\\Delta) e^{-i2\\pi n\\Delta f} = \\sum_{m=-\\infty}^{+\\infty} X\\!\\left(f + \\frac{m}{\\Delta}\\right)$$',
          condition: '$X_\\Delta(f)$ 以 $1/\\Delta$ 为周期；主频带 $[-\\frac{1}{2\\Delta}, \\frac{1}{2\\Delta}]$',
        },
        {
          name: '减抽样重抽样定理 2（$\\Delta_1 = m\\Delta$）',
          formula: '$$X_{\\Delta_1}(f) = \\sum_{l=0}^{m-1} X_\\Delta\\!\\left(f + \\frac{l}{m\\Delta}\\right)$$',
          condition: '减抽样前若存在高于 $\\frac{1}{2m\\Delta}$ 的分量必发生混叠',
        },
      ],
      boundaryTraps: [
        '区分 **奈奎斯特频率 $f_N$**（信号本身的最高频率，又称折叠频率边界）与 **奈奎斯特率 $2f_N$**（最低临界采样率）：闭卷题常故意混用两词，答题时务必明确写出 $f_s > 2f_N$。',
        '注意重抽样定理 3（加密插值）中 sinc 内插项的偏移是 $(n\\Delta_1 - k\\Delta)$（由原样本索引 $k$ 累加），且要求原序列 $x(k\\Delta)$ 本身未发生混叠，否则插值只是忠实还原出已经混叠的假波形！',
      ],
      feynmanPrompt: '请结合公式 $X_\\Delta(f) = \\sum_{m=-\\infty}^{+\\infty} X(f + m/\\Delta)$，解释为什么时域抽样会导致频谱混叠，以及工程中“先抗混叠低通滤波、再 ADC 抽样”的必要性。',
      feynmanRubric: [
        '说明时域抽样使原频谱以 $f_s = 1/\\Delta$ 为周期进行无穷平移并叠加',
        '指出若信号存在 $|f| \\ge f_s/2$ 的成分，搬移拷贝就会落入基带 $[-f_s/2, f_s/2]$ 与原频谱重叠且无法分离',
        '说明模拟端抗混叠低通滤波先截断 $|f| \\ge f_s/2$ 分量，确保数字化后无混叠失真',
      ],
      tags: ['抽样定理', '奈奎斯特频率', '频谱混叠', '重抽样'],
    },
    {
      id: 'ch09-u3',
      title: '信号滤波与褶积（卷积）、有限 DFT 与快速傅里叶变换 FFT',
      subtitle: '频域相乘 ↔ 时域卷积、有限点正交性推导 DFT/IDFT 对，以及 Cooley–Tukey 蝶形分治降维',
      difficulty: 3,
      estimatedMinutes: 14,
      oneLiner: '滤波在频域是逐点乘法 $Y(f)=X(f)H(f)$、在时域是褶积 $y(t)=(x*h)(t)$；对有限长 $N=2^k$ 序列，Cooley–Tukey FFT 利用偶奇分解与旋转因子对称性将 DFT 复杂度从 $O(N^2)$ 降至 $O(N\\log_2 N)$。',
      intuition: '直接算 $N$ 点 DFT 像把 $N$ 个人两两握手算贡献，需要 $N^2$ 次操作；而 FFT 把序列按偶数位和奇数位拆成两半各自递归计算，再利用复平面单位根的半周反号对称性 $W_N^{l+N/2}=-W_N^l$ 像“蝴蝶翅膀”一样合并结果，瞬间把 $N=1024$ 点的百万次乘法砍成一万次！',
      formalContent: `> **不用死背！做题只抓 2 条主线**：① 算余弦/指数序列的 DFT 绝不硬求和，直接用欧拉公式凑 IDFT 的 $\\frac{1}{N}$ 系数读答案；② 推导 FFT 蝶形就靠两句话——$W_N^2=W_{N/2}$ 和 $W_N^{l+N/2}=-W_N^l$。

### 1. 信号滤波与褶积（卷积）
设观测信号为有效信号加噪声 $x(t) = s(t) + n(t)$。若有效信号频带与噪声频带可分离，则在频域乘以滤波器响应 $H(f)$（有效频段取 $1$，噪声频段取 $0$）：
$$Y(f) = X(f)\\cdot H(f) \\iff y(t) = (x * h)(t) = \\int_{-\\infty}^{+\\infty} h(\\tau)\\,x(t - \\tau)\\,d\\tau$$
因此滤波有两条完全等价的实现路径：
1. **频域滤波**：$x(t) \\xrightarrow{\\text{FT}} X(f) \\xrightarrow{\\times H(f)} Y(f) \\xrightarrow{\\text{IFT}} y(t)$；
2. **时域褶积滤波**：直接将 $x(t)$ 与滤波器冲激响应 $h(t)$ 做卷积（数字实现即 FIR 离散卷积求和）。

### 2. 有限离散傅里叶变换（DFT / IDFT）
实际计算机只能存储有限长 $N$ 点序列 $x_n = x(n\\Delta)\\;(n=0, 1, \\dots, N-1)$。利用 $X_\\Delta(f)$ 的 $1/\\Delta$ 周期性，将基带 $[-\\frac{1}{2\\Delta}, \\frac{1}{2\\Delta}]$ 等价平移到 $[0, \\frac{1}{\\Delta}]$（其中 $[-\\frac{1}{2\\Delta}, 0]$ 映射到 $[\\frac{1}{2\\Delta}, \\frac{1}{\\Delta}]$）并 $N$ 等分取频率采样点 $f_m = \\frac{m}{N\\Delta} = m d$（基频间隔 $d = \\frac{1}{N\\Delta}$）。
- **核心正交性引理（闭卷推导基石）**：对整数 $n, l$，利用等比数列求和得
  $$\\sum_{m=0}^{N-1} e^{i(n-l)m\\frac{2\\pi}{N}} = \\begin{cases} N, & n - l = kN \\;(k\\in\\mathbb{Z}) \\\\ 0, & \\text{其他} \\end{cases}$$
- **DFT 与 IDFT 公式对**（省略常数 $\\Delta$）：
  $$X_m = \\sum_{n=0}^{N-1} x_n e^{-i n m \\frac{2\\pi}{N}}, \\qquad x_n = \\frac{1}{N} \\sum_{m=0}^{N-1} X_m e^{i n m \\frac{2\\pi}{N}} \\quad (m, n = 0, 1, \\dots, N-1)$$
- **唯一性速算技巧（课件例 1）**：求 $x_n = \\cos\\!\\left(n k_0 \\frac{2\\pi}{N}\\right)$ 的 DFT，无需硬算求和，直接用欧拉公式拆成 IDFT 标准形：
  $$x_n = \\frac{1}{2} e^{i n k_0 \\frac{2\\pi}{N}} + \\frac{1}{2} e^{i n (N - k_0)\\frac{2\\pi}{N}} = \\frac{1}{N}\\left(\\frac{N}{2} e^{i n k_0 \\frac{2\\pi}{N}} + \\frac{N}{2} e^{i n (N-k_0)\\frac{2\\pi}{N}}\\right)$$
  由 IDFT 唯一性立刻读出（当 $N \\neq 2k_0$）：$X_{k_0} = X_{N - k_0} = \\frac{N}{2}$，其余 $X_m = 0$！

### 3. 快速傅里叶变换（Cooley–Tukey FFT，1965）
令 $N = 2^k$，定义主旋转因子 $W_N = e^{-i\\frac{2\\pi}{N}}$，则 $X_m = \\sum_{n=0}^{N-1} x_n W_N^{nm}$。直接计算需 $N^2$ 次复乘加（$O(N^2)$）。
- **时域抽取（DIT）按偶奇分解**：把 $x_n$ 拆为偶数项 $g_l = x_{2l}$ 与奇数项 $h_l = x_{2l+1}\\;(l=0,\\dots,\\frac{N}{2}-1)$，注意 $W_N^2 = W_{N/2}$：
  $$X_m = \\sum_{l=0}^{\\frac{N}{2}-1} g_l W_{N/2}^{lm} + W_N^m \\sum_{l=0}^{\\frac{N}{2}-1} h_l W_{N/2}^{lm} = G_m + W_N^m H_m$$
- **周期性与半周反号对称性**：$G_m, H_m$ 是 $\\frac{N}{2}$ 点 DFT，满足 $G_{m+N/2} = G_m,\\; H_{m+N/2} = H_m$，且旋转因子满足 $W_N^{l + N/2} = -W_N^l$，由此得著名的**蝶形运算（Butterfly）公式**：
  $$\\begin{cases} X_l = G_l + W_N^l H_l \\\\ X_{N/2 + l} = G_l - W_N^l H_l \\end{cases} \\qquad \\left(l = 0, 1, \\dots, \\frac{N}{2}-1\\right)$$
- **复杂度分析**：每层只需 $\\frac{N}{2}$ 次复数乘法，共递归 $\\log_2 N$ 层直到底部 1 点 DFT（自身即变换结果），总计算量从 $O(N^2)$ 骤降至 **$O(N\\log_2 N)$**！类似地，在频域按偶奇分解则得**频域抽取（DIF）FFT**。`,
      workedExample: {
        title: '手算 4 点时域抽取（DIT）FFT 蝶形运算全流程',
        question:
          '给定长度为 $N = 4$ 的离散序列 $x = (x_0, x_1, x_2, x_3) = (1, 2, 0, -1)$。利用 Cooley–Tukey 时域偶奇分解蝶形公式，分两级算出 4 点 DFT 向量 $(X_0, X_1, X_2, X_3)$。',
        steps: [
          '偶奇拆分：偶序列 $g = (x_0, x_2) = (1, 0)$，奇序列 $h = (x_1, x_3) = (2, -1)$。先分别算 2 点 DFT（注意 $W_2^0 = 1,\\; W_2^1 = -1$）：\n- $G_0 = g_0 + g_1 = 1 + 0 = 1,\\quad G_1 = g_0 - g_1 = 1 - 0 = 1$；\n- $H_0 = h_0 + h_1 = 2 + (-1) = 1,\\quad H_1 = h_0 - h_1 = 2 - (-1) = 3$。',
          '计算 4 点旋转因子：$W_4^0 = e^0 = 1$，$W_4^1 = e^{-i\\frac{\\pi}{2}} = -i$。',
          '套用蝶形合并公式 $X_l = G_l + W_4^l H_l,\\; X_{2+l} = G_l - W_4^l H_l$（$l=0,1$）：\n- $l=0$：$X_0 = 1 + 1\\cdot 1 = 2$，$X_2 = 1 - 1\\cdot 1 = 0$；\n- $l=1$：$X_1 = 1 + (-i)\\cdot 3 = 1 - 3i$，$X_3 = 1 - (-i)\\cdot 3 = 1 + 3i$（恰好满足实序列共轭对称 $X_3 = \\overline{X_1}$！）。',
        ],
        takeaway: '考场手算 4 点或 8 点 FFT 时，**务必检验实输入序列的共轭对称性 $X_{N-m} = \\overline{X_m}$ 且 $X_0 = \\sum x_n$**，3 秒即可自检算对没有！',
      },
      memoryCards: [
        {
          name: 'DFT / IDFT 变换对与正交性',
          formula: '$$X_m = \\sum_{n=0}^{N-1} x_n W_N^{nm}, \\qquad x_n = \\frac{1}{N}\\sum_{m=0}^{N-1} X_m W_N^{-nm}, \\quad W_N = e^{-i\\frac{2\\pi}{N}}$$',
          condition: '正交求和 $\\sum_{m=0}^{N-1} e^{i(n-l)m\\frac{2\\pi}{N}} = N\\delta_{n-l \\bmod N}$',
        },
        {
          name: 'Cooley–Tukey DIT-FFT 蝶形公式',
          formula: '$$X_l = G_l + W_N^l H_l, \\qquad X_{N/2 + l} = G_l - W_N^l H_l \\quad (0 \\le l < N/2)$$',
          condition: '依赖 $W_N^{l+N/2} = -W_N^l$ 与 $G_l, H_l$ 的 $N/2$ 周期性',
        },
        {
          name: 'FFT 加速比与频率分辨率',
          formula: '计算量 $O(N^2) \\to O(N\\log_2 N)$，频率间隔 $d = \\frac{1}{N\\Delta} = \\frac{f_s}{N}$',
          condition: '提高频率分辨率需增大总观测时长 $T = N\\Delta$',
        },
      ],
      boundaryTraps: [
        '在 $N$ 点 DFT 索引 $m \\in [0, N-1]$ 中，真正的负频率 $[-\\frac{1}{2\\Delta}, 0)$ 存放在后半段 $m \\in (N/2, N-1]$ 里（由 $1/\\Delta$ 周期性搬移过去），切勿误认为 $m=N-1$ 是最高正频率！',
        '利用唯一性速算 $x_n = \\cos(n k_0 \\frac{2\\pi}{N})$ 的 DFT 时，注意特例 $N = 2k_0$（即 $x_n = (-1)^n$）：此时 $k_0$ 与 $N-k_0$ 重合为同一个索引 $N/2$，系数合二为一得 $X_{N/2} = N$ 而非 $N/2$！',
      ],
      feynmanPrompt: '请说明 Cooley–Tukey FFT（时域抽取）如何把 $N=2^k$ 点 DFT 的 $O(N^2)$ 计算量降为 $O(N\\log_2 N)$？哪两条旋转因子的数学性质让它能省掉一半重复计算？',
      feynmanRubric: [
        '说明将序列按偶奇索引拆分为两个 $N/2$ 点子序列，递归求解 $G_l$ 与 $H_l$',
        '指出两条关键性质：$G_m, H_m$ 以 $N/2$ 为周期（$W_N^2 = W_{N/2}$），以及半周反号对称性 $W_N^{l+N/2} = -W_N^l$',
        '说明每级复用 $W_N^l H_l$ 做一次加和一次减（蝶形运算），共 $\\log_2 N$ 级，总复杂度 $O(N\\log_2 N)$',
      ],
      tags: ['卷积滤波', 'DFT', 'FFT', '蝶形运算'],
    },
  ],
  exercises: [
    {
      id: 'ch09-ex1',
      chapterId: 'ch09',
      unitId: 'ch09-u1',
      type: 'multi',
      difficulty: 2,
      title: '离散信号周期性判别（课件例 4 变式）',
      prompt: '以下哪些离散时间信号 $x(n)\\;(n\\in\\mathbb{Z})$ 是周期信号？（多选）',
      options: [
        { id: 'A', text: '$x_1(n) = 3\\sin\\!\\left(\\frac{5\\pi}{11}n - \\frac{\\pi}{7}\\right)$' },
        { id: 'B', text: '$x_2(n) = 2\\cos\\!\\left(\\frac{n}{7} - \\frac{\\pi}{3}\\right)$' },
        { id: 'C', text: '$x_3(n) = e^{i\\left(\\frac{2\\pi}{9}n - \\frac{\\pi}{3}\\right)}$' },
        { id: 'D', text: '$x_4(n) = \\cos(3n) + \\sin(5n)$' },
      ],
      correctOptionIds: ['A', 'C'],
      referenceAnswer:
        '选 **A、C**。\n- **A**：$\\frac{5\\pi N}{11} = 2k\\pi \\implies N = \\frac{22k}{5}$，取 $k=5$ 得最小正周期 $N=22$；\n- **B**：$\\frac{N}{7} = 2k\\pi \\implies N = 14k\\pi$ 无非零整数解，非周期；\n- **C**：$\\frac{2\\pi N}{9} = 2k\\pi \\implies N = 9$，周期信号；\n- **D**：角频率 $3$ 和 $5$ 均不是 $\\pi$ 的有理倍，故非周期。',
      rubricPoints: [
        '记住离散周期判别充要条件：$\\omega_0 / (2\\pi)$ 为有理数',
        '正确识别 A（$N=22$）和 C（$N=9$）为周期序列，B、D 为非周期序列',
      ],
      hint: '检查 $\\omega_0 N = 2k\\pi$ 能否解出正整数 $N$：若 $\\omega_0$ 中不含 $\\pi$，必然无整数解！',
      tags: ['离散信号', '周期判别'],
    },
    {
      id: 'ch09-ex2',
      chapterId: 'ch09',
      unitId: 'ch09-u1',
      type: 'choice',
      difficulty: 2,
      title: '正弦波抽样定理的临界与混叠判定',
      prompt: '对实正弦波 $s(t) = A\\sin(2\\pi f t + \\varphi)\\;(f = 50\\text{ Hz})$ 以均匀时间间隔 $\\Delta$ 抽样。以下哪种说法完全正确？',
      options: [
        { id: 'A', text: '只要 $\\Delta \\le 0.01\\text{ s}$，就总能由采样值唯一确定 $(A, f, \\varphi)$' },
        { id: 'B', text: '必须严格满足 $\\Delta < 0.01\\text{ s}$，才能对任意振幅和初相唯一确定该正弦波' },
        { id: 'C', text: '若 $\\Delta = 0.01\\text{ s}$ 且初相 $\\varphi = \\frac{\\pi}{2}$，仍能唯一确定振幅 $A$ 与初相 $\\varphi$' },
        { id: 'D', text: '只要采样点数超过 1000 个，即使 $\\Delta = 0.015\\text{ s}$ 也能消除混叠唯一确定 $f$' },
      ],
      correctOptionIds: ['B'],
      referenceAnswer:
        '选 **B**。正弦波抽样定理要求**严格不等式** $\\Delta < \\frac{1}{2f} = \\frac{1}{100} = 0.01\\text{ s}$。\n- 当 $\\Delta = 0.01\\text{ s}$ 时，$s(n\\Delta) = (-1)^n A\\sin\\varphi$：即使 $\\varphi=\\pi/2$ 得到交替的 $\\pm A$，也可以由 $(A_1, \\varphi_1) = (2A, \\pi/6)$ 产生一模一样的样点，故 A、C 均错；\n- 当 $\\Delta = 0.015\\text{ s} > 0.01\\text{ s}$ 时存在频率混叠的低频正弦波在所有无限个样点上都完全重合，采样再久也无法区分，故 D 错。',
      rubricPoints: ['强调严格不等式 $\\Delta < \\frac{1}{2f}$', '理解临界抽样下 $A\\sin\\varphi$ 不唯一性'],
      hint: '把 $\\Delta = \\frac{1}{2f}$ 代入 $A\\sin(2\\pi f n\\Delta + \\varphi)$，看看能否区分 $(A, \\pi/2)$ 和 $(2A, \\pi/6)$！',
      tags: ['正弦波抽样定理', '混叠'],
    },
    {
      id: 'ch09-ex3',
      chapterId: 'ch09',
      unitId: 'ch09-u2',
      type: 'calculation',
      difficulty: 2,
      title: '【闭卷高频】带限信号抽样、频谱混叠折返与抽取重抽样',
      prompt:
        '设连续实信号 $x(t) = 2\\cos(2\\pi\\cdot 300t) + \\sin(2\\pi\\cdot 700t + \\frac{\\pi}{4})$。\n1. 求该信号的奈奎斯特频率 $f_N$ 与无失真抽样的最大允许抽样间隔 $\\Delta_{\\max}$；\n2. 若改用采样频率 $f_s = 1000\\text{ Hz}$ 抽样并经理想低通滤波器（截止频率 $500\\text{ Hz}$）恢复，写出恢复信号 $\\hat{x}(t)$ 的显式表达式；\n3. 若原采样率 $f_s = 4000\\text{ Hz}$，在不添加滤波器的前提下直接做 $m$ 倍减抽样（$\\Delta_1 = m\\Delta$），求不发生混叠的最大正整数 $m$。',
      referenceAnswer:
        '1. 信号含 $300\\text{ Hz}$ 与 $700\\text{ Hz}$ 两个分量，故奈奎斯特频率 $f_N = 700\\text{ Hz}$。无失真要求 $\\Delta < \\frac{1}{2f_N} = \\frac{1}{1400}\\text{ s}$（即 $f_s > 1400\\text{ Hz}$）。\n2. $f_s = 1000\\text{ Hz}$ 时基带为 $[-500, 500]\\text{ Hz}$：\n   - $300\\text{ Hz}$ 分量落在基带内，保持 $2\\cos(2\\pi\\cdot 300t)$ 不变；\n   - $700\\text{ Hz}$ 分量超界，取 $m=1$ 得 $700 - 1000 = -300 < 0$，折返频率 $f_1 = 1000 - 700 = 300\\text{ Hz}$，正弦波初相翻转为 $\\varphi_1 = \\pi - \\frac{\\pi}{4} = \\frac{3\\pi}{4}$！\n   故恢复信号为：$$\\hat{x}(t) = 2\\cos(600\\pi t) + \\sin\\!\\left(600\\pi t + \\frac{3\\pi}{4}\\right)$$\n3. 减抽样后新采样率 $f_{s1} = \\frac{4000}{m} > 2f_N = 1400 \\implies m < \\frac{4000}{1400} \\approx 2.86$，最大整数 $m = 2$。',
      rubricPoints: [
        '正确求出 $f_N = 700\\text{ Hz}$ 及严格条件 $\\Delta < 1/1400\\text{ s}$',
        '正确算出 $700\\text{ Hz}$ 折返到 $300\\text{ Hz}$ 且正弦相位翻转为 $\\frac{3\\pi}{4}$',
        '由 $4000/m > 1400$ 得出最大整数 $m=2$',
      ],
      hint: '第 2 问别忘检查正弦波负折返时的相位翻转公式 $\\varphi_1 = \\pi - \\varphi$！',
      tags: ['抽样定理', '频谱混叠', '重抽样'],
    },
    {
      id: 'ch09-ex4',
      chapterId: 'ch09',
      unitId: 'ch09-u3',
      type: 'calculation',
      difficulty: 2,
      title: '【闭卷必会】用唯一性速算余弦序列的 $N$ 点 DFT 与基频分辨率',
      prompt:
        '已知有限离散序列长度 $N = 8$，抽样间隔 $\\Delta = 0.01\\text{ s}$，序列定义为：\n$$x_n = 1 + 4\\cos\\!\\left(\\frac{\\pi}{2}n\\right) + 2(-1)^n, \\quad n = 0, 1, \\dots, 7$$\n1. 求该 DFT 的基频分辨率 $d = \\frac{1}{N\\Delta}$（Hz）；\n2. 利用 IDFT 唯一性（不硬算 8 项求和），直接写出全部 8 个 DFT 系数 $X_0, X_1, \\dots, X_7$。',
      referenceAnswer:
        '1. 基频分辨率 $d = \\frac{1}{N\\Delta} = \\frac{1}{8 \\times 0.01} = 12.5\\text{ Hz}$。\n2. 将各项写成 $e^{i n m \\frac{2\\pi}{8}} = e^{i n m \\frac{\\pi}{4}}$ 的线性组合：\n   - $1 = 1\\cdot e^{i n\\cdot 0\\cdot\\frac{\\pi}{4}} = \\frac{1}{8}\\cdot 8 e^{i n\\cdot 0\\cdot\\frac{\\pi}{4}}$；\n   - $4\\cos\\!\\left(\\frac{\\pi}{2}n\\right) = 4\\cos\\!\\left(n\\cdot 2\\cdot\\frac{2\\pi}{8}\\right) = 2 e^{i n\\cdot 2\\cdot\\frac{2\\pi}{8}} + 2 e^{i n\\cdot 6\\cdot\\frac{2\\pi}{8}} = \\frac{1}{8}\\left(16 e^{i n\\cdot 2\\cdot\\frac{2\\pi}{8}} + 16 e^{i n\\cdot 6\\cdot\\frac{2\\pi}{8}}\\right)$；\n   - $2(-1)^n = 2 e^{i n\\cdot 4\\cdot\\frac{2\\pi}{8}} = \\frac{1}{8}\\cdot 16 e^{i n\\cdot 4\\cdot\\frac{2\\pi}{8}}$。\n   对照 $x_n = \\frac{1}{8}\\sum_{m=0}^7 X_m e^{i n m\\frac{2\\pi}{8}}$ 唯一性直接读出：\n   $$X_0 = 8,\\quad X_2 = 16,\\quad X_4 = 16,\\quad X_6 = 16,\\quad X_1 = X_3 = X_5 = X_7 = 0$$',
      rubricPoints: [
        '正确计算基频 $d = 12.5\\text{ Hz}$',
        '用欧拉公式改写各项并与 IDFT 的 $1/N$ 系数对齐',
        '准确得出 $X_0=8,\\; X_2=X_4=X_6=16$，其余为 0（注意 $m=4$ 为重根不是 8）',
      ],
      hint: '把系数先乘以 $N=8$ 再除以 $8$，对照 $x_n = \\frac{1}{8}\\sum X_m e^{inm\\frac{2\\pi}{8}}$ 直接读出每个 $X_m$！',
      tags: ['DFT', '正交性'],
    },
    {
      id: 'ch09-ex5',
      chapterId: 'ch09',
      unitId: 'ch09-u3',
      type: 'proof',
      difficulty: 3,
      title: '【闭卷推导】Cooley–Tukey DIT-FFT 蝶形递推公式推导与复杂度分析',
      prompt:
        '设 $N = 2^k$，旋转因子 $W_N = e^{-i\\frac{2\\pi}{N}}$，序列 $x_0, \\dots, x_{N-1}$ 的 DFT 为 $X_m = \\sum_{n=0}^{N-1} x_n W_N^{nm}$。\n1. 将求和拆分为偶数项 $g_l = x_{2l}$ 与奇数项 $h_l = x_{2l+1}$，完整推导蝶形公式 $X_l = G_l + W_N^l H_l$ 与 $X_{N/2 + l} = G_l - W_N^l H_l$（$0 \\le l \\le N/2 - 1$）；\n2. 写出递归乘法次数的递推关系 $M(N)$，并证明总复杂度由 $O(N^2)$ 降至 $O(N\\log_2 N)$。',
      referenceAnswer:
        '1. **蝶形公式推导**：按偶奇下标拆分 $n=2l$ 与 $n=2l+1$（$l=0,\\dots,N/2-1$）：\n$$X_m = \\sum_{l=0}^{\\frac{N}{2}-1} x_{2l} W_N^{2lm} + \\sum_{l=0}^{\\frac{N}{2}-1} x_{2l+1} W_N^{(2l+1)m}$$\n由 $W_N^2 = e^{-i\\frac{4\\pi}{N}} = e^{-i\\frac{2\\pi}{N/2}} = W_{N/2}$，记 $G_m = \\sum_{l=0}^{N/2-1} g_l W_{N/2}^{lm}$、$H_m = \\sum_{l=0}^{N/2-1} h_l W_{N/2}^{lm}$，得 $X_m = G_m + W_N^m H_m$。\n当 $m = l \\in [0, N/2-1]$ 时得 $X_l = G_l + W_N^l H_l$；当 $m = N/2 + l$ 时，因 $G_m, H_m$ 以 $N/2$ 为周期（$W_{N/2}^{l(m+N/2)} = W_{N/2}^{lm}$）且 $W_N^{N/2 + l} = e^{-i\\pi} W_N^l = -W_N^l$，故\n$$X_{N/2 + l} = G_l - W_N^l H_l$$\n2. **复杂度证明**：计算 $N$ 点 DFT 只需算两个 $N/2$ 点 DFT，外加 $N/2$ 次复数乘法 $W_N^l H_l$，故满足递推式 $M(N) = 2M(N/2) + \\frac{N}{2}$，且 $M(1) = 0$。逐层展开 $k = \\log_2 N$ 次得 $M(N) = \\frac{N}{2}\\log_2 N = O(N\\log_2 N)$，远优于直接计算的 $O(N^2)$。',
      rubricPoints: [
        '正确按 $n=2l$ 和 $n=2l+1$ 拆分并使用 $W_N^2 = W_{N/2}$',
        '明确指出 $G_m, H_m$ 的 $N/2$ 周期性与 $W_N^{N/2+l} = -W_N^l$',
        '建立递推式 $M(N) = 2M(N/2) + N/2$ 并解得 $O(N\\log_2 N)$',
      ],
      hint: '关键两步：$W_N^2 = W_{N/2}$ 化成两个半长 DFT，再用 $W_N^{N/2} = e^{-i\\pi} = -1$ 合并后半段！',
      tags: ['FFT', '蝶形运算', 'DFT'],
    },
    {
      id: 'ch09-ex6',
      chapterId: 'ch09',
      unitId: 'ch09-u2',
      type: 'choice',
      difficulty: 1,
      title: '【概念速测】频谱混叠折返频率直觉判断',
      prompt: '某连续实正弦信号频率为 $f = 7\\text{ Hz}$，若采用采样率 $f_s = 10\\text{ Hz}$ 对其均匀抽样并送入截止频率为 $5\\text{ Hz}$ 的理想低通滤波器重构，重构出来的低频正弦波频率是多少？',
      options: [
        { id: 'A', text: '$7\\text{ Hz}$（只要大于 $f$ 就能无失真恢复）' },
        { id: 'B', text: '$3\\text{ Hz}$（发生混叠，关于折叠边界 $5\\text{ Hz}$ 对称折返）' },
        { id: 'C', text: '$2\\text{ Hz}$（按 $f_s - f - 1$ 折返）' },
        { id: 'D', text: '$5\\text{ Hz}$（被低通滤波器截断到截止频率处）' },
      ],
      correctOptionIds: ['B'],
      referenceAnswer:
        '选 **B**。采样率 $f_s = 10\\text{ Hz}$ 的无混叠基带是 $[-5, 5]\\text{ Hz}$。由周期延拓叠加公式 $X_\\Delta(f) = \\sum_m X(f + m f_s)$，原频谱在 $+7\\text{ Hz}$ 与 $-7\\text{ Hz}$ 的脉冲向左/右搬移 $f_s = 10\\text{ Hz}$ 后分别落到 $-3\\text{ Hz}$ 与 $+3\\text{ Hz}$，因此理想低通重构出的是 **$3\\text{ Hz}$ 的假低频波**！（注意 $f_s > f$ 远远不够，必须严格满足 $f_s > 2f = 14\\text{ Hz}$。）',
      rubricPoints: [
        '识别基带边界为 $\\pm f_s/2 = \\pm 5\\text{ Hz}$',
        '用 $|f - m f_s| = |7 - 10| = 3\\text{ Hz}$ 算出折返频率',
      ],
      hint: '把 $7\\text{ Hz}$ 减去采样率 $f_s = 10\\text{ Hz}$ 取绝对值，看看它折返落进了 $[-5, 5]\\text{ Hz}$ 的哪里！',
      tags: ['抽样定理', '频谱混叠'],
    },
    {
      id: 'ch09-ex7',
      chapterId: 'ch09',
      unitId: 'ch09-u3',
      type: 'choice',
      difficulty: 1,
      title: '【概念速测】DFT 频率分辨率与 FFT 加速本质',
      prompt: '关于有限长 $N=2^k$ 序列的 DFT 与 Cooley–Tukey FFT，下列理解最准确的是：',
      options: [
        { id: 'A', text: 'FFT 是 DFT 的近似加速算法，运算更快但结果与 DFT 存在微小误差' },
        { id: 'B', text: '提高 DFT 频率分辨率（减小基频间隔 $d = \\frac{1}{N\\Delta}$）的本质是增大总观测时长 $T = N\\Delta$' },
        { id: 'C', text: '在 $N$ 点 DFT 索引 $m = 0, 1, \\dots, N-1$ 中，$m = N-1$ 对应信号里的最高正频率' },
        { id: 'D', text: 'FFT 把乘法量从 $O(N^2)$ 降到 $O(N)$，只靠省去了零元素乘法' },
      ],
      correctOptionIds: ['B'],
      referenceAnswer:
        '选 **B**。基频间隔 $d = \\frac{1}{N\\Delta} = \\frac{1}{T}$，因此想把两个靠得很近的频率分辨开，必须拉长总采样时间 $T$。\n- **A 错**：FFT 与 DFT 在数学上**完全精确等价**，毫无近似误差；\n- **C 错**：后半段索引 $m \\in (N/2, N-1]$ 存放的是搬移过来的**负频率**，$m = N-1$ 实际对应的是接近 $0$ 的负基频 $-d$；\n- **D 错**：FFT 复杂度是 $O(N\\log_2 N)$ 而非 $O(N)$，靠的是偶奇分治与旋转因子对称性 $W_N^{l+N/2}=-W_N^l$。',
      rubricPoints: [
        '明确 FFT 是精确等价算法，复杂度 $O(N\\log_2 N)$',
        '掌握频率分辨率 $d = 1/(N\\Delta) = 1/T$',
      ],
      hint: '检查 $d = \\frac{1}{N\\Delta}$ 的分母 $N\\Delta$ 物理上代表什么量？',
      tags: ['DFT', 'FFT'],
    },
  ],
};
