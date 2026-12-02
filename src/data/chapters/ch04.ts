import type { Chapter } from '../../types/learning';

export const ch04: Chapter = {
  id: 'ch04',
  order: 4,
  moduleId: 'coding-compression',
  moduleTitle: '模块二 · 编码、压缩与表示理论',
  code: 'CH 04',
  title: '数据压缩：Kraft不等式与Huffman编码',
  subtitle: '前缀码层次、Kraft/McMillan定理、KL误配代价与Huffman最优性证明',
  prerequisites: ['ch02'],
  slides: [
    {
      label: 'Lect.04 信息论选讲之二 — 数据压缩',
      pdfPath: '/assets/aistudio/Lect.04-________7cf00168.pdf',
      pageHint: '44页 · Kraft / Shannon码 / Huffman证明',
    },
  ],
  units: [
    {
      id: 'ch04-u1',
      title: '前缀码层次、Kraft-McMillan 不等式与熵下界',
      subtitle: '为什么平均码长绝不可能低于 $H_D(X)$，以及错用分布的 KL 罚金',
      difficulty: 2,
      estimatedMinutes: 14,
      oneLiner: '任何唯一可译码的码长都必须满足预算约束 $\\sum D^{-l_i} \\le 1$，它把压缩极限死死锁在 $H_D(X) \\le L^* < H_D(X)+1$。',
      intuition: '把 $D$ 叉编码树看成总面积为 1 的地皮：选一个长度为 $l_i$ 的前缀码字，就会霸占其子树下 $D^{-l_i}$ 的地盘，别人不能再用。所以所有码字的地盘之和绝不能超过 1（Kraft 不等式）。',
      formalContent: `### 1. 编码的严格包含层次
$$\\text{所有码} \\supset \\text{非奇异码} \\supset \\text{唯一可译码} \\supset \\text{即时码（前缀码）}$$

### 2. Kraft 不等式（Thm 5.2.1）与 McMillan 定理（Thm 5.5.1）
存在码长为 $l_1,\\dots,l_m$ 的 $D$ 进制**前缀码**（甚至更一般的**唯一可译码**）的充要条件是：
$$\\sum_{i=1}^m D^{-l_i} \\le 1$$
> **重大推论**：唯一可译码的期望码长极限并不比前缀码更小，因此追求最短码长时只需专注即时可译的前缀码即可！

### 3. 最优码长与香农第一定理（Thm 5.3.1 & 5.4.1）
设 $c = \\sum D^{-l_i} \\le 1$，构造辅助分布 $r_i = D^{-l_i}/c$，一行写出核心恒等式：
$$L - H_D(X) = D_D(p\\|r) + \\log_D\\frac{1}{c} \\ge 0 \\implies L \\ge H_D(X)$$
取香农码 $l_i = \\lceil -\\log_D p_i \\rceil$，满足 Kraft 不等式且单符号最优平均码长满足：
$$H_D(X) \\le L^* < H_D(X) + 1$$
对长 $n$ 的符号块联合编码，每符号冗余被摊薄至 $1/n$：$H_D(X) \\le L_n^* < H_D(X) + \\frac{1}{n}$。

### 4. 误配分布代价（KL 散度的操作性定义，Thm 5.4.3）
若真实分布为 $p$，却按错误分布 $q$ 设计香农码 $l(x)=\\lceil\\log\\frac{1}{q(x)}\\rceil$，则期望码长满足：
$$H(p) + D(p\\|q) \\le \\mathbb{E}_p[l(X)] < H(p) + D(p\\|q) + 1$$
**这就是 $D(p\\|q)$ 最硬核的物理意义：模型失配带来的额外压缩比特惩罚！**`,
      boundaryTraps: [
        'Kraft 不等式只保证**存在**对应码长的前缀码，不代表满足 $\\sum D^{-l_i}\\le 1$ 的任意一组码字都是前缀码（例如码字 $\\{0, 01\\}$ 满足 $2^{-1}+2^{-2}=0.75\\le 1$，却不是前缀码）。',
        '单符号最优码长达到 $H_D(X)$ 的充要条件是 $p_i = D^{-l_i}$（即所谓 $D$-adic 分布）；否则必然存在 $(0,1)$ 之间的向上取整冗余。',
      ],
      feynmanPrompt: '请结合 Kraft 不等式，说明为什么用错概率分布 $q$ 去压缩真实分布 $p$ 会精确多花 $D(p\\|q)$ 比特？并举一个满足 Kraft 不等式却不是前缀码的反例。',
      feynmanRubric: [
        '写出 $\\mathbb{E}_p[-\\log q(X)] = \\mathbb{E}_p[-\\log p(X)] + \\mathbb{E}_p[\\log\\frac{p(X)}{q(X)}] = H(p)+D(p\\|q)$',
        '指出 Kraft 不等式约束的是“码长集合的可构造性”，而非校验某套具体码字是否为前缀码，并给出如 {0, 01} 的反例',
      ],
      widgetId: 'kraft-huffman',
      tags: ['Kraft不等式', '无损压缩', 'KL散度', '香农码'],
    },
    {
      id: 'ch04-u2',
      title: 'Huffman 编码构造与归纳最优性证明',
      subtitle: '自底向上合并最小概率，以及规范最优码的三大结构引理',
      difficulty: 2,
      estimatedMinutes: 12,
      oneLiner: 'Huffman 编码在任意离散分布上都是平均码长严格最短的前缀码，它通过反复合并两个最小概率符号把问题归约到规模 $m-1$。',
      intuition: '最常用的字用最短代号，最冷僻的两个字一定被塞在编码树最深处当一对“亲兄弟”——把这对亲兄弟合并成一个超级节点，剩下的树结构必须依然最优，递归到底就得到全局最优。',
      formalContent: `### 1. 规范最优码引理（Lemma 5.8.1）
对按概率降序排列的信源 $p_1 \\ge p_2 \\ge \\dots \\ge p_m$，必然存在一个最优二元前缀码满足：
1. **单调性**：概率越大码长越短，$p_j > p_k \\implies l_j \\le l_k$（否则交换二者可严格减小 $L$）。
2. **最深成对**：最长的两个码字长度相等（若最长码字孤单存在，可截掉末位缩短码长而不破坏前缀性）。
3. **同胞位置**：可通过交换同层节点，使概率最小的两个符号 $p_{m-1}, p_m$ 成为最深层一对仅末位不同的兄弟节点。

### 2. 归纳最优性核心方程（Thm 5.8.1）
合并 $p_{m-1}$ 与 $p_m$ 得到缩减信源 $p' = (p_1,\\dots,p_{m-2}, p_{m-1}+p_m)$。任何规范码 $C_m$ 与缩减码 $C_{m-1}'$ 的期望码长精确相差一个与编码方案无关的常数：
$$L(C_m) = L(C_{m-1}') + (p_{m-1} + p_m)$$
因此最小化 $L(C_m)$ 完全等价于最小化 $L(C_{m-1}')$，数学归纳即证 Huffman 编码全局最优！

### 3. $D$ 进制 Huffman 编码的虚拟符号补齐
当 $D > 2$ 时，每次合并使符号数减少 $D-1$，为确保最后一次合并正好满 $D$ 叉（树顶不留空位），需先补齐若干概率为 0 的虚拟符号，使总符号数满足：
$$m \\equiv 1 \\pmod{D-1}$$`,
      boundaryTraps: [
        '三进制（$D=3$）或更高进制构造 Huffman 树时，最容易忘记补 0 概率虚拟符号！若未满足 $m = 1 + k(D-1)$，在根节点留空枝会导致非最优（正确做法是把空缺补在最底层即最小概率处）。',
        'Huffman 码不一定唯一（存在并列概率或左右 0/1 分配差异），但所有合法 Huffman 码的**平均码长完全相同且最小**。',
      ],
      feynmanPrompt: '请复述 Huffman 编码最优性证明的核心等式 $L(C_m) = L(C_{m-1}\') + p_{m-1} + p_m$ 是怎么来的，以及三进制 Huffman 编码为何要先补 0 概率符号。',
      feynmanRubric: [
        '解释合并最深兄弟节点时，这两个符号长度各减 1，总期望长度精确减少 $(p_{m-1}+p_m)\\times 1$',
        '说明 $D$ 进制每次合并减少 $D-1$ 个节点，需在底层补零概率符号使剩余数满足 $m\\equiv 1\\pmod{D-1}$，避免顶层空枝浪费短码',
      ],
      tags: ['Huffman编码', '最优前缀码', '数据压缩'],
    },
  ],
  exercises: [
    {
      id: 'ch04-ex1',
      chapterId: 'ch04',
      unitId: 'ch04-u1',
      type: 'choice',
      difficulty: 2,
      title: 'Kraft 预算判断与唯一可译码存在性',
      prompt: '某二元信源有 5 个符号，以下哪组码长向量 $(l_1,l_2,l_3,l_4,l_5)$ **不可能**构成任何二元唯一可译码？',
      options: [
        { id: 'A', text: '$(1, 2, 3, 4, 4)$' },
        { id: 'B', text: '$(2, 2, 2, 3, 3)$' },
        { id: 'C', text: '$(1, 2, 2, 3, 3)$' },
        { id: 'D', text: '$(2, 2, 3, 3, 3)$' },
      ],
      correctOptionIds: ['C'],
      referenceAnswer:
        '选 **C**。由 McMillan 定理，唯一可译码必满足 $\\sum 2^{-l_i} \\le 1$。\n- A: $1/2+1/4+1/8+1/16+1/16 = 1 \\le 1$\n- B: $1/4+1/4+1/4+1/8+1/8 = 1 \\le 1$\n- C: $1/2+1/4+1/4+1/8+1/8 = 1.25 > 1$（违背 Kraft-McMillan 不等式！）\n- D: $1/4+1/4+1/8+1/8+1/8 = 0.875 \\le 1$',
      rubricPoints: ['会计算 $\\sum 2^{-l_i}$', '知道唯一可译码同样受 Kraft-McMillan 不等式约束'],
      hint: '逐项计算 $\\sum_{i=1}^5 2^{-l_i}$ 是否大于 1。',
      tags: ['Kraft不等式', '无损压缩'],
    },
    {
      id: 'ch04-ex2',
      chapterId: 'ch04',
      unitId: 'ch04-u2',
      type: 'calculation',
      difficulty: 2,
      title: '二元与三进制 Huffman 编码平均码长计算',
      prompt:
        '已知 6 个符号的概率分布为 $p = (0.30, 0.25, 0.15, 0.12, 0.10, 0.08)$。\n1. 构造一套二元（$D=2$）Huffman 编码并求其最小期望码长 $L_2^*$；\n2. 若改用三进制（$D=3$）Huffman 编码，第一步应补几个概率为 0 的虚拟符号？并求三进制最优期望码长 $L_3^*$。',
      referenceAnswer:
        '1. **二元 Huffman ($D=2$)**：\n合并过程：$(0.10+0.08=0.18) \\to (0.15+0.12=0.27) \\to (0.25+0.18=0.43) \\to (0.30+0.27=0.57) \\to 1.00$。\n最优码长为 $(2, 2, 3, 3, 3, 3)$，期望码长：\n$$L_2^* = 2(0.30+0.25) + 3(0.15+0.12+0.10+0.08) = 1.10 + 1.35 = 2.45\\text{ bit}$$\n2. **三进制 Huffman ($D=3$)**：\n$D-1=2$，当前 $m=6 \\equiv 0 \\pmod 2$，需补 **1 个** 概率为 $0$ 的虚拟符号使总数为 $7 \\equiv 1\\pmod 2$。\n合并：$(0.10+0.08+0=0.18) \\to (0.18+0.15+0.12=0.45) \\to (0.45+0.30+0.25=1.00)$。\n各符号码长为 $(1, 1, 2, 2, 3, 3)$，期望码长：\n$$L_3^* = 1(0.30+0.25) + 2(0.15+0.12) + 3(0.10+0.08) = 0.55 + 0.54 + 0.54 = 1.63\\text{ trit}$$',
      rubricPoints: [
        '正确完成二元合并并算出 $L_2^* = 2.45$ bit',
        '正确判断三进制需补 1 个 0 概率虚拟符号',
        '正确算出三进制最优平均码长 $L_3^* = 1.63$ trit',
      ],
      hint: '检查 $L^*$ 的快捷法：把每次合并产生的新内部节点概率全部相加，正好等于期望码长！',
      tags: ['Huffman编码', '最优前缀码'],
    },
    {
      id: 'ch04-ex3',
      chapterId: 'ch04',
      unitId: 'ch04-u1',
      type: 'calculation',
      difficulty: 2,
      title: '分布失配带来的额外压缩比特代价',
      prompt:
        '某四符号信源的真实分布为 $p = (\\frac{1}{2}, \\frac{1}{4}, \\frac{1}{8}, \\frac{1}{8})$，工程师误以为它是均匀分布 $q = (\\frac{1}{4}, \\frac{1}{4}, \\frac{1}{4}, \\frac{1}{4})$ 并按 $q$ 分配了定长 2 比特码。请计算真实熵 $H(p)$、KL 散度 $D(p\\|q)$，并验证实际平均码长正好等于 $H(p)+D(p\\|q)$。',
      referenceAnswer:
        '- 真实熵：$H(p) = \\frac{1}{2}(1)+\\frac{1}{4}(2)+\\frac{1}{8}(3)+\\frac{1}{8}(3) = 1.75\\text{ bit}$。\n- KL 散度：\n$$D(p\\|q) = \\frac{1}{2}\\log_2 2 + \\frac{1}{4}\\log_2 1 + 2\\cdot\\frac{1}{8}\\log_2\\frac{1}{2} = 0.5 + 0 - 0.25 = 0.25\\text{ bit}$$\n- 实际平均码长 $L = 2\\text{ bit} = 1.75 + 0.25 = H(p)+D(p\\|q)$（因为 $q$ 是 dyadic 分布，无取整误差）。',
      rubricPoints: ['算出 $H(p)=1.75$ bit', '算出 $D(p\\|q)=0.25$ bit', '验证 $L = H(p)+D(p\\|q) = 2$ bit'],
      hint: '所有概率都是 2 的负整数次幂，log2 都可以直接口算。',
      tags: ['KL散度', '香农码', '无损压缩'],
    },
    {
      id: 'ch04-ex4',
      chapterId: 'ch04',
      unitId: 'ch04-u1',
      type: 'proof',
      difficulty: 3,
      title: '【闭卷易考】香农码 $H_D(X)\\le L^* < H_D(X)+1$ 证明与分块编码极限',
      prompt:
        '1. 证明：取码长 $l_i = \\lceil -\\log_D p_i \\rceil$ 一定满足 Kraft 不等式，从而存在对应 $D$ 进制前缀码，并推导出最优平均码长 $L^*$ 满足 $H_D(X) \\le L^* < H_D(X)+1$；\n2. 对独立同分布信源 $X_1,\\dots,X_n$ 进行长 $n$ 分块联合编码，说明每符号平均码长如何消除“$+1$ 冗余”。',
      referenceAnswer:
        '1. **Kraft 检验**：因 $l_i = \\lceil -\\log_D p_i \\rceil \\ge -\\log_D p_i$，故 $D^{-l_i} \\le p_i$，求和得\n$$\\sum_{i=1}^m D^{-l_i} \\le \\sum_{i=1}^m p_i = 1$$\n由 Kraft 定理存在对应前缀码。又因 $l_i < -\\log_D p_i + 1$，取期望即得：\n$$L^* \\le \\sum p_i l_i < \\sum p_i(-\\log_D p_i + 1) = H_D(X) + 1$$\n结合下界定理 $L^* \\ge H_D(X)$，证毕。\n\n2. **分块联合编码**：把 $X^n$ 视为一个超级符号，则 $H_D(X^n) \\le L(X^n) < H_D(X^n) + 1$。两边同除以 $n$，利用 i.i.d. 性质 $H_D(X^n)=n H_D(X)$，得每符号期望码长：\n$$H_D(X) \\le L_n^* < H_D(X) + \\frac{1}{n} \\xrightarrow{n\\to\\infty} H_D(X)$$',
      rubricPoints: [
        '由 $l_i\\ge -\\log_D p_i$ 推出 $\\sum D^{-l_i}\\le \\sum p_i=1$（Kraft 满足）',
        '由 $l_i < -\\log_D p_i + 1$ 求期望推出上界 $H_D(X)+1$',
        '对 $X^n$ 应用结论并除以 $n$ 得出 $1/n$ 摊薄效应',
      ],
      hint: '紧紧抓住向上取整的双边不等式：$-\\log_D p_i \\le \\lceil -\\log_D p_i \\rceil < -\\log_D p_i + 1$！',
      tags: ['Kraft不等式', '香农码', '无损压缩'],
    },
  ],
};
