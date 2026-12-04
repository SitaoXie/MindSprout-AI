import type { Chapter } from '../../types/learning';

export const ch06: Chapter = {
  id: 'ch06',
  order: 6,
  moduleId: 'inference-signals',
  moduleTitle: '模块三 · 统计推断与信号频谱',
  code: 'CH 06',
  title: '最小描述长度原理（MDL）',
  subtitle: '压缩即学习、两段式粗略 MDL、Shtarkov NML、贝叶斯 Jeffreys 先验与参数复杂度',
  prerequisites: ['ch04', 'ch07'],
  slides: [],
  units: [
    {
      id: 'ch06-u1',
      title: '压缩即学习：模型选择与两段式粗略 MDL',
      subtitle: '为什么 MLE 会过拟合，以及 $L(H) + L(D|H)$ 的奥卡姆剃刀本质',
      difficulty: 2,
      estimatedMinutes: 14,
      oneLiner: 'MDL 的核心哲学是“发现数据规律等价于压缩数据”：最好的模型是使【描述模型本身 + 用该模型编码数据残差】总比特数最短的那个。',
      intuition: '拟合 10 个点，10 次多项式残差为 0（$L(D|H)$ 极短），但要记下 11 个高精度系数（$L(H)$ 极长）；直线模型系数很少，但残差很大。总码长 $L(H)+L(D|H)$ 自动在欠拟合与过拟合间找到黄金平衡点！',
      formalContent: `### 1. 经典模型选择准则对比
纯最大似然估计（MLE）总是偏爱更复杂的模型。传统两阶段惩罚准则：
- **AIC**：$\\ln p(X_N|\\hat{\\Theta}_K) - d_k$
- **BIC**：$\\ln p(X_N|\\hat{\\Theta}_K) - \\frac{1}{2} d_k \\ln N$

### 2. 概率分布与码长的严格对应（Kraft 等价）
对任意概率分布 $P$，对应理想香农码长 $L_P(D) = -\\log_2 P(D)$；反之满足 Kraft 不等式 $\\sum_z 2^{-L(z)}\\le 1$ 的码长也对应概率分布。由信息不等式（KL 非负）：
$$\\mathbb{E}_P[-\\log Q(X)] \\ge \\mathbb{E}_P[-\\log P(X)]$$
**唯有最贴近真实数据生成规律的分布 $P$，才能实现最短期望编码长度！**

### 3. 两段式粗略 MDL（Crude Two-Part MDL）
选择假设 $H\\in\\mathcal{H}$ 最小化：
$$L(H) + L(D|H) = L(H) - \\log_2 P(D|H)$$
- $L(H)$：模型/假设自身的编码长度（复杂度惩罚）；
- $L(D|H)$：给定模型后数据残差的负对数似然编码长度（拟合优度）。
- **两段式 MDL 的致命弱点**：$L(H)$ 的编码方式存在**主观任意性**（换一套参数编码方案可能翻转模型排序），且两段编码并非严格最优（存在冗余）。`,
      workedExample: {
        title: '用两段式 MDL 计算直觉秒判“硬币是否公平”',
        question:
          '抛掷硬币 $n = 100$ 次观察到 55 次正面。比较两个候选假设：$H_0$（公平硬币 $\\theta=0.5$，无需额外编码参数，$L(H_0)=1$ bit）与 $H_1$（自由参数 $\\theta\\in[0,1]$，以精度 $1/\\sqrt{n}$ 编码参数需 $L(H_1)\\approx 1 + \\frac{1}{2}\\log_2 100 \\approx 4.32$ bit）。问两段式 MDL 更支持哪个假设？',
        steps: [
          '计算 $H_0$ 下的数据编码长：$L(D|H_0) = -\\log_2(0.5^{100}) = 100\\text{ bit}$，总码长 $L_0 = 1 + 100 = 101\\text{ bit}$。',
          '计算 $H_1$（取 MLE $\\hat{\\theta}=0.55$）下的数据编码长：$L(D|H_1) = 100\\cdot h_b(0.55) \\approx 100\\times 0.9928 = 99.28\\text{ bit}$。',
          '加上参数编码成本 $L(H_1)\\approx 4.32$ bit，总码长 $L_1 \\approx 99.28 + 4.32 = 103.60\\text{ bit} > 101\\text{ bit}$！',
          '结论：多引入 1 个自由参数只省了 $0.72$ bit 数据残差，却花掉 $3.32$ bit 模型描述开销——MDL 果断选择更简约的 $H_0$（公平硬币）！',
        ],
        takeaway: '这就是奥卡姆剃刀的量化本质：**只有当增加参数带来的数据压缩收益 $-\\Delta\\log_2 P(D|\\hat{\\theta})$ 超过描述新参数的代价 $\\frac{\\Delta k}{2}\\log_2 n$ 时，复杂模型才值得采用！**',
      },
      memoryCards: [
        {
          name: '理想香农码长与分布对偶',
          formula: '$$L_P(D) = -\\log_2 P(D) \\iff P(D) = 2^{-L(D)}$$',
          condition: 'Kraft 不等式将概率模型选择完全转化为最短编码问题',
        },
        {
          name: '两段式粗略 MDL 目标',
          formula: '$$\\min_{H\\in\\mathcal{H}} \\; L(H) + L(D|H) = L(H) - \\log_2 P(D|H)$$',
          condition: '缺陷：$L(H)$ 编码方案有任意性且存在冗余',
        },
        {
          name: 'AIC vs BIC 惩罚项对比',
          formula: '$\\text{AIC}:\\; -d_k \\quad$ vs $\\quad \\text{BIC}:\\; -\\frac{1}{2}d_k\\ln N$',
          condition: '$N\\ge 8$ 时 BIC 比 AIC 更严厉惩罚复杂模型',
        },
      ],
      boundaryTraps: [
        '理想 MDL 基于**柯尔莫哥洛夫复杂度（Kolmogorov Complexity）** $K(D)$，但它在图灵机意义下**不可计算**；实用 MDL 因此限定在具体概率模型族 $\\mathcal{M}$ 内讨论压缩。',
        '注意区分 **点假设（Point Hypothesis，固定参数 $\\theta$ 的单个分布）** 与 **模型（Model，含自由参数的一族分布 $\\mathcal{M}=\\{P(\\cdot|\\theta)\\}$）**——精细 MDL 的精髓正是在于直接给整个模型族构造通用编码！',
      ],
      feynmanPrompt: '请结合 Shannon-Fano 码长对应关系，用通俗语言解释为什么“能把数据压缩得越短的模型，泛化能力通常越好”？并说明两段式 MDL 的主要缺点。',
      feynmanRubric: [
        '说明规律/冗余才能被压缩，纯噪声无法压缩，因此压得短等价于抓住了真规律而非死记噪声',
        '指出 $L(D|H)=-\\log P(D|H)$ 将似然与码长绑定',
        '指出两段式 MDL 中 $L(H)$ 的编码选择具有任意性，且存在冗余，引出精细 MDL',
      ],
      tags: ['MDL', '奥卡姆剃刀', '模型选择', 'AIC/BIC'],
    },
    {
      id: 'ch06-u2',
      title: '精细 MDL、Shtarkov NML 与 Jeffreys 先验几何衔接',
      subtitle: '极小极大遗憾（Minimax Regret）、参数复杂度与贝叶斯混合编码大统一',
      difficulty: 3,
      estimatedMinutes: 16,
      oneLiner: '精细 MDL 用归一化最大似然（NML）消除编码任意性，揭示模型复杂度不仅取决于参数个数 $k$，还取决于由 Fisher 信息决定的几何体积 $\\int\\sqrt{|I(\\theta)|}d\\theta$！',
      intuition: '同样是 2 个参数的心理学定律（Stevens 幂律 vs Fechner 对数律），AIC 和 BIC 给它们打的复杂度罚分一模一样（都是 $k=2$）。但精细 MDL 发现其中一条曲线族“能扭出更多种数据形状”（参数空间体积更大），所以要罚得更重！',
      formalContent: `### 1. 通用编码与遗憾（Regret）
相对事后诸葛亮（知道全部数据 $x^n$ 后挑出的最优 MLE $\\hat{\\theta}(x^n)$），任意通用编码 $\\bar{P}$ 在数据 $x^n$ 上的**遗憾**定义为多花的比特数：
$$\\text{Regret}(\\bar{P}, x^n) = -\\log\\bar{P}(x^n) - \\bigl(-\\log P(x^n|\\hat{\\theta}(x^n))\\bigr)$$

### 2. Shtarkov / NML 分布（极小极大唯一最优解）
要使**最坏情况下的遗憾** $\\max_{x^n}\\text{Regret}(\\bar{P}, x^n)$ 达到最小，唯一最优通用分布就是**归一化最大似然（NML）**：
$$\\bar{P}_{\\text{nml}}(x^n) = \\frac{P(x^n|\\hat{\\theta}(x^n))}{\\sum_{y^n} P(y^n|\\hat{\\theta}(y^n))}$$
此时所有数据序列上的遗憾完全相等，等于模型族的**参数复杂度（Parametric Complexity）**：
$$\\text{COMP}_n(\\mathcal{M}) = \\log\\sum_{y^n} P(y^n|\\hat{\\theta}(y^n))$$

### 3. 随机复杂度渐近展开与 Jeffreys 先验大统一（无缝衔接 U06 Fisher 信息！）
精细 MDL 最小化**随机复杂度**：
$$-\\log \\bar{P}_{\\text{nml}}(D) = -\\log P(D|\\hat{\\theta}(D)) + \\text{COMP}_n(\\mathcal{M})$$
当样本量 $n\\to\\infty$ 且满足正则条件时：
$$\\text{COMP}_n(\\mathcal{M}) = \\underbrace{\\frac{k}{2}\\log\\frac{n}{2\\pi}}_{\\text{BIC同类维数项}} + \\underbrace{\\log\\int_\\Theta \\sqrt{\\det I(\\theta)}\\,d\\theta}_{\\text{模型函数形式/Fisher几何体积}} + o(1)$$
- **贝叶斯混合编码与 Jeffreys 先验的“顿悟桥梁”**：若构造贝叶斯边缘混合分布 $\\bar{P}_{\\text{Bayes}}(x^n) = \\int_\\Theta P(x^n|\\theta)\\pi(\\theta)\\,d\\theta$，通过拉普拉斯近似可知：当且仅当先验取为 **Jeffreys 无信息先验**：
  $$\\pi_J(\\theta) = \\frac{\\sqrt{\\det I(\\theta)}}{\\int_\\Theta \\sqrt{\\det I(\\theta')}\\,d\\theta'}$$
  贝叶斯混合编码与 Shtarkov NML 在大样本下达到**完全相同的极小极大渐近遗憾**（参数重参数化不变）！`,
      widgetId: 'mdl-tradeoff',
      workedExample: {
        title: '用 1D 伯努利分布验证 Fisher 几何积分 $\\int_0^1 \\sqrt{I(\\theta)}\\,d\\theta = \\pi$',
        question:
          '在 U06 中我们已经算出伯努利分布单样本 Fisher 信息 $I(\\theta) = \\frac{1}{\\theta(1-\\theta)}$。请计算伯努利模型族的 Fisher 几何体积 $\\int_0^1\\sqrt{I(\\theta)}d\\theta$，并写出 $n$ 样本下伯努利模型参数复杂度的渐近近似式。',
        steps: [
          '代入 $I(\\theta) = \\frac{1}{\\theta(1-\\theta)}$，积分变为 $\\int_0^1 \\frac{d\\theta}{\\sqrt{\\theta(1-\\theta)}}$。',
          '令三角换元 $\\theta = \\sin^2\\phi\\,(\\phi\\in[0,\\pi/2])$，则 $d\\theta = 2\\sin\\phi\\cos\\phi\\,d\\phi$，分母 $\\sqrt{\\theta(1-\\theta)} = \\sin\\phi\\cos\\phi$，二者精准约去！',
          '直接积分得几何体积：$\\int_0^{\\pi/2} 2\\,d\\phi = \\pi$！',
          '代回渐近公式（$k=1$）：$\\text{COMP}_n(\\text{Bern}) \\approx \\frac{1}{2}\\log\\frac{n}{2\\pi} + \\log\\pi = \\frac{1}{2}\\log\\frac{\\pi n}{2}$！（对 $n=2$ 代入 $\\frac{1}{2}\\log_2(\\pi) \\approx 0.83$，随 $n$ 增大极速逼近精确值）。',
        ],
        takeaway: '这就是先学 U06 Fisher 信息再学 U07 MDL 的终极回报：$\\sqrt{\\det I(\\theta)}$ 是统计流形上的体积元，既定义了 Jeffreys 先验，又直接给出了精细 MDL 的函数形式复杂度！',
      },
      memoryCards: [
        {
          name: 'Shtarkov NML 唯一极小极大解',
          formula: '$$\\bar{P}_{\\text{nml}}(x^n) = \\frac{P(x^n|\\hat{\\theta}(x^n))}{\\sum_{y^n} P(y^n|\\hat{\\theta}(y^n))}$$',
          condition: '对所有数据 $x^n$ 取得完全相等的最坏遗憾 $\\text{COMP}_n(\\mathcal{M})$',
        },
        {
          name: '参数复杂度大样本渐近展开',
          formula: '$$\\text{COMP}_n(\\mathcal{M}) = \\frac{k}{2}\\log\\frac{n}{2\\pi} + \\log\\int_\\Theta\\sqrt{\\det I(\\theta)}\\,d\\theta + o(1)$$',
          condition: '比 BIC 多出常数阶的 Fisher 几何复杂度项',
        },
        {
          name: 'Jeffreys 先验与 NML 等价桥',
          formula: '$$\\pi_J(\\theta) \\propto \\sqrt{\\det I(\\theta)}$$',
          condition: '配此先验的贝叶斯混合码渐近达到与 NML 相同的极小极大遗憾',
        },
      ],
      boundaryTraps: [
        '对比 BIC 与精细 MDL：BIC 只保留了 $\\frac{k}{2}\\log n$（只看参数维数 $k$ 和样本数 $n$），忽略了常数阶的几何项 $\\log\\int\\sqrt{|I(\\theta)|}d\\theta$；在中有限样本或比较同维数模型（如 Stevens vs Fechner）时，几何项起决定性作用！',
        'NML 的归一化分母 $\\sum_{y^n} P(y^n|\\hat{\\theta}(y^n))$ 在某些无界参数空间（如无界高斯分布）可能发散为无穷大，此时需要限制参数范围或改用条件 NML / 贝叶斯混合编码。',
      ],
      feynmanPrompt: '请解释：为什么两个自由参数个数完全相同的模型（$k=2$），用 BIC 无法区分复杂度，而精细 MDL 的 $\\text{COMP}_n(\\mathcal{M})$ 却能区分？公式里哪一项起了作用？',
      feynmanRubric: [
        '指出 BIC 惩罚项 $\\frac{k}{2}\\ln n$ 仅依赖参数维数 $k$ 与样本量 $n$',
        '指出精细 MDL 的渐近展开多出几何复杂度项 $\\log\\int\\sqrt{\\det I(\\theta)}d\\theta$，它刻画了模型族在分布空间中能拟合的“可区分分布数量（几何体积）”',
      ],
      tags: ['精细MDL', 'NML', '参数复杂度', 'Jeffreys先验', 'Fisher信息'],
    },
  ],
  exercises: [
    {
      id: 'ch06-ex1',
      chapterId: 'ch06',
      unitId: 'ch06-u2',
      type: 'choice',
      difficulty: 2,
      title: 'Shtarkov NML 分布的极小极大性质',
      prompt: '关于精细 MDL 中的归一化最大似然分布 $\\bar{P}_{\\text{nml}}(x^n) = \\frac{P(x^n|\\hat{\\theta}(x^n))}{\\sum_{y^n} P(y^n|\\hat{\\theta}(y^n))}$，下列说法正确的是：',
      options: [
        { id: 'A', text: 'NML 对不同数据序列 $x^n$ 产生的遗憾（Regret）差异极大' },
        { id: 'B', text: 'NML 唯一最小化最坏情况遗憾，且对所有 $x^n$ 取得相同的常数遗憾 $\\text{COMP}_n(\\mathcal{M})$' },
        { id: 'C', text: 'NML 的复杂度项只与参数个数 $k$ 有关，与模型函数形式无关' },
        { id: 'D', text: '两段式粗略 MDL 的总码长总是严格短于贝叶斯混合编码' },
      ],
      correctOptionIds: ['B'],
      referenceAnswer:
        '选 **B**。将 $\\bar{P}_{\\text{nml}}(x^n)$ 代入遗憾公式，分子中的 $P(x^n|\\hat{\\theta}(x^n))$ 精确约去，对所有 $x^n$ 遗憾恒等于 $\\log\\sum_{y^n} P(y^n|\\hat{\\theta}(y^n)) = \\text{COMP}_n(\\mathcal{M})$。贝叶斯混合编码严格优于两段式编码（D 错）。',
      rubricPoints: ['理解 NML 恒定遗憾的代数消元', '区分 NML 与 BIC / 两段式 MDL'],
      hint: '把 $\\bar{P}_{\\text{nml}}(x^n)$ 直接代入 $-\\log\\bar{P}(x^n) + \\log P(x^n|\\hat{\\theta}(x^n))$ 化简看看！',
      tags: ['精细MDL', 'NML', '参数复杂度'],
    },
    {
      id: 'ch06-ex2',
      chapterId: 'ch06',
      unitId: 'ch06-u1',
      type: 'calculation',
      difficulty: 2,
      title: 'AIC 与 BIC 模型选择的分歧计算',
      prompt:
        '在样本量 $N = 100$ 的数据集上，有两个候选模型：\n- 模型 $\\mathcal{M}_1$：参数数 $d_1 = 2$，最大对数似然 $\\ln p(X_N|\\hat{\\Theta}_1) = -120.0$；\n- 模型 $\\mathcal{M}_2$：参数数 $d_2 = 5$，最大对数似然 $\\ln p(X_N|\\hat{\\Theta}_2) = -115.5$。\n按课件定义 $\\text{AIC} = \\ln p - d_k$、$\\text{BIC} = \\ln p - \\frac{1}{2} d_k \\ln N$（越大越好，取 $\\ln 100 \\approx 4.605$），请分别计算两模型的 AIC 和 BIC，并说明两准则的偏好差异。',
      referenceAnswer:
        '1. **AIC 计算**：\n- $\\text{AIC}(\\mathcal{M}_1) = -120.0 - 2 = -122.0$\n- $\\text{AIC}(\\mathcal{M}_2) = -115.5 - 5 = -120.5$\n$\\implies$ **AIC 选 $\\mathcal{M}_2$**（因为似然提升 $4.5 > \\Delta d = 3$）。\n\n2. **BIC 计算**（$\\frac{1}{2}\\ln 100 \\approx 2.303$）：\n- $\\text{BIC}(\\mathcal{M}_1) = -120.0 - 2\\times 2.303 = -124.61$\n- $\\text{BIC}(\\mathcal{M}_2) = -115.5 - 5\\times 2.303 = -127.01$\n$\\implies$ **BIC 选 $\\mathcal{M}_1$**（因为新增 3 个参数的 BIC 罚金为 $6.91 > 4.5$）。\n**规律**：当 $N \\ge 8$ 时 $\\frac{1}{2}\\ln N > 1$，BIC 对复杂模型的惩罚比 AIC 更严厉，更偏好简约模型。',
      rubricPoints: [
        '正确算出 $\\text{AIC}(\\mathcal{M}_1)=-122, \\text{AIC}(\\mathcal{M}_2)=-120.5$ 并选 $\\mathcal{M}_2$',
        '正确算出 $\\text{BIC}(\\mathcal{M}_1)\\approx -124.61, \\text{BIC}(\\mathcal{M}_2)\\approx -127.01$ 并选 $\\mathcal{M}_1$',
        '指出大样本下 BIC 惩罚系数 $\\frac{1}{2}\\ln N$ 强于 AIC 的 1',
      ],
      hint: '只需比较似然增量 $\\Delta\\ln p = 4.5$ 与惩罚增量 $\\Delta d = 3$（AIC）和 $\\frac{1}{2}\\Delta d\\ln 100$（BIC）！',
      tags: ['AIC/BIC', '模型选择', 'MDL'],
    },
    {
      id: 'ch06-ex3',
      chapterId: 'ch06',
      unitId: 'ch06-u2',
      type: 'proof',
      difficulty: 3,
      title: '验证两样本单比特伯努利模型的 NML 参数复杂度',
      prompt:
        '考虑最简单的伯努利模型族 $\\mathcal{M}=\\{\\text{Bern}(\\theta): \\theta\\in[0,1]\\}$，样本量 $n=2$，数据序列 $y^2\\in\\{00, 01, 10, 11\\}$。\n请逐一计算 4 种序列的最大似然值 $P(y^2|\\hat{\\theta}(y^2))$，求出精确的归一化常数与参数复杂度 $\\text{COMP}_2(\\mathcal{M})$（以 2 为底）。',
      referenceAnswer:
        '对 $n=2$ 的伯努利模型，MLE 为样本均值 $\\hat{\\theta} = \\frac{k}{2}$（$k$ 为 1 的个数）：\n- $y^2 = 00$ ($k=0, \\hat{\\theta}=0$): $P(00|0) = 1$\n- $y^2 = 11$ ($k=2, \\hat{\\theta}=1$): $P(11|1) = 1$\n- $y^2 = 01$ ($k=1, \\hat{\\theta}=0.5$): $P(01|0.5) = 0.5\\times 0.5 = 0.25$\n- $y^2 = 10$ ($k=1, \\hat{\\theta}=0.5$): $P(10|0.5) = 0.5\\times 0.5 = 0.25$\n\n归一化分母为：\n$$C_2 = 1 + 1 + 0.25 + 0.25 = 2.5$$\n故精确参数复杂度为：\n$$\\text{COMP}_2(\\mathcal{M}) = \\log_2(2.5) \\approx 1.322\\text{ bit}$$',
      rubricPoints: [
        '正确求出每个序列的 MLE $\\hat{\\theta}$ 与极大似然值 $(1, 0.25, 0.25, 1)$',
        '正确求和得到归一化常数 $2.5$',
        '正确写出 $\\text{COMP}_2 = \\log_2(2.5) \\approx 1.322$ bit',
      ],
      hint: '列出全部 4 个二元串，分别代入其经验频率 $\\hat{\\theta}=k/2$ 求最大似然再相加。',
      tags: ['NML', '参数复杂度', '精细MDL'],
    },
    {
      id: 'ch06-ex4',
      chapterId: 'ch06',
      unitId: 'ch06-u2',
      type: 'multi',
      difficulty: 2,
      title: '【闭卷易考】理想 MDL、粗略 MDL、BIC 与精细 MDL 综合辨析',
      prompt: '对照课件 Lect.06a/b，关于各类 MDL 与经典模型选择方法的区别，以下说法正确的有：（多选）',
      options: [
        { id: 'A', text: '理想 MDL 基于柯尔莫哥洛夫复杂度，受不变性定理支持，但在图灵机意义下不可计算' },
        { id: 'B', text: '在 Stevens 幂律与 Fechner 对数律心理学模型对比中，二者参数维数均为 $k=2$，BIC 复杂度罚分相同，而精细 MDL 能通过 $\\log\\int\\sqrt{|I(\\theta)|}d\\theta$ 区分其函数形式复杂度' },
        { id: 'C', text: '两段式粗略 MDL 最小化 $L(H)+L(D|H)$，其主要缺陷在于 $L(H)$ 的编码方式存在主观任意性' },
        { id: 'D', text: '对于任意连续无界参数空间（如方差未知的高斯族），NML 的归一化求和总是有限收敛的' },
      ],
      correctOptionIds: ['A', 'B', 'C'],
      referenceAnswer:
        '选 **A、B、C**。对于无界参数空间（例如无界高斯均值或方差），$\\int P(y^n|\\hat{\\theta}(y^n))dy^n$ 可能发散为无穷大，需限制参数范围或改用条件 NML / 贝叶斯混合分布，故 D 错。',
      rubricPoints: ['记住柯氏复杂度不可计算性', '掌握 Stevens vs Fechner 几何复杂度案例', '了解 NML 无界发散边界'],
      hint: '回想 NML 分母 $\\sum_{y^n} P(y^n|\\hat{\\theta}(y^n))$ 在无界连续空间上的收敛性问题。',
      tags: ['MDL', '精细MDL', '参数复杂度', 'Fisher信息'],
    },
    {
      id: 'ch06-ex5',
      chapterId: 'ch06',
      unitId: 'ch06-u2',
      type: 'choice',
      difficulty: 2,
      title: '【闭卷易考】贝叶斯混合编码与 Shtarkov NML 渐近等价的先验选择',
      prompt: '在满足正则条件的参数模型族 $\\mathcal{M}=\\{P(\\cdot|\\theta)\\}$ 中，要使贝叶斯混合编码 $\\bar{P}_{\\text{Bayes}}(x^n)=\\int P(x^n|\\theta)\\pi(\\theta)d\\theta$ 在大样本下达到与 Shtarkov NML 相同的极小极大遗憾，先验 $\\pi(\\theta)$ 应选为：',
      options: [
        { id: 'A', text: '参数空间上的均匀先验 $\\pi(\\theta) = \\text{const}$' },
        { id: 'B', text: 'Jeffreys 先验 $\\pi_J(\\theta) \\propto \\sqrt{\\det I(\\theta)}$' },
        { id: 'C', text: '点质量先验 $\\pi(\\theta) = \\delta(\\theta - \\hat{\\theta}_{\\text{MLE}})$' },
        { id: 'D', text: '反 Fisher 先验 $\\pi(\\theta) \\propto [\\det I(\\theta)]^{-1}$' },
      ],
      correctOptionIds: ['B'],
      referenceAnswer:
        '选 **B**。对贝叶斯边缘似然做拉普拉斯展开后，其负对数多出一项 $-\\log\\frac{\\pi(\\hat{\\theta})}{\\sqrt{\\det I(\\hat{\\theta})}}$；唯有令 $\\pi(\\theta) \\propto \\sqrt{\\det I(\\theta)}$（Jeffreys 先验），对不同 $\\hat{\\theta}$ 的遗憾才完全抵消为常数，与 NML 渐近完全一致！',
      rubricPoints: ['记住 Jeffreys 先验 $\\pi_J(\\theta)\\propto\\sqrt{\\det I(\\theta)}$', '理解其消除对参数点 $\\hat{\\theta}$ 依赖实现极小极大遗憾'],
      hint: '对照参数复杂度里的几何积分项 $\\int\\sqrt{\\det I(\\theta)}d\\theta$，看看归一化后的密度函数是什么！',
      tags: ['Jeffreys先验', '精细MDL', 'Fisher信息'],
    },
  ],
};
