import type { Chapter } from '../../types/learning';

export const ch10: Chapter = {
  id: 'ch10',
  order: 10,
  moduleId: 'signals-filtering',
  moduleTitle: '阶段四 · 信号频谱、抽样与最优滤波',
  code: 'U10',
  title: '卡尔曼滤波：正交投影与贝叶斯最优估计',
  subtitle: '线性高斯状态空间模型、Gauss–Markov 与正交投影推导、新息更新与贝叶斯五步标准方程',
  prerequisites: ['ch06', 'ch09'],
  slides: [],
  units: [
    {
      id: 'ch10-u1',
      title: '卡尔曼滤波状态空间模型、历史演进与经典变体',
      subtitle: '从阿波罗登月导航到线性高斯两方程模型，以及 EKF / UKF / EnKF 与 AI 融合前沿',
      difficulty: 2,
      estimatedMinutes: 10,
      oneLiner: '卡尔曼滤波（Kalman, 1960）是线性高斯状态空间下的最小均方误差（MMSE）递推最优滤波器，以“预测—校正”两步闭环在线融合动力学模型与带噪观测。',
      intuition: '假设你在大雾中开车（看不清路标）：一边靠车速表推算“我大概往前开了 10 米”（**动力学预测**，会慢慢漂移），一边靠忽闪的 GPS 读数“我好像在路灯旁”（**带噪观测**，有随机抖动）。卡尔曼滤波就是一位算得最准的副驾：按两者的方差自动算权重，把漂移的推算和抖动的 GPS 融合成误差最小的真实位置！',
      formalContent: `### 1. 卡尔曼滤波的定义、定位与任务分类（Lect.10）
- **提出与里程碑**：Rudolf E. Kalman（1960）提出离散时间卡尔曼滤波；Kalman & Bucy（1961）推广至连续时间；迅速成为**阿波罗登月计划**导航核心算法，并广泛应用于雷达跟踪、自动驾驶、经济预测与机器人定位。
- **核心本质**：利用**状态空间方程**描述系统演化，以**最小均方误差（MMSE）**为准则，通过递推**“预测—校正（Prediction–Correction）”**在线输出最优状态估计（可视为时变维纳滤波器，无需保存全部历史观测数据！）。
- **一般非线性系统与三类估计问题**：
  $$x_k = \\phi_{k-1}(x_{k-1}, u_{k-1}), \\qquad z_k = h_k(x_k, w_k)$$
  给定截至时刻 $j$ 的观测集合 $Z_j = \\{z_0, z_1, \\dots, z_j\\}$ 来估计状态 $x_k$：
  - $k > j$：**预测（Prediction）**；
  - $k = j$：**滤波（Filtering）**；
  - $k < j$：**平滑（Smoothing）**。

### 2. 标准线性高斯状态空间模型（闭卷必背四项前提）
标准卡尔曼滤波假设系统满足线性动力学与线性观测：
$$\\begin{cases} x_{k+1} = \\Phi_k x_k + u_k \\quad &(\\text{状态转移方程}) \\\\ z_k = H_k x_k + w_k \\quad &(\\text{量测/观测方程}) \\end{cases}, \\qquad k = 0, 1, 2, \\dots$$
其中必须明确写出**噪声与初始条件统计假设**：
1. **过程噪声 $u_k$**：零均值高斯白噪声，$\\mathbb{E}[u_k] = 0,\\; \\mathbb{E}[u_k u_l^T] = Q_k \\delta_{kl}$（协方差矩阵 $Q_k > 0$）；
2. **观测噪声 $w_k$**：零均值高斯白噪声，$\\mathbb{E}[w_k] = 0,\\; \\mathbb{E}[w_k w_l^T] = R_k \\delta_{kl}$（协方差矩阵 $R_k > 0$）；
3. **互不相关假设**：初始状态 $x_0$、过程噪声序列 $\\{u_j\\}$、观测噪声序列 $\\{w_k\\}$ 两两互不相关（$\\mathbb{E}[u_j w_k^T] = 0$）；
4. **已知初值二阶矩**：初始估计 $\\hat{x}_0$ 及初始误差协方差 $P_0 = \\mathbb{E}[(x_0 - \\hat{x}_0)(x_0 - \\hat{x}_0)^T]$。

### 3. 经典非线性/高维变体与前沿四大方向（课件脉络）
| 变体名称 | 核心思想与突破 | 典型适用场景 |
| :--- | :--- | :--- |
| **标准 KF**（1960） | 线性高斯模型下的精确 MMSE 闭式递推 | 线性跟踪、惯导基础融合 |
| **EKF**（扩展卡尔曼，1970） | 在当前估计点做**一阶泰勒展开（雅可比矩阵）局部线性化** | 弱非线性导航（阿波罗计划即采用 EKF） |
| **UKF**（无迹卡尔曼，1995） | 用**无迹变换（确定性 Sigma 点采样）**传播均值与协方差，免求雅可比 | 强非线性系统，精度通常高于 EKF |
| **EnKF**（集合卡尔曼，1994） | 用蒙特卡洛**样本集合**近似高维协方差矩阵 | 气象、海洋、地球科学高维数据同化 |

- **当前四大前沿方向**：① 与深度学习融合（外接组合 / 内嵌如 KalmanNet、NN-KF / CNN-LSTM 学习型观测器）；② 未知与时变噪声自适应（AKF、VB-MMEE-UKF）；③ 大规模高维高效化（降阶 KF、压缩状态 KF）；④ 强非线性与鲁棒性（流形平方根滤波 SRUKF/SCKF、混合 $H_\\infty$ 滤波）。`,
      workedExample: {
        title: '为匀加速一维小车建立标准卡尔曼滤波状态空间矩阵 $(\\Phi, H, Q, R)$',
        question:
          '一小车沿直线运动，采样间隔为 $\\Delta t$。定义状态向量 $x_k = [p_k,\\; v_k]^T$（位置与速度），假设加速度为均值为 0、方差为 $\\sigma_a^2$ 的随机白噪声 $a_k$，GPS 仅能直接测量位置且测量噪声方差为 $\\sigma_z^2$。写出状态转移矩阵 $\\Phi$、观测矩阵 $H$，并解释为何仅测位置也能估计出速度。',
        steps: [
          '由运动学公式 $p_{k+1} = p_k + v_k \\Delta t + \\frac{1}{2}a_k\\Delta t^2$、$v_{k+1} = v_k + a_k \\Delta t$，分离线性转移项与噪声项 $u_k = [\\frac{1}{2}\\Delta t^2,\\; \\Delta t]^T a_k$，得状态转移矩阵：\n$$\\Phi = \\begin{bmatrix} 1 & \\Delta t \\\\ 0 & 1 \\end{bmatrix}, \\qquad Q = \\sigma_a^2 \\begin{bmatrix} \\frac{1}{4}\\Delta t^4 & \\frac{1}{2}\\Delta t^3 \\\\ \\frac{1}{2}\\Delta t^3 & \\Delta t^2 \\end{bmatrix}$$',
          'GPS 只观测量测位置 $z_k = p_k + w_k$，故观测矩阵与观测噪声方差为：\n$$H = \\begin{bmatrix} 1 & 0 \\end{bmatrix}, \\qquad R = \\sigma_z^2$$',
          '为何只测位置也能更新速度？因为状态转移方程通过 $\\Phi$ 把 $p$ 与 $v$ 耦合起来，预测协方差矩阵 $P_{k|k-1} = \\Phi P_{k-1|k-1}\\Phi^T + Q$ 的非对角元素（位置-速度互协方差）非零，导致卡尔曼增益 $K_k \\propto P_{k|k-1}H^T$ 的第二分量非零，位置残差自动修正速度估计！',
        ],
        takeaway: '卡尔曼滤波的威力全藏在**非对角协方差耦合**里：哪怕传感器只能测“可见状态”（如位置），只要系统矩阵 $\\Phi$ 把隐藏状态（如速度）耦合进来，滤波器就能隔山打牛精准估计隐藏状态！',
      },
      memoryCards: [
        {
          name: '线性高斯状态空间双方程',
          formula: '$$x_{k+1} = \\Phi_k x_k + u_k, \\qquad z_k = H_k x_k + w_k$$',
          condition: '$u_k \\sim (0, Q_k),\\; w_k \\sim (0, R_k)$ 互不相关白噪声',
        },
        {
          name: '预测 / 滤波 / 平滑的三分界',
          formula: '由 $Z_j = \\{z_0,\\dots,z_j\\}$ 估 $x_k$：$k>j$ 预测，$k=j$ 滤波，$k<j$ 平滑',
          condition: '标准 KF 递推步同时产生一步预测 $\\hat{x}_{k|k-1}$ 与滤波 $\\hat{x}_{k|k}$',
        },
        {
          name: '三大经典非线性/高维变体对照',
          formula: 'EKF（雅可比线性化） / UKF（Sigma 点无迹变换） / EnKF（蒙特卡洛集合）',
          condition: '分别针对弱非线性、强非线性、超高维数据同化',
        },
      ],
      boundaryTraps: [
        '标准卡尔曼滤波的“全局 MMSE 最优性”依赖**线性 + 高斯白噪声**前提；若噪声仅满足二阶矩白噪声但非高斯，卡尔曼滤波仍是**所有线性估计器中的最优（LMMSE）**，但未必是最优非线性估计器！',
        '别把 EKF 和 UKF 的原理搞混：EKF 需要对非线性函数求偏导算雅可比矩阵（一阶泰勒近似），而 UKF 免求导，靠确定性挑选一组 Sigma 点直接穿透非线性函数再重构均值和协方差。',
      ],
      feynmanPrompt: '请结合运动学小车例子，解释卡尔曼滤波为什么不需要把历史上所有观测数据全部存下来重算，以及为什么只测位置也能反推出速度？',
      feynmanRubric: [
        '指出马尔可夫性使得全部历史观测信息都充分浓缩在上一时刻的均值 $\\hat{x}_{k-1|k-1}$ 与协方差 $P_{k-1|k-1}$ 中',
        '指出状态转移矩阵 $\\Phi$ 在位置与速度之间建立相关性（$P$ 的非对角项非零），从而通过卡尔曼增益把位置新息传递给速度',
      ],
      tags: ['卡尔曼滤波', '状态空间', 'EKF/UKF'],
      widgetId: 'kalman-loop',
    },
    {
      id: 'ch10-u2',
      title: '向量空间与正交投影推导：从 Gauss–Markov 到新息更新',
      subtitle: '无先验 BLUE（加权最小二乘）→ 有先验最小方差估计 → 希尔伯特正交新息 → KF 定理',
      difficulty: 3,
      estimatedMinutes: 16,
      oneLiner: '卡尔曼最初并非从贝叶斯、而是从希尔伯特空间**正交投影**导出滤波方程：把新观测 $z_k$ 减去旧预测 $H_k\\hat{x}_{k|k-1}$ 得到与全部旧历史正交的**新息（Innovation）**，再按正交投影直和叠加修正估计。',
      intuition: '想象你在三维空间找一个向量 $\\beta$ 在平面 $\\mathcal{Y}$ 上的最近影子 $\\hat{\\beta}$：误差向量 $\\beta - \\hat{\\beta}$ 必须垂直（正交）于整个观测平面 $\\mathcal{Y}$！如果又来了一条新信息 $y_2$，先用施密特正交化把 $y_2$ 里已经被旧平面 $\\mathcal{Y}_1$ 解释过的部分减掉，剩下的纯“意外惊喜”就是**新息** $\\tilde{y}_2$，只需沿着这个正交方向补投影一次即可，绝不用推倒重来！',
      formalContent: `> **不用死背一堆矩阵符号！本节只记 3 个几何直觉**：① 无先验（BLUE）要强加 $KW=I$ 无偏约束；② 有先验（LMMSE）直接做正交投影 $(\\beta - \\hat{\\beta}) \\perp \\mathcal{Y}$；③ 递推不用重算历史，只把“意外惊喜”新息 $\\tilde{y}_2 = y_2 - \\hat{y}_2$ 单独投影叠加即可。

### 1. 无先验的最小方差无偏线性估计（Gauss–Markov / BLUE）
观测模型 $y = W\\beta + \\varepsilon$，其中 $\\beta \\in \\mathbb{R}^m$ 未知（无先验分布），$\\mathbb{E}[\\varepsilon] = 0,\\; \\mathbb{E}[\\varepsilon\\varepsilon^T] = Q > 0$。寻求线性估计 $\\hat{\\beta} = Ky$ 使均方误差最小：
$$\\mathbb{E}\\|\\hat{\\beta} - \\beta\\|^2 = \\|KW\\beta - \\beta\\|^2 + \\operatorname{Tr}(KQK^T)$$
为消除第一项对未知真值 $\\beta$ 的依赖，必须施加**无偏约束 $KW = I$**（即 $\\mathbb{E}[\\hat{\\beta}] = \\beta$），问题化为带权最小范数问题 $\\min_K \\operatorname{Tr}(KQK^T)\\text{ s.t. }KW = I$。
在 $\\mathbb{R}^n$ 上定义加权内积 $(x|y)_Q = x^T Q y$，利用最小范数正交定理求得 **Gauss–Markov 估计（BLUE）与误差协方差**：
$$\\hat{\\beta} = (W^T Q^{-1} W)^{-1} W^T Q^{-1} y, \\qquad \\mathbb{E}[(\\hat{\\beta} - \\beta)(\\hat{\\beta} - \\beta)^T] = (W^T Q^{-1} W)^{-1}$$

### 2. 有先验二阶矩的最小方差线性估计（Theorem 5.1–5.3）
当 $\\beta$ 本身是随机向量（已知二阶矩 $\\mathbb{E}[\\beta\\beta^T],\\; \\mathbb{E}[\\beta y^T],\\; \\mathbb{E}[yy^T]$）时，**不再需要无偏约束 $KW = I$**！
在随机变量构成的内积空间 $(u|v) = \\mathbb{E}[uv]$ 中，最优线性估计 $\\hat{\\beta}_i = k_i^T y$ 是 $\\beta_i$ 在子空间 $\\mathcal{Y} = \\operatorname{span}\\{y_1,\\dots,y_n\\}$ 上的**正交投影**，由**正交性原理** $(\\beta_i - k_i^T y \\mid y_j) = 0$ 得正规方程 $\\mathbb{E}[yy^T] K^T = \\mathbb{E}[y\\beta^T]$：
$$\\hat{\\beta} = \\mathbb{E}[\\beta y^T] (\\mathbb{E}[yy^T])^{-1} y$$
$$\\mathbb{E}[(\\hat{\\beta} - \\beta)(\\hat{\\beta} - \\beta)^T] = \\mathbb{E}[\\beta\\beta^T] - \\mathbb{E}[\\beta y^T] (\\mathbb{E}[yy^T])^{-1} \\mathbb{E}[y\\beta^T]$$
- **Theorem 5.2（线性变换不变性）**：对任意确定矩阵 $T$，$T\\beta$ 的最小方差线性估计恰好就是 $T\\hat{\\beta}$（这就是一步预测 $\\hat{x}_{k+1|k} = \\Phi_k \\hat{x}_{k|k}$ 成立的数学依据！）。
- **Theorem 5.3（任意加权 $P$-范数最优性）**：$\\hat{\\beta}$ 同时最小化任意对称半正定矩阵 $P$ 下的加权均方误差 $\\mathbb{E}[(\\beta - \\hat{\\beta})^T P (\\beta - \\hat{\\beta})]$。

### 3. 正交新息更新（Theorem 5.4）$\\longrightarrow$ 卡尔曼滤波定理（Theorem 6.1）
设旧观测张成子空间 $\\mathcal{Y}_1$（给出旧估计 $\\hat{\\beta}_1$），新观测为 $y_2$（其基于 $\\mathcal{Y}_1$ 的最优预测为 $\\hat{y}_2$）。定义**新息（Innovation / 预测残差）**：
$$\\tilde{y}_2 = y_2 - \\hat{y}_2 \\perp \\mathcal{Y}_1 \\implies \\mathcal{Y}_1 + \\mathcal{Y}_2 = \\mathcal{Y}_1 \\oplus \\widetilde{\\mathcal{Y}}_2$$
由正交直和投影定理，新估计等于“旧估计 + 对正交新息的投影修正”：
$$\\hat{\\beta}_2 = \\hat{\\beta}_1 + \\mathbb{E}[\\beta \\tilde{y}_2^T] (\\mathbb{E}[\\tilde{y}_2 \\tilde{y}_2^T])^{-1} \\tilde{y}_2$$
将其应用于线性观测 $y = W\\beta + \\varepsilon$（已知旧估计 $\\hat{\\beta}$ 与误差协方差 $\\mathfrak{R} = \\mathbb{E}[(\\beta-\\hat{\\beta})(\\beta-\\hat{\\beta})^T]$，新息 $\\tilde{y} = y - W\\hat{\\beta}$ 满足 $\\mathbb{E}[\\tilde{y}\\tilde{y}^T] = W\\mathfrak{R}W^T + Q$、$\\mathbb{E}[\\beta\\tilde{y}^T] = \\mathfrak{R}W^T$），立得递推更新公式（Example 5.3.1）：
$$\\hat{\\beta}_{\\text{new}} = \\hat{\\beta} + \\mathfrak{R}W^T (W\\mathfrak{R}W^T + Q)^{-1}(y - W\\hat{\\beta})$$
最后代入状态空间对应量（$\\hat{\\beta} \\leftrightarrow \\hat{x}_{k|k-1},\\; \\mathfrak{R} \\leftrightarrow P_k,\\; W \\leftrightarrow H_k,\\; Q \\leftrightarrow R_k,\\; y \\leftrightarrow z_k$）并利用 Theorem 5.2 左乘 $\\Phi_k$ 推进到 $k+1$ 步，即证 **卡尔曼滤波核心定理（Theorem 6.1）**：
$$\\hat{x}_{k+1|k} = \\Phi_k \\hat{x}_{k|k-1} + \\Phi_k P_k H_k^T (H_k P_k H_k^T + R_k)^{-1}(z_k - H_k \\hat{x}_{k|k-1})$$
$$P_{k+1} = \\Phi_k P_k \\left\\{I - H_k^T (H_k P_k H_k^T + R_k)^{-1} H_k P_k\\right\\} \\Phi_k^T + Q_k$$`,
      workedExample: {
        title: '用正交新息公式 3 步手推标量最小方差估计与递推方差收缩',
        question:
          '设未知随机标量状态 $\\beta$ 的旧估计为 $\\hat{\\beta}_1$，先验估计误差方差为 $p_1 = \\mathbb{E}[(\\beta - \\hat{\\beta}_1)^2] = 4$。现获得一次带噪观测 $y = \\beta + \\varepsilon$，其中 $\\varepsilon$ 与旧误差独立且方差 $r = 1$。\n1. 写出新息 $\\tilde{y}$ 及其方差 $\\mathbb{E}[\\tilde{y}^2]$；\n2. 套用正交新息更新公式求最优修正增益 $K$、更新估计 $\\hat{\\beta}_2$ 与更新后的误差方差 $p_2$。',
        steps: [
          '新观测的旧预测为 $\\hat{y} = \\hat{\\beta}_1$，故新息 $\\tilde{y} = y - \\hat{\\beta}_1 = (\\beta - \\hat{\\beta}_1) + \\varepsilon$。因两项独立，新息方差为 $\\mathbb{E}[\\tilde{y}^2] = p_1 + r = 4 + 1 = 5$。',
          '计算状态与新息的互协方差：$\\mathbb{E}[\\beta \\tilde{y}] = \\mathbb{E}[(\\beta - \\hat{\\beta}_1)\\tilde{y}] = p_1 = 4$（利用 $\\hat{\\beta}_1 \\perp \\tilde{y}$ 与 $\\beta - \\hat{\\beta}_1 \\perp \\varepsilon$）。\n故增益 $K = \\frac{p_1}{p_1 + r} = \\frac{4}{5} = 0.8$，更新估计为 $\\hat{\\beta}_2 = \\hat{\\beta}_1 + 0.8(y - \\hat{\\beta}_1) = 0.2\\hat{\\beta}_1 + 0.8y$。',
          '由正交投影毕达哥拉斯减法，更新后的误差方差严格收缩为：\n$$p_2 = p_1 - \\frac{p_1^2}{p_1 + r} = (1 - K)p_1 = \\frac{p_1 r}{p_1 + r} = \\frac{4\\times 1}{5} = 0.8$$（精度 $\\frac{1}{p_2} = \\frac{1}{4} + \\frac{1}{1} = 1.25$ 恰好相加！）。',
        ],
        takeaway: '正交投影视角下，每一次观测都把误差向量的平方范数“切掉”一块投影能量 $K\\mathbb{E}[\\tilde{y}\\tilde{y}^T]K^T$，所以更新后的协方差永远满足 $P_{k|k} \\preceq P_{k|k-1}$！',
      },
      memoryCards: [
        {
          name: 'Gauss–Markov BLUE 估计与方差',
          formula: '$$\\hat{\\beta} = (W^T Q^{-1} W)^{-1} W^T Q^{-1} y, \\qquad \\Sigma_{\\hat{\\beta}} = (W^T Q^{-1} W)^{-1}$$',
          condition: '$\\beta$ 为确定未知参数，强加无偏约束 $KW = I$',
        },
        {
          name: '最小方差线性估计与正交性原理',
          formula: '$$\\hat{\\beta} = \\mathbb{E}[\\beta y^T](\\mathbb{E}[yy^T])^{-1}y, \\qquad (\\beta - \\hat{\\beta}) \\perp \\mathcal{Y}$$',
          condition: '$\\beta$ 为随机向量，无需 $KW=I$；满足线性不变性 $\\widehat{T\\beta} = T\\hat{\\beta}$',
        },
        {
          name: '希尔伯特空间正交新息更新公式',
          formula: '$$\\hat{\\beta}_2 = \\hat{\\beta}_1 + \\mathbb{E}[\\beta\\tilde{y}_2^T](\\mathbb{E}[\\tilde{y}_2\\tilde{y}_2^T])^{-1}\\tilde{y}_2, \\qquad \\tilde{y}_2 = y_2 - \\hat{y}_2 \\perp \\mathcal{Y}_1$$',
          condition: '将历史信息与新信息解耦为正交直和 $\\mathcal{Y}_1 \\oplus \\widetilde{\\mathcal{Y}}_2$',
        },
      ],
      boundaryTraps: [
        '闭卷简答常考对比 **Gauss–Markov BLUE（3.1 节）** 与 **最小方差线性估计（3.2 节）**：前者把 $\\beta$ 视作确定常数、必须强加 $KW=I$ 消除未知偏置项；后者把 $\\beta$ 视作已知二阶矩的随机向量，直接做无约束正交投影！',
        '注意 Theorem 6.1 的一步预测协方差递推公式 $P_{k+1}$ 把“观测更新”与“动力学预测”合并在了一起，公式末尾的 $+ Q_k$ 千万不能丢——若丢了 $Q_k$，滤波器会以为动力学完全无误差，协方差趋零后逐渐“变聋”（不再理会新观测）！',
      ],
      feynmanPrompt: '请用几何里的“施密特正交化”和“直角三角形投影”比喻，解释什么是卡尔曼滤波中的新息（Innovation）$\\tilde{z}_k = z_k - H_k\\hat{x}_{k|k-1}$，为什么只用新息就能在线递推而不用保存全部历史观测？',
      feynmanRubric: [
        '指出新息是新观测减去基于全部历史观测的最优预测，因此与历史观测子空间 $\\mathcal{Y}_{k-1}$ 严格正交',
        '说明正交直和分解 $\\mathcal{Y}_k = \\mathcal{Y}_{k-1} \\oplus \\widetilde{\\mathcal{Z}}_k$ 使总投影直接等于旧投影加新息方向投影',
        '说明因此全部历史信息压缩在当前估计与协方差中，实现固定内存的在线递推',
      ],
      tags: ['正交投影', 'Gauss-Markov', '新息', '最小方差估计'],
    },
    {
      id: 'ch10-u3',
      title: '贝叶斯最优滤波视角与卡尔曼滤波五步标准方程',
      subtitle: 'Chapman–Kolmogorov 预测积分、Bayes 后验更新、Woodbury 矩阵引理与五步闭环方程',
      difficulty: 3,
      estimatedMinutes: 15,
      oneLiner: '在贝叶斯框架下，卡尔曼滤波是递推概率密度“Chapman–Kolmogorov 预测 + Bayes 后验更新”在线性高斯模型下的精确闭式解：高斯先验与高斯似然的精度矩阵直接相加，经 Woodbury 引理即化为标准五步方程。',
      intuition: '贝叶斯视角把状态估计看成一团“概率云”（高斯钟形曲线）：**预测步**让云团按动力学漂移并因为过程噪声 $Q$ 变得更胖更模糊；**更新步**拿来传感器给出的另一团云（方差 $R$），把两团高斯云相乘，结果变成一团更瘦、更确定的新云——谁的方差小，合并后的云心就更靠近谁！',
      formalContent: `> **不用死背！做题只抓标量口诀 + 1 条矩阵引理**：标量口诀「**预测加 $Q$，增益算 $\\frac{P}{P+R}$，更新按残差加权，方差乘 $(1-K)$**」；矩阵推导就靠「高精度相加 $P_{k|k}^{-1}=P_{k|k-1}^{-1}+H^TR^{-1}H$ + Woodbury 引理」。

### 1. 一般递推贝叶斯滤波两步框架（Lect.10 第 4 节）
记截至时刻 $k$ 的观测序列 $Z_k = \\{z_0, \\dots, z_k\\}$，目标是在线递推后验概率密度 $p(x_k \\mid Z_k)$：
1. **预测步（Chapman–Kolmogorov 方程）**：利用状态一阶马尔可夫性 $p(x_k \\mid x_{k-1}, Z_{k-1}) = p(x_k \\mid x_{k-1})$：
   $$p(x_k \\mid Z_{k-1}) = \\int p(x_k \\mid x_{k-1})\\,p(x_{k-1} \\mid Z_{k-1})\\,dx_{k-1}$$
2. **更新步（Bayes 公式）**：利用观测条件独立性 $p(z_k \\mid x_k, Z_{k-1}) = p(z_k \\mid x_k)$：
   $$p(x_k \\mid Z_k) = \\frac{p(z_k \\mid x_k)\\,p(x_k \\mid Z_{k-1})}{\\int p(z_k \\mid x_k)\\,p(x_k \\mid Z_{k-1})\\,dx_k}$$
- **点估计准则统一**：最小均方误差估计 **MMSE** 为后验均值 $\\hat{x}_k^{\\text{MMSE}} = \\mathbb{E}[x_k \\mid Z_k]$，最大后验估计 **MAP** 为后验众数 $\\hat{x}_k^{\\text{MAP}} = \\arg\\max_{x_k} p(x_k \\mid Z_k)$。**在线性高斯模型下后验密度单峰对称，故 MMSE = MAP 严格重合！**

### 2. 线性高斯闭式推导：精度相加 + Woodbury 矩阵求逆引理
假设 $p(x_{k-1}\\mid Z_{k-1}) = \\mathcal{N}(\\hat{x}_{k-1|k-1}, P_{k-1|k-1})$：
- **预测步（高斯卷积仍为高斯）**：直接得先验预测密度 $p(x_k \\mid Z_{k-1}) = \\mathcal{N}(\\hat{x}_{k|k-1}, P_{k|k-1})$：
  $$\\hat{x}_{k|k-1} = \\Phi_{k-1} \\hat{x}_{k-1|k-1}, \\qquad P_{k|k-1} = \\Phi_{k-1} P_{k-1|k-1} \\Phi_{k-1}^T + Q_{k-1}$$
- **更新步（高斯乘积仍为高斯 $\\implies$ 信息形式）**：展开指数项二次型配方，立得**信息矩阵（精度矩阵）相加形式**：
  $$P_{k|k}^{-1} = P_{k|k-1}^{-1} + H_k^T R_k^{-1} H_k, \\qquad P_{k|k}^{-1}\\hat{x}_{k|k} = P_{k|k-1}^{-1}\\hat{x}_{k|k-1} + H_k^T R_k^{-1} z_k$$
- **Woodbury 矩阵求逆引理（Matrix Inversion Lemma，闭卷必考推导桥梁）**：
  $$(A + UCV)^{-1} = A^{-1} - A^{-1}U(C^{-1} + VA^{-1}U)^{-1}VA^{-1}$$
  取 $A = P_{k|k-1}^{-1},\\; U = H_k^T,\\; C = R_k^{-1},\\; V = H_k$，立即将需要求状态维逆矩阵的信息形式化为只需对观测维求逆的标准卡尔曼增益形式！

### 3. 卡尔曼滤波五步标准方程（闭卷必默写）
**阶段 A · 时间更新（预测步）**：

1. **状态一步预测**：$\\hat{x}_{k|k-1} = \\Phi_{k-1}\\hat{x}_{k-1|k-1}$
2. **误差协方差预测**：$P_{k|k-1} = \\Phi_{k-1}P_{k-1|k-1}\\Phi_{k-1}^T + Q_{k-1}$

**阶段 B · 量测更新（校正步）**：

3. **卡尔曼增益**：$K_k = P_{k|k-1}H_k^T\\left(H_k P_{k|k-1}H_k^T + R_k\\right)^{-1}$
4. **状态最优估计**：$\\hat{x}_{k|k} = \\hat{x}_{k|k-1} + K_k\\left(z_k - H_k\\hat{x}_{k|k-1}\\right)$
5. **后验协方差更新**：$P_{k|k} = \\left(I - K_k H_k\\right)P_{k|k-1}$

### 4. 卡尔曼增益的极限物理直觉（高频考题）
- 当观测极准（$R_k \\to 0$）时：$K_k \\to H_k^{-1}$（标量下 $K_k \\to 1$），$\\hat{x}_{k|k} \\to H_k^{-1}z_k$，**完全信任新观测**；
- 当观测极吵（$R_k \\to \\infty$）或预测极准（$P_{k|k-1} \\to 0$）时：$K_k \\to 0$，$\\hat{x}_{k|k} \\to \\hat{x}_{k|k-1}$，**完全信任动力学预测**。`,
      widgetId: 'kalman-1d',
      workedExample: {
        title: '手算一维标量卡尔曼滤波两步递推（含预测、增益与协方差更新）',
        question:
          '考虑静态标量温度监测系统：$x_k = x_{k-1} + u_{k-1}$（$\\Phi = 1$，$Q = 1$），观测 $z_k = x_k + w_k$（$H = 1$，$R = 4$）。给定初始估计 $\\hat{x}_{0|0} = 20$、$P_{0|0} = 3$，第 1 步测得 $z_1 = 24$，第 2 步测得 $z_2 = 22$。手算完整的两步卡尔曼滤波结果 $(\\hat{x}_{1|1}, P_{1|1})$ 与 $(\\hat{x}_{2|2}, P_{2|2})$。',
        steps: [
          '**第 1 步预测**：$\\hat{x}_{1|0} = 1\\cdot 20 = 20$；预测方差因过程噪声增大：$P_{1|0} = P_{0|0} + Q = 3 + 1 = 4$。',
          '**第 1 步更新**：\n- 卡尔曼增益 $K_1 = \\frac{P_{1|0}}{P_{1|0} + R} = \\frac{4}{4 + 4} = 0.5$（预测与观测方差同为 4，各信一半！）；\n- 状态更新 $\\hat{x}_{1|1} = 20 + 0.5(24 - 20) = 22$；\n- 方差收缩 $P_{1|1} = (1 - 0.5)\\cdot 4 = 2$。',
          '**第 2 步预测与更新**：\n- 预测：$\\hat{x}_{2|1} = 22$，$P_{2|1} = P_{1|1} + Q = 2 + 1 = 3$；\n- 增益：$K_2 = \\frac{3}{3 + 4} = \\frac{3}{7} \\approx 0.4286$；\n- 状态与方差：$\\hat{x}_{2|2} = 22 + \\frac{3}{7}(22 - 22) = 22$（新息恰好为 0！），$P_{2|2} = \\left(1 - \\frac{3}{7}\\right)\\cdot 3 = \\frac{12}{7} \\approx 1.714$。',
        ],
        takeaway: '标量卡尔曼滤波记忆口诀：**预测加 $Q$，增益算比例 $\\frac{P}{P+R}$，更新按残差加权，方差乘 $(1-K)$（等价于并联电阻 $\\frac{PR}{P+R}$）**！注意即使新息为 0，获得一次印证观测仍会让后验方差 $P$ 进一步缩小！',
      },
      memoryCards: [
        {
          name: '卡尔曼滤波五步标准方程（预测 + 更新）',
          formula: '$$\\begin{aligned} &\\hat{x}_{k|k-1}=\\Phi_{k-1}\\hat{x}_{k-1|k-1},\\quad P_{k|k-1}=\\Phi_{k-1}P_{k-1|k-1}\\Phi_{k-1}^T+Q_{k-1} \\\\ &K_k=P_{k|k-1}H_k^T(H_kP_{k|k-1}H_k^T+R_k)^{-1},\\quad \\hat{x}_{k|k}=\\hat{x}_{k|k-1}+K_k(z_k-H_k\\hat{x}_{k|k-1}),\\quad P_{k|k}=(I-K_kH_k)P_{k|k-1} \\end{aligned}$$',
          condition: '闭卷核心必默写方程组',
        },
        {
          name: '信息形式与 Woodbury 矩阵求逆引理',
          formula: '$$P_{k|k}^{-1} = P_{k|k-1}^{-1} + H_k^T R_k^{-1} H_k, \\qquad (A+UCV)^{-1}=A^{-1}-A^{-1}U(C^{-1}+VA^{-1}U)^{-1}VA^{-1}$$',
          condition: '高斯后验精度相加 $\\xrightarrow{\\text{Woodbury}}$ 标准卡尔曼增益形式',
        },
        {
          name: '递推贝叶斯滤波两步方程',
          formula: '$$p(x_k|Z_{k-1})=\\int p(x_k|x_{k-1})p(x_{k-1}|Z_{k-1})dx_{k-1}, \\qquad p(x_k|Z_k)\\propto p(z_k|x_k)p(x_k|Z_{k-1})$$',
          condition: '线性高斯下后验单峰对称，MMSE 与 MAP 估计严格相等',
        },
      ],
      boundaryTraps: [
        '在标量或矩阵更新中，**新息 $z_k - H_k\\hat{x}_{k|k-1} = 0$ 时，估计均值 $\\hat{x}_{k|k}$ 不变，但后验协方差 $P_{k|k} = (I - K_k H_k)P_{k|k-1}$ 依然严格变小**！因为“观测结果恰好印证了预测”本身就在提高置信度、降低不确定性。',
        '注意预测步协方差公式里 $\\Phi$ 两侧都要乘（$\\Phi P \\Phi^T + Q$），而标准更新步 $P_{k|k} = (I - K_k H_k)P_{k|k-1}$ 是一次线性乘；若存在数值舍入误差，工程上常用对称正定的 Joseph 形式 $(I-KH)P(I-KH)^T + KRK^T$ 防止协方差失正定。',
      ],
      feynmanPrompt: '请从“两团高斯概率云融合”的贝叶斯视角解释卡尔曼增益 $K_k$ 的物理含义，并说明当 $R_k \\to 0$ 与 $R_k \\to \\infty$ 时滤波器分别退化成什么策略？',
      feynmanRubric: [
        '指出预测步得到先验高斯云 $\\mathcal{N}(\\hat{x}_{k|k-1}, P_{k|k-1})$，观测给出似然高斯云，二者乘积的精度相加形成更窄的后验云',
        '指出 $K_k$ 衡量“预测不确定性在总不确定性中的占比”',
        '说明 $R_k \\to 0$ 时 $K_k \\to H_k^{-1}$ 完全信观测，$R_k \\to \\infty$ 时 $K_k \\to 0$ 完全信动力学预测',
      ],
      tags: ['贝叶斯滤波', '卡尔曼增益', 'Woodbury引理', '五步方程'],
    },
  ],
  exercises: [
    {
      id: 'ch10-ex1',
      chapterId: 'ch10',
      unitId: 'ch10-u1',
      type: 'choice',
      difficulty: 1,
      title: '卡尔曼滤波及其非线性变体的核心机制区分',
      prompt: '关于标准卡尔曼滤波（KF）及其经典变体（EKF、UKF、EnKF），下列说法**错误**的是：',
      options: [
        { id: 'A', text: '标准 KF 在线性高斯状态空间模型下给出精确的最小均方误差（MMSE）递推估计' },
        { id: 'B', text: 'EKF 通过在当前估计点做一阶泰勒展开（计算雅可比矩阵）来近似处理非线性系统' },
        { id: 'C', text: 'UKF 必须解析计算二阶海森矩阵才能传播非线性变换后的均值与协方差' },
        { id: 'D', text: 'EnKF 采用样本集合近似高维协方差，广泛用于气象与地球科学的数据同化' },
      ],
      correctOptionIds: ['C'],
      referenceAnswer:
        '选 **C**。无迹卡尔曼滤波（UKF，Julier & Uhlmann, 1995）的核心优势恰恰是**免求导（无需雅可比矩阵更无需海森矩阵）**，它通过无迹变换选取确定性 Sigma 样本点直接通过非线性函数再统计重构均值和协方差。',
      rubricPoints: ['辨析 EKF（雅可比线性化）与 UKF（确定性采样无迹变换、免求导）', '掌握 EnKF 高维集合思想'],
      hint: '想想 UKF 为什么被称为“免求导”的非线性滤波神器！',
      tags: ['卡尔曼滤波', 'EKF/UKF'],
    },
    {
      id: 'ch10-ex2',
      chapterId: 'ch10',
      unitId: 'ch10-u3',
      type: 'multi',
      difficulty: 2,
      title: '卡尔曼增益极限行为与后验方差性质判断',
      prompt: '在标量卡尔曼滤波（$\\Phi = 1,\\; H = 1,\\; Q > 0,\\; R > 0$）中，以下哪些结论始终成立？（多选）',
      options: [
        { id: 'A', text: '当观测噪声方差 $R \\to 0$ 时，卡尔曼增益 $K_k \\to 1$，后验估计直接信任最新观测 $z_k$' },
        { id: 'B', text: '当观测噪声方差 $R \\to \\infty$ 时，卡尔曼增益 $K_k \\to 0$，后验估计退化为一步预测 $\\hat{x}_{k|k-1}$' },
        { id: 'C', text: '若某步新息 $z_k - \\hat{x}_{k|k-1} = 0$，则该步更新后的误差方差 $P_{k|k}$ 严格等于 $P_{k|k-1}$' },
        { id: 'D', text: '在线性高斯假设下，后验分布对称单峰，因此 MMSE 估计与 MAP 估计完全相等' },
      ],
      correctOptionIds: ['A', 'B', 'D'],
      referenceAnswer:
        '选 **A、B、D**。卡尔曼增益 $K_k = \\frac{P_{k|k-1}}{P_{k|k-1} + R}$ 与协方差更新 $P_{k|k} = (1 - K_k)P_{k|k-1}$ 完全不依赖于具体观测值 $z_k$ 或新息大小；只要 $R < \\infty$ 且 $P_{k|k-1} > 0$，就有 $0 < K_k < 1$，因此即使新息为 0，后验方差依然严格缩小（$P_{k|k} < P_{k|k-1}$），故 C 错。',
      rubricPoints: [
        '掌握 $R\\to 0$ 与 $R\\to\\infty$ 两个极限行为',
        '理解协方差更新与具体观测值无关（新息为 0 仍缩小不确定性）',
        '知道高斯后验下 MMSE = MAP',
      ],
      hint: '检查 $P_{k|k} = (1 - K_k)P_{k|k-1}$ 里有没有出现 $z_k$！',
      tags: ['卡尔曼增益', '贝叶斯滤波'],
    },
    {
      id: 'ch10-ex3',
      chapterId: 'ch10',
      unitId: 'ch10-u3',
      type: 'calculation',
      difficulty: 2,
      title: '【闭卷高频】一维卡尔曼滤波手算递推与稳态增益求解',
      prompt:
        '考虑一维随机游走模型 $x_k = x_{k-1} + u_{k-1}$（$Q = 2$），带噪观测 $z_k = x_k + w_k$（$R = 6$）。\n1. 设 $\\hat{x}_{0|0} = 10,\\; P_{0|0} = 4$，测得 $z_1 = 16$，求第 1 步预测值 $\\hat{x}_{1|0},\\; P_{1|0}$ 以及更新值 $K_1,\\; \\hat{x}_{1|1},\\; P_{1|1}$；\n2. 当 $k \\to \\infty$ 系统达到稳态（即 $P_{k|k} = P_{k-1|k-1} = P_\\infty$），建立关于 $P_\\infty$ 的一元二次方程并求稳态后验方差 $P_\\infty$ 与稳态增益 $K_\\infty$。',
      referenceAnswer:
        '1. **第 1 步递推**：\n   - 预测：$\\hat{x}_{1|0} = 10$，$P_{1|0} = P_{0|0} + Q = 4 + 2 = 6$；\n   - 增益：$K_1 = \\frac{P_{1|0}}{P_{1|0} + R} = \\frac{6}{6 + 6} = 0.5$；\n   - 更新：$\\hat{x}_{1|1} = 10 + 0.5(16 - 10) = 13$，$P_{1|1} = (1 - 0.5)\\cdot 6 = 3$。\n2. **稳态求解**：令 $P_{k|k-1} = P_\\infty + Q = P_\\infty + 2$，代入更新公式 $P_\\infty = \\frac{(P_\\infty + Q)R}{P_\\infty + Q + R}$：\n$$P_\\infty (P_\\infty + 8) = 6(P_\\infty + 2) \\implies P_\\infty^2 + 2P_\\infty - 12 = 0$$\n取正根得：\n$$P_\\infty = -1 + \\sqrt{13} \\approx 2.606, \\qquad K_\\infty = \\frac{P_\\infty + 2}{P_\\infty + 8} = \\frac{1 + \\sqrt{13}}{7 + \\sqrt{13}} = \\frac{\\sqrt{13} - 1}{6} \\approx 0.434$$',
      rubricPoints: [
        '正确完成第 1 步五方程计算：$P_{1|0}=6,\\; K_1=0.5,\\; \\hat{x}_{1|1}=13,\\; P_{1|1}=3$',
        '建立稳态代数黎卡提方程 $P_\\infty^2 + QP_\\infty - QR = 0$',
        '正确解出正根 $P_\\infty = \\sqrt{13} - 1$ 与 $K_\\infty = \\frac{\\sqrt{13}-1}{6}$',
      ],
      hint: '稳态时把 $P_{k|k} = P_{k-1|k-1} = P_\\infty$ 代入 $P_\\infty = \\frac{(P_\\infty + Q)R}{P_\\infty + Q + R}$ 化简成一元二次方程！',
      tags: ['五步方程', '卡尔曼增益'],
    },
    {
      id: 'ch10-ex4',
      chapterId: 'ch10',
      unitId: 'ch10-u2',
      type: 'proof',
      difficulty: 3,
      title: '【闭卷推导】从正交性原理导出最小方差线性估计与误差协方差',
      prompt:
        '设随机向量 $\\beta \\in \\mathbb{R}^m$ 与观测向量 $y \\in \\mathbb{R}^n$ 具有已知二阶矩，且 $\\mathbb{E}[yy^T]$ 正定可逆。寻求线性估计 $\\hat{\\beta} = Ky$ 最小化均方误差 $\\mathbb{E}[\\|\\beta - Ky\\|^2]$。\n1. 利用正交性原理 $(\\beta - Ky) \\perp y$，推导最优增益矩阵 $K$ 的闭式解；\n2. 证明该估计的误差协方差矩阵满足 $\\mathbb{E}[(\\beta - \\hat{\\beta})(\\beta - \\hat{\\beta})^T] = \\mathbb{E}[\\beta\\beta^T] - \\mathbb{E}[\\beta y^T](\\mathbb{E}[yy^T])^{-1}\\mathbb{E}[y\\beta^T]$；\n3. 简要说明它与 Gauss–Markov BLUE（$\\beta$ 为确定未知参数）在约束条件上的本质区别。',
      referenceAnswer:
        '1. **最优增益推导**：在二阶随机变量希尔伯特空间中，最小均方误差等价于估计误差与观测空间正交，即\n$$\\mathbb{E}[(\\beta - Ky)y^T] = 0 \\implies \\mathbb{E}[\\beta y^T] = K\\,\\mathbb{E}[yy^T]$$\n因 $\\mathbb{E}[yy^T]$ 正定可逆，右乘其逆得 $K = \\mathbb{E}[\\beta y^T](\\mathbb{E}[yy^T])^{-1}$，故 $\\hat{\\beta} = \\mathbb{E}[\\beta y^T](\\mathbb{E}[yy^T])^{-1}y$。\n2. **误差协方差推导**：利用正交性 $\\mathbb{E}[(\\beta - \\hat{\\beta})\\hat{\\beta}^T] = \\mathbb{E}[(\\beta - Ky)y^T]K^T = 0$：\n$$\\mathbb{E}[(\\beta - \\hat{\\beta})(\\beta - \\hat{\\beta})^T] = \\mathbb{E}[(\\beta - \\hat{\\beta})\\beta^T] = \\mathbb{E}[\\beta\\beta^T] - K\\,\\mathbb{E}[y\\beta^T] = \\mathbb{E}[\\beta\\beta^T] - \\mathbb{E}[\\beta y^T](\\mathbb{E}[yy^T])^{-1}\\mathbb{E}[y\\beta^T]$$\n3. **与 BLUE 的区别**：Gauss–Markov BLUE 将 $\\beta$ 视为无先验分布的确定未知量，为消除均方误差中 $\\|(KW-I)\\beta\\|^2$ 对未知 $\\beta$ 的依赖必须强加无偏约束 $KW=I$；而最小方差线性估计把 $\\beta$ 视为具有已知先验二阶矩的随机向量，直接在观测子空间上做无约束正交投影。',
      rubricPoints: [
        '写出正交性方程 $\\mathbb{E}[(\\beta - Ky)y^T] = 0$ 并解出 $K$',
        '利用 $(\\beta - \\hat{\\beta}) \\perp \\hat{\\beta}$ 简化误差协方差展开式',
        '准确点出“无先验需加 $KW=I$ 约束 vs 有先验二阶矩无约束正交投影”的差异',
      ],
      hint: '展开协方差时先写 $\\mathbb{E}[(\\beta-\\hat{\\beta})(\\beta-\\hat{\\beta})^T] = \\mathbb{E}[(\\beta-\\hat{\\beta})\\beta^T] - \\mathbb{E}[(\\beta-\\hat{\\beta})\\hat{\\beta}^T]$，第二项由正交性直接为零！',
      tags: ['正交投影', '最小方差估计', 'Gauss-Markov'],
    },
    {
      id: 'ch10-ex5',
      chapterId: 'ch10',
      unitId: 'ch10-u3',
      type: 'proof',
      difficulty: 3,
      title: '【闭卷推导】用 Woodbury 矩阵求逆引理从贝叶斯信息形式推出标准卡尔曼增益与协方差更新',
      prompt:
        '在线性高斯模型下，由贝叶斯公式把高斯似然与高斯先验相乘，可得后验协方差与均值的信息形式：\n$$P_{k|k}^{-1} = P_{k|k-1}^{-1} + H_k^T R_k^{-1} H_k, \\qquad P_{k|k}^{-1}\\hat{x}_{k|k} = P_{k|k-1}^{-1}\\hat{x}_{k|k-1} + H_k^T R_k^{-1} z_k$$\n利用 Woodbury 矩阵求逆引理 $(A + UCV)^{-1} = A^{-1} - A^{-1}U(C^{-1} + VA^{-1}U)^{-1}VA^{-1}$：\n1. 证明 $P_{k|k} = (I - K_k H_k)P_{k|k-1}$，其中 $K_k = P_{k|k-1}H_k^T(H_k P_{k|k-1}H_k^T + R_k)^{-1}$；\n2. 证明恒等式 $K_k = P_{k|k} H_k^T R_k^{-1}$，并由此推出状态更新方程 $\\hat{x}_{k|k} = \\hat{x}_{k|k-1} + K_k(z_k - H_k\\hat{x}_{k|k-1})$。',
      referenceAnswer:
        '1. **推协方差更新**：在 Woodbury 引理中令 $A = P_{k|k-1}^{-1},\\; U = H_k^T,\\; C = R_k^{-1},\\; V = H_k$，直接得：\n$$P_{k|k} = P_{k|k-1} - P_{k|k-1}H_k^T(R_k + H_k P_{k|k-1}H_k^T)^{-1} H_k P_{k|k-1} = (I - K_k H_k)P_{k|k-1}$$\n2. **证 $K_k = P_{k|k}H_k^T R_k^{-1}$ 并推状态更新**：\n$$\\begin{aligned} P_{k|k} H_k^T R_k^{-1} &= (I - K_k H_k)P_{k|k-1}H_k^T R_k^{-1} \\\\ &= K_k(H_k P_{k|k-1}H_k^T + R_k)R_k^{-1} - K_k H_k P_{k|k-1}H_k^T R_k^{-1} = K_k \\end{aligned}$$\n（上式第一步利用了 $P_{k|k-1}H_k^T = K_k(H_k P_{k|k-1}H_k^T + R_k)$）。\n将 $P_{k|k}$ 左乘信息均值方程，并代入 $P_{k|k} P_{k|k-1}^{-1} = I - K_k H_k$ 与 $P_{k|k} H_k^T R_k^{-1} = K_k$：\n$$\\hat{x}_{k|k} = (I - K_k H_k)\\hat{x}_{k|k-1} + K_k z_k = \\hat{x}_{k|k-1} + K_k(z_k - H_k\\hat{x}_{k|k-1})$$',
      rubricPoints: [
        '正确设定 Woodbury 替换 $A=P_{k|k-1}^{-1},\\; U=H_k^T,\\; C=R_k^{-1},\\; V=H_k$ 得出 $P_{k|k}=(I-K_kH_k)P_{k|k-1}$',
        '证明关键桥梁恒等式 $K_k = P_{k|k}H_k^T R_k^{-1}$',
        '代入信息均值方程完成 $\\hat{x}_{k|k} = \\hat{x}_{k|k-1} + K_k(z_k - H_k\\hat{x}_{k|k-1})$ 推导',
      ],
      hint: '第 2 问的关键技巧是用定义把 $P_{k|k-1}H_k^T$ 替换成 $K_k(H_k P_{k|k-1}H_k^T + R_k)$，立刻两项抵消只剩 $K_k$！',
      tags: ['Woodbury引理', '贝叶斯滤波', '五步方程'],
    },
    {
      id: 'ch10-ex6',
      chapterId: 'ch10',
      unitId: 'ch10-u1',
      type: 'choice',
      difficulty: 1,
      title: '【概念速测】预测/滤波/平滑区分与隐状态观测耦合',
      prompt: '在一维小车跟踪模型 $x_k = [p_k,\\; v_k]^T$ 中，GPS 仅能测量位置 $z_k = p_k + w_k$（$H = [1,\\; 0]$）。关于该卡尔曼滤波模型，下列说法正确的是：',
      options: [
        { id: 'A', text: '由于观测矩阵 $H$ 第二列为 $0$，卡尔曼滤波完全无法利用 GPS 观测修正速度估计 $v_k$' },
        { id: 'B', text: '给定截至时刻 $j$ 的观测 $Z_j$ 估计过去时刻 $x_k\\;(k < j)$ 的问题称为“平滑（Smoothing）”' },
        { id: 'C', text: '标准卡尔曼滤波必须把历史上全部观测值 $z_0, z_1, \\dots, z_k$ 存入数组，每步重新做最小二乘拟合' },
        { id: 'D', text: '当噪声非高斯（仅二阶矩白噪声）时，卡尔曼滤波会彻底失效，连线性估计里都不是最优的' },
      ],
      correctOptionIds: ['B'],
      referenceAnswer:
        '选 **B**。按估计时刻 $k$ 与观测截止时刻 $j$ 的关系：$k>j$ 为预测、$k=j$ 为滤波、$k<j$ 为平滑。\n- **A 错**：状态转移矩阵 $\\Phi$ 把位置与速度耦合，使协方差 $P_{k|k-1}$ 产生非零非对角项（位置-速度互协方差），从而增益 $K_k \\propto P_{k|k-1}H^T$ 第二分量非零，能隔山打牛修正速度；\n- **C 错**：卡尔曼滤波的精髓是递推（只存上一时刻的 $\\hat{x}$ 与 $P$）；\n- **D 错**：噪声非高斯时，KF 虽不再是全局非线性 MMSE 最优，但仍是**所有线性估计器中的最优（LMMSE）**。',
      rubricPoints: [
        '准确区分预测（$k>j$）、滤波（$k=j$）与平滑（$k<j$）',
        '理解 $\\Phi$ 带来的非对角协方差耦合使未观测状态可被更新',
      ],
      hint: '想想“事后用后面的数据回头修正过去轨迹”叫什么？同时回想小车例题里速度是怎么被位置残差拉正的！',
      tags: ['状态空间', '卡尔曼滤波'],
    },
    {
      id: 'ch10-ex7',
      chapterId: 'ch10',
      unitId: 'ch10-u2',
      type: 'choice',
      difficulty: 1,
      title: '【概念速测】正交新息与 Gauss–Markov / 最小方差估计核心区别',
      prompt: '在从向量空间正交投影推导卡尔曼滤波的过程中，下列关于 BLUE、最小方差线性估计与新息（Innovation）的说法**正确**的是：',
      options: [
        { id: 'A', text: '无论 $\\beta$ 是否具有先验二阶矩，最小方差线性估计都必须强加无偏约束 $KW = I$' },
        { id: 'B', text: '新息 $\\tilde{y}_2 = y_2 - \\hat{y}_2$ 与全部旧观测张成的子空间 $\\mathcal{Y}_1$ 严格正交，因此可直接在旧估计上叠加正交投影修正' },
        { id: 'C', text: '每次收到新观测后，正交投影可能会让估计误差协方差 $P$ 变大' },
        { id: 'D', text: '若 $\\hat{\\beta}$ 是 $\\beta$ 的最小方差线性估计，则 $T\\beta$ 的最优线性估计通常不等于 $T\\hat{\\beta}$' },
      ],
      correctOptionIds: ['B'],
      referenceAnswer:
        '选 **B**。正交新息 $\\tilde{y}_2 = y_2 - \\hat{y}_2$ 扣除了 $y_2$ 中已被历史子空间 $\\mathcal{Y}_1$ 解释的部分，因此 $\\tilde{y}_2 \\perp \\mathcal{Y}_1$，形成正交直和 $\\mathcal{Y}_1 \\oplus \\widetilde{\\mathcal{Y}}_2$，只需在旧估计上叠加对 $\\tilde{y}_2$ 的投影即可实现递推！\n- **A 错**：只有无先验的 Gauss–Markov（BLUE）需要强加 $KW=I$；有先验二阶矩时直接无约束正交投影；\n- **C 错**：正交投影由毕达哥拉斯减法决定，增加观测信息永远使误差协方差不增（$P_{k|k} \\preceq P_{k|k-1}$）；\n- **D 错**：Theorem 5.2 保证线性变换不变性 $\\widehat{T\\beta} = T\\hat{\\beta}$。',
      rubricPoints: [
        '理解新息与历史观测子空间正交是递推更新的几何根源',
        '区分无先验 BLUE（需 $KW=I$）与有先验最小方差估计（无约束投影）',
      ],
      hint: '把新息想象成施密特正交化后垂直于旧平面的那一截向量，它让投影直接相加！',
      tags: ['正交投影', '新息', 'Gauss-Markov'],
    },
  ],
};
