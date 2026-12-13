import type { Chapter } from '../../types/learning';

export const ch02: Chapter = {
  id: 'ch02',
  order: 2,
  moduleId: 'foundations',
  moduleTitle: '模块一 · 信息度量与极限',
  code: 'CH 02',
  title: '信息度量、散度与核心不等式',
  subtitle: '马尔可夫链与I-diagram、KL散度与凹凸性、DPI/Fano/微分熵及最大熵分布',
  prerequisites: ['ch01'],
  slides: [],
  units: [
    {
      id: 'ch02-u1',
      title: '独立性、马尔可夫链、I-diagram 与链式法则',
      subtitle: '熵、条件熵、互信息、三变量负交互信息陷阱与四大链式法则',
      difficulty: 2,
      estimatedMinutes: 12,
      oneLiner: '两变量信息量严格满足维恩图（I-diagram）加减法，多变量展开全靠链式法则，而条件独立正是马尔可夫链的等价刻画。',
      intuition: '把熵 $H(X)$ 看成“需要问多少个是非题才能猜出 $X$”。知道 $Y$ 以后平均还需问 $H(X|Y)$ 个问题，少问的那部分 $H(X)-H(X|Y)$ 就是 $Y$ 告诉你的互信息 $I(X;Y)$。',
      formalContent: `### 1. 马尔可夫链核心性质（Lect.02a）
- **条件独立刻画（Prop 2.5）**：$X \\perp Z \\mid Y \\iff p(x,y,z) = a(x,y)b(y,z)$（对所有 $p(y)>0$）。
- **对称性（Prop 2.7）**：$X \\to Y \\to Z \\iff Z \\to Y \\to X$。
- **交集性质（Prop 2.12，高危考点）**：若联合分布**严格正**（$p(x,y,z,w)>0$），则 $X\\perp Y\\mid (Z,W)$ 且 $X\\perp Z\\mid (Y,W) \\implies X\\perp (Y,Z)\\mid W$。

### 2. 香农四大信息度量与 I-diagram 关系
- **信息熵**：$H(X) = -\\sum_{x\\in\\mathcal{S}_X} p(x)\\log p(x)$，二元熵 $h_b(\\gamma) = -\\gamma\\log_2\\gamma - (1-\\gamma)\\log_2(1-\\gamma)$。
- **联合熵与条件熵**：$H(X,Y) = H(X) + H(Y|X) = H(Y) + H(X|Y)$。
- **互信息与条件互信息**：
  $$I(X;Y) = \\mathbb{E}\\left[\\log\\frac{p(X,Y)}{p(X)p(Y)}\\right] = H(X)-H(X|Y) = H(X)+H(Y)-H(X,Y)$$
  $$I(X;Y|Z) = H(X|Z) - H(X|Y,Z)$$
- **三变量交互信息（I-diagram 中心区域）**：
  $$I(X;Y;Z) = I(X;Y) - I(X;Y|Z)$$
  **切记**：三变量中心交集 $I(X;Y;Z)$ **可以为负数**！

### 3. 四大链式法则（必须肌肉记忆）
$$H(X_1,\\dots,X_n) = \\sum_{i=1}^n H(X_i \\mid X_1,\\dots,X_{i-1}), \\qquad I(X_1,\\dots,X_n; Y) = \\sum_{i=1}^n I(X_i; Y \\mid X_1,\\dots,X_{i-1})$$`,
      workedExample: {
        title: '二元异或门（XOR）三变量 I-diagram 全量速算',
        question:
          '设 $X_1, X_2 \\stackrel{\\text{i.i.d.}}{\\sim} \\text{Bern}(0.5)$，令 $X_3 = X_1 \\oplus X_2$。计算 $H(X_1,X_2,X_3)$、$I(X_1;X_2)$、$I(X_1;X_2|X_3)$ 以及三变量交互信息 $I(X_1;X_2;X_3)$。',
        steps: [
          '由链式法则：$H(X_1,X_2,X_3) = H(X_1) + H(X_2|X_1) + H(X_3|X_1,X_2) = 1 + 1 + 0 = 2\\text{ bit}$（$X_3$ 由前两者完全确定）。',
          '因 $X_1 \\perp X_2$，故无条件互信息 $I(X_1;X_2) = 0$。',
          '给定 $X_3$ 后，知道 $X_1$ 就能唯一反推出 $X_2 = X_1\\oplus X_3$，所以 $H(X_2|X_1,X_3)=0$，而 $H(X_2|X_3)=H(X_2)=1$，于是 $I(X_1;X_2|X_3) = 1 - 0 = 1\\text{ bit}$。',
          '三变量交互信息 $I(X_1;X_2;X_3) = I(X_1;X_2) - I(X_1;X_2|X_3) = 0 - 1 = -1\\text{ bit} < 0$！',
        ],
        takeaway: 'XOR 是信息论头号万能反例：一题同时证伪“两两独立=相互独立”、“$I(X;Y|Z)\\le I(X;Y)$”与“三变量 I-diagram 区域全非负”三大错觉！',
      },
      memoryCards: [
        {
          name: '互信息与熵的加减恒等式',
          formula: '$$I(X;Y) = H(X)-H(X|Y) = H(X)+H(Y)-H(X,Y)$$',
          condition: '画两圆维恩图秒推导',
        },
        {
          name: '互信息链式法则',
          formula: '$$I(X_1^n; Y) = \\sum_{i=1}^n I(X_i; Y \\mid X_1^{i-1})$$',
          condition: '证明信道编码定理与数据压缩链的核心工具',
        },
        {
          name: '三变量交互信息符号陷阱',
          formula: '$$I(X;Y;Z) = I(X;Y) - I(X;Y|Z) \\text{ 可正可负}$$',
          condition: '反例：$Z = X\\oplus Y$ 时 $I(X;Y;Z) = -1$',
        },
        {
          name: '马尔可夫交集性质前提',
          formula: '$X\\perp Y|(Z,W)$ 且 $X\\perp Z|(Y,W) \\implies X\\perp (Y,Z)|W$',
          condition: '必须要求联合分布**严格正** $p>0$',
        },
      ],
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
      tags: ['信息熵', '互信息', '马尔可夫链', '链式法则'],
      widgetId: 'i-diagram',
    },
    {
      id: 'ch02-u2',
      title: 'KL 散度、Log-Sum 与 Jensen 凹凸性定理',
      subtitle: '一切信息不等式的总源头 $\\ln a \\le a-1$，以及熵/互信息的凹凸结构',
      difficulty: 2,
      estimatedMinutes: 13,
      oneLiner: '信息论几乎所有不等式都源自 $\\ln a \\le a-1$（等价于 Jensen 不等式），它先导出 $D(p\\|q)\\ge 0$ 与 Log-Sum，再锁定“熵是凹函数、互信息对输入凹对信道凸”的优化基石。',
      intuition: 'KL 散度 $D(p\\|q)$ 衡量“拿错误分布 $q$ 编码真实分布 $p$ 多花的比特数”，所以必然非负；而把两个分布混合起来（$\\lambda p_1+(1-\\lambda)p_2$）会让结果更难猜，这正是“熵是概率分布的**凹函数**”的物理直觉！',
      formalContent: `### 1. KL 散度与非负性秒证
$$D(p\\|q) = \\sum_{x\\in\\mathcal{S}_p} p(x)\\log\\frac{p(x)}{q(x)} \\ge 0 \\quad (\\text{要求 } \\mathcal{S}_p \\subseteq \\mathcal{S}_q)$$
**一步秒证**：利用 $\\ln a \\le a - 1$（等号当且仅当 $a=1$），令 $a=q(x)/p(x)$：
$$-D(p\\|q) = \\sum p(x)\\ln\\frac{q(x)}{p(x)} \\le \\sum p(x)\\left(\\frac{q(x)}{p(x)}-1\\right) = \\sum q(x) - 1 \\le 0$$
推论：全部香农度量非负（$I(X;Y|Z)\\ge 0$），且均匀分布熵最大：$H(X) = \\log|\\mathcal{X}| - D(p\\|u) \\le \\log|\\mathcal{X}|$。

### 2. Log-Sum 不等式与 Jensen 不等式
- **Jensen 不等式**：若 $f$ 为凸函数（如 $-\\log x$），则 $\\mathbb{E}[f(X)] \\ge f(\\mathbb{E}[X])$。
- **Log-Sum 不等式（Thm 2.32）**：对非负实数 $a_i, b_i$，
  $$\\sum_{i=1}^n a_i\\log\\frac{a_i}{b_i} \\ge \\left(\\sum a_i\\right)\\log\\frac{\\sum a_i}{\\sum b_i}$$

### 3. 三大必考凹凸性（后续信道容量与率失真的优化地基！）
由 Log-Sum 不等式直接推出：
1. **KL 散度联合凸**：$D(p\\|q)$ 关于分布对 $(p, q)$ 是**凸函数**。
2. **信息熵是凹函数**：$H(p)$ 关于 $p$ 是**凹函数**（混合增加不确定性：$H(\\lambda p_1+(1-\\lambda)p_2)\\ge \\lambda H(p_1)+(1-\\lambda)H(p_2)$）。
3. **互信息凹凸性（闭卷高频选择/证明）**：
   - 固定信道 $p(y|x)$ 时，$I(X;Y)$ 是输入分布 $p(x)$ 的**凹函数** $\\implies$ 信道容量 $\\max_{p(x)} I(X;Y)$ 存在唯一全局最大值！
   - 固定信源 $p(x)$ 时，$I(X;Y)$ 是条件分布 $p(y|x)$ 的**凸函数** $\\implies$ 率失真 $\\min_{p(\\hat{x}|x)} I(X;\\hat{X})$ 是凸优化问题！`,
      widgetId: 'kl-asymmetry',
      workedExample: {
        title: '用 Log-Sum 一步证明“KL 散度联合凸”与“熵是凹函数”',
        question:
          '给定两组分布 $(p_1,q_1)$ 与 $(p_2,q_2)$ 及 $\\lambda\\in[0,1]$，记 $p_\\lambda = \\lambda p_1 + (1-\\lambda)p_2$、$q_\\lambda = \\lambda q_1 + (1-\\lambda)q_2$。证明 $D(p_\\lambda\\|q_\\lambda) \\le \\lambda D(p_1\\|q_1) + (1-\\lambda)D(p_2\\|q_2)$，并由此推出 $H(p)$ 为凹函数。',
        steps: [
          '对每个 $x$，令 $a_1 = \\lambda p_1(x),\\, a_2 = (1-\\lambda)p_2(x)$，$b_1 = \\lambda q_1(x),\\, b_2 = (1-\\lambda)q_2(x)$。',
          '套用两项 Log-Sum 不等式：$(a_1+a_2)\\log\\frac{a_1+a_2}{b_1+b_2} \\le a_1\\log\\frac{a_1}{b_1} + a_2\\log\\frac{a_2}{b_2}$，分子分母约去 $\\lambda$ 与 $1-\\lambda$，再对所有 $x$ 求和即证 $D(p_\\lambda\\|q_\\lambda) \\le \\lambda D(p_1\\|q_1)+(1-\\lambda)D(p_2\\|q_2)$。',
          '取 $q_1 = q_2 = u$（均匀分布 $1/|\\mathcal{X}|$），利用 $H(p) = \\log|\\mathcal{X}| - D(p\\|u)$，因 $D(p\\|u)$ 关于 $p$ 凸，加负号立得 $H(p)$ 关于 $p$ 是**凹函数**！',
        ],
        takeaway: '记住口诀：**先证 KL 联合凸（靠 Log-Sum）→ 令 $q=u$ 秒出熵凹 → 固定信道输入凸组合秒出 $I$ 对 $p(x)$ 凹**！',
      },
      memoryCards: [
        {
          name: 'KL 散度与交叉熵恒等式',
          formula: '$$H(p,q) = H(p) + D(p\\|q), \\quad D(p\\|q)\\ge 0$$',
          condition: '非对称 $D(p\\|q)\\neq D(q\\|p)$，非距离',
        },
        {
          name: 'Log-Sum 不等式',
          formula: '$$\\sum a_i\\log\\frac{a_i}{b_i} \\ge \\left(\\sum a_i\\right)\\log\\frac{\\sum a_i}{\\sum b_i}$$',
          condition: '$a_i,b_i \\ge 0$，证明凹凸性的万能钥匙',
        },
        {
          name: '互信息的凹凸性方向',
          formula: '$I(X;Y)$ 对 $p(x)$ **凹**，对 $p(y|x)$ **凸**',
          condition: '记法：容量 $\\max_{p(x)}$ 要凹，率失真 $\\min_{p(\\hat{x}|x)}$ 要凸',
        },
      ],
      boundaryTraps: [
        'KL 散度**不是距离**：既不满足对称性（$D(p\\|q)\\neq D(q\\|p)$），也不满足三角不等式。',
        '若存在某个 $x$ 使 $p(x)>0$ 但 $q(x)=0$，则 $D(p\\|q)=+\\infty$。',
        '记忆互信息凹凸方向绝不会混的秘诀：信道容量是对 $p(x)$ 求**极大值**（凸优化里求极大需要**凹函数**）；率失真是对 $p(\\hat{x}|x)$ 求**极小值**（求极小需要**凸函数**）！',
      ],
      feynmanPrompt: '请串联解释：为什么 $\\ln a \\le a-1$ 能推出 $D(p\\|q)\\ge 0$，又如何由 $D(p\\|q)$ 的凸性一步推出 $H(X)$ 是凹函数？',
      feynmanRubric: [
        '写出 $\\ln(q/p) \\le q/p - 1$ 并在 $p$ 上求期望得 $D(p\\|q)\\ge 0$',
        '写出 $H(p) = \\log|\\mathcal{X}| - D(p\\|u)$，结合 $D(p\\|u)$ 为凸函数得出 $H(p)$ 为凹函数',
      ],
      tags: ['KL散度', 'Log-Sum不等式', '凹凸性'],
    },
    {
      id: 'ch02-u2b',
      title: '数据处理不等式（DPI）、Fano 不等式与微分熵边界',
      subtitle: '信息只能流失不能凭空产生、估计误码下界，以及连续随机变量微分熵陷阱',
      difficulty: 3,
      estimatedMinutes: 13,
      oneLiner: '任何后处理都无法增加信息（DPI），条件熵决定了最小误码下界（Fano）；而过渡到连续变量时，微分熵 $h(X)$ 允许为负且随坐标缩放平移 $\\log|a|$。',
      intuition: 'DPI 好比“反复复印照片只会越来越糊，绝不会变清晰”；Fano 不等式则是“如果你对答案心虚得厉害（条件熵 $H(X|\\hat{X})$ 很大），闭卷猜错的概率 $P_e$ 就不可能低”。',
      formalContent: `### 1. 数据处理不等式 DPI（Thm 2.42）
若 $U\\to X\\to Y\\to V$ 构成马尔可夫链，则：
$$I(U;V) \\le I(X;Y)$$
特别地，对任意确定函数 $g(\\cdot)$，有 $X\\to Y\\to g(Y)$，故 $I(X; g(Y)) \\le I(X;Y)$（等号成立当且仅当 $g(Y)$ 是充分统计量）。

### 2. Fano 不等式（信道编码逆定理的核心武器，Thm 2.47）
设用 $\\hat{X}$ 估计取值于 $\\mathcal{X}$ 的 $X$，错误概率 $P_e = \\Pr\\{X\\neq \\hat{X}\\}$，则：
$$H(X|\\hat{X}) \\le h_b(P_e) + P_e\\log(|\\mathcal{X}|-1) < 1 + P_e\\log|\\mathcal{X}|$$
**直觉拆解**：先花 $h_b(P_e)$ 比特告诉你“猜对了还是猜错了”；若猜错了（概率 $P_e$），再花至多 $\\log(|\\mathcal{X}|-1)$ 比特在剩余错误候选里指出真相。

### 3. 连续随机变量的微分熵 $h(X)$（与离散熵的三大本质差异！）
对连续密度 $f(x)$，微分熵定义为 $h(X) = -\\int f(x)\\log f(x)\\,dx$：
1. **高斯微分熵（必背）**：$X\\sim\\mathcal{N}(\\mu,\\sigma^2) \\implies h(X) = \\frac{1}{2}\\ln(2\\pi e\\sigma^2)$（单位 nat）或 $\\frac{1}{2}\\log_2(2\\pi e\\sigma^2)$（单位 bit）。
2. **可为负数甚至 $-\\infty$**：如均匀分布 $U(0, a)$ 的 $h(X) = \\log a$，当 $a < 1$ 时 $h(X) < 0$！
3. **平移不变、尺度可变**：
   $$h(X + c) = h(X), \\qquad h(aX) = h(X) + \\log|a|\\quad (a\\neq 0)$$
   （但连续互信息 $I(X;Y)=h(X)-h(X|Y)$ 的缩放项互相抵消，仍然**恒非负且尺度不变**！）`,
      workedExample: {
        title: '微分熵尺度变换与连续互信息计算',
        question:
          '设 $X\\sim\\mathcal{N}(0, \\sigma^2)$，独立噪声 $Z\\sim\\mathcal{N}(0, N)$，观测信号 $Y = aX + Z$（$a\\neq 0$）。用微分熵求 $h(aX)$ 以及互信息 $I(X;Y)$。',
        steps: [
          '直接套用尺度公式：$h(aX) = h(X) + \\frac{1}{2}\\log_2(a^2) = \\frac{1}{2}\\log_2(2\\pi e a^2\\sigma^2)$。',
          '因 $X\\perp Z$，$Y\\sim\\mathcal{N}(0, a^2\\sigma^2 + N)$，故 $h(Y) = \\frac{1}{2}\\log_2\\bigl(2\\pi e(a^2\\sigma^2 + N)\\bigr)$。',
          '给定 $X$ 后 $Y=aX+Z$ 仅剩平移后的 $Z$，由平移不变性 $h(Y|X) = h(Z) = \\frac{1}{2}\\log_2(2\\pi e N)$。',
          '两式相减，$2\\pi e$ 完美约掉：$I(X;Y) = h(Y)-h(Y|X) = \\frac{1}{2}\\log_2\\left(1 + \\frac{a^2\\sigma^2}{N}\\right)$（这正是 AWGN 信道容量公式雏形！）。',
        ],
        takeaway: '做连续互信息计算题时，先利用平移不变性把 $h(Y|X)$ 化简为噪声微分熵 $h(Z)$，相减时常数 $2\\pi e$ 必定消去！',
      },
      memoryCards: [
        {
          name: '数据处理不等式（DPI）',
          formula: '$U\\to X\\to Y\\to V \\implies I(U;V) \\le I(X;Y)$',
          condition: '任何确定或随机后处理都不会凭空产生信息',
        },
        {
          name: 'Fano 不等式',
          formula: '$$H(X|\\hat{X}) \\le h_b(P_e) + P_e\\log(|\\mathcal{X}|-1)$$',
          condition: '弱化常用形式：$H(X|\\hat{X}) \\le 1 + P_e\\log|\\mathcal{X}|$',
        },
        {
          name: '高斯微分熵',
          formula: '$$h(\\mathcal{N}(\\mu,\\sigma^2)) = \\frac{1}{2}\\ln(2\\pi e\\sigma^2)$$',
          condition: '以 2 为底时把 $\\ln$ 换成 $\\log_2$，与均值 $\\mu$ 无关',
        },
        {
          name: '微分熵仿射变换律',
          formula: '$$h(aX + c) = h(X) + \\log|a|$$',
          condition: '平移不变，缩放加 $\\log|a|$；可取负值',
        },
      ],
      boundaryTraps: [
        '离散熵 $H(X)\\ge 0$ 且对任意一一映射 $g$ 保持不变（$H(aX)=H(X)$）；但**微分熵 $h(X)$ 可以为负数**，且缩放会改变数值（$h(aX)=h(X)+\\log|a|$），闭卷切勿混用！',
        '可数无限字母表上，离散分布也可能具有**无穷大熵**（Lect.02b Ex 2.46），不能无脑套用有限字母表上的连续性结论。',
      ],
      feynmanPrompt: '请解释：为什么均匀分布 $U(0, 0.5)$ 的微分熵 $h(X) = -1\\text{ bit}$ 是负数，但基于它定义的连续互信息 $I(X;Y)$ 却永远不会是负数？',
      feynmanRubric: [
        '说明微分熵本质上是量化极限 $H(X^\\Delta) + \\log\\Delta$ 去掉步长常数后的相对度量，故与坐标系单位有关、可为负',
        '说明连续互信息 $I(X;Y)=h(X)-h(X|Y)$ 是两个微分熵之差（或联合与边缘密度的 KL 散度），量化步长与缩放因子精确抵消，恒 $\\ge 0$',
      ],
      tags: ['数据处理不等式', 'Fano不等式', '微分熵'],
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

### 四大高频最大熵分布对照表
| 支撑集 $\\mathcal{S}$ | 已知约束 | 最大熵分布 $p^*(x)$ |
| :--- | :--- | :--- |
| 有限集 $\\{1,\\dots,n\\}$ | 无额外约束 | 均匀分布 $p^*(x) = 1/n$ |
| 非负整数 $\\{0,1,2,\\dots\\}$ | 固定均值 $\\mathbb{E}[X]=\\mu$ | 几何分布 $p^*(x) = \\frac{1}{1+\\mu}\\left(\\frac{\\mu}{1+\\mu}\\right)^x$ |
| 非负实数 $[0,\\infty)$ | 固定均值 $\\mathbb{E}[X]=\\mu$ | 指数分布 $f^*(x) = \\frac{1}{\\mu}e^{-x/\\mu}$ |
| 全体实数 $\\mathbb{R}$ | 固定均值 $0$、方差 $\\sigma^2$ | 高斯分布 $\\mathcal{N}(0,\\sigma^2)$（微分熵 $\\frac{1}{2}\\ln(2\\pi e\\sigma^2)$） |`,
      workedExample: {
        title: '用 KL 散度一行证明“固定方差下高斯分布微分熵最大”',
        question:
          '设连续随机变量 $X$ 取值于 $\\mathbb{R}$ 且满足 $\\mathbb{E}[X^2] = \\sigma^2$（均值为 0）。记 $g(x) = \\frac{1}{\\sqrt{2\\pi\\sigma^2}}e^{-x^2/(2\\sigma^2)}$ 为同方差高斯密度，不借助拉格朗日变分法直接证明 $h(X) \\le h(g)$。',
        steps: [
          '写出非负相对熵：$0 \\le D(f\\|g) = \\int f(x)\\ln\\frac{f(x)}{g(x)}dx = -h(f) - \\int f(x)\\ln g(x)\\,dx$。',
          '展开 $\\ln g(x) = -\\frac{1}{2}\\ln(2\\pi\\sigma^2) - \\frac{x^2}{2\\sigma^2}$，发现它只是关于 $1$ 和 $x^2$ 的线性函数！',
          '因 $f$ 与 $g$ 具有相同二阶矩 $\\mathbb{E}_f[X^2] = \\mathbb{E}_g[X^2] = \\sigma^2$，故 $-\\int f(x)\\ln g(x)dx = -\\int g(x)\\ln g(x)dx = h(g)$。',
          '代回第一步立刻得 $h(g) - h(f) = D(f\\|g) \\ge 0$，等号当且仅当 $f=g$ 几乎处处成立！',
        ],
        takeaway: '闭卷遇到“证明某某分布在某某矩约束下熵最大”，直接套模板：**构造 $D(p\\|p^*)\\ge 0 \\to$ 指出 $\\ln p^*$ 是约束函数的线性组合 $\\to$ 替换积分得 $H(p^*)-H(p)\\ge 0$**，4 行满分！',
      },
      memoryCards: [
        {
          name: '最大熵 KL 秒证恒等式',
          formula: '$$H(p^*) - H(p) = D(p\\|p^*) \\ge 0$$',
          condition: '$\\ln p^*(x)$ 为约束函数线性组合，故 $\\mathbb{E}_p[-\\ln p^*]=H(p^*)$',
        },
        {
          name: '固定均值最大熵（离散 vs 连续）',
          formula: '$\\{0,1,\\dots\\} \\to$ 几何分布；$[0,\\infty) \\to$ 指数分布',
          condition: '两者均为无记忆分布',
        },
        {
          name: '固定均值方差最大熵（$\\mathbb{R}$）',
          formula: '$f^*(x) = \\mathcal{N}(\\mu,\\sigma^2)$，$h^* = \\frac{1}{2}\\ln(2\\pi e\\sigma^2)$',
          condition: '若去掉方差约束，实数域不存在最大熵分布',
        },
      ],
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
      unitId: 'ch02-u2b',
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
      unitId: 'ch02-u2',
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
    {
      id: 'ch02-ex5',
      chapterId: 'ch02',
      unitId: 'ch02-u2b',
      type: 'multi',
      difficulty: 2,
      title: '【闭卷易考】微分熵变换律、互信息凹凸性与 I-diagram 符号辨析',
      prompt: '下列关于微分熵、互信息凹凸性与三变量 I-diagram 的判断，哪些是正确的？（多选）',
      options: [
        { id: 'A', text: '若连续随机变量 $X$ 具有微分熵 $h(X)$（以 2 为底），则 $h(4X + 7) = h(X) + 2$' },
        { id: 'B', text: '固定信道转移矩阵 $p(y|x)$ 时，互信息 $I(X;Y)$ 是输入分布 $p(x)$ 的凹函数；固定 $p(x)$ 时，$I(X;Y)$ 是 $p(y|x)$ 的凸函数' },
        { id: 'C', text: '与离散熵相同，连续随机变量的微分熵 $h(X)$ 必然恒大于等于 0' },
        { id: 'D', text: '三变量交互信息 $I(X;Y;Z) = I(X;Y) - I(X;Y|Z)$ 可能为负数' },
      ],
      correctOptionIds: ['A', 'B', 'D'],
      referenceAnswer:
        '选 **A、B、D**。A 正确：平移 $+7$ 不变，缩放 $4$ 倍使微分熵加 $\\log_2 4 = 2$；B 正确（记住信道容量 $\\max$ 凹、率失真 $\\min$ 凸）；C 错误：均匀分布 $U(0, 1/4)$ 的微分熵为 $-2\\text{ bit} < 0$；D 正确（XOR 例子下 $I(X;Y;Z)=-1$）。',
      rubricPoints: ['掌握 $h(aX+c)=h(X)+\\log|a|$', '记住互信息对输入凹、对信道凸', '明确微分熵可为负且三变量交互信息可为负'],
      hint: '检查均匀分布 $U(0, 0.25)$ 的微分熵 $\\log_2(0.25)$ 是正还是负！',
      tags: ['微分熵', '凹凸性', '互信息'],
    },
  ],
};
