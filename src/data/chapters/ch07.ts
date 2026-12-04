import type { Chapter } from '../../types/learning';

export const ch07: Chapter = {
  id: 'ch07',
  order: 7,
  moduleId: 'inference-signals',
  moduleTitle: '模块三 · 统计推断与信号频谱',
  code: 'CH 07',
  title: '费舍尔信息、CRB 下界与自然梯度',
  subtitle: '得分函数、FIM 三大等价形式、标量/矩阵 CRB 与自然梯度拉格朗日推导',
  prerequisites: ['ch02'],
  slides: [],
  units: [
    {
      id: 'ch07-u1',
      title: '得分函数与 Fisher 信息矩阵的三大等价形式',
      subtitle: '为什么 Fisher 信息既是方差、又是曲率、还是 KL 散度的局部度量？',
      difficulty: 2,
      estimatedMinutes: 14,
      oneLiner: 'Fisher 信息度量的是“对数似然函数对参数微扰的敏感程度（曲率）”——似然峰越尖锐，参数越好辨认，估计精度极限越高。',
      intuition: '假设你在黑夜里找山顶（真参数 $\\theta^*$）。如果山峰像针一样尖（曲率大，Fisher 信息大），稍微偏离一点海拔就暴跌，你很容易精准定位山顶；如果山顶是一大片平高原（Fisher 信息小），往哪走海拔几乎不变，估计方差必然巨大！',
      formalContent: `### 1. 得分函数（Score Function）
$$s_\\theta(x) = \\nabla_\\theta \\log p_\\theta(x)$$
在正则条件下，得分函数在真分布下的期望恒为零：
$$\\mathbb{E}_{p_\\theta}[s_\\theta(X)] = \\int p_\\theta(x)\\frac{\\nabla_\\theta p_\\theta(x)}{p_\\theta(x)}dx = \\nabla_\\theta \\int p_\\theta(x)dx = 0$$

### 2. Fisher 信息矩阵（FIM）三大必背等价形式
1. **得分函数的协方差（总正半定）**：
   $$F(\\theta) = \\mathbb{E}_{p_\\theta}\\bigl[s_\\theta(X)s_\\theta(X)^\\top\\bigr] = \\text{Cov}_{p_\\theta}[s_\\theta(X)]$$
2. **负期望海森矩阵（对数似然平均曲率）**：
   $$F(\\theta) = -\\mathbb{E}_{p_\\theta}\\bigl[\\nabla_\\theta^2 \\log p_\\theta(X)\\bigr]$$
3. **KL 散度的局部二阶泰勒展开（信息几何度规）**：
   $$D_{\\text{KL}}(p_\\theta \\| p_{\\theta + \\Delta\\theta}) = \\frac{1}{2}\\Delta\\theta^\\top F(\\theta)\\Delta\\theta + o(\\|\\Delta\\theta\\|^2)$$
   即 $F(\\theta) = \\left.\\nabla_{\\theta'}^2 D_{\\text{KL}}(p_\\theta \\| p_{\\theta'})\\right|_{\\theta'=\\theta}$。

- **独立同分布可加性**：$n$ 个 i.i.d. 样本的 Fisher 信息为 $I_n(\\theta) = n I_1(\\theta)$。`,
      widgetId: 'fisher-crb',
      workedExample: {
        title: '计算二维高斯均值与方差 $\\theta=(\\mu,\\sigma^2)$ 的 Fisher 信息矩阵',
        question:
          '设单样本 $X\\sim\\mathcal{N}(\\mu, \\sigma^2)$，令参数向量 $\\theta = (\\mu, v)^\\top$（其中 $v=\\sigma^2$）。用负期望海森矩阵求出 $2\\times 2$ Fisher 信息矩阵 $F(\\mu, v)$。',
        steps: [
          '写对数似然：$\\ell(\\mu,v) = -\\frac{1}{2}\\ln(2\\pi) - \\frac{1}{2}\\ln v - \\frac{(x-\\mu)^2}{2v}$。',
          '求一阶偏导：$\\frac{\\partial\\ell}{\\partial\\mu} = \\frac{x-\\mu}{v}$，$\\frac{\\partial\\ell}{\\partial v} = -\\frac{1}{2v} + \\frac{(x-\\mu)^2}{2v^2}$。',
          '求二阶偏导并取负期望（利用 $\\mathbb{E}[X-\\mu]=0,\\, \\mathbb{E}[(X-\\mu)^2]=v$）：\n- $-\\mathbb{E}[\\ell_{\\mu\\mu}] = \\frac{1}{v}$；\n- $-\\mathbb{E}[\\ell_{\\mu v}] = \\mathbb{E}\\left[\\frac{X-\\mu}{v^2}\\right] = 0$（均值与方差正交！）；\n- $-\\mathbb{E}[\\ell_{vv}] = -\\left(\\frac{1}{2v^2} - \\frac{v}{v^3}\\right) = \\frac{1}{2v^2}$。',
          '汇总得对角矩阵：$F(\\mu, \\sigma^2) = \\begin{pmatrix} 1/\\sigma^2 & 0 \\\\ 0 & 1/(2\\sigma^4) \\end{pmatrix}$！',
        ],
        takeaway: '闭卷算 Fisher 信息**优先用形式 2（负期望海森矩阵）**：对指数族分布求两次导往往把随机变量直接消掉或化为一次矩，比算得分平方期望快一倍！',
      },
      memoryCards: [
        {
          name: '得分函数及其零均值性',
          formula: '$$s_\\theta(x) = \\nabla_\\theta\\log p_\\theta(x), \\quad \\mathbb{E}_{p_\\theta}[s_\\theta(X)] = 0$$',
          condition: '需满足积分与求导可交换的正则条件',
        },
        {
          name: 'FIM 三大等价形式',
          formula: '$$F(\\theta) = \\mathbb{E}[s_\\theta s_\\theta^\\top] = -\\mathbb{E}[\\nabla_\\theta^2\\log p_\\theta] = \\nabla_{\\theta\'}^2 D_{\\text{KL}}(p_\\theta\\|p_{\\theta\'})|_{\\theta\'=\\theta}$$',
          condition: '对称半正定；$n$ 个 i.i.d. 样本满足 $F_n = n F_1$',
        },
        {
          name: 'KL 散度局部黎曼度规展开',
          formula: '$$D_{\\text{KL}}(p_\\theta\\|p_{\\theta+\\Delta\\theta}) \\approx \\frac{1}{2}\\Delta\\theta^\\top F(\\theta)\\Delta\\theta$$',
          condition: '衔接 U06 自然梯度与 U07 MDL 几何体积的核心桥梁',
        },
      ],
      boundaryTraps: [
        '形式 1 与形式 2 的等价需要**积分与求导可交换**（支撑集不随 $\\theta$ 变化！）；经典反例是均匀分布 $U(0,\\theta)$，其支撑集依赖 $\\theta$，正则条件失效。',
        '不要混淆**香农熵**与**费舍尔信息**：香农熵是关于概率分布的**全局**不确定性，与坐标标度无关；费舍尔信息是参数空间上的**局部**灵敏度，受参数化坐标影响。',
      ],
      feynmanPrompt: '请解释 Fisher 信息矩阵的三种等价表述分别从什么视角刻画了“参数可辨识度”？并简述为什么 KL 散度在 $\\Delta\\theta=0$ 处的一阶导数为 0、二阶导数正好是 $F(\\theta)$。',
      feynmanRubric: [
        '说明形式1（得分方差）、形式2（对数似然负期望曲率）、形式3（KL散度局部二阶曲率/黎曼度规）',
        '说明 $D_{\\text{KL}}(p_\\theta\\|p_{\\theta\'})$ 在 $\\theta\'=\\theta$ 处取最小值 0，故一阶导数为 0，二阶泰勒首项即 $\\frac{1}{2}\\Delta\\theta^\\top F(\\theta)\\Delta\\theta$',
      ],
      tags: ['Fisher信息', '得分函数', 'KL散度'],
    },
    {
      id: 'ch07-u2',
      title: '标量/矩阵 CRB 下界、MLE 效率与自然梯度推导',
      subtitle: '从参数估计精度天花板到统计流形最速下降（Amari 1998）',
      difficulty: 3,
      estimatedMinutes: 14,
      oneLiner: '任何无偏估计的协方差矩阵都不可能优于 $F(\\theta)^{-1}$，而自然梯度通过把欧氏球换成 KL 散度球，直接导出 $F^{-1}\\nabla L$。',
      intuition: '普通梯度下降在参数坐标里每步走相同的欧氏距离 $\\|\\Delta\\theta\\|$，但对高斯分布 $\\mathcal{N}(\\mu,\\sigma^2)$ 而言，当 $\\sigma=0.01$ 时改一点 $\\mu$ 分布就面目全非，而当 $\\sigma=100$ 时改同样 $\\mu$ 分布几乎没变！自然梯度改用 KL 散度衡量步长，自动完成尺度自适应。',
      formalContent: `### 1. Cramér-Rao 不等式（标量与多参数矩阵形式）
对任意无偏估计量 $\\hat{\\theta}(X_{1:n})$（$\\mathbb{E}[\\hat{\\theta}]=\\theta$）：
- **标量形式**（由 Cauchy-Schwarz 一步推出）：
  $$\\text{Var}(\\hat{\\theta}) \\ge \\frac{1}{I_n(\\theta)} = \\frac{1}{n I_1(\\theta)}$$
- **多参数向量矩阵形式（勒夫纳半正定序）**：
  $$\\text{Cov}(\\hat{\\theta}) \\succeq F_n(\\theta)^{-1} = \\frac{1}{n} F_1(\\theta)^{-1}$$
  即 $\\text{Cov}(\\hat{\\theta}) - F_n(\\theta)^{-1}$ 为半正定矩阵（特例：每个分量的方差满足 $\\text{Var}(\\hat{\\theta}_i) \\ge [F_n(\\theta)^{-1}]_{ii}$）。
- **MLE 的渐近有效性**：大样本下最大似然估计自动达到 CRB 下界：
  $$\\sqrt{n}(\\hat{\\theta}_{\\text{MLE}} - \\theta^*) \\xrightarrow{d} \\mathcal{N}\\bigl(0,\\, F_1(\\theta^*)^{-1}\\bigr)$$

### 2. 自然梯度（Natural Gradient, Amari 1998）3 行拉格朗日推导
在分布空间中施加 **KL 信任域约束**，求解最小化一阶泰勒展开后的损失：
$$\\min_{\\Delta\\theta} \\; L(\\theta) + \\nabla L(\\theta)^\\top \\Delta\\theta \\quad \\text{s.t.} \\quad D_{\\text{KL}}(p_\\theta\\|p_{\\theta+\\Delta\\theta}) \\approx \\frac{1}{2}\\Delta\\theta^\\top F(\\theta)\\Delta\\theta \\le \\epsilon^2$$
1. 构造拉格朗日函数：$\\mathcal{J}(\\Delta\\theta,\\lambda) = \\nabla L(\\theta)^\\top \\Delta\\theta + \\frac{\\lambda}{2}\\Delta\\theta^\\top F(\\theta)\\Delta\\theta$；
2. 对 $\\Delta\\theta$ 求梯度令为零：$\\nabla L(\\theta) + \\lambda F(\\theta)\\Delta\\theta = 0$；
3. 解得自然梯度下降方向与更新规则：
$$\\tilde{\\nabla} L(\\theta) = F(\\theta)^{-1}\\nabla L(\\theta), \\qquad \\theta_{t+1} = \\theta_t - \\eta F(\\theta_t)^{-1}\\nabla L(\\theta_t)$$`,
      workedExample: {
        title: '用 3 行代数完成标量 Cramér-Rao 不等式（CRB）严格证明',
        question:
          '设 $T(X)$ 是参数 $\\theta$ 的任意无偏估计量，即 $\\int T(x)p_\\theta(x)dx = \\theta$。在正则条件下，证明 $\\text{Var}(T(X)) \\ge \\frac{1}{I(\\theta)}$。',
        steps: [
          '对无偏条件 $\\int T(x)p_\\theta(x)dx = \\theta$ 两边关于 $\\theta$ 求导：$1 = \\int T(x)\\frac{\\partial p_\\theta}{\\partial\\theta}dx = \\int T(x)\\cdot\\frac{\\partial\\log p_\\theta}{\\partial\\theta} p_\\theta(x)dx = \\mathbb{E}[T(X)\\cdot s_\\theta(X)]$。',
          '因 $\\mathbb{E}[s_\\theta(X)] = 0$，故 $\\text{Cov}(T(X), s_\\theta(X)) = \\mathbb{E}[T\\cdot s_\\theta] - \\mathbb{E}[T]\\cdot 0 = 1$。',
          '套用 Cauchy-Schwarz 不等式：$1 = [\\text{Cov}(T, s_\\theta)]^2 \\le \\text{Var}(T)\\cdot\\text{Var}(s_\\theta) = \\text{Var}(T)\\cdot I(\\theta)$，移项即证 $\\text{Var}(T) \\ge 1/I(\\theta)$！',
        ],
        takeaway: 'CRB 证明就 3 步：**无偏求导得协方差 $=1$ → 减去零均值 $\\mathbb{E}[s_\\theta]=0$ → Cauchy-Schwarz 一刀收尾**！',
      },
      memoryCards: [
        {
          name: '多参数矩阵 CRB 不等式',
          formula: '$$\\text{Cov}(\\hat{\\theta}) \\succeq F_n(\\theta)^{-1}$$',
          condition: '仅对无偏估计成立；有偏估计 MSE 可低于无偏 CRB',
        },
        {
          name: 'MLE 渐近正态性与有效性',
          formula: '$$\\sqrt{n}(\\hat{\\theta}_{\\text{MLE}}-\\theta^*) \\xrightarrow{d} \\mathcal{N}(0, F_1(\\theta^*)^{-1})$$',
          condition: '大样本下 MLE 渐近达到 CRB 下界',
        },
        {
          name: '自然梯度定义与更新规则',
          formula: '$$\\tilde{\\nabla}L(\\theta) = F(\\theta)^{-1}\\nabla L(\\theta)$$',
          condition: '由 KL 信任域 $\\frac{1}{2}\\Delta\\theta^\\top F\\Delta\\theta\\le\\epsilon^2$ 导出',
        },
      ],
      boundaryTraps: [
        'CRB 只针对**无偏估计量**成立；若引入微小偏差（如 Ridge / Stein 收缩估计），均方误差 MSE 有可能低于无偏 CRB（偏差-方差权衡）。',
        '自然梯度虽然把更新方向换成了 $F^{-1}\\nabla L$，但直接求高维神经网络的 $F^{-1}$ 代价是 $O(d^3)$，因此工程上常用对角近似、经验 Fisher 或 Kronecker 分解（K-FAC）。',
      ],
      feynmanPrompt: '请结合黎曼度规与 KL 散度，讲清楚普通梯度下降 $\\theta - \\eta\\nabla L$ 与自然梯度下降 $\\theta - \\eta F^{-1}\\nabla L$ 在优化目标约束上的本质区别。',
      feynmanRubric: [
        '说明普通梯度受限于欧氏参数步长 $\\|\\Delta\\theta\\|_2^2 \\le \\epsilon^2$，受参数坐标系缩放影响',
        '说明自然梯度受限于分布空间 KL 步长 $D_{\\text{KL}}(p_\\theta\\|p_{\\theta+\\Delta\\theta})\\approx\\frac{1}{2}\\Delta\\theta^\\top F\\Delta\\theta\\le\\epsilon^2$，从而导出 $F^{-1}\\nabla L$',
      ],
      tags: ['CRB下界', '自然梯度', 'MLE渐近性'],
    },
  ],
  exercises: [
    {
      id: 'ch07-ex1',
      chapterId: 'ch07',
      unitId: 'ch07-u1',
      type: 'calculation',
      difficulty: 2,
      title: '伯努利分布的 Fisher 信息与 CRB 达界验证',
      prompt:
        '设 $X_1,\\dots,X_n \\stackrel{\\text{i.i.d.}}{\\sim} \\text{Bern}(\\theta)$（$0<\\theta<1$）。\n1. 利用负期望二阶导数公式计算单样本 Fisher 信息 $I_1(\\theta)$ 及 $n$ 样本总信息 $I_n(\\theta)$；\n2. 写出无偏估计的 Cramér-Rao 方差下界，并验证样本均值 $\\bar{X} = \\frac{1}{n}\\sum X_i$ 是否精确达到该下界。',
      referenceAnswer:
        '1. 单样本对数似然：$\\log p_\\theta(x) = x\\ln\\theta + (1-x)\\ln(1-\\theta)$。\n一阶导：$s_\\theta(x) = \\frac{x}{\\theta} - \\frac{1-x}{1-\\theta}$。\n二阶导：$\\frac{\\partial^2}{\\partial\\theta^2}\\log p_\\theta(x) = -\\frac{x}{\\theta^2} - \\frac{1-x}{(1-\\theta)^2}$。\n取负期望（$\\mathbb{E}[X]=\\theta$）：\n$$I_1(\\theta) = \\frac{\\theta}{\\theta^2} + \\frac{1-\\theta}{(1-\\theta)^2} = \\frac{1}{\\theta} + \\frac{1}{1-\\theta} = \\frac{1}{\\theta(1-\\theta)}$$\n$n$ 样本 Fisher 信息：$I_n(\\theta) = \\frac{n}{\\theta(1-\\theta)}$。\n2. CRB 下界为 $\\frac{1}{I_n(\\theta)} = \\frac{\\theta(1-\\theta)}{n}$。而样本均值无偏且 $\\text{Var}(\\bar{X}) = \\frac{\\text{Var}(X_1)}{n} = \\frac{\\theta(1-\\theta)}{n}$，**精确达到 CRB 下界（有效估计量）**！',
      rubricPoints: [
        '正确求二阶导并取负期望得 $I_1(\\theta)=\\frac{1}{\\theta(1-\\theta)}$',
        '正确写出 $I_n(\\theta)=n I_1(\\theta)$ 与 CRB $= \\frac{\\theta(1-\\theta)}{n}$',
        '验证 $\\text{Var}(\\bar{X})$ 精确等于 CRB',
      ],
      hint: '先写 $\\log p_\\theta(x)=x\\ln\\theta+(1-x)\\ln(1-\\theta)$，求两次导再取期望 $\\mathbb{E}[X]=\\theta$。',
      tags: ['Fisher信息', 'CRB下界'],
    },
    {
      id: 'ch07-ex2',
      chapterId: 'ch07',
      unitId: 'ch07-u2',
      type: 'choice',
      difficulty: 2,
      title: '自然梯度下降的几何约束理解',
      prompt: '在 Amari 提出的自然梯度下降 $\\theta \\leftarrow \\theta - \\eta F(\\theta)^{-1}\\nabla L(\\theta)$ 中，矩阵 $F(\\theta)^{-1}$ 出现的直接数学原因是：',
      options: [
        { id: 'A', text: '我们在每一步最小化损失时，将步长约束从欧氏球 $\\|\\Delta\\theta\\|_2^2\\le\\epsilon^2$ 换成了分布 KL 散度球 $D_{\\text{KL}}(p_\\theta\\|p_{\\theta+\\Delta\\theta})\\le\\epsilon^2$' },
        { id: 'B', text: 'Fisher 矩阵必然是对角矩阵，乘以 $F^{-1}$ 只是为了加速计算' },
        { id: 'C', text: '自然梯度保证任何非凸损失函数都收敛到全局最优解' },
        { id: 'D', text: '自然梯度等价于给梯度加入高斯噪声' },
      ],
      correctOptionIds: ['A'],
      referenceAnswer:
        '选 **A**。利用 KL 散度二阶展开 $\\frac{1}{2}\\Delta\\theta^\\top F(\\theta)\\Delta\\theta\\le\\epsilon^2$ 作为信任域约束，通过拉格朗日乘子法求最速下降方向，即得 $\\Delta\\theta \\propto -F(\\theta)^{-1}\\nabla L(\\theta)$。',
      rubricPoints: ['理解 KL 信任域约束导出 $F^{-1}\\nabla L$', '排除关于对角性与全局最优的错误说法'],
      hint: '回忆带一般正定内积矩阵 $G$ 的最速下降方向为 $-G^{-1}\\nabla L$，在统计流形上 $G$ 是什么？',
      tags: ['自然梯度', 'Fisher信息', 'KL散度'],
    },
    {
      id: 'ch07-ex3',
      chapterId: 'ch07',
      unitId: 'ch07-u1',
      type: 'proof',
      difficulty: 3,
      title: '证明 Fisher 信息的前两种形式等价',
      prompt:
        '假设分布族 $p_\\theta(x)$ 满足积分与关于 $\\theta$ 求导可交换的正则条件。请严格证明：\n$$\\mathbb{E}_{p_\\theta}\\left[\\left(\\frac{\\partial}{\\partial\\theta}\\log p_\\theta(X)\\right)^2\\right] = -\\mathbb{E}_{p_\\theta}\\left[\\frac{\\partial^2}{\\partial\\theta^2}\\log p_\\theta(X)\\right]$$',
      referenceAnswer:
        '对恒等式 $\\int p_\\theta(x)\\,dx = 1$ 关于 $\\theta$ 求两次导：\n1. 一阶导：$\\int \\frac{\\partial p_\\theta}{\\partial\\theta}dx = 0$。\n2. 二阶导：$\\int \\frac{\\partial^2 p_\\theta}{\\partial\\theta^2}dx = 0$。\n\n另一方面，展开对数似然的二阶导：\n$$\\frac{\\partial^2}{\\partial\\theta^2}\\log p_\\theta = \\frac{\\partial}{\\partial\\theta}\\left(\\frac{p_\\theta\'}{p_\\theta}\\right) = \\frac{p_\\theta\'\'}{p_\\theta} - \\left(\\frac{p_\\theta\'}{p_\\theta}\\right)^2 = \\frac{p_\\theta\'\'}{p_\\theta} - \\left(\\frac{\\partial\\log p_\\theta}{\\partial\\theta}\\right)^2$$\n两边关于 $p_\\theta(x)$ 取数学期望，第一项为 $\\int p_\\theta(x)\\frac{p_\\theta\'\'(x)}{p_\\theta(x)}dx = \\int p_\\theta\'\'(x)dx = 0$，移项即证：\n$$\\mathbb{E}\\left[\\left(\\frac{\\partial\\log p_\\theta}{\\partial\\theta}\\right)^2\\right] = -\\mathbb{E}\\left[\\frac{\\partial^2\\log p_\\theta}{\\partial\\theta^2}\\right]$$',
      rubricPoints: [
        '正确展开 $(\\log p_\\theta)\'\' = \\frac{p_\\theta\'\'}{p_\\theta} - (\\frac{p_\\theta\'}{p_\\theta})^2$',
        '利用正则条件说明 $\\int p_\\theta\'\'(x)dx = \\frac{d^2}{d\\theta^2}(1) = 0$',
        '整理完成等式证明',
      ],
      hint: '直接展开 $\\frac{\\partial}{\\partial\\theta}\\left(\\frac{p_\\theta\'}{p_\\theta}\\right)$，再乘以 $p_\\theta$ 积分！',
      tags: ['Fisher信息', '得分函数'],
    },
    {
      id: 'ch07-ex4',
      chapterId: 'ch07',
      unitId: 'ch07-u2',
      type: 'calculation',
      difficulty: 2,
      title: '【闭卷易考】高斯均值的 Fisher 信息、CRB 证明思路与 MLE 渐近分布',
      prompt:
        '设 $X_1,\\dots,X_n \\stackrel{\\text{i.i.d.}}{\\sim} \\mathcal{N}(\\mu, \\sigma^2)$（已知 $\\sigma^2$，未知参数 $\\theta = \\mu$）。\n1. 求单样本 Fisher 信息 $I_1(\\mu)$ 与 $n$ 样本总信息 $I_n(\\mu)$；\n2. 写出最大似然估计 $\\hat{\\mu}_{\\text{MLE}}$ 的大样本渐近分布；\n3. 简述 Cramér-Rao 不等式 $\\text{Var}(\\hat{\\theta})\\ge 1/I(\\theta)$ 的核心证明工具，并举出一个正则条件失效的反例分布。',
      referenceAnswer:
        '1. 单样本对数似然：$\\log p_\\mu(x) = -\\frac{1}{2}\\ln(2\\pi\\sigma^2) - \\frac{(x-\\mu)^2}{2\\sigma^2}$。\n一阶导 $\\frac{x-\\mu}{\\sigma^2}$，二阶导 $-\\frac{1}{\\sigma^2}$。\n取负期望得 $I_1(\\mu) = \\frac{1}{\\sigma^2}$，$I_n(\\mu) = \\frac{n}{\\sigma^2}$。\n2. 由 MLE 渐近正态性：$\\sqrt{n}(\\hat{\\mu}_{\\text{MLE}} - \\mu^*) \\xrightarrow{d} \\mathcal{N}(0, \\sigma^2)$（方差恰好达到 CRB $= \\sigma^2/n$）。\n3. **证明工具**：对无偏条件 $\\mathbb{E}[\\hat{\\theta}-\\theta]=0$ 求导得 $\\text{Cov}(\\hat{\\theta}, s_\\theta)=1$，再应用 **Cauchy-Schwarz 不等式** $1 = [\\text{Cov}(\\hat{\\theta}, s_\\theta)]^2 \\le \\text{Var}(\\hat{\\theta})\\text{Var}(s_\\theta) = \\text{Var}(\\hat{\\theta})I(\\theta)$。\n**失效反例**：均匀分布 $U(0,\\theta)$（支撑集边界依赖参数 $\\theta$，积分与求导不可交换）。',
      rubricPoints: [
        '正确算出 $I_1(\\mu)=1/\\sigma^2$ 与 $I_n(\\mu)=n/\\sigma^2$',
        '写出渐近正态分布 $\\sqrt{n}(\\hat{\\mu}-\\mu^*)\\xrightarrow{d}\\mathcal{N}(0, I_1^{-1})$',
        '指出 Cauchy-Schwarz 不等式及 $U(0,\\theta)$ 支撑集依赖参数的反例',
      ],
      hint: '对数高斯分布对 $\\mu$ 求两次导直接得到常数 $-1/\\sigma^2$！',
      tags: ['Fisher信息', 'CRB下界', 'MLE渐近性'],
    },
  ],
};
