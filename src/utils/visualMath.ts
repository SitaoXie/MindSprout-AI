export interface HuffmanNode {
  id: string;
  label: string;
  prob: number;
  left?: HuffmanNode;
  right?: HuffmanNode;
}

export interface HuffmanStepSnapshot {
  stepIndex: number;
  description: string;
  mergedIds: [string, string] | null;
  newNodeId: string | null;
  forest: HuffmanNode[];
}

export interface HuffmanCodeResult {
  symbol: string;
  prob: number;
  code: string;
  length: number;
}

/**
 * Build deterministic step-by-step Huffman merge snapshots for an arbitrary
 * symbol probability list, plus the resulting optimal prefix codes, entropy H(X),
 * and expected code length L.
 */
export function buildHuffmanWalkthrough(items: { label: string; prob: number }[]): {
  steps: HuffmanStepSnapshot[];
  codes: HuffmanCodeResult[];
  entropy: number;
  expectedLength: number;
  kraftSum: number;
} {
  const total = items.reduce((s, x) => s + x.prob, 0) || 1;
  const normalized = items.map((x, idx) => ({
    id: `leaf-${idx}`,
    label: x.label,
    prob: x.prob / total,
  }));

  const cloneNode = (n: HuffmanNode): HuffmanNode => ({
    id: n.id,
    label: n.label,
    prob: n.prob,
    left: n.left ? cloneNode(n.left) : undefined,
    right: n.right ? cloneNode(n.right) : undefined,
  });

  let forest: HuffmanNode[] = normalized
    .map((n) => ({ id: n.id, label: n.label, prob: n.prob }))
    .sort((a, b) => a.prob - b.prob || a.label.localeCompare(b.label));

  const steps: HuffmanStepSnapshot[] = [
    {
      stepIndex: 0,
      description: '初始状态：把所有符号按概率从小到大排成一排，准备合并最轻的两个。',
      mergedIds: null,
      newNodeId: null,
      forest: forest.map(cloneNode),
    },
  ];

  let mergeCount = 0;
  while (forest.length > 1) {
    forest.sort((a, b) => a.prob - b.prob || a.label.localeCompare(b.label));
    const left = forest[0];
    const right = forest[1];
    mergeCount += 1;
    const parent: HuffmanNode = {
      id: `merge-${mergeCount}`,
      label: `${left.label}+${right.label}`,
      prob: left.prob + right.prob,
      left,
      right,
    };
    forest = [parent, ...forest.slice(2)].sort(
      (a, b) => a.prob - b.prob || a.label.localeCompare(b.label),
    );
    steps.push({
      stepIndex: mergeCount,
      description: `第 ${mergeCount} 步合并：挑出概率最小的两个节点「${left.label} (${left.prob.toFixed(2)})」和「${right.label} (${right.prob.toFixed(2)})」，合成为新节点（概率 ${parent.prob.toFixed(2)}），左右分支分别标 0 / 1。`,
      mergedIds: [left.id, right.id],
      newNodeId: parent.id,
      forest: forest.map(cloneNode),
    });
  }

  const codeMap = new Map<string, string>();
  const traverse = (node: HuffmanNode | undefined, prefix: string) => {
    if (!node) return;
    if (!node.left && !node.right) {
      codeMap.set(node.label, prefix || '0');
      return;
    }
    traverse(node.left, `${prefix}0`);
    traverse(node.right, `${prefix}1`);
  };
  traverse(forest[0], '');

  const codes: HuffmanCodeResult[] = normalized.map((n) => {
    const code = codeMap.get(n.label) ?? '0';
    return {
      symbol: n.label,
      prob: n.prob,
      code,
      length: code.length,
    };
  });

  const entropy = codes.reduce(
    (acc, c) => (c.prob > 1e-12 ? acc - c.prob * Math.log2(c.prob) : acc),
    0,
  );
  const expectedLength = codes.reduce((acc, c) => acc + c.prob * c.length, 0);
  const kraftSum = codes.reduce((acc, c) => acc + Math.pow(2, -c.length), 0);

  return { steps, codes, entropy, expectedLength, kraftSum };
}

/**
 * Pure 1D Gaussian Bayesian fusion for the Kalman predict-update visual diagram.
 * Given prior N(muPrior, varPrior) and measurement N(zMeas, varMeas),
 * computes exact Kalman gain K, posterior mean, and strictly smaller posterior variance.
 */
export function computeGaussianFusion(params: {
  muPrior: number;
  varPrior: number;
  zMeas: number;
  varMeas: number;
}): {
  kalmanGain: number;
  muPost: number;
  varPost: number;
  innovation: number;
} {
  const safePriorVar = Math.max(0.04, params.varPrior);
  const safeMeasVar = Math.max(0.04, params.varMeas);
  const kalmanGain = safePriorVar / (safePriorVar + safeMeasVar);
  const innovation = params.zMeas - params.muPrior;
  const muPost = params.muPrior + kalmanGain * innovation;
  const varPost = (1 - kalmanGain) * safePriorVar;
  return { kalmanGain, muPost, varPost, innovation };
}
