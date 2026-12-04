import type { Chapter } from '../../types/learning';

export const ch05: Chapter = {
  id: 'ch05',
  order: 5,
  moduleId: 'coding-compression',
  moduleTitle: '模块二 · 编码、压缩与表示理论',
  code: 'CH 05',
  title: '率失真理论、信息瓶颈与大模型幻觉',
  subtitle: '有损压缩极限 R(D)、反注水定理、Blahut-Arimoto、信息瓶颈 IB 与 LLM 幻觉下界',
  prerequisites: ['ch02', 'ch04'],
  slides: [],
  units: [
    {
      id: 'ch05-u1',
      title: '率失真函数 R(D)、反注水定理与 Blahut-Arimoto',
      subtitle: '容忍失真 $D$ 时，码率最低能压到多少？多维高斯如何最优分配比特？',
      difficulty: 2,
      estimatedMinutes: 14,
      oneLiner: '无损压缩的下界是 $H(X)$，允许平均失真 $\\le D$ 时的有损压缩下界是最小互信息 $R(D) = \\min_{\\mathbb{E}d(X,\\hat{X})\\le D} I(X;\\hat{X})$。',
      intuition: '传一张高清照片如果只要求肉眼看不糊（允许均方失真 $D$），就不必传完所有熵 $H(X)$。$R(D)$ 是关于 $D$ 单调递减的下凸曲线，与信道容量 $C=\\max_{p(x)} I(X;Y)$ 形成完美的数学对偶！',
      formalContent: `### 1. 率失真定理与 $R(D)$ 核心性质
单字母失真 $d(x,\\hat{x})\\ge 0$（常见：平方误差 $(x-\\hat{x})^2$、汉明失真 $\\mathbb{I}(x\\neq\\hat{x})$）。率失真定理指出操作码率下界等于信息率失真函数：
$$R(D) = R_I(D) = \\min_{p(\\hat{x}|x):\\,\\mathbb{E}[d(X,\\hat{X})]\\le D} I(X;\\hat{X})$$
- **核心性质**：$R(D)$ 非增、下凸；当 $D\\ge D_{\\max} = \\min_{\\hat{x}} \\mathbb{E}[d(X,\\hat{x})]$ 时 $R(D)=0$（只需恒定猜最优常数，无需传输任何比特）；$R(0)\\le H(X)$。

### 2. 三大必考解析解（含多维高斯反注水定理）
- **二元信源 $\\text{Bern}(p)\\,(p\\le 0.5)$ + 汉明失真**：
  $$R(D) = \\begin{cases} h_b(p) - h_b(D), & 0 \\le D \\le p \\\\ 0, & D > p \\end{cases}$$
- **单维高斯信源 $\\mathcal{N}(0,\\sigma^2)$ + 平方误差失真**：
  $$R(D) = \\begin{cases} \\frac{1}{2}\\log_2\\frac{\\sigma^2}{D}, & 0 < D \\le \\sigma^2 \\\\ 0, & D > \\sigma^2 \\end{cases}$$
  （反向测试信道：$X = \\hat{X} + Z$，其中 $\\hat{X}\\sim\\mathcal{N}(0,\\sigma^2-D)$ 与 $Z\\sim\\mathcal{N}(0,D)$ 独立！）
- **多维独立高斯信源的反注水定理（Reverse Water-filling，闭卷大题常客）**：
  设 $X_i\\sim\\mathcal{N}(0,\\sigma_i^2)\\,(i=1,\\dots,m)$ 相互独立，总失真约束 $\\sum_{i=1}^m D_i \\le D$。存在统一水位 $\\lambda$ 使各分量失真为：
  $$D_i = \\min(\\lambda, \\sigma_i^2), \\qquad R(D) = \\sum_{i=1}^m \\frac{1}{2}\\log_2\\frac{\\sigma_i^2}{D_i}$$
  **物理直觉**：能量小到水位以下（$\\sigma_i^2\\le\\lambda$）的微弱分量直接丢弃（给 0 比特，失真等于自身方差），把全部宝贵比特集中用来压缩高方差主分量（正是 PCA / JPEG 丢高频系数的理论根源！）。

### 3. Blahut-Arimoto 迭代与斜率 $-\\beta$
拉格朗日目标 $\\mathcal{F} = I(X;\\hat{X}) + \\beta \\mathbb{E}[d(X,\\hat{X})]$，其中 $\\frac{\\delta R}{\\delta D} = -\\beta$，交替迭代：
$$p_{t+1}(\\hat{x}|x) = \\frac{p_t(\\hat{x})}{Z(x,\\beta)}\\exp\\bigl(-\\beta d(x,\\hat{x})\\bigr), \\quad p_{t+1}(\\hat{x}) = \\sum_x p(x)p_{t+1}(\\hat{x}|x)$$`,
      widgetId: 'rate-distortion',
      workedExample: {
        title: '二维独立高斯信源反注水（Reverse Water-filling）分步求解',
        question:
          '设两个独立高斯分量 $X_1\\sim\\mathcal{N}(0, 4)$、$X_2\\sim\\mathcal{N}(0, 1)$，要求总平方误差失真 $D_1 + D_2 \\le D = 1.5$。求反注水水位 $\\lambda$、各自失真 $(D_1, D_2)$ 及最小总码率 $R(1.5)$。',
        steps: [
          '先试探两分量都超过水位（$\\lambda < \\min(4,1)=1$）：令 $D_1 = D_2 = \\lambda$，则 $2\\lambda = 1.5 \\implies \\lambda = 0.75$。',
          '检查合法性：$0.75 < 1 < 4$，两个分量均满足 $\\lambda < \\sigma_i^2$，试探成立！故 $D_1 = 0.75,\\, D_2 = 0.75$。（注：若题目给 $D = 2.5$，则试探 $\\lambda=1.25 > \\sigma_2^2=1$ 失效，此时必须截断 $D_2 = 1$（给 0 bit），余下 $D_1 = 1.5$！）',
          '代入计算总码率：$R(1.5) = \\frac{1}{2}\\log_2\\frac{4}{0.75} + \\frac{1}{2}\\log_2\\frac{1}{0.75} = \\frac{1}{2}\\log_2\\frac{16}{3} + \\frac{1}{2}\\log_2\\frac{4}{3} = \\frac{1}{2}\\log_2\\frac{64}{9} = 3 - \\log_2 3 \\approx 1.415\\text{ bit}$。',
        ],
        takeaway: '反注水考场做题两步法：**先平分试水位 $\\lambda = D/m$ → 若 $\\lambda$ 淹没了某些小方差分量（$\\lambda \\ge \\sigma_j^2$），就把它们锁死在 $D_j = \\sigma_j^2$（0 bit），再用剩余失真预算重新平分其余大方差分量！**',
      },
      memoryCards: [
        {
          name: '二元信源汉明失真 $R(D)$',
          formula: '$$R(D) = h_b(p) - h_b(D) \\quad (0\\le D\\le p\\le 0.5)$$',
          condition: '$D > p$ 时直接恒猜大概率符号，$R(D)=0$',
        },
        {
          name: '高斯平方误差 $R(D)$ 与反向信道',
          formula: '$$R(D) = \\frac{1}{2}\\log_2\\frac{\\sigma^2}{D} \\quad (0 < D\\le\\sigma^2)$$',
          condition: '反向测试信道 $X = \\hat{X}+Z$，$\\hat{X}\\perp Z$，$\\text{Var}(Z)=D$',
        },
        {
          name: '多维高斯反注水准则',
          formula: '$$D_i = \\min(\\lambda,\\, \\sigma_i^2), \\quad \\sum D_i = D$$',
          condition: '小方差分量直接丢弃给 0 bit，主分量截顶至统一水位 $\\lambda$',
        },
        {
          name: 'Blahut-Arimoto 指数更新与斜率',
          formula: '$$p(\\hat{x}|x) \\propto p(\\hat{x})e^{-\\beta d(x,\\hat{x})}, \\quad \\beta = -\\frac{\\delta R}{\\delta D}$$',
          condition: '$\\beta>0$ 为 $R(D)$ 曲线切线斜率的相反数',
        },
      ],
      boundaryTraps: [
        '高斯率失真构造中，是把原始信源拆成 $X = \\hat{X} + Z$（**反向测试信道**），而不是把 $\\hat{X}$ 写成 $X+Z$！因为后者方差会大于 $\\sigma^2$，反而增加失真。',
        '注意对偶方向：信道容量是固定转移矩阵 $p(y|x)$ 去**最大化**输入分布 $p(x)$ 的互信息；率失真是固定信源分布 $p(x)$ 去**最小化**条件编码分布 $p(\\hat{x}|x)$ 的互信息。',
      ],
      feynmanPrompt: '请解释：为什么当高斯信源允许失真 $D \\ge \\sigma^2$ 时率失真函数 $R(D)=0$？并用“反注水”说明为什么图像压缩应该优先丢弃小方差高频分量。',
      feynmanRubric: [
        '说明直接恒定输出均值 $\\hat{X}=0$ 时均方误差恰好为 $\\mathbb{E}[X^2]=\\sigma^2 \\le D$，完全不需要传输任何信息（0 bit）',
        '结合 $D_i=\\min(\\lambda,\\sigma_i^2)$ 说明低于水位的小方差分量给 0 比特，把码率集中分配给大方差分量',
      ],
      tags: ['率失真理论', '有损压缩', '反注水定理', 'Blahut-Arimoto'],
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
      workedExample: {
        title: '判别信息瓶颈极限情形（$\\beta\\to 0$ vs $\\beta\\to\\infty$）与 DPI 边界',
        question:
          '在马尔可夫链 $Y \\to X \\to \\tilde{X}$ 下最小化 $\\mathcal{L}=I(\\tilde{X};X)-\\beta I(\\tilde{X};Y)$。请分别分析：(1) $\\beta\\to 0$；(2) $\\beta\\to\\infty$ 时的最优表征特性；(3) 为什么信息平面上任意层的坐标都不可能突破 $I(T;Y) \\le I(X;Y)$？',
        steps: [
          '当 $\\beta\\to 0$ 时，目标退化为纯最小化 $I(\\tilde{X};X)$，最优解把所有输入坍缩成单个常数（$\\tilde{X}$ 与 $X$ 独立），此时 $I(\\tilde{X};X)=0,\\, I(\\tilde{X};Y)=0$。',
          '当 $\\beta\\to\\infty$ 时，预测项权重无穷大，模型几乎不做压缩，直接取恒等映射 $\\tilde{X}=X$（或充分统计量），达到最大预测信息 $I(\\tilde{X};Y)=I(X;Y)$。',
          '因前向传播构成马尔可夫链 $Y\\to X\\to T_1\\to\\dots\\to T_L$，由数据处理不等式（DPI）必有 $I(T_L;Y)\\le\\dots\\le I(T_1;Y)\\le I(X;Y)$，信息绝不能凭空增长。',
        ],
        takeaway: '记住信息瓶颈滑块 $\\beta$ 的两极：$\\beta$ 小 = 极度压缩（欠拟合）；$\\beta$ 大 = 极度保真（易过拟合）；所有点都受 DPI 封顶于 $I(X;Y)$。',
      },
      memoryCards: [
        {
          name: '信息瓶颈拉格朗日泛函',
          formula: '$$\\mathcal{L}[p(\\tilde{x}|x)] = I(\\tilde{X};X) - \\beta I(\\tilde{X};Y)$$',
          condition: '$\\beta$ 越大越重预测、压缩越弱',
        },
        {
          name: 'IB 内生失真函数',
          formula: '$$d_{\\text{IB}}(x,\\tilde{x}) = D_{\\text{KL}}[p(y|x)\\,\\|\\,p(y|\\tilde{x})]$$',
          condition: '将 IB 严格纳入率失真框架的桥梁',
        },
        {
          name: '大模型稀疏事实存储下界',
          formula: '$$\\text{Bits} \\ge |K|\\cdot\\min_{\\mu_K,\\mu_N} D_{\\text{KL}}(\\mu_K\\|\\mu_N) + o(|K|)$$',
          condition: '容量不足时被迫有损压缩 $\\to$ 高置信假阳性幻觉',
        },
      ],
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
    {
      id: 'ch05-ex5',
      chapterId: 'ch05',
      unitId: 'ch05-u1',
      type: 'calculation',
      difficulty: 3,
      title: '【闭卷易考】三维独立高斯信源的反注水码率分配',
      prompt:
        '设有 3 个相互独立的零均值高斯分量，方差分别为 $\\sigma_1^2 = 8,\\, \\sigma_2^2 = 2,\\, \\sigma_3^2 = 0.5$。采用总平方误差失真 $D = D_1 + D_2 + D_3 = 2.5$。\n请用反注水定理求出各分量分配到的失真 $(D_1, D_2, D_3)$ 与总最小编码速率 $R(2.5)$（单位：bit）。',
      referenceAnswer:
        '1. **试探水位**：若三者均未淹没，$\\lambda = 2.5/3 \\approx 0.833 > \\sigma_3^2 = 0.5$，说明第 3 分量被水位淹没！\n2. **截断第 3 分量**：令 $D_3 = \\sigma_3^2 = 0.5$（分配 $R_3 = 0$ bit），剩余失真预算 $2.5 - 0.5 = 2.0$ 平分给前两分量得水位 $\\lambda = 2.0/2 = 1.0$。\n3. **验证合法性**：$\\lambda = 1.0 < \\sigma_2^2 = 2 < \\sigma_1^2 = 8$，完全合法！故 $(D_1, D_2, D_3) = (1,\\, 1,\\, 0.5)$。\n4. **总码率**：\n$$R(2.5) = \\frac{1}{2}\\log_2\\frac{8}{1} + \\frac{1}{2}\\log_2\\frac{2}{1} + 0 = 1.5 + 0.5 = 2\\text{ bit}$$',
      rubricPoints: [
        '识别出 $\\sigma_3^2 = 0.5$ 低于水位并令 $D_3 = 0.5$（0 bit）',
        '算出剩余两分量水位 $\\lambda = 1$ 与 $(D_1, D_2, D_3) = (1, 1, 0.5)$',
        '算出总码率 $R(2.5) = 2$ bit',
      ],
      hint: '先用 $2.5/3$ 试水位，发现超过 $0.5$ 后立刻舍弃第 3 个分量再重算水位！',
      tags: ['反注水定理', '率失真理论', '高斯信源'],
    },
  ],
};
