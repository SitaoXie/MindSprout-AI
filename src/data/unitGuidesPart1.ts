import type { UnitPedagogicalGuide } from '../types/learning';

/**
 * Zero-to-one guided scaffolding for Stages 1 & 2 (U01 - U05: 13 micro-units).
 * Each unit starts from plain-Chinese symbol decoding and a 30-second toy calculation.
 */
export const UNIT_GUIDES_PART_1: Record<string, UnitPedagogicalGuide> = {
  'ch01-u1': {
    prerequisiteTip: '只需知道中学的对数运算：$\\log_2 2 = 1,\\; \\log_2 4 = 2,\\; \\log_2 8 = 3$。',
    coreFormulas: [
      {
        title: '自信息量（单个事件的意外程度）',
        formula: '$$I(a) = -\\log_2 P(a) = \\log_2 \\frac{1}{P(a)}$$',
        oneLineRead: '越稀奇、概率越小的事一旦发生，带给你的“惊喜比特数”越大。',
      },
      {
        title: '单事件互信息（收到线索后消除了多少不确定性）',
        formula: '$$I(a; b) = I(a) - I(a|b) = \\log_2 \\frac{P(a|b)}{P(a)}$$',
        oneLineRead: '看线索前的不确定性，减去看线索后还剩下的不确定性。',
      },
    ],
    symbolGlossary: [
      { symbol: '$P(a)$', plainName: '先验概率', meaning: '没收到任何线索前，事件 $a$ 发生的概率' },
      { symbol: '$I(a)$', plainName: '自信息量（bit）', meaning: '事件 $a$ 发生所消除的不确定性；$P=1$ 时为 0' },
      { symbol: '$P(a|b)$', plainName: '后验概率', meaning: '看到线索 $b$ 之后，更新出来的事件 $a$ 概率' },
      { symbol: '$I(a;b)$', plainName: '单事件互信息', meaning: '线索 $b$ 帮我们省下的比特数（可能为负！）' },
    ],
    warmupExample: {
      title: '30 秒手算：掷均匀硬币 vs 掷 8 面骰子',
      setup: '假设事件 $A$ 是“均匀硬币正面朝上”($P=1/2$)，事件 $B$ 是“8 面均匀骰子掷出 1 点”($P=1/8$)。',
      steps: [
        '算硬币正面：$I(A) = \\log_2(1 / \\tfrac{1}{2}) = \\log_2 2 = 1\\text{ bit}$（只需 1 个二进制位 0/1 就能记下）。',
        '算 8 面骰子：$I(B) = \\log_2(1 / \\tfrac{1}{8}) = \\log_2 8 = 3\\text{ bit}$（恰好需要 3 个二进制位 `000`–`111`）。',
        '如果骰子是灌铅的，100% 出 1 点 ($P=1$)，则 $I = -\\log_2 1 = 0\\text{ bit}$——完全不意外！',
      ],
      result: '直观记住：概率每砍半一次，自信息就多 $1\\text{ bit}$。',
    },
    quickCheck: {
      question: '以下哪件事包含的「香农自信息量」最大？',
      options: [
        { id: 'A', text: '太阳明天从东边升起（概率 $P \\approx 1$）' },
        { id: 'B', text: '抛一枚均匀硬币出现正面（概率 $P = 1/2$）' },
        { id: 'C', text: '从 16 张牌里盲抽恰好抽中黑桃 A（概率 $P = 1/16$）' },
      ],
      correctOptionId: 'C',
      explanation: '香农自信息只看概率大小：$\\log_2 16 = 4\\text{ bit} > \\log_2 2 = 1\\text{ bit} > \\log_2 1 = 0\\text{ bit}$，和这件事在人类眼里“重不重要”无关。',
    },
  },

  'ch01-u2': {
    prerequisiteTip: '只需记住刚学的“比特数衡量信息量”，这一节零公式推演，全靠生活类比。',
    coreFormulas: [
      {
        title: '香农可靠通信的总天花板',
        formula: '$$H(S) \\le R < C$$',
        oneLineRead: '先把原始数据压到不低于信源熵 $H(S)$，只要发送速率 $R$ 小于信道容量 $C$，就能几乎零错误传过去。',
      },
    ],
    symbolGlossary: [
      { symbol: '$H(S)$', plainName: '信源熵', meaning: '数据压缩的理论极限，再压就会丢信息' },
      { symbol: '$R$', plainName: '传输码率', meaning: '实际每秒/每次发送的比特数' },
      { symbol: '$C$', plainName: '信道容量', meaning: '带噪通道能承受的最高可靠速率上限' },
      { symbol: '信源/信道编码', plainName: '先抽真空，再包气泡膜', meaning: '信源编码去杂乱冗余，信道编码加可控纠错码' },
    ],
    warmupExample: {
      title: '30 秒类比：用微信发一张 10MB 照片过地铁弱网',
      setup: '假设原图 10MB 里有大量重复蓝天像素，而地铁隧道里信号丢包严重。',
      steps: [
        '第一步（信源编码 / 有效性）：先用压缩算法把重复蓝天压成 1MB，省流量。',
        '第二步（信道编码 / 可靠性）：再按数学规律补上 0.2MB 纠错校验位，即使隧道丢几个包也能算回来。',
        '两步并不白折腾：原图的冗余是杂乱的不能纠错，必须“先清杂物，再装结构化防撞条”。',
      ],
      result: '通信系统 = 有效性（压短）+ 可靠性（抗噪）+ 保密性（加密）+ 认证性（防伪）。',
    },
    quickCheck: {
      question: '把音频先做 MP3 压缩、再加纠错校验码发出去，这两步分别服务于什么目标？',
      options: [
        { id: 'A', text: '先提升可靠性，再提升有效性' },
        { id: 'B', text: '先提升有效性（去统计冗余），再提升可靠性（加结构化纠错冗余）' },
        { id: 'C', text: '两步效果互相抵消，纯粹浪费算力' },
      ],
      correctOptionId: 'B',
      explanation: '压缩去的是无序自然冗余（信源编码→有效性），纠错加的是有数学结构的校验位（信道编码→可靠性），二者各司其职！',
    },
  },

  'ch02-u1': {
    prerequisiteTip: '只需记住上一章的自信息 $-\\log_2 p$，这里只是把它“按概率求平均”！',
    coreFormulas: [
      {
        title: '信息熵（平均自信息 = 最少平均猜几次）',
        formula: '$$H(X) = -\\sum_{x} p(x)\\log_2 p(x)$$',
        oneLineRead: '每个结果的“惊喜度”$-\\log_2 p(x)$，乘以它出现的概率 $p(x)$ 再加起来。',
      },
      {
        title: '互信息与条件熵（对照 I-diagram 维恩图看）',
        formula: '$$I(X; Y) = H(X) - H(X|Y) = H(X) + H(Y) - H(X,Y)$$',
        oneLineRead: '看到 $Y$ 以后，对 $X$ 少掉的那一块不确定性，就是两圆的重叠部分！',
      },
    ],
    symbolGlossary: [
      { symbol: '$H(X)$', plainName: '信息熵', meaning: '变量 $X$ 自身的总不确定性（左边整个圆）' },
      { symbol: '$H(X|Y)$', plainName: '条件熵', meaning: '已知 $Y$ 后，$X$ 还剩下的不确定性（左边月牙）' },
      { symbol: '$H(X,Y)$', plainName: '联合熵', meaning: '把 $(X,Y)$ 当整体看的总不确定性（两圆并集）' },
      { symbol: '$I(X;Y)$', plainName: '互信息', meaning: '$X$ 和 $Y$ 共享的信息量（两圆交集，恒 $\\ge 0$）' },
    ],
    warmupExample: {
      title: '30 秒手算：三色摸球分布 $(1/2, 1/4, 1/4)$ 的信息熵',
      setup: '盒子里红球占 $1/2$、蓝球占 $1/4$、绿球占 $1/4$，求抽一次球的信息熵 $H(X)$。',
      steps: [
        '写出三个结果的自信息：红球 $\\log_2 2 = 1$ bit，蓝球 $\\log_2 4 = 2$ bit，绿球 $\\log_2 4 = 2$ bit。',
        '按概率加权平均：$H(X) = \\frac{1}{2}\\times 1 + \\frac{1}{4}\\times 2 + \\frac{1}{4}\\times 2 = 0.5 + 0.5 + 0.5 = 1.5\\text{ bit}$。',
        '验证直观：先问“是红球吗？”（50% 只需问 1 次，另 50% 再问“是蓝球吗？”共 2 次），平均恰好问 $1.5$ 次！',
      ],
      result: '$H(X) = 1.5\\text{ bit}$，记住：熵就是最优二分猜谜的平均提问次数！',
    },
    quickCheck: {
      question: '如果两个随机变量 $X$ 和 $Y$ 完全互相独立（知道 $Y$ 对猜 $X$ 毫无帮助），下面哪个等式一定成立？',
      options: [
        { id: 'A', text: '$I(X;Y) = 0$ 且 $H(X|Y) = H(X)$' },
        { id: 'B', text: '$H(X,Y) = 0$' },
        { id: 'C', text: '$I(X;Y) = H(X)$' },
      ],
      correctOptionId: 'A',
      explanation: '完全独立意味着两个圆没有任何重叠：$I(X;Y)=0$，知道 $Y$ 后 $X$ 的不确定性一点没少，所以 $H(X|Y)=H(X)$，联合熵直接相加 $H(X,Y)=H(X)+H(Y)$。',
    },
  },

  'ch02-u2': {
    prerequisiteTip: '只需知道刚才学的熵 $H(p) = \\sum p\\log\\frac{1}{p}$，KL 散度就是把里面的 $\\frac{1}{p}$ 换成 $\\frac{p}{q}$。',
    coreFormulas: [
      {
        title: 'KL 散度（用假分布 $q$ 冒充真分布 $p$ 的额外代价）',
        formula: '$$D_{\\text{KL}}(p \\| q) = \\sum_{x} p(x)\\log_2 \\frac{p(x)}{q(x)} \\ge 0$$',
        oneLineRead: '真实按 $p$ 发生，你却按 $q$ 设计方案，平均每次多浪费多少比特。',
      },
      {
        title: '交叉熵分解（深度学习 Loss 的本质）',
        formula: '$$H(p, q) = H(p) + D_{\\text{KL}}(p \\| q)$$',
        oneLineRead: '总编码长度 = 不可省的真实熵 + 猜错分布付出的 KL 冤枉钱。',
      },
    ],
    symbolGlossary: [
      { symbol: '$p(x)$', plainName: '真实分布', meaning: '世界真正服从的概率分布（放在 $\\|$ 左边，用来求平均）' },
      { symbol: '$q(x)$', plainName: '模型/猜测分布', meaning: '你用来近似 $p$ 的分布（放在 $\\|$ 右边）' },
      { symbol: '$D_{\\text{KL}}(p\\|q)$', plainName: '相对熵 / KL 散度', meaning: '恒非负，当且仅当 $p=q$ 为 0，但不对称！' },
      { symbol: 'Jensen 不等式', plainName: '凸函数弦在弧上方', meaning: '$f(\\mathbb{E}[X]) \\le \\mathbb{E}[f(X)]$，是证明信息论不等式的万能钥匙' },
    ],
    warmupExample: {
      title: '30 秒手算：把不均匀硬币错当均匀硬币的 KL 散度',
      setup: '真实硬币 $p = (3/4, 1/4)$，你误以为它是均匀的 $q = (1/2, 1/2)$，算 $D_{\\text{KL}}(p\\|q)$。',
      steps: [
        '代入定义，外面权重永远用真实 $p$：$D(p\\|q) = \\frac{3}{4}\\log_2\\frac{3/4}{1/2} + \\frac{1}{4}\\log_2\\frac{1/4}{1/2}$。',
        '化简分数：$= \\frac{3}{4}\\log_2(1.5) + \\frac{1}{4}\\log_2(0.5) \\approx 0.75\\times 0.585 + 0.25\\times(-1) \\approx 0.189\\text{ bit}$。',
        '如果反过来算 $D(q\\|p)$，外面权重换成 $q=(1/2,1/2)$，算出来约 $0.208\\text{ bit} \\neq 0.189\\text{ bit}$！',
      ],
      result: '亲手验证了两件事：$D_{\\text{KL}} > 0$，而且调换 $p, q$ 位置结果不一样（非对称）。',
    },
    quickCheck: {
      question: '为什么训练分类神经网络时，最小化交叉熵损失 $H(p,q)$ 等价于最小化 $D_{\\text{KL}}(p\\|q)$？',
      options: [
        { id: 'A', text: '因为数据真实熵 $H(p)$ 是固定常数，压低 $H(p,q)$ 就是在压低 $D_{\\text{KL}}(p\\|q)$' },
        { id: 'B', text: '因为 $H(p)$ 恒等于 0' },
        { id: 'C', text: '因为 KL 散度满足对称性 $D(p\\|q)=D(q\\|p)$' },
      ],
      correctOptionId: 'A',
      explanation: '由 $H(p,q) = H(p) + D_{\\text{KL}}(p\\|q)$，真实标签分布 $p$ 固定不动，所以 $H(p)$ 是常数，优化模型 $q$ 时二者完全等价。',
    },
  },

  'ch02-u2b': {
    prerequisiteTip: '把这节拆成 3 个独立小直觉：信息传越远越少（DPI）、看不清就容易猜错（Fano）、连续变量能取负熵（微分熵）。',
    coreFormulas: [
      {
        title: '数据处理不等式（DPI：加工不能凭空变出信息）',
        formula: '$$X \\to Y \\to Z \\implies I(X; Z) \\le I(X; Y)$$',
        oneLineRead: '把照片 $Y$ 再修图/压缩成 $Z$，绝对不可能比原照片 $Y$ 包含更多关于真人 $X$ 的信息。',
      },
      {
        title: 'Fano 不等式 & 高斯微分熵',
        formula: '$$H(X|Y) \\le h_b(P_e) + P_e\\log(|\\mathcal{X}|-1), \\qquad h(\\mathcal{N}(\\mu,\\sigma^2)) = \\frac{1}{2}\\log(2\\pi e\\sigma^2)$$',
        oneLineRead: '条件熵大时，任何猜法误码率 $P_e$ 都压不下去；连续高斯分布的微分熵只看方差 $\\sigma^2$，和均值 $\\mu$ 无关。',
      },
    ],
    symbolGlossary: [
      { symbol: '$X\\to Y\\to Z$', plainName: '马尔可夫链', meaning: '拿到 $Y$ 后，$Z$ 只由 $Y$ 生成，不再直接看 $X$' },
      { symbol: '$P_e$', plainName: '猜错概率（误码率）', meaning: '根据观测 $Y$ 猜 $\\hat{X} \\neq X$ 的概率' },
      { symbol: '$h(X)$', plainName: '微分熵（小写 $h$）', meaning: '连续概率密度的熵，可正可负！拉伸 $a$ 倍会多 $\\log|a|$' },
    ],
    warmupExample: {
      title: '30 秒手算：为什么连续均匀分布的微分熵可以是负数？',
      setup: '设连续变量 $X$ 均匀落在区间 $[0, 1/4]$ 上，密度 $f(x) = 4$，求微分熵 $h(X)$。',
      steps: [
        '直接套微分熵定义：$h(X) = -\\int_0^{1/4} 4\\log_2 4\\,dx$。',
        '积分区间长度是 $1/4$，与前面的 $4$ 刚好抵消：$h(X) = -\\log_2 4 = -2\\text{ bit}$！',
        '规律：区间 $[0, a]$ 的均匀分布微分熵就是 $\\log_2 a$，区间比 1 窄就变负，但离散熵 $H(X)$ 永远 $\\ge 0$！',
      ],
      result: '瞬间避开考试大坑：离散熵 $H(X) \\ge 0$，连续微分熵 $h(X)$ 可正可负可为 0！',
    },
    quickCheck: {
      question: '把一个高清音频信号 $X$ 录制为带噪录音 $Y$，再用降噪算法处理成 $Z=g(Y)$。下列说法正确的是：',
      options: [
        { id: 'A', text: '算法越厉害，$I(X;Z)$ 可以超过 $I(X;Y)$' },
        { id: 'B', text: '不管算法多强，永远满足 $I(X;Z) \\le I(X;Y)$' },
        { id: 'C', text: '只要算法可逆，$I(X;Z)$ 会严格大于 $I(X;Y)$' },
      ],
      correctOptionId: 'B',
      explanation: '这就是数据处理不等式（DPI）：后处理最多做到无损（可逆时取等号 $I(X;Z)=I(X;Y)$），绝不可能凭空增加关于原始信号 $X$ 的信息。',
    },
  },

  'ch02-u3': {
    prerequisiteTip: '只需记住刚学的“KL 散度非负”，所有最大熵分布都是靠 $D(p\\|p^*) \\ge 0$ 一招秒出来的！',
    coreFormulas: [
      {
        title: '三大约束对应的“最诚实”最大熵分布',
        formula: '$$\\text{有限区间}\\to\\text{均匀},\\quad \\text{非负定均值}\\to\\text{指数},\\quad \\text{全实轴定方差}\\to\\text{高斯}$$',
        oneLineRead: '只给你均值/方差约束时，不要私自加假设——让不确定性最大的分布就是最自然的模型。',
      },
    ],
    symbolGlossary: [
      { symbol: '最大熵原理', plainName: '最不偏心原则', meaning: '在满足已知条件的所有分布里，挑熵最大的那个' },
      { symbol: '$\\sigma^2$', plainName: '固定方差约束', meaning: '全实轴上固定二阶矩时，高斯分布熵最大：$\\frac{1}{2}\\log(2\\pi e\\sigma^2)$' },
      { symbol: '$D(p\\|p^*)\\ge 0$', plainName: '无求导秒证招', meaning: '把任意竞争分布 $p$ 和目标分布 $p^*$ 算 KL 散度，直接出 $h(p) \\le h(p^*)$' },
    ],
    warmupExample: {
      title: '30 秒直觉：6 面骰子没给任何线索 vs 给了平均值',
      setup: '如果只知道一个 6 面骰子有 6 个面，没有任何偏心证据，应该猜每个面概率是多少？',
      steps: [
        '猜均匀分布 $(1/6,\\dots,1/6)$，此时熵最大：$H = \\log_2 6 \\approx 2.58\\text{ bit}$。',
        '如果有人把 6 点概率调高到 $1/2$，熵就会掉下去，等于你偷偷加了没根据的偏见。',
        '同理，如果只知道身高均值和方差，不加偏见的最大熵分布就是正态（高斯）分布！',
      ],
      result: '记住对应表：有限集→均匀，$[0,\\infty)$ 定均值→指数，$(-\\infty,+\\infty)$ 定方差→高斯。',
    },
    quickCheck: {
      question: '已知某个定义在全体实数 $(-\\infty, +\\infty)$ 上的连续噪声，方差固定为 $\\sigma^2 = 1$，哪一种分布的微分熵最大？',
      options: [
        { id: 'A', text: '高斯分布 $\\mathcal{N}(\\mu, 1)$' },
        { id: 'B', text: '拉普拉斯分布（双边指数）' },
        { id: 'C', text: '区间 $[-\\sqrt{3}, \\sqrt{3}]$ 上的均匀分布' },
      ],
      correctOptionId: 'A',
      explanation: '全实轴定方差约束下，高斯分布是唯一的最大熵分布——这也是为什么“高斯白噪声”被视为同等功率下最难对付的噪声。',
    },
  },

  'ch04-u1': {
    prerequisiteTip: '只需会画二叉树！前缀码其实就是把所有符号挂在二叉树的“叶子”上，谁也不是谁的祖先。',
    coreFormulas: [
      {
        title: 'Kraft 不等式（码长预算不能超 1）',
        formula: '$$\\sum_{i=1}^{m} D^{-l_i} \\le 1$$',
        oneLineRead: '二进制下 $D=2$：码长越短占的树枝“地盘” $2^{-l_i}$ 越大，所有符号占地之和不能超过 1 整棵树。',
      },
      {
        title: '香农第一定理（最优码长的天花板与地板）',
        formula: '$$H_D(X) \\le L^* < H_D(X) + 1$$',
        oneLineRead: '任何无损前缀码的平均码长都不可能短过信息熵 $H(X)$，但一定能做到离它不到 1 比特！',
      },
    ],
    symbolGlossary: [
      { symbol: '$D$', plainName: '码字字母表大小', meaning: '二进制 0/1 编码时 $D=2$，三进制时 $D=3$' },
      { symbol: '$l_i$', plainName: '第 $i$ 个符号的码长', meaning: '这个符号用几位二进制数表示（对应叶子深度）' },
      { symbol: '$2^{-l_i}$', plainName: '占用的树预算', meaning: '长 1 位占 $1/2$ 棵树，长 2 位占 $1/4$ 棵树，长 3 位占 $1/8$ 棵树' },
      { symbol: '$L$', plainName: '平均码长', meaning: '$L = \\sum p_i l_i$，即平均发一个符号需要几比特' },
    ],
    warmupExample: {
      title: '30 秒手算：码长 $(1, 2, 2)$ 合法吗？$(1, 1, 2)$ 呢？',
      setup: '假设用二进制（$D=2$）给 3 个符号设计前缀码，测试两组码长预算。',
      steps: [
        '检验 $(1, 2, 2)$：$2^{-1} + 2^{-2} + 2^{-2} = \\frac{1}{2} + \\frac{1}{4} + \\frac{1}{4} = 1 \\le 1$，合法！可直接给出码字 `0`, `10`, `11`。',
        '检验 $(1, 1, 2)$：$2^{-1} + 2^{-1} + 2^{-2} = \\frac{1}{2} + \\frac{1}{2} + \\frac{1}{4} = 1.25 > 1$，预算超标！',
        '直观原因：`0` 和 `1` 已经把二叉树的左右两根主干全占满了，根本没有空树枝留给第 3 个符号！',
      ],
      result: 'Kraft 不等式 = “切蛋糕不超 1 整块”，拿来一秒秒杀选择题。',
    },
    quickCheck: {
      question: '下面哪一组二进制码长满足 Kraft 不等式，可以构造出合法的前缀码？',
      options: [
        { id: 'A', text: '$(1, 2, 3, 3)$' },
        { id: 'B', text: '$(1, 2, 2, 3)$' },
        { id: 'C', text: '$(1, 1, 2)$' },
      ],
      correctOptionId: 'A',
      explanation: '算预算之和：A 组 $\\frac{1}{2}+\\frac{1}{4}+\\frac{1}{8}+\\frac{1}{8} = 1 \\le 1$ 刚好用满；B 组为 $1.125 > 1$，C 组为 $1.25 > 1$，均超预算。',
    },
  },

  'ch04-u2': {
    prerequisiteTip: '只需记住上一节“常见符号给短码、罕见符号给长码”，这一节用 1 个贪心动作就能造出绝对最优的码！',
    coreFormulas: [
      {
        title: 'Huffman 构造唯一法则（自底向上贪心合并）',
        formula: '$$\\text{每轮挑概率最小的 } 2 \\text{ 项合并} \\longrightarrow \\text{两分支标 } 0/1 \\longrightarrow \\text{直到剩 } 1 \\text{ 个根}$$',
        oneLineRead: '最不常出现的两个符号合体抱团，挂到树最深处；越常出现的符号离根越近、码越短。',
      },
    ],
    symbolGlossary: [
      { symbol: '兄弟叶子', plainName: '最深处的双胞胎', meaning: '概率最小的两个符号必定码长相同，且仅最后一位不同' },
      { symbol: '平均码长 $L$', plainName: '加权平均位数', meaning: '$L = \\sum p_i l_i$，永远贴近香农熵 $H(X)$' },
      { symbol: '编码冗余', plainName: '$L - H(X)$', meaning: '离理论极限还差多少比特；当所有 $p_i=2^{-k}$ 时冗余为 0！' },
    ],
    warmupExample: {
      title: '30 秒手算：给 $(0.5, 0.25, 0.25)$ 画 Huffman 树',
      setup: '三个符号 A(0.5), B(0.25), C(0.25)，走一遍合并流程。',
      steps: [
        '挑最轻的两个：B(0.25) 与 C(0.25) 合并成父节点 BC(0.5)，分支标 `0`、`1`。',
        '现在剩 A(0.5) 和 BC(0.5)，合并成根(1.0)，分支标 `0`、`1`。',
        '从根往下读码字：A=`0`(1位)，B=`10`(2位)，C=`11`(2位)。平均码长 $L = 0.5\\times 1 + 0.25\\times 2 + 0.25\\times 2 = 1.5$ bit，精确等于熵 $H(X)=1.5$ bit！',
      ],
      result: '记住口诀：“先合最轻两兄弟，标好 0/1 往上爬，最后从根往下读”。',
    },
    quickCheck: {
      question: '在二进制最优 Huffman 编码树中，关于概率最小的两个符号，以下哪条性质一定成立？',
      options: [
        { id: 'A', text: '它们的码长一定最短' },
        { id: 'B', text: '它们可以作为同深度最长的兄弟叶子，码字长度相同且仅末位不同' },
        { id: 'C', text: '它们的平均码长一定严格小于香农熵 $H(X)$' },
      ],
      correctOptionId: 'B',
      explanation: '最罕见的符号必须放树最深处才不浪费短码位；若最深处只有一个叶子，就能往上提一层变短，因此最优树最深处必然成对出现兄弟叶子。',
    },
  },

  'ch03-u1': {
    prerequisiteTip: '只需记住 U02 的互信息 $I(X;Y) = H(Y) - H(Y|X)$，信道容量就是挑一个最好的输入分布让 $I(X;Y)$ 最大！',
    coreFormulas: [
      {
        title: '信道容量的定义',
        formula: '$$C = \\max_{p(x)} I(X; Y)$$',
        oneLineRead: '信道硬件固定不动，我们把输入概率 $p(x)$ 调到最佳，榨出它每次传输最多能送几比特信息。',
      },
      {
        title: '两大必背经典信道容量',
        formula: '$$C_{\\text{BSC}} = 1 - h_b(\\varepsilon), \\qquad C_{\\text{BEC}} = 1 - \\gamma$$',
        oneLineRead: 'BSC 翻转率 $\\varepsilon$ 扣掉的是二元熵 $h_b(\\varepsilon)$；BEC 擦除率 $\\gamma$ 因为知道哪位丢了，只扣 $\\gamma$！',
      },
    ],
    symbolGlossary: [
      { symbol: '$p(y|x)$', plainName: '信道转移矩阵', meaning: '发 $x$ 却收到 $y$ 的概率表，刻画信道有多吵' },
      { symbol: '$\\varepsilon$', plainName: 'BSC 翻转概率', meaning: '0 变 1 或 1 变 0 的概率；$\\varepsilon=0.5$ 时完全瞎猜，$C=0$' },
      { symbol: '$\\gamma$', plainName: 'BEC 擦除概率', meaning: '比特变成问号 `?` 的概率；没丢的全对，所以 $C=1-\\gamma$' },
      { symbol: '$h_b(p)$', plainName: '二元熵函数', meaning: '$-p\\log_2 p - (1-p)\\log_2(1-p)$，在 $p=0.5$ 处最大为 1' },
    ],
    warmupExample: {
      title: '30 秒手算：对比 $\\varepsilon=0.5$ 的 BSC 与 $\\gamma=0.5$ 的 BEC',
      setup: '同样有一半的概率出毛病，哪种信道还能传数据？',
      steps: [
        '算 BSC（50% 概率偷偷翻转）：$C_{\\text{BSC}} = 1 - h_b(0.5) = 1 - 1 = 0$ bit/use——你收到的 0/1 和发送的完全无关，一比特都传不了！',
        '算 BEC（50% 概率变成问号 `?`）：$C_{\\text{BEC}} = 1 - 0.5 = 0.5$ bit/use——没变问号的那一半 100% 准确，照样能可靠传一半速率！',
      ],
      result: '一句话记住为什么 $C_{\\text{BEC}} > C_{\\text{BSC}}$：“知道自己哪错了（擦除），比偷偷被改了还不知道（翻转）好救得多！”',
    },
    quickCheck: {
      question: '如果一个二进制对称信道（BSC）的翻转概率高达 $\\varepsilon = 1$（每次发 0 必收 1，发 1 必收 0），它的信道容量是多少？',
      options: [
        { id: 'A', text: '$0$ bit/use，完全不能用' },
        { id: 'B', text: '$1$ bit/use，接收端只要把收到的比特全取反就零错误' },
        { id: 'C', text: '$0.5$ bit/use' },
      ],
      correctOptionId: 'B',
      explanation: '代入公式 $C = 1 - h_b(1) = 1 - 0 = 1$ bit/use！100% 稳定翻转根本没有不确定性，接收端加个反相器就完美恢复了。',
    },
  },

  'ch03-u2': {
    prerequisiteTip: '只需记住上一节的信道容量 $C$ 和 U02 的 Fano 不等式，这一节只回答一件事：为什么速率超过 $C$ 必翻车？',
    coreFormulas: [
      {
        title: '逆定理核心链条（3 步反证）',
        formula: '$$nR = H(W) = I(W; Y^n) + H(W|Y^n) \\le nC + 1 + P_e^{(n)} nR$$',
        oneLineRead: '想传的总信息量 $nR$ = 信道实际运过去的信息（最多 $nC$）+ 译码还搞混的部分（由误码率 $P_e$ 控制）。',
      },
    ],
    symbolGlossary: [
      { symbol: '$W$', plainName: '要发的消息编号', meaning: '共 $M = 2^{nR}$ 条等概率消息，总熵正好是 $nR$' },
      { symbol: '$R$', plainName: '编码速率', meaning: '每次用信道平均塞进去多少比特有效消息' },
      { symbol: '$P_e^{(n)}$', plainName: '块译码错误率', meaning: '译码猜错消息 $W$ 的概率；当 $R>C$ 时被强行顶在 $1 - C/R$ 以上' },
    ],
    warmupExample: {
      title: '30 秒数字直觉：水管每秒最多过 1 升水，你硬灌 2 升',
      setup: '假设信道容量 $C = 0.5$ bit/use，你偏要以速率 $R = 1.0$ bit/use 硬发。',
      steps: [
        '发 $n$ 次总共想塞 $nR = 1.0n$ 比特，但通道极限最多过去 $nC = 0.5n$ 比特。',
        '套入逆定理下界：$P_e^{(n)} \\ge 1 - \\frac{C}{R} - \\frac{1}{nR} \\to 1 - \\frac{0.5}{1.0} = 50\\%$！',
        '哪怕把码长 $n$ 拉到一百万、用宇宙最强超算译码，错误率也绝不可能低于 50%。',
      ],
      result: '逆定理的骨头就 3 块：均匀消息熵 $nR$ → 信道上界 $nC$ → Fano 不等式把 $P_e$ 托住！',
    },
    quickCheck: {
      question: '证明信道编码逆定理（当 $R > C$ 时误码率无法趋于 0）时，用来把剩余条件熵 $H(W|Y^n)$ 和误码率 $P_e^{(n)}$ 挂钩的关键工具是？',
      options: [
        { id: 'A', text: 'Fano 不等式' },
        { id: 'B', text: 'Kraft 不等式' },
        { id: 'C', text: '帕塞瓦尔定理' },
      ],
      correctOptionId: 'A',
      explanation: '记住固定搭档：逆定理（证明 $R>C$ 必失败）靠 **Fano 不等式**；正定理（证明 $R<C$ 能成功）靠 **典型集 + 随机编码**。',
    },
  },

  'ch03-u3': {
    prerequisiteTip: '忘掉繁琐的 $\\varepsilon$ 下标！先用“扔 1000 次硬币大概率出现约 500 次正面”来理解什么是典型集。',
    coreFormulas: [
      {
        title: '典型集（AEP）三大核心数字',
        formula: '$$P(A_\\varepsilon^{(n)}) \\to 1, \\qquad |A_\\varepsilon^{(n)}| \\approx 2^{nH(X)}, \\qquad p(x^n) \\approx 2^{-nH(X)}$$',
        oneLineRead: '虽然总序列多到爆炸，但几乎所有概率都集中在约 $2^{nH(X)}$ 条“长得像平均水平”的典型序列里，而且它们几乎等概率！',
      },
      {
        title: '随机编码装球上限（为何 $R < I(X;Y)$ 就能几乎零错）',
        formula: '$$\\text{总输出空间 } 2^{nH(Y)} \\div \\text{单条码字噪声球 } 2^{nH(Y|X)} = 2^{nI(X;Y)}$$',
        oneLineRead: '大箱子体积除以每个噪声球的体积，最多能塞下 $2^{nI(X;Y)}$ 个互不撞车的码字！',
      },
    ],
    symbolGlossary: [
      { symbol: '$A_\\varepsilon^{(n)}$', plainName: '典型集', meaning: '经验频率贴近真实概率的“正常序列”集合' },
      { symbol: '$2^{nH(Y|X)}$', plainName: '噪声球大小', meaning: '发出一句码字后，受噪声干扰可能落到的典型输出个数' },
      { symbol: '$2^{-nI(X;Y)}$', plainName: '意外撞车概率', meaning: '两条独立随机序列恰好显得“像一对”的概率（联合典型引理）' },
    ],
    warmupExample: {
      title: '30 秒数字直觉：为什么 1000 次偏心硬币只占极小一块空间？',
      setup: '设偏心硬币出现正面的概率 $p=0.1$，熵 $H(X) = h_b(0.1) \\approx 0.47$ bit，连续抛 $n=1000$ 次。',
      steps: [
        '所有可能的 0/1 序列总数是 $2^{1000}$ 条。',
        '但按大数定律，正面几乎肯定在 100 次左右，这种“正常（典型）”序列只有约 $2^{1000\\times 0.47} = 2^{470}$ 条！',
        '只占全部序列的 $2^{-530}$ 的极小一撮，却包揽了几乎 100% 的概率——这就是大块无损压缩与可靠通信的几何秘密！',
      ],
      result: '用“大箱子 $2^{nH(Y)}$ 装噪声球 $2^{nH(Y|X)}$”秒懂香农正定理，再也不怕背证明！',
    },
    quickCheck: {
      question: '在香农随机编码“噪声球装箱”直觉中，把大输出空间 $2^{nH(Y)}$ 除以单个输入产生的噪声球体积 $2^{nH(Y|X)}$，得到的最多不撞车消息数约为？',
      options: [
        { id: 'A', text: '$2^{n I(X;Y)}$' },
        { id: 'B', text: '$2^{n H(X,Y)}$' },
        { id: 'C', text: '$2^{n H(X|Y)}$' },
      ],
      correctOptionId: 'A',
      explanation: '指数相减就是 $H(Y) - H(Y|X) = I(X;Y)$，因此最多可以可靠区分 $2^{nI(X;Y)}$ 条消息（即码率 $R < I(X;Y) \\le C$）。',
    },
  },

  'ch05-u1': {
    prerequisiteTip: '对照上一章记：信道容量是“固定信道、让互信息最大”；率失真正好反过来，是“允许失真 $\\le D$，让互信息最小”！',
    coreFormulas: [
      {
        title: '率失真函数定义（允许坏一点，最少要几比特？）',
        formula: '$$R(D) = \\min_{p(\\hat{x}|x):\\, \\mathbb{E}[d(X,\\hat{X})]\\le D} I(X; \\hat{X})$$',
        oneLineRead: '在平均失真不超过预算 $D$ 的前提下，压缩表达 $\\hat{X}$ 最少还得保留多少关于原图 $X$ 的互信息。',
      },
      {
        title: '两大必背解析公式（二元 & 高斯）',
        formula: '$$R_{\\text{Bern}}(D) = h_b(p) - h_b(D), \\qquad R_{\\text{Gauss}}(D) = \\frac{1}{2}\\log_2\\frac{\\sigma^2}{D}$$',
        oneLineRead: '允许的失真 $D$ 越大，需要的码率 $R(D)$ 越低；当 $D$ 大到直接瞎猜常数的失真 $D_{\\max}$ 时，$R(D)=0$！',
      },
    ],
    symbolGlossary: [
      { symbol: '$D$', plainName: '允许的最大平均失真', meaning: '你对画质/音质损失的容忍上限（越小越清晰）' },
      { symbol: '$R(D)$', plainName: '最低码率（下凸递减）', meaning: '保住失真 $\\le D$ 至少要花的比特/样本数' },
      { symbol: '$D_{\\max}$', plainName: '零码率失真点', meaning: '1 比特都不发、接收端直接猜常数时的最小失真（高斯为 $\\sigma^2$）' },
      { symbol: '反注水定理', plainName: '放弃小波动，保住大特征', meaning: '多维高斯压缩时，方差比水位线 $\\lambda$ 小的分量直接丢弃给 0 比特' },
    ],
    warmupExample: {
      title: '30 秒手算：高斯信源方差 $\\sigma^2 = 16$，要求均方失真 $D = 1$',
      setup: '假设图像某特征服从 $\\mathcal{N}(0, 16)$，你想把均方误差压到 $D = 1$，最少需要多少比特？',
      steps: [
        '直接代高斯率失真公式：$R(1) = \\frac{1}{2}\\log_2\\frac{16}{1} = \\frac{1}{2}\\times 4 = 2\\text{ bit/样本}$。',
        '如果放宽要求到 $D = 4$，只需 $R(4) = \\frac{1}{2}\\log_2\\frac{16}{4} = 1\\text{ bit/样本}$。',
        '如果容忍 $D = 16 = \\sigma^2$，则 $R(16) = 0$——根本不用发任何比特，接收端直接全输出均值 0 就达标！',
      ],
      result: '记住一个实用规律：高斯信号每多花 1 比特，均方误差就能缩小到原来的 $1/4$！',
    },
    quickCheck: {
      question: '对于方差为 $\\sigma^2 = 4$ 的高斯信源，若允许的均方误差上限 $D = 5$（大于方差 $\\sigma^2$），最低所需码率 $R(D)$ 等于多少？',
      options: [
        { id: 'A', text: '$0$ bit（不用传任何信息，直接输出均值即可）' },
        { id: 'B', text: '$\\frac{1}{2}\\log_2(4/5)$（负数）' },
        { id: 'C', text: '$1$ bit' },
      ],
      correctOptionId: 'A',
      explanation: '率失真函数绝不能为负！当 $D \\ge \\sigma^2$ 时，接收端啥也不收直接全输出均值 0，均方误差就是 $\\sigma^2 = 4 \\le 5$，所以 $R(D) = 0$。',
    },
  },

  'ch05-u2': {
    prerequisiteTip: '只需把上一节“丢掉不重要的细节”搬到深度学习里：信息瓶颈就是“扔掉无关噪声，死守预测标签的信息”！',
    coreFormulas: [
      {
        title: '信息瓶颈（Information Bottleneck）目标函数',
        formula: '$$\\min_{p(t|x)} \\; I(X; T) - \\beta\\, I(T; Y)$$',
        oneLineRead: '尽量把输入 $X$ 压进精简表征 $T$（让 $I(X;T)$ 小），同时保住对目标 $Y$ 的预测力（让 $I(T;Y)$ 大）。',
      },
    ],
    symbolGlossary: [
      { symbol: '$T$', plainName: '隐藏层表征（瓶颈）', meaning: '神经网络从原始输入 $X$ 中提炼出的压缩摘要' },
      { symbol: '$I(X;T)$', plainName: '压缩代价（越小越精炼）', meaning: '表征 $T$ 记住了多少原始输入的细节与噪声' },
      { symbol: '$I(T;Y)$', plainName: '预测相关度（越大越准）', meaning: '表征 $T$ 保留了多少对预测任务 $Y$ 有用的信息' },
      { symbol: '$\\beta$', plainName: '权衡旋钮', meaning: '$\\beta$ 越大越追求预测精度，越小越追求极致压缩' },
    ],
    warmupExample: {
      title: '30 秒生活例子：识别猫狗照片 vs 大模型一本正经胡说八道',
      setup: '想想看，为什么识别照片里的猫不需要记住背景窗帘的花纹？',
      steps: [
        '信息瓶颈视角：猫的耳朵/胡须决定了标签 $Y$（必须留在 $I(T;Y)$ 里），窗帘花纹是无关冗余（压低 $I(X;T)$ 把它忘掉，才能泛化到新房间！）。',
        '大模型幻觉视角：当模型必须回答一个训练数据里没给足依据的问题时，剩余条件熵 $H(Y|X)$ 很大，但“被迫硬答”的机制逼着它从高熵分布里强行采样一个顺口的答案，幻觉就此产生！',
      ],
      result: '把抽象前沿落到两句话：信息瓶颈 = 忘掉噪声留关键；幻觉 = 信息不足却被迫强答。',
    },
    quickCheck: {
      question: '在信息瓶颈目标 $\\min I(X;T) - \\beta I(T;Y)$ 中，把权衡参数 $\\beta$ 调得非常大意味着什么？',
      options: [
        { id: 'A', text: '更强调保留对标签 $Y$ 的预测信息，即使表征 $T$ 压缩得没那么狠' },
        { id: 'B', text: '完全放弃预测标签 $Y$，把所有输入压成同一个常数' },
        { id: 'C', text: '强迫 $I(T;Y) = 0$' },
      ],
      correctOptionId: 'A',
      explanation: '$\\beta$ 是 $I(T;Y)$ 前面的奖励权重：$\\beta$ 越大，优化器越舍不得丢任何有助于预测 $Y$ 的信息；$\\beta \\to 0$ 才会压成常数。',
    },
  },
};
