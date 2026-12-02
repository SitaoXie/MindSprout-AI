import type { Chapter } from '../../types/learning';

export const ch05: Chapter = {
  id: 'ch05',
  order: 5,
  moduleId: 'coding-compression',
  moduleTitle: '模块二 · 编码、压缩与表示理论',
  code: 'CH 05',
  title: '率失真理论、信息瓶颈与大模型幻觉',
  subtitle: '有损压缩极限 R(D)、Blahut-Arimoto算法、信息瓶颈 IB 与 LLM 幻觉信息论解释',
  prerequisites: ['ch02', 'ch04'],
  slides: [
    {
      label: 'Lect.05 率失真理论、信息瓶颈与LLM幻觉',
      pdfPath: '/assets/aistudio/Lect.05-______39c6b23a.pdf',
      pageHint: '47页 · R(D) / IB / ICML 2026 幻觉界',
    },
  ],
  units: [
    {
      id: 'ch05-u1',
      title: '率失真函数 R(D) 与两大经典解析解',
      subtitle: '容忍失真 $D$ 时，码率最低能压到多少？',
      difficulty: 2,
      estimatedMinutes: 14,
      oneLiner: '无损压缩的下界是 $H(X)$，允许平均失真 $\\le D$ 时的有损压缩下界是最小互信息 $R(D) = \\min_{\\mathbb{E}d(X,\\hat{X})\\le D} I(X;\\hat{X})$。',
      intuition: '传一张高清照片如果只要求肉眼看不糊（允许均方失真 $D$），就不必传完所有熵 $H(X)$。$R(D)$ 是关于 $D$ 单调递减的下凸曲线，与信道容量 $C=\\max_{p(x)} I(X;Y)$ 形成完美的数学对偶！',
      formalContent: `### 1. 率失真定理与 $R(D)$ 核心性质
单字母失真 $d(x,\\hat{x})\\ge 0$（常见：平方误差 $(x-\\hat{x})^2$、汉明失真 $\\mathbb{I}(x\\neq\\hat{x})$）。率失真定理指出操作码率下界等于信息率失真函数：
$$R(D) = R_I(D) = \\min_{p(\\hat{x}|x):\\,\\mathbb{E}[d(X,\\hat{X})]\\le D} I(X;\\hat{X})$$
- **核心性质**：$R(D)$ 非增、下凸；当 $D\\ge D_{\\max} = \\min_{\\hat{x}} \\mathbb{E}[d(X,\\hat{x})]$ 时 $R(D)=0$（只需恒定猜最优常数，无需传输任何比特）；$R(0)\\le H(X)$。

### 2. 两大必考解析解
- **二元信源 $\\text{Bern}(p)\\,(p\\le 0.5)$ + 汉明失真**：
  $$R(D) = \\begin{cases} h_b(p) - h_b(D), & 0 \\le D \\le p \\\\ 0, & D > p \\end{cases}$$
- **高斯信源 $\\mathcal{N}(0,\\sigma^2)$ + 平方误差失真**：
  $$R(D) = \\begin{cases} \\frac{1}{2}\\log_2\\frac{\\sigma^2}{D}, & 0 < D \\le \\sigma^2 \\\\ 0, & D > \\sigma^2 \\end{cases}$$
  （反向信道为 $X = \\hat{X} + Z$，其中 $\\hat{X}\\sim\\mathcal{N}(0,\\sigma^2-D)$ 与 $Z\\sim\\mathcal{N}(0,D)$ 独立！）

### 3. Blahut-Arimoto 迭代与斜率 $-\\beta$
拉格朗日目标 $\\mathcal{F} = I(X;\\hat{X}) + \\beta \\mathbb{E}[d(X,\\hat{X})]$，其中 $\\frac{\\delta R}{\\delta D} = -\\beta$，交替迭代：
$$p_{t+1}(\\hat{x}|x) = \\frac{p_t(\\hat{x})}{Z(x,\\beta)}\\exp\\bigl(-\\beta d(x,\\hat{x})\\bigr), \\quad p_{t+1}(\\hat{x}) = \\sum_x p(x)p_{t+1}(\\hat{x}|x)$$`,
      boundaryTraps: [
        '高斯率失真构造中，是把原始信源拆成 $X = \\hat{X} + Z$（**反向测试信道**），而不是把 $\\hat{X}$ 写成 $X+Z$！因为后者方差会大于 $\\sigma^2$，反而增加失真。',
        '注意对偶方向：信道容量是固定转移矩阵 $p(y|x)$ 去**最大化**输入分布 $p(x)$ 的互信息；率失真是固定信源分布 $p(x)$ 去**最小化**条件编码分布 $p(\\hat{x}|x)$ 的互信息。',
      ],
      feynmanPrompt: '请解释：为什么当高斯信源允许失真 $D \\ge \\sigma^2$ 时率失真函数 $R(D)=0$？并对比信道容量与率失真函数的对偶关系。',
      feynmanRubric: [
        '说明直接恒定输出均值 $\\hat{X}=0$ 时均方误差恰好为 $\\mathbb{E}[X^2]=\\sigma^2 \\le D$，完全不需要传输任何信息（0 bit）',
        '指出信道容量 $\\max_{p(x)} I(X;Y)$ 与率失真 $\\min_{p(\\hat{x}|x)} I(X;\\hat{X})$ 在优化变量和优化方向上的对偶',
      ],
      widgetId: 'rate-distortion',
      tags: ['率失真理论', '有损压缩', 'Blahut-Arimoto'],
    },
    {
      id: 'ch05-u2',
      title: '信息瓶颈（IB）与大模型幻觉的信息论根源',
      subtitle: '从 Tishby 信息平面到 ICML 2026 大模型幻觉率失真下界',
      difficulty: 3,
      estimatedMinutes: 14,
      oneLiner: '信息瓶颈把“表征学习”变成带任务相关性的有损压缩，而大模型幻觉正是有限参数容量下被迫进行有损压缩产生的必然副产品。',
      intuition: '普通率失真需要人为指定失真函数 $d(x,\\hat{x})$，但深度学习里什么是“重要信息”？信息瓶颈说：**由下游任务标签 $Y$ 自动定义！** 压缩输入 $X$ 中与 $Y$ 无关的噪声，同时最大化表征 $\\tilde{X}$ 关于 $Y$ 的互信息。',
      formalContent: `### 1. 信息瓶颈原理（Tishby, Pereira & Bialek 2000）
给定联合分布 $p(X,Y)$，寻找压缩表征 $\\tilde{X}$（满足 $Y\\to X\\to\\tilde{X}$），最小化拉格朗日泛函：
$$\\mathcal{L}[p(\\tilde{x}|x)] = I(\\tilde{X}; X) - \\beta I(\\tilde{X}; Y)$$
通过变分求导惊喜地发现，IB 等价于一个特殊率失真问题，其**内生失真度量**正是条件分布间的 KL 散度：
$$d_{\\text{IB}}(x, \\tilde{x}) = D_{\\text{KL}}\\bigl[p(y|x)\\,\\|\\,p(y|\\tilde{x})\\bigr]$$
- **深度学习信息平面（Schwartz-Ziv & Tishby 2017）**：SGD 训练常呈现两阶段——先经历快速**拟合阶段（Drift）**同时抬升 $I(T;X)$ 和 $I(T;Y)$，再进入漫长**压缩阶段（Diffusion）**压低 $I(T;X)$ 以提升泛化。

### 2. 为何大语言模型必然产生幻觉？（ICML 2026 前沿）
把“记住事实集合 $K \\subset U$”建模为成员检验与有损压缩：
- 只要模型想以固定真阳性率/低假阳性率记住 $|K|$ 条无内在压缩规律的随机事实（如人名生日），所需最小参数存储空间存在**率失真信息下界**：
  $$\\text{Bits} \\ge |K|\\cdot \\min_{\\mu_K,\\mu_N} D_{\\text{KL}}(\\mu_K\\|\\mu_N) + o(|K|)$$
- 当模型容量不足以无损装下全部长尾随机事实时，信息论最优的有损压缩策略就是输出**高置信度的假阳性（幻觉）**——这解释了为何单靠堆叠预训练或惩罚机制无法在有限容量下根除稀疏事实幻觉。`,
      boundaryTraps: [
        '在信息瓶颈 $\\mathcal{L}=I(\\tilde{X};X)-\\beta I(\\tilde{X};Y)$ 中，$\\beta$ 越大代表越看重预测精度（压缩越弱，接近记忆）；$\\beta\\to 0$ 代表极端压缩（表征坍缩成常数）。',
        '信息论下界说明：对于**可压缩的结构化规律**（如数学定理），大模型无需线性增长的存储；但对于**不可压缩的任意稀疏事实**（如随机生日），容量不足必然触发率失真权衡下的幻觉。',
      ],
      feynmanPrompt: '用信息瓶颈和率失真理论的语言解释：为什么大语言模型做数学推理可以靠极小参数泛化，却在冷门人名生日上频繁一本正经地胡说八道（幻觉）？',
      feynmanRubric: [
        '区分有规律可压缩的知识与高熵/不可压缩的稀疏随机事实',
        '联系率失真下界说明模型参数容量有限时，记住稀疏事实被迫进行有损压缩，从而必然出现高置信假阳性（幻觉）',
      ],
      tags: ['信息瓶颈', '大模型幻觉', '率失真理论'],
    },
  ],
  exercises: [
    {
      id: 'ch05-ex1',
      chapterId: 'ch05',
      unitId: 'ch05-u1',
      type: 'calculation',
      difficulty: 2,
      title: '高斯信源率失真函数与比特节省计算',
      prompt:
        '设独立同分布高斯信源 $X \\sim \\mathcal{N}(0, \\sigma^2)$，其中 $\\sigma^2 = 16$，采用平方误差失真 $d(x,\\hat{x})=(x-\\hat{x})^2$。\n1. 若要求平均失真不超过 $D_1 = 1$，最小所需编码速率 $R(D_1)$ 是多少 bit/符号？\n2. 若允许失真放宽至 $D_2 = 4$，速率可降低多少 bit/符号？\n3. 若要求 $D_3 = 20$，最小编码速率是多少？',
      referenceAnswer:
        '套用高斯率失真公式 $R(D) = \\max\\bigl(0,\\, \\frac{1}{2}\\log_2\\frac{\\sigma^2}{D}\\bigr)$：\n1. $D_1 = 1 \\le 16$：$R(1) = \\frac{1}{2}\\log_2\\frac{16}{1} = \\frac{1}{2}\\times 4 = 2\\text{ bit/符号}$。\n2. $D_2 = 4 \\le 16$：$R(4) = \\frac{1}{2}\\log_2\\frac{16}{4} = 1\\text{ bit/符号}$，速率降低了 $2 - 1 = 1\\text{ bit/符号}$（失真放大 4 倍正好省 1 bit！）。\n3. $D_3 = 20 > \\sigma^2=16$：$R(20) = 0\\text{ bit/符号}$（恒输出 0 即可满足失真要求）。',
      rubricPoints: [
        '正确写出 $R(D)=\\frac{1}{2}\\log_2(\\sigma^2/D)$',
        '算出 $R(1)=2$ bit、$R(4)=1$ bit（节省 1 bit）',
        '正确判断 $D_3 > \\sigma^2$ 时 $R(20)=0$',
      ],
      hint: '记住经验法则：高斯平方误差下，每增加 1 bit 速率，均方失真下降为原来的 $1/4$（约 6 dB）。',
      tags: ['率失真理论', '高斯信源'],
    },
    {
      id: 'ch05-ex2',
      chapterId: 'ch05',
      unitId: 'ch05-u2',
      type: 'choice',
      difficulty: 2,
      title: '信息瓶颈中的内生失真函数与权衡系数',
      prompt: '在信息瓶颈目标 $\\mathcal{L}[p(\\tilde{x}|x)] = I(\\tilde{X};X) - \\beta I(\\tilde{X};Y)$ 中，下列说法正确的是：',
      options: [
        { id: 'A', text: '$\\beta$ 越大，表征 $\\tilde{X}$ 压缩得越狠，$I(\\tilde{X};X)$ 越接近 0' },
        { id: 'B', text: '信息瓶颈对应的等效失真函数是 $d(x,\\tilde{x}) = D_{\\text{KL}}[p(y|x)\\|p(y|\\tilde{x})]$' },
        { id: 'C', text: '若采用深度神经网络提取表征，后层互信息可以满足 $I(T_2;Y) > I(X;Y)$' },
        { id: 'D', text: '信息瓶颈无需联合分布 $p(X,Y)$ 即可直接定义' },
      ],
      correctOptionIds: ['B'],
      referenceAnswer:
        '选 **B**。$\\beta$ 越大越强调保留关于 $Y$ 的预测信息（压缩变弱），故 A 错；由数据处理不等式，$Y\\to X\\to T_1\\to T_2$ 必满足 $I(T_2;Y)\\le I(T_1;Y)\\le I(X;Y)$，故 C 错；IB 必须依赖任务变量 $Y$ 定义相关度，故 D 错。',
      rubricPoints: ['记住 IB 等效失真为 $D_{\\text{KL}}[p(y|x)\\|p(y|\\tilde{x})]$', '区分 $\\beta$ 方向与 DPI 限制'],
      hint: '检查拉格朗日项 $-\\beta I(\\tilde{X};Y)$ 的正负号，以及马尔可夫链的数据处理不等式。',
      tags: ['信息瓶颈', 'KL散度'],
    },
    {
      id: 'ch05-ex3',
      chapterId: 'ch05',
      unitId: 'ch05-u1',
      type: 'choice',
      difficulty: 2,
      title: '二元信源汉明失真的边界值',
      prompt: '已知二元信源 $X\\sim\\text{Bern}(0.3)$，采用汉明失真 $d(x,\\hat{x})=\\mathbb{I}(x\\neq\\hat{x})$。当允许失真 $D = 0.35$ 时，最小所需编码速率 $R(D)$ 为：',
      options: [
        { id: 'A', text: '$h_b(0.3) - h_b(0.35)$' },
        { id: 'B', text: '$h_b(0.35) - h_b(0.3)$' },
        { id: 'C', text: '$0$' },
        { id: 'D', text: '$1 - h_b(0.35)$' },
      ],
      correctOptionIds: ['C'],
      referenceAnswer:
        '选 **C**。对于 $\\text{Bern}(p)$（$p=0.3\\le 0.5$），$D_{\\max} = \\min(p, 1-p) = 0.3$。只需恒定猜测高概率符号 $\\hat{X}=0$，平均汉明失真就是 $0.3 \\le 0.35$，完全无需传输任何比特，故 $R(0.35)=0$。',
      rubricPoints: ['检查 $D$ 是否超过 $D_{\\max}=\\min(p,1-p)$', '避免盲目代入公式得出负数'],
      hint: '直接恒定输出 0，出错率是多少？与 $D=0.35$ 比一比！',
      tags: ['率失真理论', '有损压缩'],
    },
    {
      id: 'ch05-ex4',
      chapterId: 'ch05',
      unitId: 'ch05-u2',
      type: 'proof',
      difficulty: 3,
      title: '【闭卷易考】率失真、信息瓶颈与大模型幻觉下界的统一阐述',
      prompt:
        '请简要回答以下三个闭卷高频问答：\n1. 写出 Blahut-Arimoto 迭代求解 $R(D)$ 时条件分布 $p(\\hat{x}|x)$ 的指数更新公式，并说明拉格朗日乘子 $\\beta$ 的几何意义；\n2. 深度学习信息平面中，SGD 训练呈现哪两个典型阶段（Drift vs Diffusion）？\n3. 为什么 ICML 2026 论文认为在有限模型容量下，大语言模型记忆稀疏随机事实必然产生“高置信幻觉”？',
      referenceAnswer:
        '1. **Blahut-Arimoto 更新式**：$p(\\hat{x}|x) = \\frac{p(\\hat{x})}{Z(x,\\beta)}e^{-\\beta d(x,\\hat{x})}$，其中 $\\beta = -\\frac{\\delta R}{\\delta D} > 0$ 是 $R(D)$ 曲线在该工作点处切线斜率的相反数。\n2. **信息平面两阶段**：先经历快速**拟合阶段（Drift）**同时增大 $I(T;X)$ 和 $I(T;Y)$；再进入漫长**压缩阶段（Diffusion）**保持 $I(T;Y)$ 而压低 $I(T;X)$ 以提升泛化。\n3. **LLM 幻觉率失真根源**：将记忆事实集合 $K\\subset U$ 视为成员检验，无损存储 $|K|$ 条无规律稀疏事实存在空间下界 $|K|\\cdot\\min D_{\\text{KL}}(\\mu_K\\|\\mu_N) + o(|K|)$ 比特。当参数容量低于该下界时，信息论最优策略只能做有损压缩，表现为对非事实输出高置信假阳性（幻觉）。',
      rubricPoints: [
        '正确写出 $p(\\hat{x}|x)\\propto p(\\hat{x})e^{-\\beta d(x,\\hat{x})}$ 与 $\\beta=-\\delta R/\\delta D$',
        '准确说出 Drift（拟合）与 Diffusion（压缩）两阶段及 $I(T;X),I(T;Y)$ 走势',
        '结合率失真空间下界解释容量不足导致有损压缩与假阳性幻觉',
      ],
      hint: '分三点作答：BA 公式看指数权重与斜率，IB 看两阶段互信息，幻觉看容量下界与有损压缩。',
      tags: ['Blahut-Arimoto', '信息瓶颈', '大模型幻觉'],
    },
  ],
};
