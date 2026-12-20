import type { UnitPedagogicalGuide } from '../types/learning';

/**
 * Zero-to-one guided scaffolding for Stages 3 & 4 (U06 - U10: 12 micro-units).
 * Bridges statistical geometry, MDL, Fourier spectra, sampling/FFT, and Kalman filtering.
 */
export const UNIT_GUIDES_PART_2: Record<string, UnitPedagogicalGuide> = {
  'ch07-u1': {
    prerequisiteTip: '只需会求中学的对数导数 $(\\ln \\theta)\' = 1/\\theta$！先算一维抛硬币，再看矩阵一点都不难。',
    coreFormulas: [
      {
        title: '得分函数与 Fisher 信息（最省力的求法：二阶导取负期望）',
        formula: '$$s_\\theta(x) = \\frac{\\partial}{\\partial\\theta}\\log p_\\theta(x), \\qquad I(\\theta) = -\\mathbb{E}\\!\\left[\\frac{\\partial^2}{\\partial\\theta^2}\\log p_\\theta(X)\\right]$$',
        oneLineRead: '对数似然山峰越尖（二阶导越负），Fisher 信息越大，说明数据里藏着越多关于参数 $\\theta$ 的线索！',
      },
      {
        title: '与 U02 KL 散度的直接桥梁',
        formula: '$$D_{\\text{KL}}(p_\\theta \\| p_{\\theta+\\Delta\\theta}) \\approx \\frac{1}{2} I(\\theta)(\\Delta\\theta)^2$$',
        oneLineRead: '参数挪一小步 $\\Delta\\theta$，分布变化了多少（KL 散度）完全由 Fisher 信息当“弯曲度系数”决定。',
      },
    ],
    symbolGlossary: [
      { symbol: '$s_\\theta(x)$', plainName: '得分函数（斜率）', meaning: '对数似然对参数求一次导；在真参数处平均斜率恒为 0' },
      { symbol: '$I(\\theta)$ / $F(\\theta)$', plainName: 'Fisher 信息（尖锐度）', meaning: '一维是正数，多维是矩阵；样本翻 $n$ 倍，信息直接乘 $n$' },
      { symbol: '负期望海森矩阵', plainName: '平均向下弯曲程度', meaning: '闭卷算题最快的套路：写 $\\log p$ → 求两次导 → 加负号取期望' },
    ],
    warmupExample: {
      title: '30 秒手算：抛 1 次偏心硬币的 Fisher 信息（先别碰二维矩阵！）',
      setup: '设 $X \\sim \\text{Bern}(\\theta)$（正面概率 $\\theta$），用 3 步口诀算单次抛硬币的 $I_1(\\theta)$。',
      steps: [
        '写对数似然：$\\log p_\\theta(x) = x\\ln\\theta + (1-x)\\ln(1-\\theta)$。',
        '连求两次导：一阶导 $\\frac{x}{\\theta} - \\frac{1-x}{1-\\theta}$，二阶导 $-\\frac{x}{\\theta^2} - \\frac{1-x}{(1-\\theta)^2}$。',
        '加负号再代入 $\\mathbb{E}[X]=\\theta$：$I_1(\\theta) = \\frac{\\theta}{\\theta^2} + \\frac{1-\\theta}{(1-\\theta)^2} = \\frac{1}{\\theta} + \\frac{1}{1-\\theta} = \\frac{1}{\\theta(1-\\theta)}$！',
      ],
      result: '看懂了没？套路永远是“取 $\\ln$ → 求两次导 → 负号取期望”，再看后面的二维高斯矩阵就只是多求几个偏导而已！',
    },
    quickCheck: {
      question: '如果我们把独立同分布（i.i.d.）样本量从 1 个增加到 $n$ 个，总 Fisher 信息 $I_n(\\theta)$ 会怎么变？',
      options: [
        { id: 'A', text: '变为原来的 $n$ 倍：$I_n(\\theta) = n I_1(\\theta)$' },
        { id: 'B', text: '保持不变：$I_n(\\theta) = I_1(\\theta)$' },
        { id: 'C', text: '缩小为原来的 $1/n$' },
      ],
      correctOptionId: 'A',
      explanation: '独立样本的对数似然直接相加，求导和取期望都是线性的，所以 $n$ 个样本提供整整 $n$ 倍的 Fisher 信息！',
    },
  },

  'ch07-u2': {
    prerequisiteTip: '只需记住上一节算出的 Fisher 信息 $I_n(\\theta) = n I_1(\\theta)$——这一节把它翻个倒数，就是估计精度的物理极限！',
    coreFormulas: [
      {
        title: 'Cramér-Rao 下界（CRB：无偏估计的方差天花板）',
        formula: '$$\\text{Var}(\\hat{\\theta}) \\ge \\frac{1}{I_n(\\theta)} = \\frac{1}{n I_1(\\theta)}$$',
        oneLineRead: '数据给你的 Fisher 信息越少，再神仙的无偏估计算法，猜出来的方差也不可能小过 $1/I_n(\\theta)$！',
      },
      {
        title: '自然梯度下降（按分布变化等步长走）',
        formula: '$$\\theta_{t+1} = \\theta_t - \\eta\\, F(\\theta_t)^{-1}\\nabla L(\\theta_t)$$',
        oneLineRead: '普通梯度乘一个 $F^{-1}$ 就能自动校正参数坐标系缩放，让每一步在 KL 分布空间里走得稳稳当当。',
      },
    ],
    symbolGlossary: [
      { symbol: '$\\hat{\\theta}$', plainName: '无偏估计量', meaning: '平均能猜中真值（$\\mathbb{E}[\\hat{\\theta}]=\\theta$）的统计公式' },
      { symbol: '$1/I_n(\\theta)$', plainName: 'CRB 方差下界', meaning: '无偏估计能达到的最稳（最小方差）极限，随样本数 $1/n$ 缩小' },
      { symbol: '$F^{-1}\\nabla L$', plainName: '自然梯度方向', meaning: '把欧氏步长限制换成 KL 散度步长限制后，拉格朗日求导直接出来的方向' },
    ],
    warmupExample: {
      title: '30 秒手算：用刚算的硬币 Fisher 信息检验样本均值是不是最强估计',
      setup: '抛 $n$ 次偏心硬币，上节算出 $I_n(\\theta) = \\frac{n}{\\theta(1-\\theta)}$。拿正面频率 $\\bar{X} = \\frac{1}{n}\\sum X_i$ 对比极限！',
      steps: [
        '翻倒数直接读出 CRB 下界：任何无偏估计的方差至少是 $\\frac{1}{I_n(\\theta)} = \\frac{\\theta(1-\\theta)}{n}$。',
        '算样本均值的实际方差：$\\text{Var}(\\bar{X}) = \\frac{\\text{Var}(X_1)}{n} = \\frac{\\theta(1-\\theta)}{n}$。',
        '两者一分不差完全相等！说明直接算正面频率已经摸到宇宙精度极限，不可能再有更稳的无偏估计了！',
      ],
      result: 'CRB 就是参数估计界的“香农极限”：算出来就能一眼判断一个估计量有没有做到极致。',
    },
    quickCheck: {
      question: '关于 Cramér-Rao 下界（CRB），下面哪句话是**错误**的（考试经典挖坑点）？',
      options: [
        { id: 'A', text: '大样本下，最大似然估计（MLE）会渐近达到 CRB 下界' },
        { id: 'B', text: '任何估计量——哪怕是有偏估计——其均方误差（MSE）也绝对不可能低于无偏 CRB' },
        { id: 'C', text: '标量 CRB 的核心证明只用了一步 Cauchy-Schwarz 不等式' },
      ],
      correctOptionId: 'B',
      explanation: '大坑预警！CRB 只管**无偏估计**。如果允许引入一点偏差（比如岭回归 Ridge 收缩），总均方误差 MSE 完全有可能比无偏 CRB 更低！',
    },
  },

  'ch06-u1': {
    prerequisiteTip: '只需记得 U03“概率越高的结果编码越短”，MDL 就是把“找最好模型”翻译成“怎么把数据压得最短”！',
    coreFormulas: [
      {
        title: '两段式 MDL（奥卡姆剃刀的数学版）',
        formula: '$$L_{\\text{total}} = L(H) + L(D \\mid H)$$',
        oneLineRead: '总账单 = 描述模型本身要花的比特 $L(H)$ + 模型没拟合准的残差纠错比特 $L(D|H)$，谁总账单最小选谁！',
      },
    ],
    symbolGlossary: [
      { symbol: '$H$', plainName: '候选模型（假设）', meaning: '比如 1 次直线、3 次曲线还是 10 次折线' },
      { symbol: '$L(H)$', plainName: '模型复杂度账单', meaning: '模型越复杂、参数越多，写下这个模型花的比特越多' },
      { symbol: '$L(D|H)$', plainName: '拟合误差账单', meaning: '告诉别人模型后，把剩下预测不准的偏差补发过去的比特数（对应负对数似然）' },
    ],
    warmupExample: {
      title: '30 秒数字直觉：10 个点用直线拟合 vs 9 次多项式硬穿所有点',
      setup: '假设我们要发 10 个带轻微噪声的实验数据点给同学，对比两个方案的总比特数。',
      steps: [
        '方案 A（简单直线）：发斜率+截距只需 20 bit，再发 10 个很小的误差值花 30 bit → 总共 **50 bit**。',
        '方案 B（9 次复杂曲线）：虽然穿过每个点误差为 0 bit，但要发 10 个高精度多项式系数，光写模型就花 **100 bit** → 总共 **100 bit**。',
        'MDL 果断选总比特更短的方案 A，天然自动挡住了过拟合！',
      ],
      result: '一句话记住 MDL：“能把规律+例外打包压得最短的模型，才是真正抓住了本质规律的模型。”',
    },
    quickCheck: {
      question: '如果一个极其复杂的模型在训练集上误差降为 0，为什么 MDL 准则仍然可能淘汰它？',
      options: [
        { id: 'A', text: '因为描述这个复杂模型本身的编码长度 $L(H)$ 太大，导致总长度 $L(H)+L(D|H)$ 反而更长' },
        { id: 'B', text: '因为 MDL 只看拟合误差，不看模型复杂度' },
        { id: 'C', text: '因为 MDL 不允许使用连续参数模型' },
      ],
      correctOptionId: 'A',
      explanation: '过拟合等于把噪声背进模型参数里，虽然 $L(D|H)$ 变小了，但 $L(H)$ 暴涨，总账单反而不划算。',
    },
  },

  'ch06-u2': {
    prerequisiteTip: '只需记住上一节的“模型账单 + 拟合账单”和 U06 的 Fisher 信息矩阵 $F(\\theta)$——这里只看它怎么合成著名的 BIC 渐近式！',
    coreFormulas: [
      {
        title: '精细 MDL（NML）的大样本渐近展开（考场核心公式）',
        formula: '$$L_{\\text{NML}}(x^n) \\approx \\underbrace{-\\log p(x^n \\mid \\hat{\\theta}_{\\text{MLE}})}_{\\text{拟合误差}} + \\underbrace{\\frac{k}{2}\\log\\frac{n}{2\\pi} + \\log \\int \\sqrt{\\det F(\\theta)}\\,d\\theta}_{\\text{参数个数惩罚} + \\text{Fisher 几何体积}}$$',
        oneLineRead: '前两项就是大家熟悉的 BIC（拟合误差 + $\\frac{k}{2}\\log n$），最后一项靠 U06 的 Fisher 信息量出模型家族真正有多“花心”！',
      },
    ],
    symbolGlossary: [
      { symbol: '$k$', plainName: '自由参数个数', meaning: '模型有几个可调旋钮，每多 1 个参数大约罚 $\\frac{1}{2}\\log n$ 比特' },
      { symbol: '$n$', plainName: '样本量', meaning: '数据越多，参数越难藏住，复杂度惩罚按 $\\log n$ 缓慢增长' },
      { symbol: 'NML / $\\text{COMP}_n$', plainName: '归一化最大似然复杂度', meaning: '衡量整个模型家族一共能拟合出多少种“长相不同”的数据，防止挑到太灵活的过拟合模型' },
      { symbol: '$\\sqrt{\\det F(\\theta)}$', plainName: 'Jeffreys 先验体积元', meaning: '把 U06 的 Fisher 信息连过来：参数区越容易区分不同分布，有效体积越大' },
    ],
    warmupExample: {
      title: '30 秒手算：用 BIC/MDL 渐近项判断要不要多加 1 个参数',
      setup: '假设样本量 $n = 100$，模型 B 比模型 A 多 $1$ 个参数（$k$ 增加 1），负对数似然（以 $e$ 为底）下降了 $1.5$ nat，该选谁？',
      steps: [
        '算多 1 个参数的 MDL/BIC 复杂度惩罚：$\\frac{1}{2}\\ln(100) \\approx \\frac{1}{2}\\times 4.6 = 2.3$ nat。',
        '收益 vs 成本：拟合误差只省了 $1.5$ nat，却多交了 $2.3$ nat 的复杂度税，净亏 $+0.8$ nat！',
        '结论：果断拒绝加这个参数，保留更简洁的模型 A！',
      ],
      result: '把吓人的 Shtarkov NML 降维成直观直觉：多加参数必须换来超过 $\\frac{1}{2}\\log n$ 的拟合提升才值回票价！',
    },
    quickCheck: {
      question: '精细 MDL 渐近公式里的最后一项 $\\log\\int\\sqrt{\\det F(\\theta)}\\,d\\theta$ 说明了什么？',
      options: [
        { id: 'A', text: '即使两个模型参数个数 $k$ 完全一样，只要“几何灵活度”（可区分分布数量）更大，复杂度惩罚也更高' },
        { id: 'B', text: '只要参数个数 $k$ 相同，任何两个模型的精细 MDL 复杂度必然完全相等' },
        { id: 'C', text: '该项随样本量 $n$ 线性暴涨' },
      ],
      correctOptionId: 'A',
      explanation: '这正是精细 MDL 比普通 BIC 高明之处：BIC 只数参数个数 $k$，而精细 MDL 用 Fisher 信息几何体积刻画了同维数下不同模型的真实表达能力！',
    },
  },

  'ch08-u1': {
    prerequisiteTip: '只需记住欧拉公式 $\\cos\\theta = \\frac{e^{i\\theta}+e^{-i\\theta}}{2}$！别怕复数和负频率，把它想成一对反向旋转的时钟指针。',
    coreFormulas: [
      {
        title: '复指数傅里叶级数（把周期波形拆成旋转指针之和）',
        formula: '$$x(t) = \\sum_{n=-\\infty}^{\\infty} c_n e^{i 2\\pi n f_0 t}$$',
        oneLineRead: '任何周期声音都是不同转速（$n f_0$）的旋转箭头按权重 $c_n$ 叠加而成的；$|c_n|$ 是音量大小，角度是初始相位。',
      },
      {
        title: '周期帕塞瓦尔功率守恒',
        formula: '$$\\frac{1}{T}\\int_{-T/2}^{T/2} |x(t)|^2 dt = \\sum_{n=-\\infty}^{\\infty} |c_n|^2$$',
        oneLineRead: '在时域算波形平均功率，和把频域所有谱线高度平方加起来，结果一模一样！',
      },
    ],
    symbolGlossary: [
      { symbol: '$f_0 = 1/T$', plainName: '基频（Hz）', meaning: '波形每秒完整重复几次，所有谐波频率都是它的整数倍 $n f_0$' },
      { symbol: '$c_n$', plainName: '第 $n$ 次复傅里叶系数', meaning: '复数，模长 $|c_n|$ 是幅度谱高度，辐角是相位谱' },
      { symbol: '负频率 $n < 0$', plainName: '顺时针旋转指针', meaning: '实信号 $\\cos$ 等于正转和反转两根指针相加，虚部刚好抵消只剩实数' },
    ],
    warmupExample: {
      title: '30 秒手算：把单个余弦波 $x(t) = 6\\cos(2\\pi\\cdot 3t)$ 拆成两根频谱线',
      setup: '基频 $f_0 = 3\\text{ Hz}$，不用做任何积分，直接读出 $c_1, c_{-1}$ 和平均功率。',
      steps: [
        '套欧拉公式：$6\\cos(2\\pi\\cdot 3t) = 6\\cdot\\frac{e^{i2\\pi\\cdot 3t} + e^{-i2\\pi\\cdot 3t}}{2} = 3e^{i2\\pi\\cdot 3t} + 3e^{-i2\\pi\\cdot 3t}$。',
        '直接读系数：在 $+3\\text{ Hz}$ 处高度 $c_1 = 3$，在 $-3\\text{ Hz}$ 处高度 $c_{-1} = 3$，其余全为 0！',
        '算平均功率：$|c_1|^2 + |c_{-1}|^2 = 3^2 + 3^2 = 18$（和中学算 $\\frac{1}{2}A^2 = \\frac{1}{2}\\times 6^2 = 18$ 完美一致！）。',
      ],
      result: '记住秒杀规律：幅度为 $A$ 的实余弦波，拆到双边频谱就是正负频率各分一半高度 $A/2$！',
    },
    quickCheck: {
      question: '对于任意真实存在的实值周期信号 $x(t)$，它的双边幅度谱 $|c_n|$ 一定满足什么对称性？',
      options: [
        { id: 'A', text: '偶对称（左右镜像相等）：$|c_{-n}| = |c_n|$' },
        { id: 'B', text: '只存在正频率，所有 $n<0$ 的系数全为 0' },
        { id: 'C', text: '奇对称：$|c_{-n}| = -|c_n|$' },
      ],
      correctOptionId: 'A',
      explanation: '实信号要求正负频率共轭配对 $c_{-n} = \\overline{c_n}$ 才能消掉虚部，因此模长一定左右镜像相等（偶对称），相位奇对称。',
    },
  },

  'ch08-u2': {
    prerequisiteTip: '把傅里叶级数的“求和 $\\sum$”变成“积分 $\\int$”，就得到了处理非周期波形的连续傅里叶变换！这节死抓 3 条性质就够赢。',
    coreFormulas: [
      {
        title: '必杀性质一：卷积定理（滤波从积分变乘法）',
        formula: '$$(x * h)(t) \\longleftrightarrow X(f) \\cdot H(f)$$',
        oneLineRead: '时域里痛苦的滑动卷积积分，搬到频域瞬间变成小学乘法！',
      },
      {
        title: '必杀性质二 & 三：时频反比律 + 能量守恒',
        formula: '$$x(at) \\longleftrightarrow \\frac{1}{|a|}X(f/a), \\qquad \\int_{-\\infty}^{\\infty}|x(t)|^2dt = \\int_{-\\infty}^{\\infty}|X(f)|^2df$$',
        oneLineRead: '时域压得越扁（快放），频谱就撑得越宽；并且转换前后信号总能量一分不少！',
      },
    ],
    symbolGlossary: [
      { symbol: '$X(f)$', plainName: '连续频谱', meaning: '信号在频率 $f$ 处的复振幅密度' },
      { symbol: '$\\text{rect} \\leftrightarrow \\text{sinc}$', plainName: '最经典变换对', meaning: '时域方波（矩形窗）变到频域是波浪形的 $\\text{sinc}$ 函数，反之亦然' },
      { symbol: '$x(t-t_0)$', plainName: '时间平移', meaning: '把音乐晚放 3 秒，音色成分（幅度谱 $|X(f)|$）完全不变，只改相位！' },
    ],
    warmupExample: {
      title: '30 秒心算：把一段音频 2 倍速快放并推迟 3 秒，幅度谱怎么变？',
      setup: '原信号频谱为 $X(f)$，新信号 $y(t) = x(2t - 6) = x(2(t-3))$。',
      steps: [
        '先看 2 倍速快放 $x(2t)$（$a=2$）：时域压成一半，频域横轴拉宽 2 倍变成 $f/2$（声音变尖！），高度缩为 $\\frac{1}{2}$。',
        '再看推迟 3 秒 $(t-3)$：只给频谱乘上模长为 1 的旋转相位 $e^{-i6\\pi f}$，**完全不改幅度谱高度**！',
        '所以最终幅度谱直接心算得 $|Y(f)| = \\frac{1}{2}|X(f/2)|$！',
      ],
      result: '记住听觉直觉：2 倍速播放人声变“花栗鼠”（频谱拉宽到 $f/2$），晚放几秒音调不变（幅度谱不变）！',
    },
    quickCheck: {
      question: '把一段语音信号整体延迟 $t_0 = 5$ 秒播放（即 $y(t) = x(t-5)$），它的幅度谱 $|Y(f)|$ 与原信号 $|X(f)|$ 相比如何变化？',
      options: [
        { id: 'A', text: '完全不变，变化全部体现在相位谱里' },
        { id: 'B', text: '整体向右平移 5 Hz' },
        { id: 'C', text: '高度缩小为原来的 $1/5$' },
      ],
      correctOptionId: 'A',
      explanation: '时移性质给出 $Y(f) = e^{-i2\\pi f t_0}X(f)$，因为复指数 $|e^{-i2\\pi f t_0}| \\equiv 1$，取模长后幅度谱纹丝不动。',
    },
  },

  'ch09-u1': {
    prerequisiteTip: '从连续时间 $t$ 换成整数序号 $n = 0, 1, 2, \\dots$！这节只死抓一条核心不等式：$f_s > 2f$。',
    coreFormulas: [
      {
        title: '正弦波无混叠采样底线（严格大于 2 倍！）',
        formula: '$$f_s > 2 f \\quad (\\text{每个波形周期至少采超过 } 2 \\text{ 个点})$$',
        oneLineRead: '采得不够快（$f_s < 2f$），高频波的采样点会被连成一条“假低频波”（就像电影里飞转的车轮看起来在倒转）！',
      },
      {
        title: '离散正弦序列周期条件',
        formula: '$$x[n] = \\cos(2\\pi f_0 n) \\text{ 周期} \\iff f_0 = \\frac{k}{N} \\text{ 是有理数}$$',
        oneLineRead: '离散点只在整数格子里取样，只有频率是有理分数时，点才会刚好踩回起点循环！',
      },
    ],
    symbolGlossary: [
      { symbol: '$\\delta[n], u[n]$', plainName: '离散脉冲与阶跃', meaning: '$\\delta[n]$ 只在 $n=0$ 为 1；$u[n]$ 从 $n\\ge 0$ 起全为 1' },
      { symbol: '$f_s = 1/T_s$', plainName: '采样率（Hz）', meaning: '每秒钟给连续波形“拍几张快照”' },
      { symbol: '临界采样 $f_s = 2f$', plainName: '踩零点失真危机', meaning: '刚好每半周期拍 1 张，万一全拍在 $\\sin(k\\pi)=0$ 上就录成一条直线了！' },
    ],
    warmupExample: {
      title: '30 秒心算：6 Hz 的正弦波，用 10 Hz 采样会伪装成几 Hz？',
      setup: '信号真实频率 $f = 6\\text{ Hz}$，采样率 $f_s = 10\\text{ Hz}$，注意 $f_s = 10 < 2\\times 6 = 12$，采样不够快！',
      steps: [
        '记住折返口诀：找离 $f$ 最近的 $f_s$ 整数倍做减法取绝对值！',
        '离 $6\\text{ Hz}$ 最近的 $10\\text{ Hz}$ 倍数是 $10$：$|6 - 10| = 4\\text{ Hz}$！',
        '因为落在 $(f_s/2, f_s)$ 区间，不仅频率伪装成 $4\\text{ Hz}$，波形还会左右翻转（相位变 $\\pi - \\phi$）！',
      ],
      result: '超实用心算口诀：只要 $f > f_s/2$，立刻把 $f$ 减去最接近的 $k\\cdot f_s$ 取绝对值，一秒算出假波频率！',
    },
    quickCheck: {
      question: '要保证一个频率为 $f = 4\\text{ kHz}$ 的正弦波（初相位未知）绝不丢失信息，采样频率 $f_s$ 必须满足什么条件？',
      options: [
        { id: 'A', text: '严格大于 $8\\text{ kHz}$（$f_s > 8\\text{ kHz}$）' },
        { id: 'B', text: '等于 $4\\text{ kHz}$ 即可' },
        { id: 'C', text: '恰好等于 $8\\text{ kHz}$ 就一定 100% 能无损还原任意相位' },
      ],
      correctOptionId: 'A',
      explanation: '恰好等于 $2f = 8\\text{ kHz}$ 时，如果正弦波初相位是 0，所有采样点全踩在 0 上，信息彻底丢失，所以必须**严格大于** $2f$！',
    },
  },

  'ch09-u2': {
    prerequisiteTip: '把刚才的“单个正弦波”升级成“最高频率为 $B$ 的复杂音乐”：只要采样率超过最高频的 2 倍，就能用低通滤波器完美还原！',
    coreFormulas: [
      {
        title: '奈奎斯特抽样定理（带限信号无损重建）',
        formula: '$$f_s > 2B \\implies \\text{频谱周期搬移不重叠} \\implies \\text{理想低通滤波完美复原 } x(t)$$',
        oneLineRead: '时域隔 $T_s$ 采一次样，等价于在频域每隔 $f_s$ 把原频谱复制一遍——只要 $f_s > 2B$，相邻副本就不打架！',
      },
    ],
    symbolGlossary: [
      { symbol: '$B$（带宽）', plainName: '最高频率上限', meaning: '信号里超过 $B$ Hz 的频率成分全是 0' },
      { symbol: '频谱搬移/复制', plainName: '采样的频域真相', meaning: '采样后原频谱会在 $\\pm f_s, \\pm 2f_s$ 处无限复制粘贴' },
      { symbol: '混叠（Aliasing）', plainName: '副本撞车叠一起', meaning: '$f_s < 2B$ 时相邻副本重叠污染，采完后再也分不开，必须采样前先加抗混叠低通滤波！' },
    ],
    warmupExample: {
      title: '30 秒生活实例：为什么 CD 音乐的采样率规定为 44.1 kHz？',
      setup: '人类耳朵最高大约能听到 $B \\approx 20\\text{ kHz}$ 的声音。',
      steps: [
        '按奈奎斯特定理，无混叠理论底线是 $2B = 40\\text{ kHz}$。',
        '现实中没有悬崖式的“理想砖墙低通滤波器”，需要留出一点过渡带宽防止边缘混叠。',
        '所以工程上留出约 10% 余量，定在 $44.1\\text{ kHz}$（或 48 kHz），正好既保真又不浪费存储！',
      ],
      result: '看懂 CD 为什么是 44.1 kHz，你就彻底把奈奎斯特定理和抗混叠滤波刻进脑子里了！',
    },
    quickCheck: {
      question: '一个带限信号的频谱只分布在 $[-3\\text{ kHz}, +3\\text{ kHz}]$ 内，如果错误地用 $f_s = 5\\text{ kHz}$ 采样，会发生什么？',
      options: [
        { id: 'A', text: '相邻频谱副本发生重叠（频谱混叠），采样后无法再靠滤波器无损分开' },
        { id: 'B', text: '只要采样后再加一个低通滤波器，依然能 100% 完美还原原信号' },
        { id: 'C', text: '因为 $5 > 3$，不会发生任何混叠' },
      ],
      correctOptionId: 'A',
      explanation: '总宽度是 $2B = 6\\text{ kHz}$，而副本间距只有 $f_s = 5\\text{ kHz} < 6\\text{ kHz}$，高频尾巴已经撞进低频里不可逆混叠了；抗混叠滤波必须在**采样之前**做！',
    },
  },

  'ch09-u3': {
    prerequisiteTip: '只需记住两点：滤波就是“滑动加权平均（卷积）”，而 FFT 就是把算 $N$ 点频谱的暴力 $N^2$ 次乘法砍成 $N\\log_2 N$！',
    coreFormulas: [
      {
        title: '有限长离散傅里叶变换（DFT）与 FFT 加速奇迹',
        formula: '$$X[k] = \\sum_{n=0}^{N-1} x[n] e^{-i\\frac{2\\pi}{N}kn}, \\qquad \\text{复杂度: } O(N^2) \\xrightarrow{\\text{FFT 奇偶分治}} O(N\\log_2 N)$$',
        oneLineRead: 'FFT 算出的结果和暴力 DFT 一模一样（0 近似误差），只是把序列按奇偶下标对半拆开复用计算，速度飞跃百倍！',
      },
    ],
    symbolGlossary: [
      { symbol: '滑动卷积 $y = x * h$', plainName: '加权平滑/滤波', meaning: '比如取相邻 3 点平均去掉毛刺噪声，频域直接对应相乘' },
      { symbol: '旋转因子 $W_N$', plainName: '$e^{-i2\\pi/N}$', meaning: '复平面单位圆上等分 $N$ 份的对称旋转点，正是它的周期对称性让 FFT 能省掉重复乘法' },
      { symbol: '$O(N\\log_2 N)$', plainName: 'FFT 计算量', meaning: '$N=1024$ 时暴力算 100 万次，FFT 只要约 1 万次，快了 100 倍！' },
    ],
    warmupExample: {
      title: '30 秒手算：对 4 点信号 $[1, 1, 1, 1]$ 做 DFT，感受直流分量',
      setup: '常数信号 $x = [1, 1, 1, 1]$（$N=4$），没有任何震荡波动，它的 4 个频谱点 $X[0],X[1],X[2],X[3]$ 是多少？',
      steps: [
        '算 $k=0$（直流分量）：直接全加起来 $X[0] = 1+1+1+1 = 4$。',
        '算 $k=1$：旋转因子分别是 $1, -i, -1, +i$，相加得 $X[1] = 1 - i - 1 + i = 0$！',
        '同理 $X[2] = 1-1+1-1 = 0$，$X[3] = 0$。全部能量都集中在 $k=0$ 直流这一根谱线上！',
      ],
      result: '记住一个直觉校验：$X[0]$ 永远是所有采样点的总和，代表直流平均值！',
    },
    quickCheck: {
      question: '关于快速傅里叶变换（FFT），以下哪项描述最准确？',
      options: [
        { id: 'A', text: '它是 DFT 的精确快速算法，利用奇偶分治把复杂度从 $O(N^2)$ 降到 $O(N\\log N)$，不引入原理误差' },
        { id: 'B', text: '它通过丢弃高频系数来做近似加速，会损失精度' },
        { id: 'C', text: 'FFT 的数学结果和 DFT 完全不同' },
      ],
      correctOptionId: 'A',
      explanation: 'FFT（Cooley-Tukey）是纯代数结构优化，算出的每一个数在数学上都与暴力 DFT 严格相等！',
    },
  },

  'ch10-u1': {
    prerequisiteTip: '忘掉大矩阵！先把卡尔曼滤波想象成“一边按车速推算位置（预测），一边看有点抖的 GPS（观测），按靠谱程度加权平均”！',
    coreFormulas: [
      {
        title: '线性状态空间模型（物理规律 + 传感器测量）',
        formula: '$$x_k = A x_{k-1} + B u_k + w_k \\;(\\text{噪声 } Q), \\qquad z_k = H x_k + v_k \\;(\\text{噪声 } R)$$',
        oneLineRead: '第一行说“物体按物理规律往前走，但风会吹偏一点 ($Q$)”；第二行说“传感器能看到状态，但表盘会抖一点 ($R$)”。',
      },
    ],
    symbolGlossary: [
      { symbol: '$x_k$', plainName: '真实隐藏状态', meaning: '我们真正想知道却看不准的量（比如小车真实位置和速度）' },
      { symbol: '$z_k$', plainName: '带噪观测值', meaning: 'GPS/雷达读出来的带抖动数字' },
      { symbol: '$Q$', plainName: '过程噪声方差', meaning: '物理模型有多不准（风有多大）——$Q$ 大就少信模型' },
      { symbol: '$R$', plainName: '观测噪声方差', meaning: '传感器有多抖（GPS 有多飘）——$R$ 大就少信传感器' },
    ],
    warmupExample: {
      title: '30 秒心算：模型猜你在 10 米，GPS 说你在 12 米，谁更靠谱？',
      setup: '假设物理预测位置 $\\hat{x}^- = 10\\text{ m}$（不确定方差 $P^- = 1$），GPS 读数 $z = 12\\text{ m}$（传感器方差 $R = 3$，比模型抖 3 倍）。',
      steps: [
        '算卡尔曼增益（给传感器的信任权重）：$K = \\frac{P^-}{P^- + R} = \\frac{1}{1 + 3} = 0.25$（只给 GPS 25% 话语权，75% 信模型）。',
        '融合更新位置：$\\hat{x} = 10 + 0.25\\times(12 - 10) = 10.5\\text{ m}$！',
        '更新后不确定方差：$P = (1 - 0.25)\\times 1 = 0.75$——居然比单独看模型 ($1$) 和单独看 GPS ($3$) 都更准！',
      ],
      result: '卡尔曼滤波全部奥秘就在这 3 行里：按方差反比自动加权，融合后永远比两边各自都更准！',
    },
    quickCheck: {
      question: '如果传感器的观测噪声方差 $R$ 突然变得非常大（GPS 严重飘移不可信），卡尔曼增益 $K$ 会怎么自动调整？',
      options: [
        { id: 'A', text: '$K$ 变小（趋近 0），系统自动更相信物理预测、忽略发飘的 GPS' },
        { id: 'B', text: '$K$ 变大（趋近 1），系统完全盲从发飘的 GPS' },
        { id: 'C', text: '$K$ 固定为 0.5 不受 $R$ 影响' },
      ],
      correctOptionId: 'A',
      explanation: '看公式 $K = P^- / (P^- + R)$：$R$ 在分母上，$R$ 越大 $K$ 越小，系统会自动调低对劣质传感器的信任度！',
    },
  },

  'ch10-u2': {
    prerequisiteTip: '用立体几何一句话懂这节：“从空间一点往地面作垂线，垂足最近！”——垂线（误差）与地面（观测）垂直，就是正交投影原理！',
    coreFormulas: [
      {
        title: '最小均方误差（MMSE）的正交性定理',
        formula: '$$\\mathbb{E}\\bigl[(x - \\hat{x})\\, z^\\top\\bigr] = 0$$',
        oneLineRead: '只要残差（猜错的部分）里还藏着和观测 $z$ 相关的信息，就能再榨干一点；真正最优的估计，残差必须和观测彻底正交！',
      },
      {
        title: '新息（Innovation：真正的新鲜信息）',
        formula: '$$\\tilde{y}_k = z_k - H\\hat{x}_{k|k-1}$$',
        oneLineRead: '新息就是“传感器实际报的数 − 我提前预测它会报的数”，只有这份“意外差值”才值得用来修正状态！',
      },
    ],
    symbolGlossary: [
      { symbol: '正交投影', plainName: '垂足离目标最近', meaning: '在所有线性组合里，让均方误差 $\\mathbb{E}\\|x-\\hat{x}\\|^2$ 最小的唯一几何解' },
      { symbol: '新息 $\\tilde{y}_k$', plainName: '预测惊喜值', meaning: '剥离了历史已知信息后的“纯增量”，各时刻新息彼此正交不相关' },
      { symbol: 'Gram-Schmidt', plainName: '逐拍去重正交化', meaning: '把每一拍的新观测减去老信息，所以卡尔曼才能一步步递推、不用回翻全部历史！' },
    ],
    warmupExample: {
      title: '30 秒直觉：为什么卡尔曼不用存过去 1 万秒的历史数据？',
      setup: '设想你在追踪无人机，第 100 秒来了新雷达信号 $z_{100}$。',
      steps: [
        '我们先把第 99 秒的总结 $\\hat{x}_{99}$ 往前推 1 秒，提前猜出第 100 秒雷达“应该”报什么（$H\\hat{x}_{100|99}$）。',
        '拿真实读数减掉预测读数，得到纯新鲜增量——新息 $\\tilde{y}_{100}$。',
        '因为新息已经和过去 99 秒全部数据垂直（正交），只需直接叠加上 $K_{100}\\tilde{y}_{100}$ 就等价于重算全部 100 秒数据！',
      ],
      result: '几何视角秒懂：新息正交化 = 递推不需要翻旧账的根本原因！',
    },
    quickCheck: {
      question: '在正交投影推导卡尔曼滤波的过程中，新息（Innovation）$\\tilde{y}_k = z_k - H\\hat{x}_{k|k-1}$ 之所以关键，是因为：',
      options: [
        { id: 'A', text: '它代表扣除历史可预测成分后的“纯新信息”，且与过去所有观测正交，使递推更新无需重算全部历史' },
        { id: 'B', text: '它恒等于 0，说明预测完全没有误差' },
        { id: 'C', text: '它把非线性系统强行变成了没有噪声的确定系统' },
      ],
      correctOptionId: 'A',
      explanation: '正交新息把复杂的全局历史回归拆成了“旧估计 + 增益 × 当前纯增量”的轻量级单步递推！',
    },
  },

  'ch10-u3': {
    prerequisiteTip: '把 5 行卡尔曼标准方程记成“2 步往前猜 + 3 步拿表盘修”，千万别死背下标，跟着物理动作顺着默！',
    coreFormulas: [
      {
        title: '预测步（2 行：状态往前走，不确定性变大）',
        formula: '$$\\hat{x}_{k|k-1} = A\\hat{x}_{k-1|k-1} + Bu_k, \\qquad P_{k|k-1} = A P_{k-1|k-1} A^\\top + Q$$',
        oneLineRead: '闭眼往前走一步，位置按规律更新，心里没底的程度（协方差 $P$）因为风噪 $+Q$ 变胖了。',
      },
      {
        title: '更新步（3 行：算权重 $K$ → 修位置 → 不确定性变瘦）',
        formula: '$$K_k = P^- H^\\top(H P^- H^\\top + R)^{-1}, \\quad \\hat{x}_k = \\hat{x}^- + K_k(z_k - H\\hat{x}^-), \\quad P_k = (I - K_k H)P^-$$',
        oneLineRead: '睁眼看表盘：先按噪声比定权重 $K$，再用意外差值修位置，最后心里踏实了，协方差 $P$ 乘 $(I-KH)$ 变瘦！',
      },
    ],
    symbolGlossary: [
      { symbol: '$\\hat{x}^- / P^-$', plainName: '先验预测均值与方差', meaning: '还没看第 $k$ 拍传感器之前的闭眼预测（也写作 $\\hat{x}_{k|k-1}$）' },
      { symbol: '$K_k$', plainName: '卡尔曼增益矩阵', meaning: '自动平衡“预测误差 $P^-$”与“测量误差 $R$”的信任天平' },
      { symbol: '$P_k = (I-K_k H)P^-$', plainName: '后验协方差收缩', meaning: '看了新测量后，不确定性一定严格缩小（变瘦）' },
    ],
    warmupExample: {
      title: '30 秒口诀默写测试：不看公式，按动作顺出 5 行方程',
      setup: '考试最爱让你完整写出卡尔曼滤波 5 个方程，用“闭眼走 2 步 → 睁眼修 3 步”一气呵成！',
      steps: [
        '闭眼走（预测 2 行）：① 状态推一步 $\\hat{x}^- = A\\hat{x}_{k-1} + Bu_k$；② 方差加上过程噪 $P^- = A P_{k-1} A^\\top + Q$。',
        '睁眼修（更新 3 行）：③ 算增益 $K = P^- H^\\top(H P^- H^\\top + R)^{-1}$；④ 新息修正 $\\hat{x} = \\hat{x}^- + K(z - H\\hat{x}^-)$；⑤ 收缩方差 $P = (I - KH)P^-$。',
      ],
      result: '检查秘诀：只有第 ② 行出现 $Q$，只有第 ③ 行出现 $R$，只有第 ④ 行出现 $z_k$——一眼查出有没有写漏！',
    },
    quickCheck: {
      question: '在卡尔曼滤波标准 5 步方程中，过程噪声 $Q$ 和观测噪声 $R$ 分别出现在哪一步？',
      options: [
        { id: 'A', text: '$Q$ 出现在预测协方差 $P^-$ 更新中，$R$ 出现在卡尔曼增益 $K_k$ 的分母中' },
        { id: 'B', text: '$Q$ 和 $R$ 都只出现在状态预测方程里' },
        { id: 'C', text: '$R$ 出现在预测步，$Q$ 出现在更新步' },
      ],
      correctOptionId: 'A',
      explanation: '物理世界的过程扰动 $Q$ 让预测更不确定（加到 $P^-$ 里），传感器的测量抖动 $R$ 决定要给观测多少信任（放进 $K_k$ 的求逆分母里）。',
    },
  },

  'ch11-u1': {
    prerequisiteTip: '用一句话分清量子叠加和经典随机：经典概率永远是正数只能相加，而量子概率幅带正负/复相位，可以像水波一样“同相叠加放大、反相叠加归零”！',
    coreFormulas: [
      {
        title: '光子能量与爱因斯坦光电效应',
        formula: '$$E = h\\nu = \\frac{hc}{\\lambda}, \\qquad K_{\\max} = h\\nu - W$$',
        oneLineRead: '单个光子有多大劲只看频率 $\\nu$（波长越短能量越高），光强只决定每秒砸过来多少个光子！',
      },
      {
        title: '单量子比特纯态与玻恩（Born）定则',
        formula: '$$|\\psi\\rangle = \\alpha|0\\rangle + \\beta|1\\rangle, \\qquad |\\alpha|^2 + |\\beta|^2 = 1$$',
        oneLineRead: '测得 $0$ 的概率是 $|\\alpha|^2$、测得 $1$ 的概率是 $|\\beta|^2$；$n$ 个量子比特有 $2^n$ 个计算基状态，但一次测量只读出一个 $n$ 位串！',
      },
      {
        title: '贝尔态与 CHSH 非局域上限',
        formula: '$$|\\Phi^+\\rangle = \\frac{|00\\rangle + |11\\rangle}{\\sqrt{2}}, \\qquad P_{\\text{CHSH,classic}} \\le 75\\% < P_{\\text{CHSH,quantum}} \\approx 85.4\\%$$',
        oneLineRead: '贝尔态在水平/竖直基和正负 $45^\\circ$ 基下两边结果都 $100\\%$ 一致（经典混合在 $45^\\circ$ 基只有 $50\\%$），但单边仍纯随机、不能超光速通信！',
      },
    ],
    symbolGlossary: [
      { symbol: '$\\alpha, \\beta$', plainName: '复概率幅', meaning: '可带正负号或复相位的权重系数，其模平方才是测量概率' },
      { symbol: 'H 门', plainName: 'Hadamard 干涉门', meaning: '把 $|0\\rangle\\mapsto|+\\rangle$、$|1\\rangle\\mapsto|-\\rangle$，连用两次可把相位差转成 $100\\%/0\\%$ 概率差' },
      { symbol: '不可克隆定理', plainName: '任意未知态禁完美复制', meaning: '无法造出通用机器实现 $|\\psi\\rangle|0\\rangle\\to|\\psi\\rangle|\\psi\\rangle$，但已知制备方法或正交基除外' },
    ],
    warmupExample: {
      title: '30 秒心算：给定概率幅 $|\\psi\\rangle = \\frac{3}{5}|0\\rangle - \\frac{4}{5}|1\\rangle$，测得 1 的概率是多少？',
      setup: '注意 $|1\\rangle$ 前面有个负号！测量概率有没有可能是负数？',
      steps: [
        '记住玻恩定则：测量概率 = 概率幅的模平方，负号平方后直接变成正数！',
        '$P(0) = |3/5|^2 = 9/25 = 36\\%$，$P(1) = |-4/5|^2 = 16/25 = 64\\%$。',
        '验算归一化：$36\\% + 64\\% = 100\\%$，完全自洽！',
      ],
      result: '负号在计算基直接测量时看不出来，但一旦经过 H 门干涉，就会决定路径是相长还是相消！',
    },
    quickCheck: {
      question: '对 $|0\\rangle$ 连续施加两次 H 门：若中途不测量，最终测得 $0$ 的概率是 $100\\%$；如果第一次 H 门后中途按计算基测量一次再进第二次 H 门，最终测得 $0$ 的概率变成？',
      options: [
        { id: 'A', text: '降为 $50\\%$，因为中途测量破坏了相干性，退化为经典随机混合' },
        { id: 'B', text: '仍然是 $100\\%$，因为我们忽略了中途测量的结果' },
        { id: 'C', text: '变成 $0\\%$，必然测得 $1$' },
      ],
      correctOptionId: 'A',
      explanation: '只要发生过测量（即使人不看结果），路径信息就已被环境记录，量子相干干涉消失，第二次 H 门后只能是 $50\\%/50\\%$！',
    },
  },

  'ch11-u2': {
    prerequisiteTip: '把 Grover、Shor、QAOA 全部压缩成一句共同套路：先用“相位标记”把好答案/低代价写进相位角，再用“扩散/混合门”干涉放大好答案的概率！',
    coreFormulas: [
      {
        title: 'Grover 均值反射与无序搜索复杂度',
        formula: '$$\\alpha_i\' = 2\\bar{\\alpha} - \\alpha_i, \\qquad \\text{查询复杂度 } O(\\sqrt{N})$$',
        oneLineRead: '先把目标项概率幅取反拉低整体均值 $\\bar{\\alpha}$，再把所有柱子绕均值上下翻折，目标瞬间被弹高！',
      },
      {
        title: 'Shor 大整数分解（周期转因数）',
        formula: '$$f(x) = a^x \\bmod N \\text{ 周期 } r \\implies \\gcd\\bigl(a^{r/2} \\pm 1,\\, N\\bigr)$$',
        oneLineRead: '量子线路专攻找模幂周期 $r$，拿到偶数周期后经典计算机算最大公约数就能拆出质因数（威胁 RSA）！',
      },
      {
        title: 'QUBO 路线代价函数与 QAOA 两步门',
        formula: '$$C(x) = L(x) + 10\\sum_{\\text{行/列}}(k-1)^2, \\qquad |x\\rangle \\xrightarrow{e^{-i\\gamma C(x)}} \\xrightarrow{R_x(2\\beta)^{\\otimes n}}$$',
        oneLineRead: '先用罚分把合规约束揉进代价 $C(x)$，再用代价门加相位、混合门做干涉，最后经典计算机根据平均代价调 $(\\gamma,\\beta)$！',
      },
    ],
    symbolGlossary: [
      { symbol: 'CNOT', plainName: '受控非门', meaning: '控制位为 1 时翻转目标位；$H$ 门配 CNOT 即可把 $|00\\rangle$ 变成贝尔纠缠态 $|\\Phi^+\\rangle$' },
      { symbol: 'QUBO', plainName: '二次无约束二元优化', meaning: '把里程与 $(k-1)^2$ 违规罚分展开成 0/1 变量的常数、一次项和两两乘积项' },
      { symbol: '$H(s)=(1-s)H_0+sH_1$', plainName: '量子退火哈密顿量', meaning: '$s$ 从 0 缓变到 1 让系统趋向目标代价最低态，但当前受硬件噪声限制在大规模问题上可能劣于经典退火' },
    ],
    warmupExample: {
      title: '30 秒心算：Grover 四选一为什么 1 步就 100% 命中？',
      setup: '4 个选项初始概率幅全是 $0.5$，目标 `10` 被 Oracle 翻成 $-0.5$，此时向量是 $(0.5, 0.5, -0.5, 0.5)$。',
      steps: [
        '算四个数的平均值：$\\bar{\\alpha} = (0.5 + 0.5 - 0.5 + 0.5) / 4 = 0.25$。',
        '套反射公式 $\\alpha_i\' = 2\\bar{\\alpha} - \\alpha_i = 0.5 - \\alpha_i$：',
        '三个错误项变成 $0.5 - 0.5 = 0$，目标项变成 $0.5 - (-0.5) = 1$！平方得命中概率 $1^2 = 100\\%$！',
      ],
      result: '这就是干涉放大的魔力：原本 $25\\%$ 的目标，1 次翻折直接飙到 $100\\%$！',
    },
    quickCheck: {
      question: '在 QAOA 中，刚对均匀叠加态施加完代价相位门 $|x\\rangle \\to e^{-i\\gamma C(x)}|x\\rangle$（尚未施加混合门 $R_x(2\\beta)$）时，各编码的测量概率如何变化？',
      options: [
        { id: 'A', text: '完全不变，所有编码依然等概率，因为纯相位因子的模平方恒为 1' },
        { id: 'B', text: '最短路线的测量概率立刻升到 100%' },
        { id: 'C', text: '所有违规路线的概率立刻降为 0' },
      ],
      correctOptionId: 'A',
      explanation: '$|e^{-i\\gamma C(x)}|^2 = 1$，纯相位旋转不改概率！必须再加混合门 $R_x(2\\beta)$ 让不同编码干涉，才能把相位差变成概率差。',
    },
  },

  'ch11-u3': {
    prerequisiteTip: '记住两条防坑红线：① 量子密钥分发（BB84）只负责安全协商密钥，不拿单光子直接传医院影像；② 量子隐形传态必须等 2 比特经典消息，绝对不能超光速！',
    coreFormulas: [
      {
        title: '光纤单光子透过率（0.2 dB/km）与全连接密钥数',
        formula: '$$\\eta(L) = 10^{-0.02\\,L(\\text{km})}, \\qquad K_{\\text{pairs}} = \\frac{N(N-1)}{2}$$',
        oneLineRead: '光纤每多走 $50\\text{ km}$ 衰减 $10\\text{ dB}$（到达光子数缩小为原来的 $1/10$）；$N$ 个用户两两互联需要 $N(N-1)/2$ 把独立密钥。',
      },
      {
        title: '原子钟卫星导航测距误差与地磁/脑磁量级比',
        formula: '$$\\Delta d = c\\,\\Delta t \\;(1\\text{ ns} \\approx 0.30\\text{ m}), \\qquad \\frac{B_{\\text{地磁}}}{B_{\\text{脑磁}}} = \\frac{50\\,\\mu\\text{T}}{100\\text{ fT}} = 5\\times 10^8$$',
        oneLineRead: '原子钟差 1 纳秒导航就偏 30 厘米；脑磁信号比地磁场弱 5 亿倍，所以必须用量子磁力计 + 磁屏蔽！',
      },
    ],
    symbolGlossary: [
      { symbol: 'BB84 筛基', plainName: '只留同基记录', meaning: '水平/$+45^\\circ$ 表 0，竖直/$-45^\\circ$ 表 1；公开比对基后只保留同基位，抽查误码率揪窃听' },
      { symbol: '可信中继 vs 纠缠交换', plainName: '近程落地 vs 未来量子网', meaning: '因不可克隆无法直接光放大，京沪干线用可信中继，未来量子互联网靠纠缠交换 + 量子存储器' },
      { symbol: 'OPM-MEG', plainName: '可穿戴光泵脑磁图', meaning: '室温原子蒸气磁力计，无需 SQUID 低温制冷、可贴近头皮并随儿童头部自然移动' },
    ],
    warmupExample: {
      title: '30 秒心算：1 万个单光子跑完 100 km 光纤还剩几个？',
      setup: '已知标准光纤损耗 $0.2\\text{ dB/km}$，忽略探测器损耗，估算平均到达光子数。',
      steps: [
        '记住超好用的 50 km 规律：每 50 km 掉一个 0（透过率 $\\times 0.1$）。',
        '50 km 剩 $10^4 \\times 10\\% = 1000$ 个；100 km 剩 $10^4 \\times 1\\% = 100$ 个；150 km 只剩 $10$ 个！',
      ],
      result: '光纤损耗是指数级的，所以几百公里以上的远距离量子通信必须靠卫星或中继！',
    },
    quickCheck: {
      question: '相比传统超导脑磁图（SQUID），可穿戴光泵磁力计脑磁图（OPM-MEG）在儿童癫痫检查中的核心优势是？',
      options: [
        { id: 'A', text: '无需低温制冷、传感器可紧贴头皮，且可随儿童头部自然移动，检查耐受性大幅提升' },
        { id: 'B', text: '完全不需要任何磁屏蔽或背景磁场补偿，可以直接在地铁里测量脑磁' },
        { id: 'C', text: '可以直接利用量子纠缠实现超光速传输脑电波' },
      ],
      correctOptionId: 'A',
      explanation: 'OPM 基于室温原子蒸气，省去了 SQUID 庞大的低温液氦系统与固定头盔限制，但面对强 5 亿倍的地磁场仍需有效磁屏蔽和背景场补偿！',
    },
  },
};
