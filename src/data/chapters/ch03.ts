import type { Chapter } from '../../types/learning';

export const ch03: Chapter = {
  id: 'ch03',
  order: 3,
  moduleId: 'coding-compression',
  moduleTitle: '模块二 · 编码、压缩与表示理论',
  code: 'CH 03',
  title: '离散无记忆信道容量与信道编码定理',
  subtitle: 'BSC/BEC与弱对称信道容量、Fano逆定理四步链与强典型集随机编码',
  prerequisites: ['ch02'],
  slides: [],
  units: [
    {
      id: 'ch03-u1',
      title: '离散无记忆信道（DMC）与信道容量解析速算',
      subtitle: 'BSC / BEC 与闭卷大杀器：弱对称信道容量通用闭式解',
      difficulty: 2,
      estimatedMinutes: 12,
      oneLiner: '信道容量 $C=\\max_{p(x)} I(X;Y)$ 是信道单次使用能可靠传输的绝对速度上限，只取决于信道转移矩阵 $p(y|x)$。',
      intuition: '在翻转概率 $\\epsilon$ 的信道上靠“把每个比特重复发 $n$ 遍”确实能让误码率趋于 0，但速率 $1/n\\to 0$（太慢了！）。香农震惊世界的发现是：存在**非零正速率** $C>0$，同时把误码率压到任意接近 0。',
      formalContent: `### 1. 离散无记忆信道（DMC）与容量定义
DMC 满足当前输出仅依赖当前输入：$p(y_i | x_1^i, y_1^{i-1}) = p(y_i | x_i)$，即 $q(\\mathbf{y}|\\mathbf{x}) = \\prod_{i=1}^n p(y_i|x_i)$。信道容量：
$$C = \\max_{p(x)} I(X;Y), \\quad 0 \\le C \\le \\min(\\log|\\mathcal{X}|, \\log|\\mathcal{Y}|)$$

### 2. 三大必考解析信道（一网打尽闭卷容量题！）
- **二元对称信道（BSC，翻转概率 $\\epsilon$）**：均匀输入取等，
  $$C_{\\text{BSC}} = 1 - h_b(\\epsilon)\\text{ bit/use}$$
- **二元删除信道（BEC，删除概率 $\\gamma$）**：引入擦除指示 $E=\\mathbb{I}(Y=e)$，均匀输入取等，
  $$C_{\\text{BEC}} = 1 - \\gamma\\text{ bit/use}$$
- **弱对称信道通用闭式公式（闭卷秒杀神器）**：若转移矩阵 $P=[p(y|x)]$ 的**每一行都是彼此的排列**（行熵全等于 $H(\\mathbf{r})$），且**每一列之和相等**，则均匀输入 $p^*(x)=1/|\\mathcal{X}|$ 必使 $Y$ 均匀分布，直接得：
  $$C = \\log|\\mathcal{Y}| - H(\\mathbf{r})$$
  *直觉特例（无噪打字机信道）*：26 个字母每个以 $1/2$ 概率输出自身、$1/2$ 概率输出下一个字母，每行熵 $H(\\mathbf{r})=1$，故 $C = \\log_2 26 - 1 = \\log_2 13$（只挑 13 个隔一个选的字母就能零差错传输！）。`,
      widgetId: 'entropy-bsc',
      workedExample: {
        title: '用弱对称公式 10 秒拿下三元循环噪声信道容量',
        question:
          '某三元信道输入输出字母表均为 $\\{0,1,2\\}$，转移概率矩阵每行都是 $(0.5,\\, 0.25,\\, 0.25)$ 的循环移位，且每列之和均为 $1$。求信道容量 $C$（单位：bit/use）。',
        steps: [
          '核对弱对称条件：所有行均为 $(0.5, 0.25, 0.25)$ 的排列（行熵相同），所有列和相等（均为 1），满足弱对称！',
          '算单行熵：$H(\\mathbf{r}) = -0.5\\log_2 0.5 - 2\\times 0.25\\log_2 0.25 = 0.5 + 1.0 = 1.5\\text{ bit}$。',
          '直接套公式：$C = \\log_2|\\mathcal{Y}| - H(\\mathbf{r}) = \\log_2 3 - 1.5 \\approx 0.085\\text{ bit/use}$，最优输入为均匀分布 $(1/3,1/3,1/3)$。',
        ],
        takeaway: '考场见转移矩阵先看两眼：行是不是互相重排？列和是不是相等？都满足直接写 $C = \\log|\\mathcal{Y}| - H(\\text{任意一行})$！',
      },
      memoryCards: [
        {
          name: 'BSC 信道容量',
          formula: '$$C_{\\text{BSC}} = 1 - h_b(\\epsilon)$$',
          condition: '$\\epsilon=0.5$ 时为 0；$\\epsilon=1$ 时仍为 1 bit',
        },
        {
          name: 'BEC 信道容量',
          formula: '$$C_{\\text{BEC}} = 1 - \\gamma$$',
          condition: '擦除位置已知，故容量恒大于同参数 BSC',
        },
        {
          name: '弱对称信道容量通用解',
          formula: '$$C = \\log|\\mathcal{Y}| - H(\\mathbf{r})$$',
          condition: '各行互为排列 + 各列和相等，均匀输入达容',
        },
      ],
      boundaryTraps: [
        '在 BSC 中当 $\\epsilon = 1$（100% 翻转）时，信道容量是 $C = 1 - h_b(1) = 1\\text{ bit}$ 而不是 0！因为接收端只要把 0/1 全部取反就能 100% 恢复；真正最差的是 $\\epsilon=0.5$（$C=0$）。',
        '为什么 BEC 容量 $1-\\gamma$ 比同误码率 BSC 的 $1-h_b(\\gamma)$ 更大？因为 BEC **明确告诉了你哪一位丢了**（擦除位置已知），而 BSC 让你不知道哪一位被悄悄翻了。',
      ],
      feynmanPrompt: '请直觉对比：同样是 10% 的受损比例，为什么二元删除信道 BEC($\\gamma=0.1$) 的容量明显高于二元对称信道 BSC($\\epsilon=0.1$)？以及为什么 $\\epsilon=0.9$ 的 BSC 和 $\\epsilon=0.1$ 的容量完全一样？',
      feynmanRubric: [
        '说明 BEC 提供了“出错位置信息”（擦除标记 $e$），而 BSC 不知道错误位置需要额外比特定位',
        '说明 $\\epsilon=0.9$ 只需接收端逐位取反就等价于 $\\epsilon=0.1$，体现 $h_b(\\epsilon)=h_b(1-\\epsilon)$ 的对称性',
      ],
      tags: ['信道容量', 'BSC', 'BEC', '弱对称信道'],
    },
    {
      id: 'ch03-u2',
      title: '信道编码逆定理：为什么 $R > C$ 必败？',
      subtitle: 'DMC 单字母化引理（Lemma 7.16）+ Fano 封顶四步绝杀链',
      difficulty: 3,
      estimatedMinutes: 11,
      oneLiner: '逆定理把“跨 $n$ 维码字块”通过无记忆性拆成 $n$ 个单次使用之和 $nC$，再用 Fano 不等式死死锁住：只要 $R > C$，误码率就有不可逾越的正下界。',
      intuition: '好比一条单车道每秒最多过 1 辆车（容量 $C$）。就算你把 1000 辆车编成一个超长车队（长 $n$ 分块编码），只要发车速率 $R > C$，出口必然堵死并按比例丢车。',
      formalContent: `### 1. 信道编码定理陈述（Thm 7.15）
$(n, M)$ 码的速率 $R = \\frac{1}{n}\\log M$。速率 $R$ **可达**（存在码序列使最大错误率 $\\lambda_{\\max}^{(n)}\\to 0$）的充要条件为：$R \\le C$。

### 2. 逆定理（Converse）四步绝杀链（闭卷证明高频题）
马尔可夫链：$W \\to \\mathbf{X} \\to \\mathbf{Y} \\to \\hat{W}$（等概消息 $W\\in\\{1,\\dots,M\\}$）。
1. **展开速率**：$nR = \\log M = H(W) = I(W;\\hat{W}) + H(W|\\hat{W})$。
2. **DPI + Fano 不等式**：由 $I(W;\\hat{W})\\le I(\\mathbf{X};\\mathbf{Y})$ 与 $H(W|\\hat{W})\\le 1 + P_e\\cdot nR$，得：
   $$nR \\le I(\\mathbf{X};\\mathbf{Y}) + 1 + P_e\\cdot nR$$
3. **DMC 单字母化引理（Lemma 7.16）**：利用无记忆性 $H(\\mathbf{Y}|\\mathbf{X}) = \\sum H(Y_i|X_i)$ 与独立界 $H(\\mathbf{Y})\\le \\sum H(Y_i)$：
   $$I(\\mathbf{X};\\mathbf{Y}) \\le \\sum_{i=1}^n I(X_i;Y_i) \\le nC$$
4. **导出弱逆定理**：
   $$P_e \\ge 1 - \\frac{C + 1/n}{R}$$
   当 $R > C$ 时，$n\\to\\infty$ 仍有 $P_e \\ge 1 - C/R > 0$（强逆定理进一步证明 $R > C$ 时 $P_e\\to 1$）。`,
      workedExample: {
        title: '用弱逆定理估算超速传输的不可逾越误码底线',
        question:
          '在容量为 $C = 0.5\\text{ bit/use}$ 的无记忆信道上，某工程师试图以速率 $R = 0.8\\text{ bit/use}$ 进行超长块编码传输（$n\\to\\infty$）。根据弱逆定理，平均译码误码率 $P_e$ 至少是多少？',
        steps: [
          '直接写出弱逆定理下界：$P_e \\ge 1 - \\frac{C + 1/n}{R}$。',
          '令块长 $n\\to\\infty$，项 $1/n \\to 0$，下界化简为 $P_e \\ge 1 - \\frac{C}{R}$。',
          '代入 $C = 0.5,\\, R = 0.8$：$P_e \\ge 1 - \\frac{0.5}{0.8} = 0.375$（至少有 37.5% 的块必然译错，再花哨的编码也救不了！）。',
        ],
        takeaway: '默写逆定理 4 步只需背住 4 个关键词：**展开 $H(W)$ → DPI+Fano → DMC 单字母化 $\\le nC$ → 移项解 $P_e$**。',
      },
      memoryCards: [
        {
          name: 'DMC 单字母化引理（Lemma 7.16）',
          formula: '$$I(\\mathbf{X};\\mathbf{Y}) \\le \\sum_{i=1}^n I(X_i;Y_i) \\le nC$$',
          condition: '需无记忆且无反馈；输入独立时取等',
        },
        {
          name: '弱逆定理误码率下界',
          formula: '$$P_e \\ge 1 - \\frac{C + 1/n}{R}$$',
          condition: '$R > C$ 时 $P_e$ 远离 0（强逆定理甚至 $P_e\\to 1$）',
        },
      ],
      boundaryTraps: [
        'Lemma 7.16（$I(\\mathbf{X};\\mathbf{Y}) \\le \\sum I(X_i;Y_i)$）高度依赖**无记忆性**且**无反馈**；不过有意思的是，即使加入反馈（Feedback），DMC 的信道容量 $C$ 依然不会增大！',
      ],
      feynmanPrompt: '请不用看公式，口述证明“速率 $R > C$ 时无法无差错传输”的四步逻辑链，并说明 DMC 的无记忆性用在了哪一步。',
      feynmanRubric: [
        '串联 $nR = H(W) = I(W;\\hat{W}) + H(W|\\hat{W})$、DPI 与 Fano 不等式',
        '明确指出无记忆性用于把 $H(\\mathbf{Y}|\\mathbf{X})$ 拆成 $\\sum H(Y_i|X_i)$ 从而导出 $I(\\mathbf{X};\\mathbf{Y})\\le nC$',
      ],
      tags: ['信道编码定理', 'Fano逆定理', 'DMC'],
    },
    {
      id: 'ch03-u3',
      title: '强典型集 AEP、联合典型引理与随机编码正定理',
      subtitle: '几何装球直觉、随机码本存在性证明与删码法（Expurgation）',
      difficulty: 3,
      estimatedMinutes: 12,
      oneLiner: '正定理用“输出空间装噪声球”的几何直觉证明：按最优 $p^*(x)$ 随机生成 $2^{n(C-\\epsilon)}$ 个长码字，假码字撞车总概率趋于 0，故必存在逼近容量的好码！',
      intuition: '在 $n$ 维输出空间中，每个发送码字 $\\mathbf{x}$ 经过噪声后会“糊”成一个体积约 $2^{n H(Y|X)}$ 的接收噪声球，而整个典型输出空间总体积约 $2^{n H(Y)}$。不让噪声球互相撞车，最多能塞进的码字个数就是：$$M \\approx \\frac{2^{n H(Y)}}{2^{n H(Y|X)}} = 2^{n I(X;Y)}$$ 这就是 $R = \\frac{1}{n}\\log M \\le C$ 的几何灵魂！',
      formalContent: `### 1. 强渐近均分性（Strong AEP）与联合典型引理
- **强典型集 $T^n_{[X]\\delta}$**：每个符号经验频率都在真实概率 $p(x)$ 的 $\\delta$ 邻域内的长序列集合，其高概率涵盖全空间，且集合大小约：
  $$|T^n_{[X]\\delta}| \\approx 2^{n H(X)}$$
- **联合典型引理（Lemma 7.17，正定理核心引擎）**：若 $\\mathbf{X}'$ 与 $\\mathbf{Y}'$ 分别按边缘分布 $p(x)$ 和 $p(y)$ **独立生成**，它们偶然同时落入联合典型集的撞车概率呈指数衰减：
  $$\\Pr\\bigl\\{(\\mathbf{X}',\\mathbf{Y}')\\in T^n_{[XY]\\delta}\\bigr\\} \\le 2^{-n(I(X;Y)-\\tau)}$$

### 2. 香农随机编码三步法（Achievability）
1. **随机造码本**：按达容分布 $p^*(x)$ 独立随机生成 $M = 2^{nR}$ 个长 $n$ 码字（$R < C$）。
2. **联合典型译码**：收到 $\\mathbf{y}$ 后寻找唯一与 $\\mathbf{y}$ 联合典型的码字 $\\mathbf{x}(w)$。出错仅有两种可能：
   - **漏检 $E_1$**：真码字与 $\\mathbf{y}$ 不典型（由大数律，概率 $\\to 0$）；
   - **撞车 $E_2$**：某个假码字偶然与 $\\mathbf{y}$ 联合典型（联合界给出总概率 $\\le (M-1)\\cdot 2^{-n(C-\\tau)} < 2^{-n(C - R - \\tau)} \\to 0$！）。
3. **平均 $\\to$ 存在 $\\to$ 最大误码率**：既然全随机码本的期望误码率 $\\to 0$，必**存在**至少一个确定好码本平均误码率 $P_e\\to 0$；再**删去最差的一半码字（Expurgation）**，剩余 $M/2$ 个码字的最大误码率 $\\lambda_{\\max} \\le 2P_e \\to 0$，而速率仅损失 $\\frac{1}{n}\\to 0$！`,
      workedExample: {
        title: '用联合典型引理估算随机码本撞车概率指数',
        question:
          '设某 DMC 最优互信息 $I(X;Y) = 0.7\\text{ bit/use}$，现按 $p^*(x)$ 随机生成码率 $R = 0.5\\text{ bit/use}$ 的码本（块长 $n = 100$，忽略小量 $\\tau$）。估算所有假码字发生误判撞车的联合界概率上界。',
        steps: [
          '码本总码字数 $M = 2^{nR} = 2^{100\\times 0.5} = 2^{50}$，故假码字至多 $M - 1 < 2^{50}$ 个。',
          '由联合典型引理，单个独立假码字与接收串 $\\mathbf{y}$ 偶然联合典型的概率上界约为 $2^{-nI(X;Y)} = 2^{-70}$。',
          '应用并集界（Union Bound）：$P(E_2) \\le (M-1)\\cdot 2^{-nI(X;Y)} < 2^{50}\\cdot 2^{-70} = 2^{-20} \\approx 9.5\\times 10^{-7}$！可见只要 $R < C$，增大块长 $n$ 即可让误码率指数级归零。',
        ],
        takeaway: '正定理的数学魔力全在指数相减：$2^{nR}\\cdot 2^{-nC} = 2^{-n(C-R)}$——只要 $R<C$，指数严格为负，长码必收敛！',
      },
      memoryCards: [
        {
          name: '联合典型引理撞车概率',
          formula: '$$\\Pr\\{(\\mathbf{X}\',\\mathbf{Y}\')\\in T^n_{[XY]\\delta}\\} \\le 2^{-n(I(X;Y)-\\tau)}$$',
          condition: '$\\mathbf{X}\',\\mathbf{Y}\'$ 独立生成时指数为 $-nI(X;Y)$',
        },
        {
          name: '随机编码假码字总错率上界',
          formula: '$$P(E_2) \\le (M-1)\\cdot 2^{-n(C-\\tau)} < 2^{-n(C-R-\\tau)}$$',
          condition: '$R < C$ 时随 $n\\to\\infty$ 指数趋于 0',
        },
        {
          name: '删码法（Expurgation）升级技巧',
          formula: '删去最差一半码字 $\\implies \\lambda_{\\max} \\le 2P_e,\\, R\' = R - \\frac{1}{n}$',
          condition: '将平均误码率 $P_e\\to 0$ 强化为最大误码率 $\\lambda_{\\max}\\to 0$',
        },
      ],
      boundaryTraps: [
        '随机编码证明的是“好码存在”（非构造性存在证明），并不直接给出低复杂度译码算法（现代逼近香农限的实用构造码是 Turbo、LDPC 和 Polar 码）。',
        '切勿混淆“平均误码率 $P_e$”与“最大误码率 $\\lambda_{\\max}$”：从前者升级到后者靠的是**删除最差一半码字（马尔可夫不等式）**，速率仅减少 $1/n\\to 0$。',
      ],
      feynmanPrompt: '请用“输出空间装球”的几何图像解释为什么码本大小 $M$ 不能超过 $2^{n I(X;Y)}$，并说清楚为什么随机编码证明了“平均误码率趋零”就能断言存在确定性的好码。',
      feynmanRubric: [
        '用典型输出集体积 $2^{nH(Y)}$ 除以条件噪声球体积 $2^{nH(Y|X)}$ 直观得到 $2^{nI(X;Y)}$',
        '说明“全码本集合上的期望误码率 $\\to 0$”意味着至少存在一个具体码本其误码率 $\\le$ 期望值',
        '提及删除最差一半码字从平均误码率过渡到最大误码率',
      ],
      tags: ['随机编码', '典型集', '信道编码定理'],
    },
  ],
  exercises: [
    {
      id: 'ch03-ex1',
      chapterId: 'ch03',
      unitId: 'ch03-u1',
      type: 'choice',
      difficulty: 2,
      title: '高翻转率 BSC 信道的容量认知边界',
      prompt: '考虑一个二元对称信道 BSC，其比特翻转概率为 $\\epsilon = 0.9$。该信道的信道容量 $C$ 等于：',
      options: [
        { id: 'A', text: '$0$ bit/use（因为错得比对的多，无法通信）' },
        { id: 'B', text: '$0.1$ bit/use' },
        { id: 'C', text: '$1 - h_b(0.1) \\approx 0.531$ bit/use' },
        { id: 'D', text: '$0.9$ bit/use' },
      ],
      correctOptionIds: ['C'],
      referenceAnswer:
        '选 **C**。由 $C_{\\text{BSC}} = 1 - h_b(\\epsilon)$ 及对称性 $h_b(0.9)=h_b(0.1)\\approx 0.469$，得 $C\\approx 0.531$ bit/use。接收端只需将收到比特全部翻转，就把 $\\epsilon=0.9$ 转化为 $\\epsilon=0.1$。',
      rubricPoints: ['记住 $h_b(\\epsilon)=h_b(1-\\epsilon)$', '理解确定性翻转不损失信息'],
      hint: '如果信道每次都把 0 变成 1、1 变成 0，它还算坏信道吗？',
      tags: ['BSC', '信道容量'],
    },
    {
      id: 'ch03-ex2',
      chapterId: 'ch03',
      unitId: 'ch03-u1',
      type: 'calculation',
      difficulty: 2,
      title: '级联二元删除信道的等效容量',
      prompt:
        '将两个独立的二元删除信道 BEC 串联使用，第一级删除概率为 $\\gamma_1 = 0.2$，第二级对未删除比特的删除概率为 $\\gamma_2 = 0.25$（已删除符号 $e$ 经过第二级仍为 $e$）。求该级联信道的信道容量 $C$（单位：bit/use）。',
      referenceAnswer:
        '比特成功通过两级都不被删除的概率为 $(1-\\gamma_1)(1-\\gamma_2) = 0.8 \\times 0.75 = 0.6$，故等效总删除概率为 $\\gamma_{\\text{eff}} = 1 - 0.6 = 0.4$。\n级联后仍为 BEC，其信道容量为：\n$$C = 1 - \\gamma_{\\text{eff}} = 0.6\\text{ bit/use}$$',
      rubricPoints: ['算出存活概率 $(1-0.2)(1-0.25)=0.6$', '套用 BEC 容量公式 $C=1-\\gamma_{\\text{eff}}=0.6$'],
      hint: '把两级串联化简为一个等效单级 BEC，先算“未被删除”的概率。',
      tags: ['BEC', '信道容量'],
    },
    {
      id: 'ch03-ex3',
      chapterId: 'ch03',
      unitId: 'ch03-u2',
      type: 'proof',
      difficulty: 3,
      title: '证明 DMC 的互信息可加性上界（Lemma 7.16）',
      prompt:
        '对于无反馈的离散无记忆信道（满足 $p(\\mathbf{y}|\\mathbf{x}) = \\prod_{i=1}^n p(y_i|x_i)$），请严格证明：\n$$I(\\mathbf{X};\\mathbf{Y}) \\le \\sum_{i=1}^n I(X_i; Y_i)$$\n并指出等号成立的充分条件。',
      referenceAnswer:
        '由互信息定义与链式法则：\n$$I(\\mathbf{X};\\mathbf{Y}) = H(\\mathbf{Y}) - H(\\mathbf{Y}|\\mathbf{X})$$\n第一项由熵的独立界有 $H(\\mathbf{Y}) \\le \\sum_{i=1}^n H(Y_i)$。\n第二项利用 DMC 条件独立分解 $p(\\mathbf{y}|\\mathbf{x}) = \\prod_{i=1}^n p(y_i|x_i)$，有：\n$$H(\\mathbf{Y}|\\mathbf{X}) = \\sum_{i=1}^n H(Y_i | Y_1^{i-1}, \\mathbf{X}) = \\sum_{i=1}^n H(Y_i | X_i)$$\n两式相减即得：\n$$I(\\mathbf{X};\\mathbf{Y}) \\le \\sum_{i=1}^n \\bigl(H(Y_i) - H(Y_i|X_i)\\bigr) = \\sum_{i=1}^n I(X_i;Y_i)$$\n**等号成立条件**：输出分量 $Y_1,\\dots,Y_n$ 相互独立（充分条件为输入分量 $X_1,\\dots,X_n$ 相互独立）。',
      rubricPoints: [
        '拆写 $I(\\mathbf{X};\\mathbf{Y})=H(\\mathbf{Y})-H(\\mathbf{Y}|\\mathbf{X})$',
        '用独立界放缩 $H(\\mathbf{Y})\\le \\sum H(Y_i)$',
        '用 DMC 无记忆性化简 $H(\\mathbf{Y}|\\mathbf{X})=\\sum H(Y_i|X_i)$',
        '指出 $Y_i$（或 $X_i$）独立时取等',
      ],
      hint: '把 $I(\\mathbf{X};\\mathbf{Y})$ 写成 $H(\\mathbf{Y})-H(\\mathbf{Y}|\\mathbf{X})$，两项分别展开。',
      tags: ['信道编码定理', 'DMC', '链式法则'],
    },
    {
      id: 'ch03-ex4',
      chapterId: 'ch03',
      unitId: 'ch03-u3',
      type: 'multi',
      difficulty: 2,
      title: '【闭卷易考】强典型集、随机编码与弱/强逆定理辨析',
      prompt: '关于离散无记忆信道（DMC）信道编码定理的正逆证明，下列哪些陈述准确无误？（多选）',
      options: [
        { id: 'A', text: '弱逆定理表明当 $R>C$ 时平均误码率存在严格正下界 $P_e\\ge 1-\\frac{C+1/n}{R}$；强逆定理进一步表明 $R\\ge C+\\epsilon$ 时 $P_e\\to 1$' },
        { id: 'B', text: '强典型集 $T^n_{[X]\\delta}$ 的大小渐近约为 $2^{nH(X)}$，且独立生成的 $(\\mathbf{X}\',\\mathbf{Y}\')$ 落入联合典型集的概率上界为 $2^{-n(I(X;Y)-\\tau)}$' },
        { id: 'C', text: '若采用重复码把每个比特在 BSC($\\epsilon=0.1$) 上重复发送 $n$ 次，当 $n\\to\\infty$ 时既能让 $P_e\\to 0$，又能达到信道容量 $C=1-h_b(0.1)$' },
        { id: 'D', text: '离散信道定义 I（转移概率 $p(y|x)$）与定义 II（确定函数加独立噪声 $Y=\\alpha(X,Z), Z\\perp X$）在信息论意义上等价' },
      ],
      correctOptionIds: ['A', 'B', 'D'],
      referenceAnswer:
        '选 **A、B、D**。重复码虽然当 $\\epsilon<0.5$ 时可以让 $P_e\\to 0$，但其编码速率 $R=1/n\\to 0$，远低于非零信道容量 $C=1-h_b(0.1)$，故 C 错！',
      rubricPoints: ['区分弱逆与强逆定理结论', '牢记联合典型引理指数 $2^{-nI(X;Y)}$', '明确重复码速率趋于 0'],
      hint: '检查重复码的速率 $R=\\frac{1}{n}$ 在 $n\\to\\infty$ 时趋于多少。',
      tags: ['信道编码定理', '典型集', 'Fano逆定理'],
    },
    {
      id: 'ch03-ex5',
      chapterId: 'ch03',
      unitId: 'ch03-u1',
      type: 'calculation',
      difficulty: 2,
      title: '【闭卷易考】弱对称四元噪声信道容量速算',
      prompt:
        '考虑四元输入/输出信道 $\\mathcal{X}=\\mathcal{Y}=\\{0,1,2,3\\}$，其转移概率矩阵为循环矩阵，第一行为 $(1/2,\\, 1/4,\\, 1/8,\\, 1/8)$，其余各行由上一行循环右移一位得到。\n请判断该信道是否为弱对称信道，并求出其信道容量 $C$（单位：bit/use）及达容输入分布。',
      referenceAnswer:
        '1. **弱对称判定**：每行都是 $(1/2, 1/4, 1/8, 1/8)$ 的排列，且每列元素之和均为 $1/2+1/4+1/8+1/8 = 1$（相等），故为弱对称信道。\n2. **容量计算**：单行熵 $H(\\mathbf{r}) = \\frac{1}{2}(1) + \\frac{1}{4}(2) + 2\\cdot\\frac{1}{8}(3) = 1.75\\text{ bit}$。\n因此：\n$$C = \\log_2|\\mathcal{Y}| - H(\\mathbf{r}) = \\log_2 4 - 1.75 = 2 - 1.75 = 0.25\\text{ bit/use}$$\n达容输入分布为均匀分布 $p^*(x) = (1/4, 1/4, 1/4, 1/4)$。',
      rubricPoints: [
        '验证行互为排列且列和相等',
        '算出单行熵 $H(\\mathbf{r}) = 1.75\\text{ bit}$',
        '套用 $C=\\log_2 4 - 1.75 = 0.25\\text{ bit/use}$ 并指出均匀输入',
      ],
      hint: '检查行排列与列和，再用 $C = \\log_2|\\mathcal{Y}| - H(\\text{第一行})$ 秒算！',
      tags: ['弱对称信道', '信道容量'],
    },
  ],
};
