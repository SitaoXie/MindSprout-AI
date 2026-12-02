import type { Chapter } from '../../types/learning';

export const ch02: Chapter = {
  id: 'ch02',
  order: 2,
  moduleId: 'foundations',
  moduleTitle: '模块一 · 信息度量与极限',
  code: 'CH 02',
  title: '信息度量、散度与核心不等式',
  subtitle: '马尔可夫链、香农熵与链式法则、KL散度、Fano不等式及最大熵分布',
  prerequisites: ['ch01'],
  slides: [
    {
      label: 'Lect.02a 独立性、马尔可夫链与熵',
      pdfPath: '/assets/aistudio/Lect.02a-Information-Measures_52dde268.pdf',
      pageHint: '43页 · I-diagram 与链式法则',
    },
    {
      label: 'Lect.02b 信息散度与基本不等式',
      pdfPath: '/assets/aistudio/Lect.02b-Information-Measures_bd59c70b.pdf',
      pageHint: '32页 · Log-Sum / DPI / Fano',
    },
    {
      label: 'Lect.02c 最大熵分布',
      pdfPath: '/assets/aistudio/Lect.02c-Information-Measures_0cc8b9c7.pdf',
      pageHint: '12页 · 指数族 / 几何 / 高斯',
    },
  ],
  units: [
    {
      id: 'ch02-u1',
      title: '独立性、马尔可夫链与香农信息度量',
      subtitle: '熵、条件熵、互信息、信息图（I-diagram）与四大链式法则',
      difficulty: 2,
      estimatedMinutes: 14,
      oneLiner: '所有香农信息量都可用维恩图（I-diagram）记忆，多变量展开全靠链式法则，而条件独立正是马尔可夫链的等价刻画。',
      intuition: '把熵 $H(X)$ 看成“需要问多少个是非题才能猜出 $X$”。知道 $Y$ 以后平均还需问 $H(X|Y)$ 个问题，少问的那部分 $H(X)-H(X|Y)$ 就是 $Y$ 告诉你的互信息 $I(X;Y)$。',
      formalContent: `### 1. 马尔可夫链核心性质（Lect.02a）
- **条件独立刻画（Prop 2.5）**：$X \\perp Z \\mid Y \\iff p(x,y,z) = a(x,y)b(y,z)$（对所有 $p(y)>0$）。
- **对称性（Prop 2.7）**：$X \\to Y \\to Z \\iff Z \\to Y \\to X$。
- **交集性质（Prop 2.12，高危考点）**：若联合分布**严格正**（$p(x,y,z,w)>0$），则 $X\\perp Y\\mid (Z,W)$ 且 $X\\perp Z\\mid (Y,W) \\implies X\\perp (Y,Z)\\mid W$。

### 2. 香农四大信息度量
- **信息熵**：$H(X) = -\\sum_{x\\in\\mathcal{S}_X} p(x)\\log p(x)$，二元熵 $h_b(\\gamma) = -\\gamma\\log_2\\gamma - (1-\\gamma)\\log_2(1-\\gamma)$。
- **联合熵与条件熵**：
  $$H(X,Y) = H(X) + H(Y|X) = H(Y) + H(X|Y)$$
- **互信息与条件互信息**：
  $$I(X;Y) = \\mathbb{E}\\left[\\log\\frac{p(X,Y)}{p(X)p(Y)}\\right] = H(X)-H(X|Y) = H(X)+H(Y)-H(X,Y)$$
  $$I(X;Y|Z) = H(X|Z) - H(X|Y,Z)$$

### 3. 四大链式法则（必须肌肉记忆）
$$H(X_1,\\dots,X_n) = \\sum_{i=1}^n H(X_i \\mid X_1,\\dots,X_{i-1})$$
$$I(X_1,\\dots,X_n; Y) = \\sum_{i=1}^n I(X_i; Y \\mid X_1,\\dots,X_{i-1})$$`,
      boundaryTraps: [
        '【巨坑1】两两独立（Pairwise Independent）不等于相互独立！反例：$X_1,X_2\\sim\\text{Bern}(0.5)$ 独立，$X_3 = X_1 \\oplus X_2$，三者两两独立但联合完全相关。',
        '【巨坑2】条件作用一定降低熵（$H(Y|X)\\le H(Y)$），但**条件互信息可以大于无条件互信息**！反例同上 XOR：$I(X_1;X_2)=0$，但 $I(X_1;X_2|X_3)=1\\text{ bit} > 0$。',
        '【巨坑3】马尔可夫交集性质（Prop 2.12）必须要求联合分布**严格正**；若存在零概率（如 $Y=Z=X$），结论立刻失效。',
      ],
      feynmanPrompt: '为什么说“知道额外信息 $Z$ 绝不会增加不确定性（$H(X|Z)\\le H(X)$），却可能让原本毫无关系的 $X$ 和 $Y$ 突然变得强相关（$I(X;Y|Z) > I(X;Y)$）”？请举一个直观反例。',
      feynmanRubric: [
        '给出有效反例（如二元异或 $Z = X \\oplus Y$，或“两枚硬币求和/门铃同时响”的解释消除效应）',
        '正确说明原本 $I(X;Y)=0$，在给定 $Z$ 后知道 $X$ 即可推知 $Y$，故 $I(X;Y|Z)>I(X;Y)$',
      ],
      widgetId: 'entropy-bsc',
      tags: ['信息熵', '互信息', '马尔可夫链', '链式法则'],
    },
    {
      id: 'ch02-u2',
      title: 'KL散度、基本不等式与 Fano 不等式',
      subtitle: '一切信息论不等式的总源头：$\\ln a \\le a-1$ 与数据处理不等式',
      difficulty: 3,
      estimatedMinutes: 16,
      oneLiner: '信息论几乎所有不等式都源自一条初等不等式 $\\ln a \\le a-1$，经 KL 散度非负一路推导出数据处理不等式与 Fano 误码下界。',
      intuition: 'KL 散度 $D(p\\|q)$ 衡量“拿错误分布 $q$ 去编码真实分布 $p$ 时多花的平均比特数”，所以必然 $\\ge 0$；数据处理不等式说“对数据做任何后处理（哪怕神经网络再深）都不可能凭空创造原信号里没有的信息”。',
      formalContent: `### 1. KL 散度与不等式推导链
$$D(p\\|q) = \\sum_{x\\in\\mathcal{S}_p} p(x)\\log\\frac{p(x)}{q(x)} \\ge 0 \\quad (\\text{要求 } \\mathcal{S}_p \\subseteq \\mathcal{S}_q)$$
**一步秒证**：利用基本不等式 $\\ln a \\le a - 1$（等号当且仅当 $a=1$），令 $a=q(x)/p(x)$：
$$-D(p\\|q) = \\sum p(x)\\ln\\frac{q(x)}{p(x)} \\le \\sum p(x)\\left(\\frac{q(x)}{p(x)}-1\\right) = \\sum q(x) - 1 \\le 0$$

- **Log-Sum 不等式（Thm 2.32）**：对非负实数 $a_i, b_i$，
  $$\\sum_{i=1}^n a_i\\log\\frac{a_i}{b_i} \\ge \\left(\\sum a_i\\right)\\log\\frac{\\sum a_i}{\\sum b_i}$$
- **全部香农度量非负**：$I(X;Y|Z) = \\sum p(z) D(p_{XY|z}\\|p_{X|z}p_{Y|z}) \\ge 0$。
- **均匀分布熵上界（Thm 2.43）**：$H(X) \\le \\log|\\mathcal{X}|$。
- **数据处理不等式 DPI（Thm 2.42）**：若 $U\\to X\\to Y\\to V$ 构成马尔可夫链，则
  $$I(U;V) \\le I(X;Y)$$

### 2. Fano 不等式（信道编码逆定理的核心武器，Thm 2.47）
设用 $\\hat{X}$ 估计取值于 $\\mathcal{X}$ 的 $X$，错误概率 $P_e = \\Pr\\{X\\neq \\hat{X}\\}$，则：
$$H(X|\\hat{X}) \\le h_b(P_e) + P_e\\log(|\\mathcal{X}|-1) < 1 + P_e\\log|\\mathcal{X}|$$
**直觉意义**：如果条件不确定性 $H(X|\\hat{X})$ 很大，估计错误概率 $P_e$ 就不可能小。`,
      boundaryTraps: [
        'KL 散度**不是距离**：既不满足对称性（$D(p\\|q)\\neq D(q\\|p)$），也不满足三角不等式。',
        '若存在某个 $x$ 使 $p(x)>0$ 但 $q(x)=0$，则 $D(p\\|q)=+\\infty$。',
        '可数无限字母表上，分布可能具有**无穷大熵**（Lect.02b Ex 2.46），不能无脑套用有限字母表上的连续性结论。',
      ],
      feynmanPrompt: '请串联解释：为什么 $\\ln a \\le a-1$ 能推出 $D(p\\|q)\\ge 0$，又如何由 $D(p\\|q)\\ge 0$ 一步推出 $H(X)\\le \\log|\\mathcal{X}|$ 以及 $H(Y|X)\\le H(Y)$？',
      feynmanRubric: [
        '写出 $\\ln(q/p) \\le q/p - 1$ 并在 $p$ 上求期望得 $D(p\\|q)\\ge 0$',
        '令 $q$ 为均匀分布 $u(x)=1/|\\mathcal{X}|$，展开 $D(p\\|u)=\\log|\\mathcal{X}|-H(X)\\ge 0$',
        '利用 $I(X;Y)=D(p_{XY}\\|p_X p_Y)\\ge 0$ 推出 $H(Y)-H(Y|X)\\ge 0$',
      ],
      tags: ['KL散度', 'Log-Sum不等式', '数据处理不等式', 'Fano不等式'],
    },
    {
      id: 'ch02-u3',
      title: '最大熵原理与三大经典最大熵分布',
      subtitle: '用 KL 散度一行证明指数族最优性（无需繁琐变分法）',
      difficulty: 2,
      estimatedMinutes: 10,
      oneLiner: '在给定矩约束下“最不作多余假设”的分布就是最大熵分布，它必然是指数族形式，且证明只需一行 $H(p^*)-H(p)=D(p\\|p^*)\\ge 0$。',
      intuition: '不知道真相时，最诚实的做法是在已知约束（比如均值、方差）范围内把概率尽量摊匀——无约束时是均匀分布，已知正整数均值时是几何分布，已知实数域均值方差时正是无处不在的高斯分布！',
      formalContent: `### 最大熵定理（Lect.02c Thm 2.50）
在支撑集 $\\mathcal{S}$ 上满足约束 $\\sum_{x\\in\\mathcal{S}} p(x)r_i(x) = a_i\\,(i=1,\\dots,m)$ 的所有分布中，若存在指数族分布：
$$p^*(x) = \\exp\\!\\left(-\\lambda_0 - \\sum_{i=1}^m \\lambda_i r_i(x)\\right)$$
满足全部约束，则 $p^*$ 唯一最大化信息熵 $H(p)$。

**极简证明（核心杀招）**：对任意满足同约束的 $p$，因 $\\sum p(x)\\ln p^*(x) = \\sum p^*(x)\\ln p^*(x) = -H(p^*)$，直接得：
$$H(p^*) - H(p) = \\sum_{x} p(x)\\ln\\frac{p(x)}{p^*(x)} = D(p\\|p^*) \\ge 0$$

### 三大高频最大熵分布对照表
| 支撑集 $\\mathcal{S}$ | 已知约束 | 最大熵分布 $p^*(x)$ |
| :--- | :--- | :--- |
| 有限集 $\\{1,\\dots,n\\}$ | 无额外约束 | 均匀分布 $p^*(x) = 1/n$ |
| 非负整数 $\\{0,1,2,\\dots\\}$ | 固定均值 $\\mathbb{E}[X]=\\mu$ | 几何分布 $p^*(x) = \\frac{1}{1+\\mu}\\left(\\frac{\\mu}{1+\\mu}\\right)^x$ |
| 全体实数 $\\mathbb{R}$ | 固定均值 $0$、方差 $\\sigma^2$ | 高斯分布 $\\mathcal{N}(0,\\sigma^2)$（微分熵 $\\frac{1}{2}\\ln(2\\pi e\\sigma^2)$） |`,
      boundaryTraps: [
        '不要忘记检查支撑集：固定均值在 $[0,\\infty)$ 上是指数分布，在 $\\{0,1,2,\\dots\\}$ 上是几何分布；如果去掉方差约束，实数域上不存在最大熵分布（熵可趋于 $+\\infty$）。',
      ],
      feynmanPrompt: '为什么说在仅知道均值和方差时假设噪声服从高斯分布，在信息论意义上“最保守、最不武断”？请简述用 KL 散度证明最大熵的核心技巧。',
      feynmanRubric: [
        '指出固定二阶矩下高斯分布微分熵最大，意味着除了均值和方差外未引入任何额外先验信息',
        '说明将 $\\ln p^*(x)$ 写成约束函数线性组合，从而 $\\mathbb{E}_p[-\\ln p^*] = \\mathbb{E}_{p^*}[-\\ln p^*] = H(p^*)$，把熵差转化为 $D(p\\|p^*)\\ge 0$',
      ],
      tags: ['最大熵原理', '高斯分布', 'KL散度'],
    },
  ],
  exercises: [
    {
      id: 'ch02-ex1',
      chapterId: 'ch02',
      unitId: 'ch02-u1',
      type: 'choice',
      difficulty: 2,
      title: '条件互信息与条件熵的陷阱判断',
      prompt: '设 $X, Y, Z$ 为任意三个离散随机变量，下列不等式**不一定成立**的是：',
      options: [
        { id: 'A', text: '$H(X|Y,Z) \\le H(X|Y)$' },
        { id: 'B', text: '$I(X;Y|Z) \\ge 0$' },
        { id: 'C', text: '$I(X;Y|Z) \\le I(X;Y)$' },
        { id: 'D', text: '$H(X,Y,Z) \\le H(X)+H(Y)+H(Z)$' },
      ],
      correctOptionIds: ['C'],
      referenceAnswer:
        '选 **C**。条件作用减少熵（A 成立），互信息非负（B 成立），独立界成立（D 成立），但 $I(X;Y|Z)$ 可以大于 $I(X;Y)$（如 $X,Y$ 独立等概二元随机变量，$Z=X\\oplus Y$，此时 $I(X;Y)=0$ 而 $I(X;Y|Z)=1$）。',
      rubricPoints: ['识别条件互信息可增大的经典反例', '区分条件熵单调性与条件互信息非单调性'],
      hint: '试一试 $Z = X \\oplus Y$（异或门）的例子！',
      tags: ['互信息', '条件熵', '基本不等式'],
    },
    {
      id: 'ch02-ex2',
      chapterId: 'ch02',
      unitId: 'ch02-u2',
      type: 'proof',
      difficulty: 3,
      title: '利用数据处理不等式与 Fano 不等式分析估计极限',
      prompt:
        '设马尔可夫链 $X \\to Y \\to \\hat{X}$，其中 $X$ 在大小为 $M$ 的字母表上均匀分布，译码错误概率为 $P_e = \\Pr\\{X \\neq \\hat{X}\\}$。\n请推导 $P_e$ 关于 $I(X;Y)$ 与 $M$ 的下界不等式，并说明当 $I(X;Y) < \\log_2 M$ 时为何无法实现无差错恢复。',
      referenceAnswer:
        '1. 由马尔可夫链与数据处理不等式：$I(X;\\hat{X}) \\le I(X;Y)$。\n2. 因 $X$ 均匀分布，$H(X) = \\log_2 M$，故\n$$H(X|\\hat{X}) = H(X) - I(X;\\hat{X}) \\ge \\log_2 M - I(X;Y)$$\n3. 结合 Fano 不等式 $H(X|\\hat{X}) \\le h_b(P_e) + P_e\\log_2(M-1) < 1 + P_e\\log_2 M$，整理得：\n$$P_e > \\frac{\\log_2 M - I(X;Y) - 1}{\\log_2 M} = 1 - \\frac{I(X;Y)+1}{\\log_2 M}$$\n特别地，若 $P_e = 0$ 则 $H(X|\\hat{X})=0$，要求 $I(X;Y) \\ge \\log_2 M$；故当 $I(X;Y) < \\log_2 M$ 时必然有 $P_e > 0$。',
      rubricPoints: [
        '正确应用数据处理不等式 $I(X;\\hat{X})\\le I(X;Y)$',
        '展开 $H(X|\\hat{X})=H(X)-I(X;\\hat{X})$ 并代入 $H(X)=\\log_2 M$',
        '正确写出 Fano 不等式并整理出 $P_e$ 下界',
      ],
      hint: '把 $H(X|\\hat{X})$ 夹在两边：一边用 $H(X)-I(X;Y)$ 放缩下界，一边用 Fano 不等式放缩上界。',
      tags: ['数据处理不等式', 'Fano不等式'],
    },
    {
      id: 'ch02-ex3',
      chapterId: 'ch02',
      unitId: 'ch02-u3',
      type: 'calculation',
      difficulty: 2,
      title: '非负整数固定均值的最大熵分布推导',
      prompt:
        '随机变量 $X$ 取值于 $\\{0,1,2,\\dots\\}$，已知期望 $\\mathbb{E}[X] = 2$。求使其信息熵 $H(X)$ 达到最大的概率分布 $p^*(x)$，并写出对应熵的表达式（用自然对数或以 2 为底均可）。',
      referenceAnswer:
        '由最大熵定理，非负整数上固定均值 $\\mu=2$ 的最大熵分布为几何分布：\n$$p^*(x) = \\frac{1}{1+\\mu}\\left(\\frac{\\mu}{1+\\mu}\\right)^x = \\frac{1}{3}\\left(\\frac{2}{3}\\right)^x, \\quad x=0,1,2,\\dots$$\n对应熵为：\n$$H(p^*) = -\\sum_{x=0}^\\infty p^*(x)\\log_2\\left[\\frac{1}{3}\\left(\\frac{2}{3}\\right)^x\\right] = \\log_2 3 + 2\\log_2\\frac{3}{2} = 3\\log_2 3 - 2 \\approx 2.755\\text{ bit}$$',
      rubricPoints: [
        '识别出几何分布形式 $p^*(x) = q_0 q_1^x$',
        '利用归一化与 $\\mathbb{E}[X]=2$ 解得 $p^*(x) = \\frac{1}{3}(2/3)^x$',
        '正确代入求得最大熵值 $3\\log_2 3 - 2$ bit（或对应 nat 值）',
      ],
      hint: '设 $p^*(x)=e^{-\\lambda_0-\\lambda_1 x}=q_0 q_1^x$，利用几何级数 $\\sum q_1^x = \\frac{1}{1-q_1}$ 和 $\\sum x q_1^x = \\frac{q_1}{(1-q_1)^2}$。',
      tags: ['最大熵原理', '信息熵'],
    },
    {
      id: 'ch02-ex4',
      chapterId: 'ch02',
      unitId: 'ch02-u1',
      type: 'proof',
      difficulty: 3,
      title: '【闭卷易考】马尔可夫交集性质的严格正假设反例与 Log-Sum 证非负',
      prompt:
        '1. 课件 Proposition 2.12 指出：若 $X\\perp Y\\mid(Z,W)$ 且 $X\\perp Z\\mid(Y,W)$，在联合分布**严格正**时可推导出 $X\\perp(Y,Z)\\mid W$。请构造一个不满足严格正条件的反例说明该结论失效；\n2. 利用 Log-Sum 不等式 $\\sum a_i\\log\\frac{a_i}{b_i}\\ge(\\sum a_i)\\log\\frac{\\sum a_i}{\\sum b_i}$ 一行证明散度不等式 $D(p\\|q)\\ge 0$。',
      referenceAnswer:
        '1. **反例构造**（令 $W$ 为常数并省去）：取 $X\\sim\\text{Bern}(0.5)$，并令 $Y = X,\\, Z = X$。此时联合分布存在大量零概率点（非严格正）。\n- 给定 $Z$ 时 $X$ 已确定，故 $X\\perp Y\\mid Z$ 成立；同理给定 $Y$ 时 $X$ 已确定，故 $X\\perp Z\\mid Y$ 成立。\n- 但无条件时 $X=Y=Z$ 完全相关，$X\\perp(Y,Z)$ 显然不成立！\n\n2. **Log-Sum 秒证 $D(p\\|q)\\ge 0$**：取 $a_x = p(x),\\, b_x = q(x)$，因 $\\sum p(x)=\\sum q(x)=1$，直接代入得：\n$$D(p\\|q) = \\sum_{x} p(x)\\log\\frac{p(x)}{q(x)} \\ge \\left(\\sum p(x)\\right)\\log\\frac{\\sum p(x)}{\\sum q(x)} = 1\\cdot\\log\\frac{1}{1} = 0$$',
      rubricPoints: [
        '构造含零概率的反例（如 $X=Y=Z\\sim\\text{Bern}(0.5)$）并验证两个条件独立均成立而联合独立不成立',
        '将 $a_x=p(x), b_x=q(x)$ 代入 Log-Sum 不等式并利用归一化 $\\sum p=\\sum q=1$ 得到 $\\ge 0$',
      ],
      hint: '反例思路：让 $Y$ 和 $Z$ 都是 $X$ 的完美复印件！',
      tags: ['马尔可夫链', 'Log-Sum不等式', 'KL散度'],
    },
  ],
};
