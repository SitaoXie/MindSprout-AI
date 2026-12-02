import type { Chapter } from '../../types/learning';

export const ch03: Chapter = {
  id: 'ch03',
  order: 3,
  moduleId: 'coding-compression',
  moduleTitle: '模块二 · 编码、压缩与表示理论',
  code: 'CH 03',
  title: '离散无记忆信道容量与信道编码定理',
  subtitle: 'BSC/BEC 容量求解、典型集 AEP、随机编码正定理与 Fano 逆定理',
  prerequisites: ['ch02'],
  slides: [
    {
      label: 'Lect.03a 离散无记忆信道与容量',
      pdfPath: '/assets/aistudio/Lect.03a-________e27b8264.pdf',
      pageHint: '22页 · DMC / BSC / BEC',
    },
    {
      label: 'Lect.03b 信道编码定理正逆证明',
      pdfPath: '/assets/aistudio/Lect.03b-________d059f078.pdf',
      pageHint: '40页 · 典型集与随机编码',
    },
  ],
  units: [
    {
      id: 'ch03-u1',
      title: '离散无记忆信道（DMC）与信道容量计算',
      subtitle: '为什么重复码低效，以及 BSC / BEC 容量的解析求解',
      difficulty: 2,
      estimatedMinutes: 12,
      oneLiner: '信道容量 $C=\\max_{p(x)} I(X;Y)$ 是信道单次使用能可靠传输的绝对速度上限，只取决于信道转移矩阵 $p(y|x)$。',
      intuition: '在翻转概率 $\\epsilon$ 的信道上靠“把每个比特重复发 $n$ 遍”确实能让误码率趋于 0，但速率 $1/n\\to 0$（太慢了！）。香农震惊世界的发现是：存在**非零正速率** $C>0$，同时把误码率压到任意接近 0。',
      formalContent: `### 1. 离散无记忆信道（DMC）与容量定义
DMC 满足当前输出仅依赖当前输入：$p(y_i | x_1^i, y_1^{i-1}) = p(y_i | x_i)$，即
$$q(\\mathbf{y}|\\mathbf{x}) = \\prod_{i=1}^n p(y_i|x_i)$$
信道容量定义为所有输入分布上的最大互信息：
$$C = \\max_{p(x)} I(X;Y), \\quad 0 \\le C \\le \\min(\\log|\\mathcal{X}|, \\log|\\mathcal{Y}|)$$

### 2. 两大必考标准信道解析解
- **二元对称信道（BSC，翻转概率 $\\epsilon$）**：
  $$I(X;Y) = H(Y) - H(Y|X) = H(Y) - h_b(\\epsilon) \\le 1 - h_b(\\epsilon)$$
  当输入均匀分布 $p(0)=p(1)=0.5$ 时 $H(Y)=1$ 取等，故：
  $$C_{\\text{BSC}} = 1 - h_b(\\epsilon)\\text{ bit/use}$$
- **二元删除信道（BEC，删除概率 $\\gamma$）**：
  引入指示变量 $E = \\mathbb{I}(Y=e)$（是否被删除），利用 $E$ 是 $Y$ 的函数得：
  $$I(X;Y) = H(X) - H(X|Y,E) = H(X) - \\gamma H(X) = (1-\\gamma)H(X) \\le 1-\\gamma$$
  均匀输入取等，故：
  $$C_{\\text{BEC}} = 1 - \\gamma\\text{ bit/use}$$`,
      boundaryTraps: [
        '在 BSC 中当 $\\epsilon = 1$（100% 翻转）时，信道容量是 $C = 1 - h_b(1) = 1\\text{ bit}$ 而不是 0！因为接收端只要把 0/1 全部取反就能 100% 恢复；真正最差的是 $\\epsilon=0.5$（$C=0$）。',
        '为什么 BEC 容量 $1-\\gamma$ 比同误码率 BSC 的 $1-h_b(\\gamma)$ 更大？因为 BEC **明确告诉了你哪一位丢了**（擦除位置已知），而 BSC 让你不知道哪一位被悄悄翻了。',
      ],
      feynmanPrompt: '请直觉对比：同样是 10% 的受损比例，为什么二元删除信道 BEC($\\gamma=0.1$) 的容量明显高于二元对称信道 BSC($\\epsilon=0.1$)？以及为什么 $\\epsilon=0.9$ 的 BSC 和 $\\epsilon=0.1$ 的容量完全一样？',
      feynmanRubric: [
        '说明 BEC 提供了“出错位置信息”（擦除标记 $e$），而 BSC 不知道错误位置需要额外比特定位',
        '说明 $\\epsilon=0.9$ 只需接收端逐位取反就等价于 $\\epsilon=0.1$，体现 $h_b(\\epsilon)=h_b(1-\\epsilon)$ 的对称性',
      ],
      widgetId: 'entropy-bsc',
      tags: ['信道容量', 'BSC', 'BEC', 'DMC'],
    },
    {
      id: 'ch03-u2',
      title: '信道编码定理：正定理（随机编码）与逆定理（Fano）',
      subtitle: '可达速率 $R \\le C$ 的完整逻辑骨架',
      difficulty: 3,
      estimatedMinutes: 16,
      oneLiner: '速率 $R$ 可达当且仅当 $R \\le C$：逆定理用“DMC独立上界 + Fano不等式”封死上限，正定理用“联合典型集 + 随机编码”证明存在性。',
      intuition: '在 $n$ 维输出空间中，每个发送码字 $\\mathbf{x}$ 经过噪声后会“糊”成一个体积约 $2^{n H(Y|X)}$ 的接收噪声球，而整个典型输出空间总体积约 $2^{n H(Y)}$。不让噪声球互相撞车，最多能塞进的码字个数就是：$$M \\approx \\frac{2^{n H(Y)}}{2^{n H(Y|X)}} = 2^{n I(X;Y)}$$ 这就是速率 $R = \\frac{1}{n}\\log M \\le C$ 的几何本质！',
      formalContent: `### 1. 信道编码定理（Thm 7.15）
$(n, M)$ 码的速率 $R = \\frac{1}{n}\\log M$。速率 $R$ **可达**（存在码序列使 $\\lambda_{\\max}^{(n)}\\to 0$）的充要条件为：$R \\le C$。

### 2. 逆定理（Converse）四步绝杀链
依赖图：$W \\to \\mathbf{X} \\to \\mathbf{Y} \\to \\hat{W}$（$W$ 在 $\\{1,\\dots,M\\}$ 均匀分布）。
1. **展开速率**：$nR = \\log M = H(W) = I(W;\\hat{W}) + H(W|\\hat{W})$。
2. **数据处理 + Fano 不等式**：
   $$nR \\le I(\\mathbf{X};\\mathbf{Y}) + 1 + P_e\\cdot nR$$
3. **DMC 单字母化引理（Lemma 7.16）**：利用无记忆性 $H(\\mathbf{Y}|\\mathbf{X}) = \\sum H(Y_i|X_i)$ 与独立界 $H(\\mathbf{Y})\\le \\sum H(Y_i)$，得
   $$I(\\mathbf{X};\\mathbf{Y}) \\le \\sum_{i=1}^n I(X_i;Y_i) \\le nC$$
4. **得弱逆定理**：
   $$P_e \\ge 1 - \\frac{C + 1/n}{R}$$
   当 $R > C$ 时，$P_e$ 严格有正下界（强逆定理甚至表明 $P_e \\to 1$）。

### 3. 正定理（Achievability）核心引擎
- **强渐近均分性（Strong AEP）**：长序列高概率落入强典型集 $T^n_{[X]\\delta}$，其大小约 $2^{nH(X)}$。
- **联合典型引理（Lemma 7.17）**：若 $\\mathbf{X}'$ 与 $\\mathbf{Y}'$ 独立生成，它们偶然落入联合典型集的概率极小：
  $$\\Pr\\{(\\mathbf{X}',\\mathbf{Y}')\\in T^n_{[XY]\\delta}\\} \\le 2^{-n(I(X;Y)-\\tau)}$$
- **随机编码**：按最优 $p^*(x)$ 独立随机生成 $M = 2^{n(C-\\epsilon)}$ 个码字；联合典型译码时，真码字高概率典型，其余 $M-1$ 个假码字撞车总概率 $\\le M\\cdot 2^{-n(C-\\tau)}\\to 0$。既然随机平均误码率趋于 0，必然**存在**至少一个好码本！`,
      boundaryTraps: [
        'Lemma 7.16（$I(\\mathbf{X};\\mathbf{Y}) \\le \\sum I(X_i;Y_i)$）高度依赖**无记忆性**且**无反馈**；若存在有记忆信道，该不等式不成立。',
        '随机编码证明的是“好码存在”（非构造性证明），而且求平均误码率后还需要通过**删除最差一半码字（Expurgation）**，才能把平均错误率 $P_e\\to 0$ 升级为最大错误率 $\\lambda_{\\max}\\to 0$（速率损失仅 $1/n\\to 0$）。',
      ],
      feynmanPrompt: '请用“输出空间装球”的几何图像解释为什么码本大小 $M$ 不能超过 $2^{n I(X;Y)}$，并说清楚为什么随机编码证明了“平均误码率趋零”就能断言存在确定性的好码。',
      feynmanRubric: [
        '用典型输出集体积 $2^{nH(Y)}$ 除以条件噪声球体积 $2^{nH(Y|X)}$ 直观得到 $2^{nI(X;Y)}$',
        '说明“全码本集合上的期望误码率 $\\to 0$”意味着至少存在一个具体码本其误码率 $\\le$ 期望值',
        '加分点：提及删除最差一半码字从平均误码率过渡到最大误码率',
      ],
      tags: ['信道编码定理', 'Fano逆定理', '随机编码', '典型集'],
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
      unitId: 'ch03-u2',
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
  ],
};
