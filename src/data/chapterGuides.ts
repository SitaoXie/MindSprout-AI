import type { ChapterBridgeGuide } from '../types/learning';

/**
 * Chapter-level narrative bridges ("how this chapter connects to the previous one")
 * and curated 10-minute video recommendations (Bilibili / YouTube) for U01-U10.
 */
export const CHAPTER_GUIDES: Record<string, ChapterBridgeGuide> = {
  ch01: {
    fromPrevious: '这是全课起点：先忘掉复杂积分，建立“信息 = 消除的不确定性”这一把总尺子。',
    chapterMission: '分清信息、消息、信号三者的区别，并看懂香农通信模型“先压缩去冗余，再编码抗噪声”的两步主线。',
    examPayoff: '稳拿概念辨析单选/多选 + 自信息与单事件互信息送分计算题。',
    videos: [
      {
        title: '信息论直观入门：什么是信息与香农熵？',
        creator: '3Blue1Brown（官方中文字幕）',
        platform: 'B站',
        durationHint: '约 12 分钟',
        focus: '用猜词游戏把“自信息 −log p”和“平均比特数”讲得通透',
        url: 'https://search.bilibili.com/all?keyword=3Blue1Brown+%E4%BF%A1%E6%81%AF%E8%AE%BA+%E7%86%B5',
      },
      {
        title: 'A Short Introduction to Entropy, Cross-Entropy and KL-Divergence',
        creator: 'Aurélien Géron',
        platform: 'YouTube',
        durationHint: '15 min',
        focus: '零基础从抛硬币、猜天气过渡到香农信息度量',
        url: 'https://www.youtube.com/results?search_query=Aurelien+Geron+short+introduction+to+entropy',
      },
    ],
  },
  ch02: {
    fromPrevious: 'U01 给单个事件定义了自信息 −log P(a)，但现实里事件随机出现，我们需要衡量“一整套分布的平均不确定性”。',
    chapterMission: '掌握信息论四件套（熵、条件熵、互信息、KL 散度）以及它们之间的维恩图关系与基本不等式。',
    examPayoff: '这是后面 5 章的通用语言！搞懂 I-diagram 和 KL ≥ 0，后面压缩、信道、MDL 都会瞬间变轻松。',
    videos: [
      {
        title: '用猜词游戏 10 分钟彻底看懂信息熵与互信息',
        creator: '3Blue1Brown / 毕导',
        platform: 'B站',
        durationHint: '约 15 分钟',
        focus: '建立“熵 = 最优平均提问次数”的画面感，秒懂条件熵和互信息',
        url: 'https://search.bilibili.com/all?keyword=3Blue1Brown+%E4%BF%A1%E6%81%AF%E7%86%B5+Wordle',
      },
      {
        title: 'Shannon Entropy and Information Gain (Intuitive Visuals)',
        creator: 'Luis Serrano (Serrano.Academy)',
        platform: 'YouTube',
        durationHint: '14 min',
        focus: '用抓球和抛硬币一步步算出熵、交叉熵和 KL 散度',
        url: 'https://www.youtube.com/results?search_query=Luis+Serrano+Shannon+Entropy+KL+divergence',
      },
    ],
  },
  ch04: {
    fromPrevious: 'U02 算出了熵 H(X)，很多人还是疑惑：为什么偏偏叫“比特”？这一章直接给你答案。',
    chapterMission: '证明并亲手构造前缀码（Huffman 编码），看到平均码长如何严丝合缝地逼近香农熵 H(X)。',
    examPayoff: '必考手工画 Huffman 树算平均码长，以及用 Kraft 不等式验证编码是否可行。',
    videos: [
      {
        title: '霍夫曼编码（Huffman Coding）动画可视化讲解',
        creator: 'Reducible（中文字幕搬运）',
        platform: 'B站',
        durationHint: '约 14 分钟',
        focus: '全程动画演示前缀码树和贪心合并过程，看完手算零失误',
        url: 'https://search.bilibili.com/all?keyword=Reducible+%E9%9C%8D%E5%A4%AB%E6%9B%BC%E7%BC%96%E7%A0%81+Huffman',
      },
      {
        title: 'Huffman Codes: An Information Theory Perspective',
        creator: 'Reducible',
        platform: 'YouTube',
        durationHint: '17 min',
        focus: '把 Huffman 树和香农熵极限直接连在一起看',
        url: 'https://www.youtube.com/results?search_query=Reducible+Huffman+Codes+Information+Theory',
      },
    ],
  },
  ch03: {
    fromPrevious: 'U03 解决了“没噪声时怎么压到最省比特”；现在换到真实世界：信号穿过噪声会翻错位，最多还能可靠传多快？',
    chapterMission: '学会速算典型信道容量 C = max I(X;Y)，并理解为什么传得比 C 快必出错、慢于 C 就能几乎零误差。',
    examPayoff: '高频必考 BSC / BEC 信道容量计算，以及逆定理（Fano）与典型集思想的简答题。',
    videos: [
      {
        title: '信息论核心精讲：信道容量与香农第二定理直观推导',
        creator: 'David MacKay 公开课 / B站精讲',
        platform: 'B站',
        durationHint: '约 18 分钟',
        focus: '用噪声球装箱图解为什么速率低于容量 C 就能可靠纠错',
        url: 'https://search.bilibili.com/all?keyword=%E4%BF%A1%E9%81%93%E5%AE%B9%E9%87%8F+%E9%A6%99%E5%86%9C%E7%AC%AC%E4%BA%8C%E5%AE%9A%E7%90%86+%E7%9B%B4%E8%A7%82',
      },
      {
        title: 'Noisy Channel Coding Theorem Visual Intuition',
        creator: 'Art of the Problem / David MacKay',
        platform: 'YouTube',
        durationHint: '12 min',
        focus: '看懂 BSC、BEC 与信道容量天花板的物理含义',
        url: 'https://www.youtube.com/results?search_query=Shannon+noisy+channel+coding+theorem+intuition',
      },
    ],
  },
  ch05: {
    fromPrevious: 'U03 是无损压缩、U04 是有噪传输；那如果允许图片/语音有一点点失真（如 JPEG/MP3），最少需要多少比特？',
    chapterMission: '看懂率失真函数 R(D)（压得越狠失真越大），并顺着它理解信息瓶颈与大模型幻觉的信息论解释。',
    examPayoff: '拿下二元/高斯率失真公式与反注水直觉，以及信息瓶颈和大模型幻觉的闭卷论述题。',
    videos: [
      {
        title: '率失真理论 R(D) 与信息瓶颈（Information Bottleneck）入门',
        creator: '信息论与深度学习专题',
        platform: 'B站',
        durationHint: '约 15 分钟',
        focus: '直观理解有损压缩的折中曲线，以及神经网络如何“压缩掉噪声、保留标签信息”',
        url: 'https://search.bilibili.com/all?keyword=%E7%8E%87%E5%A4%B1%E7%9C%9F+%E4%BF%A1%E6%81%AF%E7%93%B6%E9%A2%88+Information+Bottleneck',
      },
      {
        title: 'Information Bottleneck Theory of Deep Learning Explained',
        creator: 'Tishby / Machine Learning Street Talk',
        platform: 'YouTube',
        durationHint: '12 min',
        focus: '用信息平面图看懂表征压缩与泛化的平衡',
        url: 'https://www.youtube.com/results?search_query=Information+Bottleneck+explained+visually',
      },
    ],
  },
  ch07: {
    fromPrevious: '从这章开始进入第二大板块“统计推断”！刚才 U02 的 KL 散度衡量两个分布差多远；当参数只微调一点点时，KL 散度的弯曲度就是费舍尔信息。',
    chapterMission: '听懂 Fisher 信息（似然峰有多尖）如何定出参数估计的方差下界（CRB），以及它怎么导出自然梯度。',
    examPayoff: '高性价比拿分章！抛硬币/高斯分布求 Fisher 信息 + 3 行证明 CRB 几乎是闭卷送分套路。',
    videos: [
      {
        title: 'Fisher 信息与 Cramér-Rao 下界（CRB）通俗直观讲解',
        creator: '数理统计可视化讲解',
        platform: 'B站',
        durationHint: '约 14 分钟',
        focus: '用“似然山峰尖不尖”秒懂 Fisher 信息为什么是估计精度的天花板',
        url: 'https://search.bilibili.com/all?keyword=Fisher%E4%BF%A1%E6%81%AF+%E5%85%8B%E6%8B%89%E7%BE%8E%E7%BD%97%E4%B8%8B%E7%95%8C+%E7%9B%B4%E8%A7%82',
      },
      {
        title: 'Fisher Information & Natural Gradient Intuition',
        creator: 'Agustinus Kristiadi / StatQuest Style',
        platform: 'YouTube',
        durationHint: '15 min',
        focus: '把得分函数、KL 局部曲率和自然梯度串成一条线',
        url: 'https://www.youtube.com/results?search_query=Fisher+information+Cramer+Rao+bound+intuition',
      },
    ],
  },
  ch06: {
    fromPrevious: 'U03 学会了压缩，U06 拿到了 Fisher 信息几何；把两样合在一起，就得到了机器学习最优雅的奥卡姆剃刀——MDL！',
    chapterMission: '理解“规律越强、能把数据压得越短的模型越好”，看清两段式 MDL 和精细 MDL 如何自动平衡拟合误差与模型复杂度。',
    examPayoff: '掌握 BIC 渐近式与 MDL 两项拆解（模型复杂度 + 残差编码），看懂 Fisher 几何项不再发怵。',
    videos: [
      {
        title: '最小描述长度原理（MDL）与奥卡姆剃刀直观解读',
        creator: '机器学习理论精讲',
        platform: 'B站',
        durationHint: '约 12 分钟',
        focus: '通过曲线拟合的欠拟合/过拟合例子，看懂为什么“总编码长度最短”就是最优模型',
        url: 'https://search.bilibili.com/all?keyword=%E6%9C%80%E5%B0%8F%E6%8F%8F%E8%BF%B0%E9%95%BF%E5%BA%A6+MDL+%E5%A5%A5%E5%8D%A1%E5%A7%86%E5%89%83%E5%88%80',
      },
      {
        title: 'Minimum Description Length (MDL) Principle Explained',
        creator: 'Peter Grünwald / AI Coffee Break',
        platform: 'YouTube',
        durationHint: '14 min',
        focus: '零压迫感理解压缩即学习、NML 遗憾度与 BIC 的联系',
        url: 'https://www.youtube.com/results?search_query=Minimum+Description+Length+principle+explained',
      },
    ],
  },
  ch08: {
    fromPrevious: '进入第三大板块“信号与滤波”！前面研究抽象的 0/1 比特，这里回到真实物理波形：怎么把一团乱麻的声音/图像拆成干净频率？',
    chapterMission: '看懂傅里叶级数和傅里叶变换（把波形拆成正弦/复指数成分），掌握“时域卷积 = 频域相乘”和帕塞瓦尔能量守恒两大绝招。',
    examPayoff: '欧拉公式秒读频谱系数 + 帕塞瓦尔秒算积分 + 尺度/时移性质，套路非常固定。',
    videos: [
      {
        title: '形象展示傅里叶变换（全网公认封神可视化）',
        creator: '3Blue1Brown（官方中文）',
        platform: 'B站',
        durationHint: '21 分钟',
        focus: '用“把波形绕在圆上找质心”的动画，一辈子记住傅里叶变换和复指数',
        url: 'https://search.bilibili.com/all?keyword=3Blue1Brown+%E5%82%85%E9%87%8C%E5%8F%B6%E5%8F%98%E6%8D%A2',
      },
      {
        title: 'But what is the Fourier Transform? A visual introduction',
        creator: '3Blue1Brown',
        platform: 'YouTube',
        durationHint: '21 min',
        focus: '看懂频谱图、旋转矢量与时频对偶，零基础友好度满分',
        url: 'https://www.youtube.com/results?search_query=3Blue1Brown+what+is+the+Fourier+Transform',
      },
    ],
  },
  ch09: {
    fromPrevious: 'U08 处理的是连续时间波形，但计算机只能存一串离散数字！这一章讲清楚：每秒至少采几个点才不会把高频看成低频？',
    chapterMission: '搞懂离散信号周期性、奈奎斯特抽样定理（fs > 2f 与频谱混叠假波），以及为什么 FFT 能把计算加速到 O(N log N)。',
    examPayoff: '高频必考“给频率 f 和采样率 fs 算混叠后的假频率”以及 FFT 复杂度和滤波卷积计算。',
    videos: [
      {
        title: '快速傅里叶变换（FFT）与采样定理动画全解析',
        creator: 'Reducible / Veritasium（中文字幕）',
        platform: 'B站',
        durationHint: '约 18 分钟',
        focus: '直观演示车轮倒转（频谱混叠）和 FFT 奇偶分治为什么这么快',
        url: 'https://search.bilibili.com/all?keyword=Reducible+%E5%BF%AB%E9%80%9F%E5%82%85%E9%87%8C%E5%8F%B6%E5%8F%98%E6%8D%A2+FFT',
      },
      {
        title: 'The Fast Fourier Transform (FFT): Most Ingenious Algorithm Ever?',
        creator: 'Reducible',
        platform: 'YouTube',
        durationHint: '22 min',
        focus: '把抽样点、DFT 和蝶形 FFT 讲得像看动画片一样顺畅',
        url: 'https://www.youtube.com/results?search_query=Reducible+Fast+Fourier+Transform+FFT',
      },
    ],
  },
  ch10: {
    fromPrevious: '信号与滤波阶段收官！前面 U08–U09 靠频域切噪声，但如果目标一直在动、传感器又一直在抖（如自动驾驶/导弹追踪），怎么实时猜出最准位置？',
    chapterMission: '透彻理解卡尔曼滤波的“预测 → 观测 → 按噪声权重融合校正”循环，记住 5 行标准递推方程与卡尔曼增益 K 的物理含义。',
    examPayoff: '闭卷常考卡尔曼 5 步方程默写/填步、稳态增益 K 怎么随 Q/R 变化，以及正交投影/贝叶斯两种视角。',
    videos: [
      {
        title: '【强烈推荐】从零听懂卡尔曼滤波器（全网最细最通俗）',
        creator: 'DR_CAN',
        platform: 'B站',
        durationHint: '第 1–3 集共约 25 分钟',
        focus: '从一把尺子测硬币直径开始，手把手把 5 个公式推到你觉得理所当然',
        url: 'https://search.bilibili.com/all?keyword=DR_CAN+%E5%8D%A1%E5%B0%94%E6%9B%BC%E6%BB%A4%E6%B3%A2%E5%99%A8',
      },
      {
        title: 'Understanding Kalman Filters (Visual Series)',
        creator: 'MATLAB Tech Talks',
        platform: 'YouTube',
        durationHint: '约 18 分钟（前 3 集）',
        focus: '用小车定位和高斯钟形融合动画直观展示预测与更新',
        url: 'https://www.youtube.com/results?search_query=MATLAB+Understanding+Kalman+Filters',
      },
    ],
  },
  ch11: {
    fromPrevious: '全课跃迁至前沿终章！前面 U01–U10 研究经典比特与连续经典信号；当信息的物理载体缩小到单光子、原子自旋和超导电路时，量子叠加、干涉与纠缠将彻底改写计算、通信与测量的规则。',
    chapterMission: '打通“物理基础（光子/量子比特/干涉/纠缠/不可克隆）→ 量子计算（Grover/Shor/QUBO/QAOA）→ 量子通信与精密测量（BB84/隐形传态/光纤损耗/OPM-MEG）”三大技术版图。',
    examPayoff: '稳拿双 H 门干涉、Grover 反射、Shor 周期、QUBO 罚分、BB84 筛基与光纤衰减速算题，并搞定 QAOA 与可穿戴量子脑磁图两道论述大题。',
    videos: [
      {
        title: '量子计算与 Grover 搜索最直观可视化讲解',
        creator: '3Blue1Brown（官方中文字幕）',
        platform: 'B站',
        durationHint: '约 24 分钟',
        focus: '用几何反射彻底看懂为什么量子干涉能在 O(√N) 步里找出目标，顺带秒懂布洛赫球与相位',
        url: 'https://search.bilibili.com/all?keyword=3Blue1Brown+%E9%87%8F%E5%AD%90%E8%AE%A1%E7%AE%97+Grover',
      },
      {
        title: 'How Quantum Computers Break The Internet (Shor Algorithm & Qubits)',
        creator: 'Veritasium / 3Blue1Brown',
        platform: 'YouTube',
        durationHint: '19 min',
        focus: '零基础串起量子比特、叠加干涉、Shor 周期分解与 BB84 量子密钥分发',
        url: 'https://www.youtube.com/results?search_query=Veritasium+quantum+computers+Shor+algorithm+BB84',
      },
    ],
  },
};
