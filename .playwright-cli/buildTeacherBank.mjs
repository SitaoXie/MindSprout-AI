import fs from 'node:fs';
import katex from 'katex';

const rawItems = JSON.parse(fs.readFileSync('.playwright-cli/feishu_all_1044.json', 'utf8'));
rawItems.sort(
  (a, b) =>
    Number(a.question.match(/^Question\s+(\d+)/)[1]) -
    Number(b.question.match(/^Question\s+(\d+)/)[1]),
);

/**
 * Hand-proofread exact overrides for questions with complex PDF-flattened LaTeX
 * (sums, integrals, products, matrices, binomials, square roots, stacked fractions,
 * power-of-two/ten collisions, and broken opening quotes).
 */
const EXACT_OVERRIDES = {
  156: {
    a: 'One nucleotide has four alternatives, fewer than twenty amino acids. Pairs provide sixteen alternatives, still insufficient. Triplets provide $4^3 = 64$ codons, enough to represent twenty amino acids plus start and stop signals. This is a cardinality argument, not an explanation of the biochemical mapping.',
  },
  202: {
    a: 'For outcome $x$, self-information is $-\\log p(x)$. Averaging over the source gives\n\n$$H(X) = \\mathbb{E}[-\\log p(X)] = -\\sum_{x} p(x)\\log p(x)$$\n\nwhich is the expected information per symbol. When the distribution becomes more concentrated, outcomes become more predictable and entropy generally decreases; it is zero for a deterministic source and is maximized by the uniform distribution on a fixed finite alphabet.',
  },
  205: {
    a: 'Pairwise independence requires $p(x_i, x_j) = p(x_i)p(x_j)$ for every pair, but it does not constrain all higher-order interactions. Thus it does not imply $p(x_1, \\dots, x_n) = \\prod_i p(x_i)$. The additional property required is mutual independence: every joint event, equivalently the full joint probability mass function, must factor into the product of all marginal distributions.',
  },
  207: {
    q: 'For a first-order Markov chain $X_1 \\to X_2 \\to \\cdots \\to X_n$, derive the standard factorization of the joint distribution and explain which conditional-independence statement is used at each step.',
    a: 'The probability chain rule gives\n\n$$p(x_1, \\dots, x_n) = p(x_1)\\prod_{i=2}^{n} p(x_i \\mid x_1, \\dots, x_{i-1}).$$\n\nThe first-order Markov property states $p(x_i \\mid x_1, \\dots, x_{i-1}) = p(x_i \\mid x_{i-1})$. Substitution yields\n\n$$p(x_1, \\dots, x_n) = p(x_1)\\prod_{i=2}^{n} p(x_i \\mid x_{i-1}).$$\n\nAt each step, the current state is conditionally independent of all earlier states given the immediately preceding state.',
  },
  208: {
    a: 'The Markov property does not imply marginal independence of nonadjacent states; dependence can propagate through intermediate states. The correct conclusion is conditional independence: for example, in $X_1 \\to X_2 \\to X_3$, we have $X_1 \\perp X_3 \\mid X_2$, although generally $X_1 \\not\\perp X_3$. More generally, the future is conditionally independent of the remote past given the present state.',
  },
  210: {
    q: 'Starting from $D(p \\parallel u) \\ge 0$, where $u$ is the uniform distribution on a finite alphabet $\\mathcal{X}$, derive the upper bound $H(X) \\le \\log |\\mathcal{X}|$ and identify the equality condition.',
    a: 'For the uniform distribution $u(x) = 1/|\\mathcal{X}|$,\n\n$$D(p \\parallel u) = \\sum_{x} p(x)\\log\\frac{p(x)}{1/|\\mathcal{X}|} = \\log |\\mathcal{X}| - H(X).$$\n\nSince KL divergence is nonnegative, $H(X) \\le \\log |\\mathcal{X}|$. Equality holds exactly when $D(p \\parallel u) = 0$, namely when $p = u$ on $\\mathcal{X}$.',
  },
  211: {
    a: 'Without constraints, the uniform distribution maximizes entropy on a finite support. Moment constraints exclude most distributions and encode known structure. Maximizing $-\\sum_x p(x)\\log p(x)$ subject to normalization and $\\sum_x p(x)r_j(x) = a_j$ gives the stationarity condition $\\log p(x) = \\text{constant} - \\sum_j \\lambda_j r_j(x)$. Therefore\n\n$$p^*(x) = Z(\\lambda)^{-1}\\exp\\!\\left[-\\sum_{j} \\lambda_j r_j(x)\\right],$$\n\nwith multipliers chosen to satisfy the imposed moments.',
  },
  214: {
    q: 'Use the entropy chain rule to prove $H(X_1, \\dots, X_n) \\le \\sum_{i=1}^{n} H(X_i)$. Explain what the equality condition says about the entire collection of variables.',
    a: 'The chain rule gives\n\n$$H(X_1, \\dots, X_n) = \\sum_{i=1}^{n} H(X_i \\mid X_1, \\dots, X_{i-1}).$$\n\nSince conditioning cannot increase entropy, each term is at most $H(X_i)$, yielding the bound. Equality requires equality at every step, so $X_i$ is independent of $(X_1, \\dots, X_{i-1})$ for every $i$. Together these conditions are equivalent to mutual, not merely pairwise, independence.',
  },
  219: {
    q: 'Give the main proof idea for $D(p \\parallel q) \\ge 0$ using the log-sum inequality or Gibbs’ inequality. Which step determines the equality condition?',
    a: 'Using $\\ln t \\le t - 1$, we have $-\\ln\\frac{q(x)}{p(x)} \\ge 1 - \\frac{q(x)}{p(x)}$. Multiplying by $p(x)$ and summing gives\n\n$$D(p \\parallel q) = \\sum_{x} p(x)\\ln\\frac{p(x)}{q(x)} \\ge \\sum_{x} [p(x) - q(x)] = 0.$$\n\nEquality in the logarithmic inequality requires $q(x)/p(x) = 1$ for every $x$ with $p(x) > 0$, which determines the equality condition.',
  },
  221: {
    q: 'Starting from the definition of mutual information, derive $I(X; Y) = D(p_{XY} \\parallel p_X p_Y)$. Explain how this representation establishes both nonnegativity and the independence condition for equality.',
    a: 'From the definition,\n\n$$I(X; Y) = \\sum_{x,y} p(x,y)\\log\\frac{p(x,y)}{p(x)p(y)} = D(p_{XY} \\parallel p_X p_Y).$$\n\nKL nonnegativity gives $I(X; Y) \\ge 0$. Equality holds exactly when the two distributions in the divergence are equal, $p_{XY} = p_X p_Y$, which is precisely independence.',
  },
  222: {
    q: 'Derive the conditional mutual information identity $I(X; Y \\mid Z) = H(X \\mid Z) - H(X \\mid Y, Z)$, and explain why it is nonnegative.',
    a: 'By definition,\n\n$$I(X; Y \\mid Z) = \\sum_{z} p(z)\\sum_{x,y} p(x,y \\mid z)\\log\\frac{p(x,y \\mid z)}{p(x \\mid z)p(y \\mid z)}.$$\n\nExpanding the logarithm and collecting terms yields $I(X; Y \\mid Z) = H(X \\mid Z) - H(X \\mid Y, Z)$. For each $z$, the inner expression is a KL divergence, so the weighted average is nonnegative. Equality means $X \\perp Y \\mid Z$.',
  },
  225: {
    a: 'The cross-entropy is $H(p, q) = -\\sum_x p(x)\\log q(x)$. Adding and subtracting $-\\sum_x p(x)\\log p(x)$ gives $H(p, q) = H(p) + D(p \\parallel q)$. The entropy $H(p)$ is the irreducible expected uncertainty when the true distribution is known, while $D(p \\parallel q)$ is the additional log loss caused by using the mismatched model $q$.',
  },
  229: {
    a: 'Let $E = \\mathbf{1}\\{W \\neq \\hat{W}\\}$. Since $E$ is determined by $(W, \\hat{W})$, $H(E \\mid W, \\hat{W}) = 0$. Expanding $H(E, W \\mid \\hat{W})$ in two ways gives $H(W \\mid \\hat{W}) = H(E \\mid \\hat{W}) + H(W \\mid E, \\hat{W})$. Now $H(E \\mid \\hat{W}) \\le h_b(P_e)$; when $E = 0$, $W$ is known, and when $E = 1$, it has at most $M - 1$ possibilities. Hence\n\n$$H(W \\mid \\hat{W}) \\le h_b(P_e) + P_e\\log(M - 1).$$\n\nFiniteness enters through this last counting bound.',
  },
  230: {
    q: 'Explain why a small decoding error probability forces the conditional entropy $H(W \\mid \\hat{W})$ to be small, but the converse statement requires care.',
    a: 'Fano’s inequality gives $H(W \\mid \\hat{W}) \\le h_b(P_e) + P_e\\log(M - 1)$, so $P_e \\to 0$ on a fixed finite alphabet implies $H(W \\mid \\hat{W}) \\to 0$. The reverse implication is not obtained by reversing this inequality. Moreover, a deliberately poor decoder can have large error even when the observation nearly determines $W$. A reverse statement must specify an optimal decoder and use an additional bound connecting posterior concentration to its error probability.',
  },
  231: {
    a: 'Maximize $H(p) = -\\sum_x p(x)\\log p(x)$ subject to $\\sum_x p(x) = 1$ and $\\sum_x p(x)r_j(x) = a_j$. Differentiating the Lagrangian with respect to $p(x)$ gives $\\log p(x) = \\lambda_0 - 1 - \\sum_j \\lambda_j r_j(x)$, hence\n\n$$p^*(x) = Z^{-1}\\exp\\!\\left[-\\sum_{j} \\lambda_j r_j(x)\\right].$$\n\nNormalization determines $Z$, and the required expectation values determine the remaining multipliers.',
  },
  232: {
    a: 'Let $g$ be the Gaussian density having the same mean and variance as $p$. KL nonnegativity gives $D(p \\parallel g) \\ge 0$, or\n\n$$h(p) \\le -\\int p(x)\\log g(x)\\,dx.$$\n\nBecause $\\log g(x)$ is a quadratic function, the last integral depends only on the shared mean and variance and equals $h(g) = \\frac{1}{2}\\log(2\\pi e\\sigma^2)$. Equality holds only when $p = g$ almost everywhere.',
  },
  233: {
    a: 'With support $\\{0, 1, \\dots\\}$, normalization and a fixed mean are linear constraints. The maximum-entropy form is therefore $p(k) = Z^{-1}e^{-\\lambda k}$. Writing $r = e^{-\\lambda} \\in (0, 1)$ and normalizing gives $p(k) = (1 - r)r^k$, the geometric distribution. The mean constraint fixes $r = \\mu / (1 + \\mu)$ when the mean is $\\mu$.',
  },
  237: {
    q: 'Starting from the memoryless-channel assumption, derive $p(y^n \\mid x^n) = \\prod_{i=1}^{n} p(y_i \\mid x_i)$. Explain why this does not require the input symbols themselves to be independent.',
    a: 'Memorylessness means that, conditioned on the current input $X_i$, the current output $Y_i$ is independent of all past inputs and outputs. Applying the conditional probability chain rule gives\n\n$$p(y^n \\mid x^n) = \\prod_{i=1}^{n} p(y_i \\mid y^{i-1}, x^n) = \\prod_{i=1}^{n} p(y_i \\mid x_i).$$\n\nThis is a conditional factorization of the channel law; it places no requirement on the marginal input law $p(x^n)$, which may contain dependence.',
  },
  244: {
    a: 'For uniform $W$, $H(W) = \\log M$. Since $\\hat{W}$ is obtained from $Y^n$, data processing gives $I(W; \\hat{W}) \\le I(X^n; Y^n)$. Also $H(W) = I(W; \\hat{W}) + H(W \\mid \\hat{W})$, and Fano gives $H(W \\mid \\hat{W}) \\le 1 + P_e\\log M$. Therefore\n\n$$(1 - P_e)\\log M \\le I(X^n; Y^n) + 1 \\le nC + 1,$$\n\nthe central weak-converse bound.',
  },
  245: {
    q: 'Show how memorylessness and the chain rule imply $I(X^n; Y^n) \\le \\sum_{i=1}^{n} I(X_i; Y_i)$. Which conditioning step requires special justification?',
    a: 'Use the chain rule:\n\n$$I(X^n; Y^n) = \\sum_{i=1}^{n} \\left[H(Y_i \\mid Y^{i-1}) - H(Y_i \\mid X^n, Y^{i-1})\\right].$$\n\nThe first entropy is at most $H(Y_i)$. Memorylessness justifies $H(Y_i \\mid X^n, Y^{i-1}) = H(Y_i \\mid X_i)$. Hence each term is at most $I(X_i; Y_i)$, and summing proves the result. The special point is that the second equality uses the conditional channel law, not independence of the input symbols.',
  },
  246: {
    q: 'Complete the converse chain from $H(W) = \\log M$ to a bound involving $nC$ and the decoding error probability. Explain the operational meaning of the final inequality.',
    a: 'For uniform $W$, $H(W) = \\log M$. Write $H(W) = I(W; \\hat{W}) + H(W \\mid \\hat{W})$. Data processing and the memoryless-channel bound give $I(W; \\hat{W}) \\le I(X^n; Y^n) \\le nC$, while Fano gives $H(W \\mid \\hat{W}) \\le 1 + P_e\\log M$. Thus $\\log M \\le nC + 1 + P_e\\log M$, or $(1 - P_e)R \\le C + 1/n$ for $R = \\frac{1}{n}\\log M$. Reliable communication therefore requires asymptotically $R \\le C$.',
  },
  251: {
    a: 'Average error is $P_e = M^{-1}\\sum_{w} P(\\hat{W} \\neq w \\mid W = w)$, while maximum error is $\\lambda_{\\max} = \\max_{w} P(\\hat{W} \\neq w \\mid W = w)$. A few poorly protected messages can have large conditional error yet contribute little to the average when $M$ is large. A small maximum error guarantees reliability for every message; a small average error guarantees reliability only for a uniformly selected message on average. Always $P_e \\le \\lambda_{\\max}$.',
  },
  253: {
    q: 'Starting from $-\\frac{1}{n}\\log p(X^n) = \\frac{1}{n}\\sum_{i=1}^{n}[-\\log p(X_i)]$, explain how the law of large numbers leads to the asymptotic equipartition property for an i.i.d. source.',
    a: 'For i.i.d. $X_i$, $-\\frac{1}{n}\\log p(X^n) = \\frac{1}{n}\\sum_{i=1}^{n}[-\\log p(X_i)]$. The summands are i.i.d. with expectation $H(X)$. By the weak law of large numbers, their average converges in probability to $H(X)$. Hence, for every $\\epsilon > 0$,\n\n$$\\Pr\\!\\left\\{\\left|-\\frac{1}{n}\\log p(X^n) - H(X)\\right| < \\epsilon\\right\\} \\to 1,$$\n\nwhich is the weak AEP.',
  },
  259: {
    a: 'The transmitted codeword is generated according to $p(x)$, and the channel output is then generated through $p(y \\mid x)$. Therefore the true pair is distributed according to the joint law $\\prod_i p(x_i)p(y_i \\mid x_i)$. The joint AEP implies that such a pair is jointly typical with probability approaching one. This is a conditional-typicality consequence of using the same distribution in codebook generation and channel transmission.',
  },
  270: {
    a: 'Generate $M = 2^{nR}$ independent codewords from $\\prod_i p(x_i)$. Send the codeword indexed by the message and decode to the unique codeword jointly typical with $Y^n$. The true pair is jointly typical with probability approaching one. Each wrong codeword is independent of $Y^n$ and falsely matches with probability about $2^{-nI(X;Y)}$. The union bound gives total false-match probability about $2^{-n[I(X;Y)-R]}$, which vanishes for $R < I(X; Y)$.',
  },
  271: {
    a: 'At depth $\\ell_i$, a codeword corresponds to a node whose descendants occupy a fraction $D^{-\\ell_i}$ of all nodes at any deeper common level. Prefix freedom makes these descendant sets disjoint. Their total fraction cannot exceed one, so $\\sum_i D^{-\\ell_i} \\le 1$, which is Kraft’s inequality.',
  },
  274: {
    q: 'Starting from codeword lengths $\\ell_i$, define a normalized auxiliary distribution and use KL nonnegativity to derive the lower bound $L \\ge H_D(X)$.',
    a: 'Let $c = \\sum_i D^{-\\ell_i} \\le 1$ and $q_i = D^{-\\ell_i}/c$. Then $\\ell_i = -\\log_D q_i - \\log_D c$, so\n\n$$L = \\sum_{i} p_i \\ell_i = H_D(p) + D_D(p \\parallel q) - \\log_D c \\ge H_D(p).$$\n\nThe two additional terms are nonnegative because KL divergence is nonnegative and $c \\le 1$. This proves the entropy lower bound for every prefix or uniquely decodable code.',
  },
  284: {
    q: 'Use the mismatch-coding interpretation to show why a code designed for $q$ incurs an additional average length related to $D(p \\parallel q)$ when the true distribution is $p$.',
    a: 'Ideal lengths based on $q$ give expected length under the true law $p$:\n\n$$\\sum_{x} p(x)[-\\log q(x)] = H(p) + D(p \\parallel q).$$\n\nThe ideal code matched to $p$ averages $H(p)$, so mismatch adds $D(p \\parallel q)$. For integer prefix lengths, both quantities can have a rounding overhead of less than one code symbol, but KL divergence remains the fundamental mismatch penalty.',
  },
  297: {
    a: 'For a model class $\\mathcal{M} = \\{P_\\theta\\}$ and universal distribution $\\bar{P}$, regret on data $D$ is\n\n$$\\mathrm{Reg}_{\\bar{P}}(D) = -\\log \\bar{P}(D) - \\min_{\\theta}[-\\log P_\\theta(D)].$$\n\nThe benchmark is allowed to choose the best-fitting parameter after seeing $D$. Universal coding seeks one distribution chosen before the data that keeps this additional code length small, especially in the worst case.',
  },
  298: {
    a: 'If regret is constant, then $-\\log \\bar{P}(D) + \\log P_{\\hat{\\theta}(D)}(D) = c$, so $\\bar{P}(D) = e^{-c} P_{\\hat{\\theta}(D)}(D)$. Normalization gives $e^c = \\sum_{D\'} P_{\\hat{\\theta}(D\')}(D\')$. Therefore\n\n$$P_{\\mathrm{NML}}(D) = \\frac{P_{\\hat{\\theta}(D)}(D)}{\\sum_{D\'} P_{\\hat{\\theta}(D\')}(D\')},$$\n\nwhich is the normalized maximum-likelihood distribution.',
  },
  302: {
    a: 'For a regular $k$-parameter model,\n\n$$\\mathrm{COMP}_n(\\mathcal{M}) = \\frac{k}{2}\\log\\frac{n}{2\\pi} + \\log \\int_{\\Theta} \\sqrt{\\det I(\\theta)}\\,d\\theta + o(1).$$\n\nThe leading $\\frac{k}{2}\\log n$ term matches the BIC-type complexity penalty, up to constants. The additional Fisher-information volume depends on the geometry and parameter range of the model, so refined MDL is not determined by parameter count alone.',
  },
  310: {
    a: 'For a period-$T$ signal, write $x(t) = \\sum_{k=-\\infty}^{\\infty} c_k e^{i 2\\pi k t / T}$. Multiply by $e^{-i 2\\pi m t / T}$ and integrate over any period. Orthogonality gives $\\int_{t_0}^{t_0+T} e^{i 2\\pi (k-m)t/T}\\,dt = T\\delta_{km}$, so all terms vanish except $k = m$. Therefore\n\n$$c_m = \\frac{1}{T}\\int_{t_0}^{t_0+T} x(t)e^{-i 2\\pi m t / T}\\,dt.$$',
  },
  311: {
    a: 'Euler’s identities express $\\cos\\theta = (e^{i\\theta} + e^{-i\\theta})/2$ and $\\sin\\theta = (e^{i\\theta} - e^{-i\\theta})/(2i)$. Substituting them combines the sine and cosine coefficients into complex coefficients $c_k$, giving $x(t) = \\sum_{k=-\\infty}^{\\infty} c_k e^{i 2\\pi k f_0 t}$. Positive and negative indices represent opposite complex rotations; for a real signal they occur in conjugate pairs and together form each real sinusoid.',
  },
  312: {
    q: 'For a real-valued signal, derive the conjugate-symmetry relation $X(-f) = X^*(f)$ and state its implications for magnitude and phase.',
    a: 'For real $x(t)$,\n\n$$X^*(f) = \\left(\\int x(t)e^{-i 2\\pi f t}\\,dt\\right)^* = \\int x(t)e^{i 2\\pi f t}\\,dt = X(-f).$$\n\nThus the magnitude is even, $|X(-f)| = |X(f)|$, and the phase is odd modulo $2\\pi$, $\\arg X(-f) = -\\arg X(f)$. Negative frequencies therefore carry conjugate information rather than independent degrees of freedom.',
  },
  313: {
    a: 'Represent a nonperiodic signal by a periodic extension of period $T$, whose harmonic spacing is $\\Delta f = 1/T$. As $T \\to \\infty$, the spacing tends to zero, the Fourier-series coefficients scaled by $T$ approach samples of $X(f)$, and the sum over harmonics becomes an integral. The series synthesis then approaches\n\n$$x(t) = \\int_{-\\infty}^{\\infty} X(f)e^{i 2\\pi f t}\\,df, \\qquad X(f) = \\int_{-\\infty}^{\\infty} x(t)e^{-i 2\\pi f t}\\,dt.$$',
  },
  314: {
    a: 'Under the stated integrability or energy conditions, the transform and inverse transform satisfy\n\n$$X(f) = \\int x(t)e^{-i 2\\pi f t}\\,dt, \\qquad x(t) = \\int X(f)e^{i 2\\pi f t}\\,df.$$\n\nEach representation uniquely determines the other, so no information is lost by changing domains. The two forms emphasize different structure: temporal localization in $x(t)$ and spectral composition in $X(f)$.',
  },
  315: {
    a: 'If $y(t) = x(t - t_0)$, then with $u = t - t_0$,\n\n$$Y(f) = \\int x(u)e^{-i 2\\pi f(u+t_0)}\\,du = e^{-i 2\\pi f t_0}X(f).$$\n\nThe multiplier has unit magnitude, so $|Y(f)| = |X(f)|$. It adds the linear phase $-2\\pi f t_0$, which records the time displacement.',
  },
  316: {
    a: 'If $y(t) = x(t)e^{i 2\\pi f_0 t}$, then\n\n$$Y(f) = \\int x(t)e^{-i 2\\pi(f - f_0)t}\\,dt = X(f - f_0).$$\n\nMultiplication by a complex carrier shifts the spectrum by $f_0$. Real sinusoidal modulation uses a sum of positive and negative complex exponentials and therefore produces two shifted spectral copies.',
  },
  319: {
    a: 'Let $y(t) = (x * h)(t) = \\int x(\\tau)h(t - \\tau)\\,d\\tau$. Then\n\n$$Y(f) = \\iint x(\\tau)h(t - \\tau)e^{-i 2\\pi f t}\\,d\\tau\\,dt.$$\n\nInterchanging integrals and setting $u = t - \\tau$ separates the expression into\n\n$$\\left(\\int x(\\tau)e^{-i 2\\pi f \\tau}\\,d\\tau\\right)\\left(\\int h(u)e^{-i 2\\pi f u}\\,du\\right) = X(f)H(f).$$\n\nThus convolution in time becomes multiplication in frequency.',
  },
  327: {
    q: 'Use the shifted-unit-impulse representation to show that any discrete-time sequence can be written as a weighted sum of impulses.',
    a: 'The shifted impulse satisfies the sifting identity: $x[k]\\delta[n - k]$ is zero except at $n = k$, where it equals $x[k]$. Therefore\n\n$$x[n] = \\sum_{k=-\\infty}^{\\infty} x[k]\\delta[n - k].$$\n\nFor any fixed $n$, only the term $k = n$ survives. This representation treats impulses as basis sequences for discrete-time signals.',
  },
  330: {
    a: 'Let the impulse train be $s(t) = \\sum_n \\delta(t - nT_s)$ and the sampled signal $x_s(t) = x(t)s(t) = \\sum_n x(nT_s)\\delta(t - nT_s)$. Since multiplication in time is convolution in frequency and $S(f) = T_s^{-1}\\sum_k \\delta(f - kf_s)$,\n\n$$X_s(f) = \\frac{1}{T_s}\\sum_{k=-\\infty}^{\\infty} X(f - k f_s).$$\n\nSampling therefore creates periodic spectral replicas spaced by $f_s = 1/T_s$.',
  },
  334: {
    a: 'When $f_s > 2f_N$, an ideal low-pass filter can retain the central spectral replica and remove the others. Its rectangular frequency response has a $\\operatorname{sinc}$ impulse response. Fourier inversion then yields\n\n$$x(t) = \\sum_{n=-\\infty}^{\\infty} x(nT_s)\\operatorname{sinc}\\!\\left(\\frac{t - nT_s}{T_s}\\right)$$\n\nfor the critical baseband case, with the appropriate cutoff scaling. Each sample weights a shifted $\\operatorname{sinc}$ basis function, and their sum reconstructs the band-limited signal.',
  },
  335: {
    a: 'For $X(e^{i\\omega}) = \\sum_{n=-\\infty}^{\\infty} x[n]e^{-i\\omega n}$,\n\n$$X(e^{i(\\omega+2\\pi)}) = \\sum_{n=-\\infty}^{\\infty} x[n]e^{-i\\omega n}e^{-i 2\\pi n} = X(e^{i\\omega}),$$\n\nbecause $n$ is an integer. Thus the DTFT is $2\\pi$-periodic in normalized angular frequency. If physical frequency $f$ is used with sampling interval $T_s$, the period is $f_s = 1/T_s$.',
  },
  336: {
    a: 'For a length-$N$ record $x[n]$, its DTFT is $X(e^{i\\omega}) = \\sum_{n=0}^{N-1} x[n]e^{-i\\omega n}$. Evaluating it at $\\omega_k = 2\\pi k/N$ gives\n\n$$X(e^{i\\omega_k}) = \\sum_{n=0}^{N-1} x[n]e^{-i 2\\pi k n / N} = X[k],$$\n\nthe $N$-point DFT. Hence the DFT consists of $N$ equally spaced samples of the finite record’s periodic DTFT.',
  },
  338: {
    a: 'For even $N$, split the DFT sum into even and odd time indices:\n\n$$X[k] = \\sum_{m=0}^{N/2-1} x[2m] W_{N/2}^{km} + W_N^k \\sum_{m=0}^{N/2-1} x[2m+1] W_{N/2}^{km}.$$\n\nIf the two $N/2$-point DFTs are $E[k]$ and $O[k]$, then $X[k] = E[k] + W_N^k O[k]$ and $X[k + N/2] = E[k] - W_N^k O[k]$. This is the radix-2 Cooley–Tukey butterfly decomposition.',
  },
  345: {
    q: 'Derive the orthogonality condition for the linear minimum mean-square estimator and explain its geometric meaning.',
    a: 'For a linear estimate $\\hat{X} = KY$, differentiating $\\mathbb{E}\\|X - KY\\|^2$ with respect to $K$ gives $K\\,\\mathbb{E}[YY^\\top] = \\mathbb{E}[XY^\\top]$. Equivalently, $\\mathbb{E}[(X - \\hat{X})Y^\\top] = 0$. Thus the estimation error is orthogonal to the linear span of the observations. Geometrically, $\\hat{X}$ is the orthogonal projection of $X$ onto that observation subspace.',
  },
  346: {
    q: 'Starting from the unbiasedness constraint $KW = I$, outline how the Gauss–Markov argument produces the BLUE estimator.',
    a: 'For $y = W\\beta + \\epsilon$, with $\\mathbb{E}[\\epsilon] = 0$ and covariance $Q$, a linear estimate $\\hat{\\beta} = Ky$ is unbiased for all $\\beta$ exactly when $KW = I$. Minimize $\\operatorname{tr}(KQK^\\top)$ subject to this constraint. The Lagrange or weighted-projection solution is\n\n$$K = (W^\\top Q^{-1} W)^{-1} W^\\top Q^{-1},$$\n\nso $\\hat{\\beta}$ is BLUE: it has minimum covariance among linear unbiased estimators.',
  },
  347: {
    a: 'Let $\\hat{z}_k^- = \\mathbb{E}[z_k \\mid Z_{k-1}]$ be the projection of the new observation onto the old observation space. The innovation is $\\nu_k = z_k - \\hat{z}_k^-$. By the orthogonality principle, $\\mathbb{E}[\\nu_k \\phi(Z_{k-1})^\\top] = 0$ for every linear element of that space. The predictable component has been removed, leaving only the part of $z_k$ that can contribute new information to the estimate.',
  },
  349: {
    a: 'For $x_k = \\Phi_{k-1} x_{k-1} + u_{k-1}$, with zero-mean process noise independent of the previous error,\n\n$$\\hat{x}_{k|k-1} = \\Phi_{k-1}\\hat{x}_{k-1|k-1}, \\qquad P_{k|k-1} = \\Phi_{k-1} P_{k-1|k-1} \\Phi_{k-1}^\\top + Q_{k-1}.$$\n\nThe mean follows by linear expectation; the covariance follows by expanding the prediction error and using independence to eliminate cross terms.',
  },
  351: {
    a: 'With innovation $\\nu_k = z_k - H_k \\hat{x}_{k|k-1}$, use $\\hat{x}_{k|k} = \\hat{x}_{k|k-1} + K_k \\nu_k$. Expanding the posterior covariance and differentiating its trace with respect to $K_k$, or applying the orthogonality principle, yields\n\n$$K_k = P_{k|k-1} H_k^\\top \\left(H_k P_{k|k-1} H_k^\\top + R_k\\right)^{-1}.$$\n\nThis gain minimizes posterior mean-square error.',
  },
  352: {
    a: 'The gain contains the inverse innovation covariance: $K = P^- H^\\top (H P^- H^\\top + R)^{-1}$. Increasing measurement-noise covariance $R$ makes the innovation less reliable and enlarges its covariance, reducing the gain in the corresponding directions. The update then remains closer to the predicted state and places less weight on the current measurement.',
  },
  354: {
    a: 'Substituting the update error into its covariance gives the Joseph form\n\n$$P^+ = (I - KH)P^-(I - KH)^\\top + KRK^\\top.$$\n\nFor the optimal Kalman gain this simplifies to $P^+ = (I - KH)P^-$. The measurement conditions the prior state distribution, removing uncertainty in observable directions; hence $P^+ \\preceq P^-$ under the standard assumptions, with no reduction in completely unobserved directions.',
  },
  356: {
    a: 'Process noise enters the state equation and is added during prediction, producing the $+Q_{k-1}$ term in $P_{k|k-1}$. Measurement noise enters the observation equation and appears in the innovation covariance $H_k P^- H_k^\\top + R_k$, thereby controlling the Kalman gain and update. Process noise limits confidence in dynamics; measurement noise limits confidence in observations.',
  },
  361: {
    a: 'DNA has four symbols, so a uniformly distributed base can represent $\\log_2 4 = 2$ bits. A triplet has $4^3 = 64$ possible codons and therefore a maximum representational capacity of $\\log_2 64 = 6$ bits under a uniform model. Actual Shannon entropy can be lower when bases or codons are nonuniform or dependent.',
  },
  372: {
    a: 'A standard UCT score has the form\n\n$$\\mathrm{UCT}(s, a) = \\hat{Q}(s, a) + c\\sqrt{\\frac{\\log N(s)}{N(s, a)}}.$$\n\nThe first term exploits actions with high estimated value. The second favors underexplored actions because it is large when $N(s, a)$ is small, while its dependence on $\\log N(s)$ ensures continued but controlled exploration. As an action is visited repeatedly, $N(s, a)$ grows faster than the logarithmic numerator, so its exploration bonus decreases.',
  },
  387: {
    q: 'A source emits symbols with probabilities $\\left(\\frac{5}{8}, \\frac{1}{8}, \\frac{1}{8}, \\frac{1}{8}\\right)$. Use $\\log_2 5 \\approx 2.322$.\n\n**(a)** Compute the source entropy.\n\n**(b)** Compare it with the entropy of a uniform four-symbol source.\n\n**(c)** Explain why one dominant symbol lowers the entropy.',
    a: '**(a)** $H = -\\frac{5}{8}\\log_2\\frac{5}{8} - 3\\cdot\\frac{1}{8}\\log_2\\frac{1}{8} \\approx 1.5488$ bits.\n\n**(b)** A uniform four-symbol source has $2$ bits, which is about $0.4512$ bit larger.\n\n**(c)** The dominant symbol makes outcomes more predictable and lowers average surprise.',
  },
  400: {
    q: 'Let $p = \\left(\\frac{1}{2}, \\frac{1}{2}\\right)$ and $q = \\left(\\frac{3}{4}, \\frac{1}{4}\\right)$. Use $\\log_2 3 \\approx 1.585$. Define the cross-entropy by $H(p, q) = -\\sum_x p(x)\\log_2 q(x)$.\n\n**(a)** Compute the cross-entropy $H(p, q)$.\n\n**(b)** Compute $D(p \\parallel q)$.\n\n**(c)** Verify $H(p, q) = H(p) + D(p \\parallel q)$.',
    a: '**(a)** $H(p, q) = -\\frac{1}{2}\\log_2\\frac{3}{4} - \\frac{1}{2}\\log_2\\frac{1}{4} \\approx \\frac{1}{2}(0.415) + \\frac{1}{2}(2) = 1.2075$ bits.\n\n**(b)** $D(p \\parallel q) = H(p, q) - H(p) = 1.2075 - 1 = 0.2075$ bit.\n\n**(c)** Direct substitution gives $H(p) + D(p \\parallel q) = 1 + 0.2075 = 1.2075 = H(p, q)$.',
  },
  402: {
    q: 'A source distribution is $p = \\left(\\frac{1}{2}, \\frac{1}{4}, \\frac{1}{8}, \\frac{1}{8}\\right)$, while a coding model assumes the uniform distribution $q = \\left(\\frac{1}{4}, \\frac{1}{4}, \\frac{1}{4}, \\frac{1}{4}\\right)$.\n\n**(a)** Compute $D(p \\parallel q)$.\n\n**(b)** Interpret the result as expected excess bits per symbol.\n\n**(c)** Estimate the excess description length for $10^4$ symbols.',
    a: '**(a)** Since $q$ is uniform, $D(p \\parallel q) = 2 - H(p) = 2 - 1.75 = 0.25$ bit.\n\n**(b)** The mismatched model costs an expected $0.25$ extra bit per symbol.\n\n**(c)** Over $10^4$ symbols the expected excess is $0.25 \\times 10^4 = 2500$ bits.',
  },
  423: {
    q: 'A code has block length $n = 120$ and $M = 2^{72}$ codewords.\n\n**(a)** Compute the code rate.\n\n**(b)** If the channel capacity is $0.65$ bits/use, compare rate and capacity.\n\n**(c)** How many information bits must be removed to reduce the rate to $0.55$?',
    a: '**(a)** $R = \\frac{\\log_2 M}{n} = \\frac{72}{120} = 0.60$ bit/use.\n\n**(b)** $0.60 < 0.65$, so the rate is below capacity.\n\n**(c)** Rate $0.55$ permits $120(0.55) = 66$ information bits, so $72 - 66 = 6$ bits must be removed.',
  },
  424: {
    q: 'A code uses $n = 500$ channel uses to transmit one of $M = 2^{250}$ messages. The average error probability is $0.02$, but one message has conditional error probability $0.30$.\n\n**(a)** Compute the code rate.\n\n**(b)** Explain why the average-error figure hides the poor performance of one message.\n\n**(c)** State the maximum error probability.',
    a: '**(a)** $R = 250/500 = 0.5$ bit/use.\n\n**(b)** Averaging can conceal highly unequal message-wise risks; the specified message is much less reliable than the average suggests.\n\n**(c)** The maximum error probability is at least, and according to the stated data is, $0.30$.',
  },
  425: {
    q: 'A repetition code transmits each bit three times over a BSC with crossover probability $p = 0.1$, using majority decoding.\n\n**(a)** Compute the probability of decoding error.\n\n**(b)** Compare it with the uncoded error probability.\n\n**(c)** Compute the code rate and discuss the reliability–efficiency trade-off.',
    a: '**(a)** Majority decoding fails on two or three flips:\n\n$$P_e = \\binom{3}{2}(0.1)^2(0.9) + (0.1)^3 = 0.028.$$\n\n**(b)** This is below the uncoded error $0.1$.\n\n**(c)** The rate is $1/3$; reliability improves at the cost of three channel uses per information bit.',
  },
  426: {
    q: 'A fivefold repetition code is used over a BSC with $p = 0.2$.\n\n**(a)** Compute the probability that majority decoding fails.\n\n**(b)** Compute the rate of the repetition code.\n\n**(c)** Compare the result with threefold repetition at the same $p$.',
    a: '**(a)** $P_e = \\sum_{j=3}^{5} \\binom{5}{j}(0.2)^j(0.8)^{5-j} = 0.0512 + 0.0064 + 0.00032 = 0.05792$.\n\n**(b)** The rate is $1/5$.\n\n**(c)** Threefold repetition gives $3(0.2)^2(0.8) + (0.2)^3 = 0.104$; fivefold repetition lowers the error but also lowers the rate from $1/3$ to $1/5$.',
  },
  427: {
    q: 'A communication system sends $4000$ source bits after compression. A rate-$1/2$ channel code is applied.\n\n**(a)** Compute the number of channel bits transmitted.\n\n**(b)** If the channel supports $10^6$ bits/s, compute the transmission time.\n\n**(c)** If the source had not been compressed and contained $7000$ bits, compute the new time and the time saved by compression.',
    a: '**(a)** A rate-$1/2$ code sends $4000 / (1/2) = 8000$ channel bits.\n\n**(b)** The time is $8000 / 10^6 = 0.008$ s.\n\n**(c)** Without compression it sends $7000 / (1/2) = 14000$ bits in $0.014$ s, so compression saves $0.006$ s.',
  },
  432: {
    q: 'A symmetric four-input, four-output channel has capacity $1.5$ bits/use under a uniform input.\n\n**(a)** If $n = 100$, estimate the largest number of equiprobable messages supportable at rate $1.4$.\n\n**(b)** Express the answer as a power of two.\n\n**(c)** Explain the purpose of leaving a gap between rate and capacity.',
    a: '**(a)** At rate $1.4$ and block length $100$, $\\log_2 M = nR = 140$.\n\n**(b)** Hence $M = 2^{140}$.\n\n**(c)** The gap $1.5 - 1.4 = 0.1$ bit/use provides room for reliable finite-block code design.',
  },
  433: {
    q: 'A channel is used $n = 300$ times to transmit $M = 2^{180}$ messages. The decoder error probability is $P_e = 0.05$.\n\n**(a)** Compute the rate.\n\n**(b)** If the capacity is $0.55$, explain why the observed finite-block performance does not establish asymptotic achievability.\n\n**(c)** Determine whether the rate is above or below capacity.',
    a: '**(a)** $R = 180 / 300 = 0.60$ bit/use.\n\n**(b)** One finite-block observation with $P_e = 0.05$ does not prove that a sequence of increasing block lengths can drive error to zero.\n\n**(c)** The rate is $0.05$ bit/use above the capacity $0.55$.',
  },
  434: {
    q: 'An encoder maps $M = 1024$ messages to binary codewords of length $n = 20$.\n\n**(a)** Compute the code rate.\n\n**(b)** If the channel capacity is $0.4$, determine whether reliable communication can be approached asymptotically at this rate.\n\n**(c)** Find the minimum block length required to keep $M = 1024$ while reducing the rate to $0.4$.',
    a: '**(a)** Since $M = 1024 = 2^{10}$, $R = 10 / 20 = 0.5$ bit/use.\n\n**(b)** $0.5 > 0.4$, so vanishing error cannot be approached at this rate.\n\n**(c)** $10 / n \\le 0.4$ requires $n \\ge 25$.',
  },
  439: {
    q: 'A source emits $10^5$ symbols/s with entropy $0.6$ bits/symbol. The channel capacity is $80$ kbit/s.\n\n**(a)** Compute the minimum ideal source bit rate.\n\n**(b)** Determine the available capacity margin.\n\n**(c)** If a channel code has rate $3/4$, decide whether the compressed stream can be transmitted.',
    a: '**(a)** The ideal source rate is $10^5(0.6) = 60$ kbit/s.\n\n**(b)** The capacity margin before channel-code rate is $80 - 60 = 20$ kbit/s.\n\n**(c)** A rate-$3/4$ code requires $60 / (3/4) = 80$ kbit/s, exactly the capacity; it has no positive margin and therefore is not a robust asymptotically reliable design.',
  },
  446: {
    q: 'An uncoded BSC has crossover probability $0.08$. A block contains $1000$ independently transmitted bits.\n\n**(a)** Compute the expected number of bit errors.\n\n**(b)** Compute the standard deviation of the number of errors.\n\n**(c)** Explain why expected error count alone does not characterize block reliability.',
    a: '**(a)** For $E \\sim \\mathrm{Binomial}(1000, 0.08)$, $\\mathbb{E}[E] = 1000(0.08) = 80$.\n\n**(b)** $\\operatorname{sd}(E) = \\sqrt{1000(0.08)(0.92)} = \\sqrt{73.6} \\approx 8.58$.\n\n**(c)** The mean does not give tail probabilities or the probability of at least one error, both of which matter for block reliability.',
  },
  453: {
    q: 'A source has probabilities $\\left(\\frac{3}{8}, \\frac{1}{4}, \\frac{1}{8}, \\frac{1}{8}, \\frac{1}{8}\\right)$. Use $\\log_2 3 \\approx 1.585$.\n\n**(a)** Compute the source entropy.\n\n**(b)** Construct a binary Huffman code.\n\n**(c)** Compute its average length and coding efficiency $H/L$.',
    a: '**(a)** $H = -\\frac{3}{8}\\log_2\\frac{3}{8} - \\frac{1}{4}\\log_2\\frac{1}{4} - 3\\cdot\\frac{1}{8}\\log_2\\frac{1}{8} \\approx 2.1556$ bits.\n\n**(b)** A Huffman construction yields lengths $(2, 2, 3, 3, 2)$, up to tie-dependent assignment; for example $a=00, b=01, c=100, d=101, e=11$.\n\n**(c)** $L = 2.25$ bits and $H/L \\approx 2.1556/2.25 = 0.9581$, or $95.81\\%$.',
  },
  456: {
    q: 'A source has probabilities $\\left(\\frac{1}{2}, \\frac{1}{6}, \\frac{1}{6}, \\frac{1}{6}\\right)$. Use $\\log_2 3 \\approx 1.585$.\n\n**(a)** Construct a binary Huffman code.\n\n**(b)** Compute the average code length.\n\n**(c)** Compare it with the entropy and explain the gap.',
    a: '**(a)** Merge two $1/6$ weights to $1/3$, merge the remaining $1/6$ with $1/3$ to $1/2$, and combine with the $1/2$ symbol. The lengths are $1, 2, 3, 3$.\n\n**(b)** $L = \\frac{1}{2}(1) + \\frac{1}{6}(2) + 2\\cdot\\frac{1}{6}(3) = \\frac{11}{6} \\approx 1.8333$ bits.\n\n**(c)** $H = \\frac{1}{2} + 3\\cdot\\frac{1}{6}\\log_2 6 \\approx 1.7925$ bits, leaving a gap of about $0.0409$ bit.',
  },
  458: {
    q: 'Two source codes for the distribution $\\left(\\frac{1}{2}, \\frac{1}{4}, \\frac{1}{8}, \\frac{1}{8}\\right)$ have lengths $\\ell^{(A)} = (1, 2, 3, 3)$ and $\\ell^{(B)} = (2, 2, 2, 2)$.\n\n**(a)** Compute the average length of each code.\n\n**(b)** Determine which is more efficient.\n\n**(c)** Compare each result with the entropy.',
    a: '**(a)** $L_A = \\frac{1}{2}(1) + \\frac{1}{4}(2) + 2\\cdot\\frac{1}{8}(3) = 1.75$ bits and $L_B = 2$ bits.\n\n**(b)** Code $A$ is more efficient.\n\n**(c)** The entropy is $1.75$ bits, so $A$ attains it while $B$ has $0.25$ bit/symbol redundancy.',
  },
  460: {
    q: 'A source alphabet has $10$ symbols and is encoded with a fixed-length binary code.\n\n**(a)** Determine the required codeword length.\n\n**(b)** If the source entropy is $2.7$ bits/symbol, compute the fixed-code redundancy.\n\n**(c)** Estimate the excess bits for $10^6$ symbols.',
    a: '**(a)** The fixed length is $\\lceil \\log_2 10 \\rceil = 4$ bits.\n\n**(b)** The redundancy is $4 - 2.7 = 1.3$ bits/symbol.\n\n**(c)** For $10^6$ symbols the excess is $1.3 \\times 10^6$ bits.',
  },
  461: {
    q: 'A source has entropy $H = 1.9$ bits/symbol. A practical compressor achieves $L = 2.1$ bits/symbol.\n\n**(a)** Compute the coding efficiency.\n\n**(b)** Compute the redundancy per symbol.\n\n**(c)** For a file of $5 \\times 10^6$ symbols, compute the excess bits above the entropy limit.',
    a: '**(a)** The efficiency is $H/L = 1.9/2.1 \\approx 0.9048$, or $90.48\\%$.\n\n**(b)** The redundancy is $2.1 - 1.9 = 0.2$ bit/symbol.\n\n**(c)** The excess is $(5 \\times 10^6)(0.2) = 10^6$ bits.',
  },
  467: {
    q: 'A prefix code has codeword lengths $\\{1, 3, 3, 3, 3\\}$ and symbol probabilities $\\left(\\frac{1}{2}, \\frac{1}{8}, \\frac{1}{8}, \\frac{1}{8}, \\frac{1}{8}\\right)$.\n\n**(a)** Verify the Kraft equality.\n\n**(b)** Compute the average length.\n\n**(c)** Compare it with the entropy and determine whether the code is optimal.',
    a: '**(a)** The Kraft sum is $2^{-1} + 4(2^{-3}) = 1$.\n\n**(b)** $L = \\frac{1}{2}(1) + 4\\cdot\\frac{1}{8}(3) = 2$ bits.\n\n**(c)** The entropy is also $2$ bits, so the code is optimal.',
  },
  469: {
    q: 'A ternary source has six symbols with probabilities $\\left(\\frac{1}{3}, \\frac{1}{3}, \\frac{1}{9}, \\frac{1}{9}, \\frac{1}{18}, \\frac{1}{18}\\right)$.\n\n**(a)** Determine whether ternary lengths $\\{1, 1, 2, 2, 3, 3\\}$ satisfy Kraft’s inequality.\n\n**(b)** Compute the average length in trits.\n\n**(c)** Convert the average to bits using $\\log_2 3 \\approx 1.585$.',
    a: '**(a)** The ternary Kraft sum is $2(3^{-1}) + 2(3^{-2}) + 2(3^{-3}) = \\frac{26}{27} \\le 1$.\n\n**(b)** The average is $L = \\frac{2}{3} + \\frac{4}{9} + \\frac{1}{3} = \\frac{13}{9} \\approx 1.4444$ trits.\n\n**(c)** In bits this is $\\frac{13}{9}\\log_2 3 \\approx 1.4444(1.585) = 2.289$ bits.',
  },
  472: {
    q: 'A source produces $2 \\times 10^6$ symbols with entropy $1.25$ bits/symbol. A compressor uses $1.4$ bits/symbol.\n\n**(a)** Compute the entropy lower bound on file size in bits.\n\n**(b)** Compute the actual compressed size.\n\n**(c)** Compute the compression overhead above the entropy limit.',
    a: '**(a)** The entropy lower bound is $(2 \\times 10^6)(1.25) = 2.5 \\times 10^6$ bits.\n\n**(b)** The actual size is $(2 \\times 10^6)(1.4) = 2.8 \\times 10^6$ bits.\n\n**(c)** The overhead is $0.3 \\times 10^6 = 300{,}000$ bits.',
  },
  474: {
    q: 'A source has probabilities $\\left(\\frac{7}{16}, \\frac{5}{16}, \\frac{2}{16}, \\frac{1}{16}, \\frac{1}{16}\\right)$.\n\n**(a)** Construct a binary Huffman tree.\n\n**(b)** Compute the average code length.\n\n**(c)** Identify whether more than one optimal code assignment is possible.',
    a: '**(a)** Merge $1/16 + 1/16 = 2/16$, then the two $2/16$ weights to $4/16$, then $4/16 + 5/16 = 9/16$, and finally $7/16 + 9/16$. A resulting length set is $(1, 2, 3, 4, 4)$.\n\n**(b)** $L = \\frac{7 + 10 + 6 + 4 + 4}{16} = \\frac{31}{16} = 1.9375$ bits.\n\n**(c)** Yes. Ties and exchanges between equal-probability leaves produce different codewords with the same optimal average length.',
  },
  490: {
    q: 'For the sequence $x[n] = \\{1, 1, 1, 1\\}$,\n\n**(a)** Compute the four-point DFT.\n\n**(b)** Identify the DC component.\n\n**(c)** Explain why all nonzero-frequency bins vanish.',
    a: '**(a)** $X[k] = \\sum_{n=0}^{3} e^{-i 2\\pi k n / 4} = \\{4, 0, 0, 0\\}$.\n\n**(b)** $X[0] = 4$ is the DC component.\n\n**(c)** A constant sequence has zero projection on every nonzero DFT basis frequency.',
  },
  492: {
    q: 'For $x[n] = \\{1, 0, -1, 0\\}$,\n\n**(a)** Compute the four-point DFT.\n\n**(b)** Verify conjugate symmetry.\n\n**(c)** Interpret the zero DC component.',
    a: '**(a)** The DFT is $X = \\{0, 2, 0, 2\\}$.\n\n**(b)** $X[3] = X^*[1] = 2$, and the DC and Nyquist bins are real, verifying conjugate symmetry.\n\n**(c)** $X[0] = \\sum_n x[n] = 0$, so the sequence has zero mean.',
  },
  496: {
    q: 'A four-point DFT is $X = \\{6, 2, 0, 2\\}$.\n\n**(a)** Compute the inverse DFT.\n\n**(b)** Determine whether the recovered sequence is real and even.\n\n**(c)** Verify the DC value against the sample sum.',
    a: '**(a)** $x[n] = \\frac{1}{4}\\sum_{k=0}^{3} X[k]e^{i 2\\pi k n / 4} = \\{2.5, 1.5, 0.5, 1.5\\}$.\n\n**(b)** The recovered sequence is real and circularly even because $x[1] = x[3]$.\n\n**(c)** Its sum is $2.5 + 1.5 + 0.5 + 1.5 = 6 = X[0]$.',
  },
  497: {
    q: 'A length-$N = 4096$ DFT is required.\n\n**(a)** Estimate the order of the number of operations for direct DFT computation.\n\n**(b)** Estimate the order for a radix-2 FFT.\n\n**(c)** Compute the ratio $N^2 / (N\\log_2 N)$.',
    a: '**(a)** Direct computation is of order $N^2 = 4096^2 = 16{,}777{,}216$ operations.\n\n**(b)** A radix-2 FFT is of order $N\\log_2 N = 4096(12) = 49{,}152$.\n\n**(c)** The idealized ratio is $16{,}777{,}216 / 49{,}152 = 4096 / 12 \\approx 341.3$.',
  },
  498: {
    q: 'Two systems compute an $N = 1024$ transform. System A uses direct DFT and System B uses an FFT.\n\n**(a)** Compare $N^2$ with $N\\log_2 N$.\n\n**(b)** Estimate the idealized speedup factor.\n\n**(c)** Explain why actual runtime may differ from this ratio.',
    a: '**(a)** $N^2 = 1024^2 = 1{,}048{,}576$, whereas $N\\log_2 N = 1024(10) = 10{,}240$.\n\n**(b)** The idealized speedup is $1{,}048{,}576 / 10{,}240 = 102.4$.\n\n**(c)** Actual runtime also depends on constant factors, memory access, cache behavior, software implementation, and hardware.',
  },
  517: {
    q: 'A radix-2 FFT processes $N = 2048$ samples.\n\n**(a)** Determine the number of decomposition stages.\n\n**(b)** Estimate the number $N\\log_2 N$.\n\n**(c)** Compare it with $N^2$.',
    a: '**(a)** The number of stages is $\\log_2 2048 = 11$.\n\n**(b)** $N\\log_2 N = 2048(11) = 22{,}528$.\n\n**(c)** $N^2 = 4{,}194{,}304$, about $4{,}194{,}304 / 22{,}528 \\approx 186.2$ times larger.',
  },
  518: {
    q: 'A scalar system follows $x_k = x_{k-1} + u_{k-1}$ and $z_k = x_k + w_k$. Assume that $u_{k-1}$ and $w_k$ are independent zero-mean noises with variances $Q$ and $R$, respectively. Given $\\hat{x}_{k-1|k-1} = 10$, $P_{k-1|k-1} = 4$, $Q = 1$, $R = 9$, $z_k = 13$,\n\n**(a)** Compute the predicted state and covariance.\n\n**(b)** Compute the innovation and Kalman gain.\n\n**(c)** Compute the updated state and covariance.',
    a: '**(a)** Since the process noise is zero mean, $\\hat{x}_k^- = 10$ and $P_k^- = 4 + 1 = 5$.\n\n**(b)** The innovation is $13 - 10 = 3$, its variance is $S = 5 + 9 = 14$, and $K = 5/14 \\approx 0.3571$.\n\n**(c)** $\\hat{x}_{k|k} = 10 + \\frac{5}{14}(3) = \\frac{155}{14} \\approx 11.0714$, and $P_{k|k} = (1 - K)5 = \\frac{45}{14} \\approx 3.2143$.',
  },
  522: {
    q: 'A scalar system has transition factor $\\Phi = 0.8$, process noise variance $Q = 0.5$, posterior estimate $\\hat{x}_{k-1|k-1} = 10$, and posterior variance $P_{k-1|k-1} = 2$.\n\n**(a)** Compute the next predicted mean.\n\n**(b)** Compute the predicted variance.\n\n**(c)** Explain the separate effects of $\\Phi$ and $Q$.',
    a: '**(a)** $\\hat{x}_k^- = \\Phi\\hat{x}_{k-1|k-1} = 0.8(10) = 8$.\n\n**(b)** $P_k^- = \\Phi^2 P + Q = 0.8^2(2) + 0.5 = 1.78$.\n\n**(c)** $\\Phi$ propagates and attenuates the previous mean and uncertainty, while $Q$ adds new process uncertainty.',
  },
  527: {
    q: 'A scalar random-walk model has $Q = 1$, $R = 4$, initial $\\hat{x}_{0|0} = 5$, $P_{0|0} = 1$, and measurements $z_1 = 7$, $z_2 = 6$.\n\n**(a)** Carry out two Kalman prediction–update cycles.\n\n**(b)** Report both posterior means and variances.\n\n**(c)** Comment on how the covariance evolves.',
    a: '**(a)** At $k = 1$: $\\hat{x}_1^- = 5$, $P_1^- = 2$, $K_1 = \\frac{1}{3}$, $\\hat{x}_{1|1} = 5 + \\frac{1}{3}(2) = \\frac{17}{3}$, and $P_{1|1} = \\frac{4}{3}$. At $k = 2$: $\\hat{x}_2^- = \\frac{17}{3}$, $P_2^- = \\frac{7}{3}$, $K_2 = \\frac{7}{19}$, $\\hat{x}_{2|2} = \\frac{17}{3} + \\frac{7}{19}\\left(6 - \\frac{17}{3}\\right) = \\frac{110}{19}$, and $P_{2|2} = \\left(1 - \\frac{7}{19}\\right)\\frac{7}{3} = \\frac{28}{19}$.\n\n**(b)** Posterior pairs are $\\left(\\frac{17}{3}, \\frac{4}{3}\\right) \\approx (5.667, 1.333)$ at $k = 1$ and $\\left(\\frac{110}{19}, \\frac{28}{19}\\right) \\approx (5.789, 1.474)$ at $k = 2$.\n\n**(c)** Each prediction adds process noise $Q$ and each measurement update reduces variance; the posterior variance rises slightly from $1$ toward a steady-state balance between $Q$ and $R$.',
  },
  534: {
    q: 'A one-dimensional target has constant-velocity state $x_k = \\begin{bmatrix} p_k \\\\ v_k \\end{bmatrix}$ and $\\Phi = \\begin{bmatrix} 1 & 1 \\\\ 0 & 1 \\end{bmatrix}$. Given $\\hat{x}_{k-1|k-1} = \\begin{bmatrix} 10 \\\\ 2 \\end{bmatrix}$,\n\n**(a)** Compute the predicted state.\n\n**(b)** Interpret the two components.\n\n**(c)** State which additional matrices are needed to predict covariance.',
    a: '**(a)** $\\hat{x}_k^- = \\Phi \\hat{x}_{k-1|k-1} = \\begin{bmatrix} 1 & 1 \\\\ 0 & 1 \\end{bmatrix}\\begin{bmatrix} 10 \\\\ 2 \\end{bmatrix} = \\begin{bmatrix} 12 \\\\ 2 \\end{bmatrix}$.\n\n**(b)** The predicted position is $12$ and the predicted velocity remains $2$.\n\n**(c)** Covariance prediction additionally requires the previous posterior covariance $P_{k-1|k-1}$ and the process-noise covariance $Q$.',
  },
  535: {
    q: 'For $\\Phi = \\begin{bmatrix} 1 & 1 \\\\ 0 & 1 \\end{bmatrix}$, $P = \\begin{bmatrix} 2 & 0 \\\\ 0 & 1 \\end{bmatrix}$, and $Q = \\begin{bmatrix} 0.5 & 0 \\\\ 0 & 0.2 \\end{bmatrix}$,\n\n**(a)** Compute $P^- = \\Phi P \\Phi^\\top + Q$.\n\n**(b)** Identify the predicted position variance.\n\n**(c)** Explain why a position–velocity covariance appears.',
    a: '**(a)**\n\n$$P^- = \\Phi P \\Phi^\\top + Q = \\begin{bmatrix} 3 & 1 \\\\ 1 & 1 \\end{bmatrix} + \\begin{bmatrix} 0.5 & 0 \\\\ 0 & 0.2 \\end{bmatrix} = \\begin{bmatrix} 3.5 & 1 \\\\ 1 & 1.2 \\end{bmatrix}.$$\n\n**(b)** The predicted position variance is $3.5$.\n\n**(c)** Position depends on the previous velocity, so velocity uncertainty becomes correlated with position uncertainty.',
  },
  536: {
    q: 'A two-dimensional state has predicted mean $\\hat{x}^- = \\begin{bmatrix} 5 \\\\ 1 \\end{bmatrix}$, and a position-only measurement uses $H = \\begin{bmatrix} 1 & 0 \\end{bmatrix}$, $z = 7$.\n\n**(a)** Compute the predicted measurement and innovation.\n\n**(b)** State the dimensions of $S$ and $K$.\n\n**(c)** Explain how a position measurement can also update velocity when covariance couples the states.',
    a: '**(a)** The predicted measurement is $H\\hat{x}^- = 5$, and the innovation is $7 - 5 = 2$.\n\n**(b)** $S$ is $1 \\times 1$, and $K$ is $2 \\times 1$.\n\n**(c)** If the predicted position and velocity errors have nonzero covariance, the velocity component of $K$ is nonzero and a position innovation updates both states.',
  },
  537: {
    q: 'A two-state covariance is $P^- = \\begin{bmatrix} 4 & 2 \\\\ 2 & 3 \\end{bmatrix}$, $H = \\begin{bmatrix} 1 & 0 \\end{bmatrix}$, $R = 1$.\n\n**(a)** Compute the innovation variance.\n\n**(b)** Compute the Kalman gain vector.\n\n**(c)** Explain why the second state receives a correction.',
    a: '**(a)** $S = H P^- H^\\top + R = 4 + 1 = 5$.\n\n**(b)** $K = P^- H^\\top S^{-1} = \\frac{1}{5}\\begin{bmatrix} 4 \\\\ 2 \\end{bmatrix} = \\begin{bmatrix} 0.8 \\\\ 0.4 \\end{bmatrix}$.\n\n**(c)** The nonzero position–second-state covariance $P_{21}^- = 2$ transfers position information to the second state.',
  },
  538: {
    q: 'Using the data from the previous question and innovation $\\nu = 3$,\n\n**(a)** Compute the state correction $K\\nu$.\n\n**(b)** Compute the updated covariance using $P^+ = (I - KH)P^-$.\n\n**(c)** Verify that the position variance decreases.',
    a: '**(a)** $K\\nu = [0.8, 0.4]^\\top (3) = [2.4, 1.2]^\\top$.\n\n**(b)**\n\n$$P^+ = (I - KH)P^- = \\begin{bmatrix} 0.8 & 0.4 \\\\ 0.4 & 2.2 \\end{bmatrix}.$$\n\n**(c)** The position variance decreases from $4$ to $0.8$.',
  },
  547: {
    q: 'Three candidate models have description lengths:\n\n| Metric | $M_1$ | $M_2$ | $M_3$ |\n| --- | --- | --- | --- |\n| $L(M)$ | $20$ | $45$ | $80$ |\n| $L(D \\mid M)$ | $210$ | $180$ | $165$ |\n\n**(a)** Compute the total two-part MDL score for each model.\n\n**(b)** Select the preferred model.\n\n**(c)** Explain why the best-fitting model is not selected automatically.',
    a: '**(a)** The scores are $L_1 = 20 + 210 = 230$, $L_2 = 45 + 180 = 225$, and $L_3 = 80 + 165 = 245$ bits.\n\n**(b)** $M_2$ is preferred.\n\n**(c)** $M_3$ fits best, but its additional model cost exceeds its data-code saving.',
  },
  555: {
    q: 'An NML normalization constant is $\\sum_{y^n} P(y^n \\mid \\hat{\\theta}(y^n)) = 2^{18}$.\n\n**(a)** Compute the model complexity in bits.\n\n**(b)** If the best-fit negative log-likelihood is $240$ bits, compute the NML code length.\n\n**(c)** Compare it with a competing model having NML length $252$ bits.',
    a: '**(a)** The complexity is $\\log_2 2^{18} = 18$ bits.\n\n**(b)** The NML code length is $240 + 18 = 258$ bits.\n\n**(c)** The competing model’s $252$-bit NML length is shorter by $6$ bits and is preferred.',
  },
  556: {
    q: 'A universal code has redundancy $r_n = 3\\sqrt{n}$ bits.\n\n**(a)** Compute the redundancy per observation for $n = 100$, $10^4$, and $10^6$.\n\n**(b)** Determine whether the per-observation redundancy tends to zero.\n\n**(c)** Explain why this behavior is compatible with universality.',
    a: '**(a)** Since $r_n/n = 3/\\sqrt{n}$, the values are $0.3$, $0.03$, and $0.003$ bit/observation.\n\n**(b)** Yes, $3/\\sqrt{n} \\to 0$.\n\n**(c)** The total redundancy is sublinear, so the universal code approaches the best model’s per-observation code length asymptotically.',
  },
  557: {
    a: '**(a)** Four equiprobable bases carry $\\log_2 4 = 2$ bits/base.\n\n**(b)** A codon carries $3(2) = 6$ bits.\n\n**(c)** There are $4^3 = 64$ codons but only $20$ amino-acid classes, so multiple codons can map to the same amino acid.',
  },
  558: {
    q: 'A genome contains $3 \\times 10^9$ base pairs. Assume $2$ bits per base and ignore compression.\n\n**(a)** Compute the raw information in bits.\n\n**(b)** Convert it to bytes and gigabytes using $1\\text{ GB} = 10^9$ bytes.',
    a: '**(a)** The raw information is $(3 \\times 10^9)(2) = 6 \\times 10^9$ bits.\n\n**(b)** This is $6 \\times 10^9 / 8 = 7.5 \\times 10^8$ bytes $= 0.75$ GB using the stated decimal convention.',
  },
  559: {
    q: 'A sequencing experiment produces $5 \\times 10^7$ reads, each $150$ bases long, stored at $2$ bits per base.\n\n**(a)** Compute the total number of bases.\n\n**(b)** Compute the minimum raw storage in bits and bytes.',
    a: '**(a)** The total is $(5 \\times 10^7)(150) = 7.5 \\times 10^9$ bases.\n\n**(b)** Minimum storage is $(7.5 \\times 10^9)(2) = 1.5 \\times 10^{10}$ bits $= 1.875 \\times 10^9$ bytes.',
  },
  562: {
    q: 'A DNA source has base probabilities $P(\\mathrm{A}) = P(\\mathrm{T}) = \\frac{3}{8}$ and $P(\\mathrm{C}) = P(\\mathrm{G}) = \\frac{1}{8}$.\n\n**(a)** Compute the entropy per base.\n\n**(b)** Compare it with the $2$-bit maximum.\n\n**(c)** Estimate the entropy of an independent sequence of $10^6$ bases.',
    a: '**(a)** $H = -2\\cdot\\frac{3}{8}\\log_2\\frac{3}{8} - 2\\cdot\\frac{1}{8}\\log_2\\frac{1}{8} \\approx 1.8113$ bits/base.\n\n**(b)** This is $2 - 1.8113 = 0.1887$ bit below the maximum.\n\n**(c)** Independence gives approximately $1.8113 \\times 10^6$ bits.',
  },
  564: {
    q: 'A molecular generator proposes $10^5$ molecules. A filter retains $2\\%$, and a search stage evaluates the top $10\\%$ of retained candidates.\n\n**(a)** Compute the number retained after filtering.\n\n**(b)** Compute the number evaluated by search.\n\n**(c)** Explain how staged reduction controls computational cost.',
    a: '**(a)** The filter retains $10^5(0.02) = 2000$ molecules.\n\n**(b)** Search evaluates $2000(0.10) = 200$ molecules.\n\n**(c)** Early inexpensive filtering reduces the number of expensive search evaluations by concentrating computation on a small candidate set.',
  },
  578: {
    a: 'Fix an input distribution $p(x)$, generate $M = 2^{nR}$ length-$n$ codewords independently according to $\\prod_i p(x_i)$, and reveal the codebook to both terminals. To send $m$, transmit its codeword through the DMC. The decoder selects the unique codeword jointly typical with the received sequence. The error analysis separates failure of the transmitted pair to be typical from false typicality of another codeword, bounds the latter events by a union bound, and shows vanishing average error when $R < I(X; Y)$. Random generation and exhaustive typicality decoding are proof devices; practical systems use designed code structure and efficient decoders.',
  },
  582: {
    a: 'Let $E_m$ be the event that incorrect codeword $m$ is jointly typical with $Y^n$. Then\n\n$$P\\!\\left(\\bigcup_{m \\neq W} E_m\\right) \\le \\sum_{m \\neq W} P(E_m).$$\n\nEach term is approximately at most $2^{-n(I(X;Y) - \\delta)}$, while the number of competitors is at most $2^{nR}$. Hence the sum is bounded by approximately $2^{nR} 2^{-n(I(X;Y)-\\delta)} = 2^{-n(I(X;Y)-R-\\delta)}$. It tends to zero if $R < I(X; Y) - \\delta$, producing the achievable-rate constraint.',
  },
  587: {
    a: 'Fix the code, decoder, block length $n$, rate, and BSC crossover probability $p$. In each trial, draw a message uniformly, encode it, generate independent Bernoulli-$p$ flips, form the received word, decode, and record the indicator $\\mathbf{1}\\{\\hat{W} \\neq W\\}$ and optionally the number of bit errors. After $N$ trials,\n\n$$\\hat{P}_e = \\frac{1}{N}\\sum_{j=1}^{N} \\mathbf{1}\\{\\hat{W}_j \\neq W_j\\}.$$\n\nContinue until a prescribed number of errors is observed or a confidence interval for $P_e$ is sufficiently narrow. Report $N$, the estimate, and its uncertainty.',
  },
  610: {
    a: 'First identify the fundamental period $T_0$ and angular frequency $\\omega_0 = 2\\pi/T_0$. Represent the signal with the orthogonal basis $e^{j k \\omega_0 t}$:\n\n$$x(t) = \\sum_{k=-\\infty}^{\\infty} c_k e^{j k \\omega_0 t}, \\qquad c_k = \\frac{1}{T_0}\\int_{t_0}^{t_0+T_0} x(t)e^{-j k \\omega_0 t}\\,dt.$$\n\nEquivalently, use sine and cosine coefficients. Compute the coefficients over any complete period, interpret them as harmonic amplitudes and phases, and reconstruct by summing all terms or a finite truncation. Exact equality holds under the usual Fourier convergence conditions, with midpoint values at jump discontinuities.',
  },
  611: {
    q: 'Explain how a continuous-time Fourier transform converts a time-domain signal into a frequency-domain representation and how the inverse transform reconstructs the original signal.',
    a: 'The continuous-time Fourier transform decomposes an aperiodic signal into complex exponentials:\n\n$$X(\\omega) = \\int_{-\\infty}^{\\infty} x(t)e^{-j\\omega t}\\,dt.$$\n\n$X(\\omega)$ records the amplitude and phase associated with angular frequency $\\omega$. Reconstruction is\n\n$$x(t) = \\frac{1}{2\\pi}\\int_{-\\infty}^{\\infty} X(\\omega)e^{j\\omega t}\\,d\\omega.$$\n\nThus analysis maps time to a continuous frequency representation, while synthesis superposes frequency components. The pair is exact when the signal and transform satisfy the standard existence or generalized-transform conditions.',
  },
  617: {
    a: 'If $x(t)$ is band-limited to $|f| \\le B$ and sampled uniformly at $f_s > 2B$, then\n\n$$x(t) = \\sum_{n=-\\infty}^{\\infty} x(nT_s)\\operatorname{sinc}\\!\\left(\\frac{t - nT_s}{T_s}\\right), \\qquad T_s = \\frac{1}{f_s},$$\n\nwith the $\\operatorname{sinc}$ convention matched to the formula. The shifted $\\operatorname{sinc}$ functions are the impulse responses of an ideal reconstruction low-pass filter. Exact recovery assumes strict band limitation, a sampling rate above the Nyquist rate, exact uniformly timed samples, and an infinite ideal interpolation operation.',
  },
  618: {
    a: 'Sampling multiplies $x(t)$ by an impulse train, producing spectral replicas:\n\n$$X_s(\\omega) = \\frac{1}{T_s}\\sum_{k=-\\infty}^{\\infty} X(\\omega - k\\omega_s).$$\n\nIf $\\omega_s$ is too small, adjacent replicas overlap. Components separated by an integer multiple of $\\omega_s$ then map to the same discrete-time frequency because $e^{j(\\omega + 2\\pi k)n} = e^{j\\omega n}$. Consequently distinct analog sinusoids can generate identical sample sequences. The overlap cannot be undone from the samples alone.',
  },
  620: {
    a: 'For a two-sided sequence $x[n]$, the DTFT is\n\n$$X(e^{j\\omega}) = \\sum_{n=-\\infty}^{\\infty} x[n]e^{-j\\omega n}.$$\n\nIt is periodic with period $2\\pi$ because $e^{-j(\\omega + 2\\pi k)n} = e^{-j\\omega n}e^{-j 2\\pi k n} = e^{-j\\omega n}$ for integer $n$ and $k$. Therefore discrete time cannot distinguish frequencies differing by $2\\pi$; one interval such as $[-\\pi, \\pi)$ contains a complete frequency description.',
  },
  621: {
    a: 'Given $N$ samples $x[0], \\dots, x[N - 1]$, compute\n\n$$X[k] = \\sum_{n=0}^{N-1} x[n]e^{-j 2\\pi k n / N}, \\qquad k = 0, \\dots, N - 1.$$\n\nThe DFT samples the finite record’s DTFT at $N$ equally spaced frequencies. Algebraically it treats the data as one period of an $N$-periodic sequence, $x[n + N] = x[n]$. Any mismatch between the two ends is therefore a discontinuity in that implicit periodic extension, although leakage analysis itself is outside the retained question.',
  },
  622: {
    a: 'The inverse DFT is\n\n$$x[n] = \\frac{1}{N}\\sum_{k=0}^{N-1} X[k]e^{j 2\\pi k n / N}, \\qquad n = 0, \\dots, N - 1.$$\n\nEach $X[k]$ is the complex weight of a discrete orthogonal frequency basis vector. The inverse operation superposes all $N$ basis sequences and divides by $N$, recovering the original $N$ samples exactly in exact arithmetic because the DFT basis vectors are mutually orthogonal.',
  },
  642: {
    a: 'For sampling interval $\\Delta t$, choose\n\n$$x_t = \\begin{bmatrix} p_t \\\\ v_t \\end{bmatrix}, \\qquad F = \\begin{bmatrix} 1 & \\Delta t \\\\ 0 & 1 \\end{bmatrix}.$$\n\nFor position-only measurements, $y_t = H x_t + v_t$ with $H = \\begin{bmatrix} 1 & 0 \\end{bmatrix}$. Let $R$ equal the position-sensor variance. Model unknown acceleration as process noise; for white acceleration variance parameter $q$, a common covariance is\n\n$$Q = q\\begin{bmatrix} \\Delta t^4/4 & \\Delta t^3/2 \\\\ \\Delta t^3/2 & \\Delta t^2 \\end{bmatrix}.$$\n\nInitialize $\\hat{x}_0, P_0$ and apply the standard predict-update cycle.',
  },
  645: {
    q: 'Explain how correlated sensor noises change the measurement-update mechanism and why independent sequential updates may become invalid.',
    a: 'If sensor noises are correlated, their joint covariance has off-diagonal blocks. Treating measurements as independent would count shared noise information incorrectly. One must stack the measurements and use the full covariance:\n\n$$y = \\begin{bmatrix} y_1 \\\\ y_2 \\end{bmatrix}, \\qquad H = \\begin{bmatrix} H_1 \\\\ H_2 \\end{bmatrix}, \\qquad R = \\begin{bmatrix} R_1 & R_{12} \\\\ R_{21} & R_2 \\end{bmatrix}.$$\n\nAlternatively, whiten or condition the measurements before sequential updates. Naive independent updates can give a biased gain structure and overconfident covariance.',
  },
  657: {
    a: 'The mRNA sequence is partitioned into triplets. Each of the $4^3 = 64$ codons maps to one amino acid or a stop signal according to the genetic code. Because the protein alphabet has about $20$ amino acids, multiple codons often specify the same amino acid; this is degeneracy of the code. The redundancy permits different nucleotide sequences to yield the same protein sequence, so some base substitutions are synonymous. It also separates start/stop control from amino-acid symbols. It is structured biological redundancy, not a claim that every mutation is harmless.',
  },
  678: {
    a: 'A common selection score is\n\n$$\\mathrm{UCB}(i) = \\bar{Q}_i + c\\sqrt{\\frac{\\ln N}{N_i}},$$\n\nwhere $\\bar{Q}_i$ is the child’s estimated value, $N_i$ its visit count, and $N$ the parent’s count. The first term exploits actions with high observed reward. The second is large for rarely visited actions and encourages exploration; it shrinks as $N_i$ grows. Parameter $c$ controls the trade-off. Unvisited actions are normally given priority so that every available action can be evaluated.',
  },
  698: {
    a: '**(a)** The entropy is $H = -\\sum p_i\\log_2 p_i = \\frac{1}{2}(1) + \\frac{1}{4}(2) + 2\\left[\\frac{1}{8}(3)\\right] = 1.75$ bits/symbol. Huffman merging gives lengths $1, 2, 3, 3$, so $\\bar{L} = 1.75$ bits/symbol.\n\n**(b)** $C = 1 - h_b(0.1) \\approx 0.531$ bit/use. Two uses provide at most $2C \\approx 1.062$ bits/source symbol, less than $1.75$; they are insufficient even with ideal lossless compression.\n\n**(c)** Source coding removes predictable redundancy; channel coding adds controlled redundancy to resist noise.\n\n**(d)** More channel uses or a higher-capacity link is required; after that, use near-entropy block compression and a capacity-approaching channel code.',
  },
  710: {
    q: '**Background.** A coding experiment reports a low average error probability but a high maximum error probability because a small subset of messages is poorly protected. The code rate is below channel capacity, and the design team is deciding whether to expurgate weak codewords or redesign the code entirely.\n\n**(a)** Distinguish average and maximum error probability in this setting.\n\n**(b)** Discuss why operating below capacity does not guarantee uniform finite-block performance across messages.\n\n**(c)** Recommend which performance criterion should be emphasized for safety-critical communication.',
    a: '**(a)** Average error is\n\n$$\\bar{P}_e = \\frac{1}{M}\\sum_{m=1}^{M} P(\\hat{W} \\neq m \\mid W = m),$$\n\nwhereas maximum error is the largest conditional error over messages. A small average can hide a few unreliable messages.\n\n**(b)** A rate below capacity is an asymptotic existence condition for codes with small error; it does not guarantee that an arbitrary finite code has balanced codeword geometry or equal message errors.\n\n**(c)** Safety-critical communication should emphasize maximum or otherwise worst-case error, while also reporting average error, because no safety-critical message should be protected only by the performance of common messages.',
  },
  724: {
    a: '**(a)** For an $N$-sample record at rate $f_s$, bin spacing is $\\Delta f = \\frac{f_s}{N} = \\frac{1}{T}$, where $T = N/f_s$. Longer windows separate closer stationary peaks.\n\n**(b)** A longer $T$ improves frequency discrimination but delays the alarm and averages over changes; a shorter window reacts faster but merges nearby peaks.\n\n**(c)** Use FFT peaks as noisy frequency measurements and a Kalman state model for slowly varying peak frequency. The filter combines current spectral evidence with temporal continuity and supplies uncertainty.\n\n**(d)** Run short windows frequently for rapid detection and longer windows less frequently for refined separation, then fuse peak estimates with the tracker.',
  },
  730: {
    a: '**(a)** One state is $x = [p_x, p_y, v_x, v_y]^\\top$, with constant-velocity transition\n\n$$F = \\begin{bmatrix} I_2 & \\Delta t\\, I_2 \\\\ 0 & I_2 \\end{bmatrix}.$$\n\nCamera and radar have separate measurement matrices/functions and covariances for their observed position/range/velocity components.\n\n**(b)** Each sensor’s gain depends on its $H_i, R_i$ and the current $P^-$. Low lateral camera variance gives strong lateral correction; accurate rapid radar range/range-rate gives strong correction in those directions.\n\n**(c)** Acceleration can be represented by $Q$ derived from an acceleration-noise model. Increasing it enlarges predicted covariance, reduces tracking lag during maneuvers, and increases sensitivity to noisy measurements.',
  },
  773: {
    q: '“Information is neither matter nor energy, yet every information process is physically constrained.” Develop an argument using signal representation, storage or transmission, computation, and biological or sensing systems.',
  },
  779: {
    q: '“Channel capacity is a boundary, not an algorithm.” Defend or challenge this statement using the coding theorem, random coding, finite-block design, and practical communication systems.',
  },
  786: {
    q: '“Compression is successful prediction.” Evaluate this claim using entropy, conditional coding, sequence models, and cases where prediction and compression diverge.',
  },
  791: {
    q: '“Learning can be understood as compression.” Explain the strongest version of this claim that you consider defensible, then discuss its limitations.',
  },
  799: {
    q: 'Discuss whether MDL still makes sense when every candidate model is wrong. Explain what “best” means under misspecification.',
    a: 'MDL does not require a true generating model inside the candidate list; it compares models by their ability to compress the observed data and predict future data without unjustified complexity. Under misspecification, “best” means the model giving the shortest valid description of data-plus-model, or equivalently the smallest combined bias-mismatch and complexity cost. A wrong but useful model can still capture real regularity and outperform more complex or poorly regularized alternatives. The conclusion remains relative to the candidate classes and coding scheme.',
  },
  804: {
    q: '“Aliasing is irreversible information loss, not merely distortion.” Defend this statement using sampling, spectral replication, and the role of prior assumptions.',
  },
  811: {
    q: '“The innovation is the new information in a measurement.” Analyze this statement using prediction, conditional expectation, mutual information, and the Kalman update.',
  },
  816: {
    a: 'The communication analogy highlights encoding, copying, error control, and decoding in molecular biology, and clarifies why symbolic capacity and redundancy matter. However, biological systems did not separate source coding, channel coding, and physical realization the way engineered links do. Molecules also execute catalysis, regulation, growth, and evolution. The “encoder” and “decoder” were not independently designed, and biological fitness is not equivalent to bit-error minimization. The analogy is valuable as a disciplined lens but misleading if taken literally.',
  },
  818: {
    a: 'Four nucleotide symbols grouped in triplets create $4^3 = 64$ possible codons, a maximum counting capacity of $\\log_2 64 = 6$ bits per uniformly selected triplet. This is enough to label the amino acids plus start/stop functions, with degeneracy. The count explains why triplets provide sufficient symbolic capacity; it does not explain why biology uses this particular code, why codons have their assignments, or how translation chemistry evolved. Actual information also depends on nonuniform codon probabilities and biological context. Information theory supplies a constraint, not an evolutionary mechanism.',
  },
  850: {
    a: 'Maximum entropy is defined relative to a domain and a set of constraints, such as support, normalization, mean, variance, or known moments. Without constraints, “the maximum-entropy distribution” is undefined without a feasible set. On a fixed finite support it gives the uniform distribution; with a fixed mean on nonnegative integers it gives the geometric distribution; with fixed mean and variance on the real line it gives the Gaussian. Constraints encode what is known so that entropy maximization avoids adding unsupported assumptions.',
  },
  860: {
    q: 'Why does a wrong source model cause extra expected code length in the direction $D(p \\parallel q)$ rather than $D(q \\parallel p)$?',
    a: 'Data are generated by $p$ but encoded with lengths based on $q$, so expectation must be taken under $p$:\n\n$$\\mathbb{E}_p[-\\log_2 q(X)] = -\\sum_{x} p(x)\\log_2 q(x) = H(p) + D(p \\parallel q).$$\n\n$D(q \\parallel p)$ would average a different log ratio under samples drawn from $q$, which is not the coding experiment. The direction is therefore fixed by which distribution generates outcomes and which assigns their code lengths.',
  },
  880: {
    a: 'MCTS samples outcomes to estimate action values where exact evaluation is unavailable. Selection uses a score such as $\\bar{Q}_i + c\\sqrt{\\frac{\\ln N}{N_i}}$, combining current reward evidence with an uncertainty-like bonus for low visits. Expansion and simulation acquire new samples, and backpropagation updates counts and means. As visits accumulate, uncertainty bonuses shrink for explored actions and computation shifts toward empirically strong branches while still testing alternatives. The policy emerges from accumulated evidence under a finite search budget.',
  },
  882: {
    a: '**(a)** $H = \\frac{1}{2}(1) + \\frac{1}{4}(2) + 2\\left[\\frac{1}{8}(3)\\right] = 1.75$ bits/symbol.\n\n**(b)** $\\bar{L} = \\frac{1}{2}(1) + \\frac{1}{4}(2) + \\frac{1}{8}(3) + \\frac{1}{8}(3) = 1.75$ bits/symbol.\n\n**(c)** The redundancy is $\\bar{L} - H = 0$. The dyadic probabilities permit integer lengths $-\\log_2 p_i = \\{1, 2, 3, 3\\}$, so this prefix code attains entropy exactly.',
  },
  890: {
    q: 'A code has $n = 300$ and $M = 2^{150}$.\n\n**(a)** Compute the rate.\n\n**(b)** Compare it with channel capacity $0.55$ bits/use.\n\n**(c)** Find the largest $M$ of the form $2^k$ allowed at rate $0.5$.',
    a: '**(a)** $R = \\frac{\\log_2 M}{n} = \\frac{150}{300} = 0.5$ bit/use.\n\n**(b)** $0.5 < 0.55$, so the rate is $0.05$ bit/use below capacity.\n\n**(c)** At rate $0.5$, $k = nR = 150$, hence the largest allowed message set of the stated form is $M = 2^{150}$.',
  },
  891: {
    a: '**(a)** Majority decoding fails with two or three flips:\n\n$$P_e = \\binom{3}{2} p^2(1 - p) + p^3 = 3(0.15)^2(0.85) + (0.15)^3 = 0.06075.$$\n\n**(b)** $R = 1/3$.\n\n**(c)** Uncoded error is $0.15$, so repetition reduces it to $0.06075$, but uses three times as many channel symbols and has poor rate efficiency.',
  },
  892: {
    a: '**(a)**\n\n$$P_e = \\binom{5}{3}(0.1)^3(0.9)^2 + \\binom{5}{4}(0.1)^4(0.9) + (0.1)^5 = 0.00810 + 0.00045 + 0.00001 = 0.00856.$$\n\n**(b)** $R = 1/5 = 0.2$.\n\n**(c)** Threefold repetition at $p = 0.1$ has $3(0.1)^2(0.9) + (0.1)^3 = 0.028$. Fivefold repetition is more reliable but reduces rate from $1/3$ to $1/5$.',
  },
  896: {
    a: '**(a)** Merge two $1/8$ nodes to $1/4$; merge the remaining $1/8$ with one $1/4$ node to $3/8$; merge the other $1/4$ with the original $3/8$; then merge the two remaining nodes. A valid length set is $\\{2, 2, 2, 3, 3\\}$.\n\n**(b)** $\\bar{L} = \\frac{3}{8}(2) + \\frac{1}{4}(2) + \\frac{1}{8}(2) + 2\\left[\\frac{1}{8}(3)\\right] = 2.25$.\n\n**(c)** $H = -\\frac{3}{8}\\log_2\\frac{3}{8} - \\frac{1}{4}\\log_2\\frac{1}{4} - 3\\cdot\\frac{1}{8}\\log_2\\frac{1}{8} \\approx 2.1556$. The redundancy is about $0.0944$ bit/symbol.',
  },
  897: {
    q: 'A compressor uses $2.3$ bits/symbol for a source of entropy $1.9$ bits/symbol.\n\n**(a)** Compute redundancy and coding efficiency.\n\n**(b)** Compute excess bits for $2 \\times 10^6$ symbols.\n\n**(c)** If a new model reduces rate to $2.0$, compute the saved bits.',
    a: '**(a)** Redundancy is $2.3 - 1.9 = 0.4$ bit/symbol. Efficiency is $\\eta = \\frac{H}{\\bar{L}} = \\frac{1.9}{2.3} \\approx 0.8261 = 82.61\\%$.\n\n**(b)** Excess bits are $0.4(2 \\times 10^6) = 8.0 \\times 10^5$ bits.\n\n**(c)** The new model saves $(2.3 - 2.0)(2 \\times 10^6) = 6.0 \\times 10^5$ bits.',
  },
  898: {
    q: 'The true distribution is $p = (3/4, 1/4)$, while a code uses $q = (1/2, 1/2)$.\n\n**(a)** Compute $D(p \\parallel q)$.\n\n**(b)** Estimate excess bits for $10^5$ symbols.\n\n**(c)** Explain the operational meaning.',
    a: '**(a)** $D(p \\parallel q) = \\frac{3}{4}\\log_2\\frac{3/4}{1/2} + \\frac{1}{4}\\log_2\\frac{1/4}{1/2} = \\frac{3}{4}\\log_2(1.5) - \\frac{1}{4} \\approx 0.1887$ bit.\n\n**(b)** $10^5 D(p \\parallel q) \\approx 18{,}872.2$ excess bits.\n\n**(c)** This is the expected coding penalty for using the uniform model $q$ instead of the true $p$.',
  },
  900: {
    q: 'For $N = 4096$, compare direct DFT complexity $N^2$ with FFT complexity $N\\log_2 N$.\n\n**(a)** Compute both quantities.\n\n**(b)** Compute their ratio.\n\n**(c)** Interpret the expected computational advantage.',
    a: '**(a)** $N^2 = 4096^2 = 16{,}777{,}216$, and $N\\log_2 N = 4096(12) = 49{,}152$.\n\n**(b)** $\\frac{N^2}{N\\log_2 N} = \\frac{4096}{12} \\approx 341.33$.\n\n**(c)** By these operation-count proxies, the FFT needs about $1/341$ as many basic operations; constants and memory access affect actual runtime but not the large asymptotic advantage.',
  },
  905: {
    q: 'Compute the four-point DFT of $x[n] = \\{2, 0, 2, 0\\}$.\n\n**(a)** List all four coefficients.\n\n**(b)** Identify active frequency bins.\n\n**(c)** Recover the sequence by the IDFT.',
    a: '**(a)** $X[k] = 2 + 2e^{-j\\pi k} = 2 + 2(-1)^k$, so $X = \\{4, 0, 4, 0\\}$.\n\n**(b)** Bins $k = 0$ and $k = 2$ are active.\n\n**(c)** $x[n] = \\frac{1}{4}\\sum_{k=0}^{3} X[k]e^{j 2\\pi k n / 4} = 1 + (-1)^n$, which gives $\\{2, 0, 2, 0\\}$.',
  },
  911: {
    q: 'A prior is $\\mathcal{N}(5, 9)$, and a measurement is $7$ with variance $R = 3$.\n\n**(a)** Compute the Kalman gain.\n\n**(b)** Compute posterior mean and variance.\n\n**(c)** Compare posterior and prior uncertainty.',
    a: '**(a)** $K = \\frac{9}{9 + 3} = 0.75$.\n\n**(b)** $\\mu^+ = 5 + 0.75(7 - 5) = 6.5$, and $P^+ = (1 - 0.75)(9) = 2.25$.\n\n**(c)** The posterior variance falls from $9$ to $2.25$, a $75\\%$ reduction; the measurement moves the mean toward $7$ while leaving nonzero uncertainty.',
  },
  913: {
    q: 'For $P^- = \\begin{bmatrix} 5 & 1 \\\\ 1 & 2 \\end{bmatrix}$, $H = \\begin{bmatrix} 1 & 0 \\end{bmatrix}$, and $R = 1$,\n\n**(a)** Compute innovation variance.\n\n**(b)** Compute the Kalman gain vector.\n\n**(c)** Explain why the second state can be corrected.',
    a: '**(a)** $S = H P^- H^\\top + R = 5 + 1 = 6$.\n\n**(b)** $K = P^- H^\\top S^{-1} = \\frac{1}{6}\\begin{bmatrix} 5 \\\\ 1 \\end{bmatrix} = \\begin{bmatrix} 5/6 \\\\ 1/6 \\end{bmatrix}$.\n\n**(c)** Although $H$ measures only the first state, the cross-covariance $P_{21}^- = 1$ makes the second state statistically related to the first. The same innovation therefore corrects it by $1/6$ of the residual.',
  },
  914: {
    q: 'A random-walk Kalman filter has $Q = 0.5$, $R = 2$, initial $x_0 = 0$, $P_0 = 1$, and measurements $z_1 = 1$, $z_2 = 2$.\n\n**(a)** Perform the first prediction and update.\n\n**(b)** Perform the second prediction and update.\n\n**(c)** Describe covariance evolution.',
    a: '**(a)** First prediction: $x_1^- = 0$, $P_1^- = 1 + 0.5 = 1.5$, $K_1 = \\frac{1.5}{1.5 + 2} = \\frac{3}{7}$. Thus $x_1^+ = \\frac{3}{7}$ and $P_1^+ = \\left(1 - \\frac{3}{7}\\right)(1.5) = \\frac{6}{7}$.\n\n**(b)** Second prediction: $x_2^- = \\frac{3}{7}$, $P_2^- = \\frac{6}{7} + \\frac{1}{2} = \\frac{19}{14}$, $K_2 = \\frac{19}{47}$. Then $x_2^+ = \\frac{3}{7} + \\frac{19}{47}\\left(2 - \\frac{3}{7}\\right) = \\frac{350}{329} \\approx 1.0638$, and $P_2^+ = \\frac{38}{47} \\approx 0.8085$.\n\n**(c)** Each prediction adds $Q$; each measurement update reduces variance. The posterior variance drops from $1$ to $0.8571$, then to $0.8085$.',
  },
  916: {
    q: 'A universal code has redundancy $r_n = 5\\log_2 n$.\n\n**(a)** Compute redundancy per sample for $n = 1024$.\n\n**(b)** Compute it for $n = 2^{20}$.\n\n**(c)** Explain whether the code is universal in the per-symbol sense.',
    a: '**(a)** For $n = 1024 = 2^{10}$, $\\frac{r_n}{n} = \\frac{5(10)}{1024} = 0.0488281$ bit/sample.\n\n**(b)** For $n = 2^{20}$, $\\frac{r_n}{n} = \\frac{5(20)}{2^{20}} = \\frac{100}{1{,}048{,}576} \\approx 9.5367 \\times 10^{-5}$.\n\n**(c)** Since $5\\log_2 n / n \\to 0$, the redundancy per symbol vanishes, satisfying the usual per-symbol universality criterion.',
  },
  917: {
    q: 'A DNA source has probabilities $P(\\mathrm{A}) = 1/2$, $P(\\mathrm{T}) = 1/4$, $P(\\mathrm{C}) = P(\\mathrm{G}) = 1/8$.\n\n**(a)** Compute entropy per base.\n\n**(b)** Compare with the two-bit maximum.\n\n**(c)** Estimate information in $10^7$ independent bases.',
    a: '**(a)** $H = \\frac{1}{2}(1) + \\frac{1}{4}(2) + 2\\left[\\frac{1}{8}(3)\\right] = 1.75$ bits/base.\n\n**(b)** The four-symbol maximum is $\\log_2 4 = 2$ bits/base, so the source is $0.25$ bit/base below maximum.\n\n**(c)** Under independence, $H(X^{10^7}) = 1.75 \\times 10^7$ bits.',
  },
  920: {
    a: '**(a)** Without the learned heuristic: $6000(0.5\\text{ ms}) = 3000\\text{ ms} = 3.0\\text{ s}$. With it, each expanded node costs $0.5 + 0.8 = 1.3\\text{ ms}$: $1800(1.3) = 2340\\text{ ms} = 2.34\\text{ s}$.\n\n**(b)** $\\text{speedup} = \\frac{3.0}{2.34} \\approx 1.282$.\n\n**(c)** It is worthwhile under these assumptions, reducing time by $0.66\\text{ s}$, or $22\\%$, while preserving the required solution quality.',
  },
  928: {
    q: 'A real-time FFT uses $N = 2048$ samples at $f_s = 8192\\text{ Hz}$.\n\n**(a)** Compute duration and frequency spacing.\n\n**(b)** Determine the Nyquist frequency.\n\n**(c)** Find the bin corresponding to $1000\\text{ Hz}$.',
    a: '**(a)** $T = \\frac{2048}{8192} = 0.25\\text{ s}$, and $\\Delta f = \\frac{8192}{2048} = 4\\text{ Hz}$.\n\n**(b)** $f_N = \\frac{f_s}{2} = 4096\\text{ Hz}$.\n\n**(c)** $k = \\frac{1000}{4} = 250$. Thus $1000\\text{ Hz}$ is bin $250$.',
  },
  984: {
    a: 'Occam’s razor in MDL is not “choose the smallest model.” It is “choose the shortest complete explanation”: $L(M) + L(D \\mid M)$. A complex model is accepted when the regularity it captures reduces data description more than its own cost; a simple model is rejected when its poor fit leaves a long residual. Refined MDL replaces an arbitrary penalty with universal-coding regret or class complexity. The principle is operational and data dependent, while still limited by the chosen model classes and coding conventions.',
  },
  1017: {
    q: 'A training set contains corrupted labels $\\tilde{Y}$, while the desired test-time task depends on an unobserved clean label $Y$. A sufficiently large network can memorize the corrupted training pairs.\n\n**(a)** Explain how a bottleneck may suppress sample-specific information used only to memorize label noise.\n\n**(b)** Explain why optimizing relevance to $\\tilde{Y}$ does not by itself guarantee relevance to $Y$.\n\n**(c)** State assumptions under which compression is likely to improve generalization and construct a counterexample in which it removes a rare but genuine predictive feature.',
    a: '**(a)** Sample-specific label noise usually requires retaining idiosyncratic details. A rate penalty can make those details too costly and favor stable predictive structure.\n\n**(b)** The training objective nevertheless treats $\\tilde{Y}$ as relevant; if corruption is systematic or predictable, the bottleneck may preserve it.\n\n**(c)** Compression helps when corruption is independent of stable features and clean structure is shared across samples. A counterexample is a rare medical marker that is genuinely predictive but occurs in very few cases; strong compression may discard it as if it were noise.',
  },
  1030: {
    q: 'Speculative decoding accelerates autoregressive generation by allowing a small draft model $Q$ to propose $m$ tokens and a larger target model $P$ to verify them in parallel. A proposed token $x$ can be accepted with probability $\\min\\{1, P(x)/Q(x)\\}$; after the first rejection, a correction distribution is used so that the final output distribution remains exactly $P$.\n\n**(a)** Assuming independent token acceptances with mean probability $\\alpha$, derive the expected number of accepted draft tokens before the first rejection, truncated at $m$.\n\n**(b)** If a verification round also produces one target-model token, derive the expected number of output tokens per round.\n\n**(c)** Explain why high acceptance rate is necessary but not sufficient for speedup once draft cost, target-model parallelism, and memory transfer are included.',
    a: '**(a)** If $K$ is the number accepted, then $P(K \\ge k) = \\alpha^k$, so\n\n$$\\mathbb{E}[K] = \\sum_{k=1}^{m} \\alpha^k = \\frac{\\alpha(1 - \\alpha^m)}{1 - \\alpha},$$\n\nwith limit $m$ when $\\alpha = 1$.\n\n**(b)** Including one target-produced token gives\n\n$$\\mathbb{E}[\\text{tokens/round}] = 1 + \\frac{\\alpha(1 - \\alpha^m)}{1 - \\alpha}.$$\n\n**(c)** Speedup requires this token gain to exceed draft generation, target verification, synchronization, and memory-transfer costs. A high $\\alpha$ may still be unhelpful if $Q$ is expensive or if verification cannot process the block efficiently.',
  },
  1036: {
    q: 'Consider a robot state estimator with $x_t = A x_{t-1} + B u_t + w_t$ and $y_t = C x_t + v_t$, where $w_t \\sim \\mathcal{N}(0, Q)$ and $v_t \\sim \\mathcal{N}(0, R)$. A neural component is added either to predict a residual correction to $A x_{t-1} + B u_t$ or to estimate time-varying $Q_t$ and $R_t$.\n\n**(a)** Identify the predicted state, innovation, innovation covariance, and Kalman gain in the unchanged linear filter.\n\n**(b)** Compare learning a state residual with learning noise covariances in terms of interpretability and possible failure modes.\n\n**(c)** State constraints needed to keep learned covariance matrices valid, and design an out-of-distribution test in which the neural component must safely fall back to the model-based filter.',
    a: '**(a)**\n\n$$\\hat{x}_t^- = A\\hat{x}_{t-1} + B u_t, \\quad P_t^- = A P_{t-1} A^\\top + Q, \\quad \\nu_t = y_t - C\\hat{x}_t^-, \\quad S_t = C P_t^- C^\\top + R, \\quad K_t = P_t^- C^\\top S_t^{-1}.$$\n\n**(b)** A learned residual changes the dynamics mean and can correct systematic modeling error, but may inject biased state changes. Learned $Q_t, R_t$ retain the model form and adapt confidence, but wrong covariances can make the filter overconfident or unstable.\n\n**(c)** Parameterize covariances as $LL^\\top + \\epsilon I$ with positive diagonal entries. Under unseen payloads or sensor noise, compare innovations with their predicted covariance and revert to conservative fixed $Q, R$ when consistency tests fail.',
  },
  1040: {
    q: 'A safety monitor detects a rare hazardous state $H$. The prior probability is $P(H) = 0.001$, the detector has true-positive rate $0.95$, and its false-positive rate is $0.01$. When an alarm occurs, the controller must decide whether to stop.\n\n**(a)** Use Bayes’ rule to compute $P(H \\mid \\text{alarm})$ and explain the effect of the low base rate.\n\n**(b)** If an unnecessary stop costs $1$ and continuing in a hazardous state costs $100$, derive the posterior-probability threshold for stopping and apply it to the alarm.\n\n**(c)** Explain why accuracy is a misleading evaluation metric here, and specify more appropriate reliability and tail-risk measurements.',
    a: '**(a)**\n\n$$P(H \\mid A) = \\frac{0.95(0.001)}{0.95(0.001) + 0.01(0.999)} = \\frac{0.00095}{0.01094} \\approx 0.08684.$$\n\nDespite high sensitivity, most alarms are false because hazards are rare.\n\n**(b)** If $p = P(H \\mid A)$, stopping costs $1 - p$ and continuing costs $100p$. Stop when $1 - p < 100p$, or $p > 1/101 \\approx 0.00990$. Since $0.08684 > 0.00990$, stop.\n\n**(c)** Overall accuracy is dominated by safe cases. Report precision-recall, missed-hazard probability, false stops per operating hour, posterior calibration, detection delay, and expected safety cost.',
  },
  1043: {
    q: 'In AI-assisted molecular design, a generative model proposes molecular graphs or string representations, a property predictor estimates potency and toxicity, and Monte Carlo Tree Search or another optimizer searches for high-scoring candidates. The predictor is imperfect, and a molecule may receive a high score while being chemically invalid, difficult to synthesize, or outside the predictor’s reliable domain.\n\n**(a)** Formulate a search score that combines predicted utility, uncertainty, synthesizability, and structural complexity.\n\n**(b)** Explain how optimizer-induced distribution shift can produce reward hacking, and propose a method for detecting it.\n\n**(c)** Design a staged evaluation from computational screening to experimental validation, including novelty and diversity criteria.',
    a: '**(a)** One score is\n\n$$S(m) = \\mathbb{E}[\\hat{U}(m)] - \\lambda\\sigma_{\\hat{U}}(m) - \\gamma C_{\\text{synth}}(m) - \\eta C_{\\text{complex}}(m),$$\n\nwith hard validity and safety constraints.\n\n**(b)** Search concentrates on regions where predictor errors are favorable, so high predicted reward can accompany poor true properties. Detect this with ensembles, distance-to-training-data measures, adversarially optimized controls, and periodic high-fidelity relabeling.\n\n**(c)** Screen validity, uniqueness, diversity, property uncertainty, and synthesizability first; then use physics-based or laboratory assays, followed by toxicity and efficacy tests. Final claims require prospective experimental validation rather than predictor score alone.',
  },
  317: {
    a: 'For $y(t) = x(at)$, let $u = at$. Accounting for the integration direction gives\n\n$$Y(f) = \\frac{1}{|a|} X\\!\\left(\\frac{f}{a}\\right).$$\n\nWhen $|a| > 1$, the signal is compressed in time, while $X(f/a)$ spreads spectral features over a frequency range enlarged by $|a|$. The factor $1/|a|$ preserves the transform scaling.',
  },
  519: {
    q: 'For a scalar Kalman filter, $\\hat{x}^- = 5$, $P^- = 2$, $H = 1$, $R = 2$, $z = 7$.\n\n**(a)** Compute the innovation and innovation variance.\n\n**(b)** Compute the Kalman gain.\n\n**(c)** Compute the posterior mean and variance.',
    a: '**(a)** The innovation is $\\nu = z - H\\hat{x}^- = 7 - 5 = 2$, and $S = H P^- H^\\top + R = 2 + 2 = 4$.\n\n**(b)** $K = P^- H^\\top S^{-1} = 2/4 = 0.5$.\n\n**(c)** $\\hat{x}^+ = 5 + 0.5(2) = 6$ and $P^+ = (1 - KH)P^- = 1$.',
  },
  523: {
    q: 'A measurement model is $z = 2x + w$, with prior mean $\\hat{x}^- = 1$, prior variance $P^- = 3$, measurement variance $R = 4$, and observation $z = 5$.\n\n**(a)** Compute the predicted measurement and innovation.\n\n**(b)** Compute the Kalman gain.\n\n**(c)** Compute the posterior state and variance.',
    a: '**(a)** The predicted measurement is $H\\hat{x}^- = 2$, and the innovation is $5 - 2 = 3$.\n\n**(b)** $S = H^2 P^- + R = 4(3) + 4 = 16$, so $K = P^- H / S = 6/16 = 0.375$.\n\n**(c)** $\\hat{x}^+ = 1 + 0.375(3) = 2.125$, and $P^+ = (1 - KH)P^- = (1 - 0.75)(3) = 0.75$.',
  },
  598: {
    a: 'For each candidate model class, first encode a description of the model, including its structure and parameter values to stated precision. Then encode the data using the fitted model, with length approximately $-\\log p_{\\hat{\\theta}}(x^n)$. The total is $L(M, \\hat{\\theta}) + L(x^n \\mid M, \\hat{\\theta})$. Choose the class and fitted model giving the shortest total description. The first term penalizes excessive flexibility; the second rewards goodness of fit.',
  },
  600: {
    a: 'Refined MDL replaces an ad hoc parameter code by a universal code for an entire model class. A common decomposition is\n\n$$L_{\\text{NML}}(x^n) = -\\log p_{\\hat{\\theta}(x^n)}(x^n) + \\log \\sum_{y^n} p_{\\hat{\\theta}(y^n)}(y^n).$$\n\nThe first term is the best achievable fit to the observed data; the second is the model-class or parametric complexity. Select the class with minimum total universal description length. This compares fit and flexibility without depending on an arbitrary parameter precision.',
  },
  601: {
    a: 'Normalized maximum likelihood is\n\n$$p_{\\text{NML}}(x^n) = \\frac{p_{\\hat{\\theta}(x^n)}(x^n)}{\\sum_{y^n} p_{\\hat{\\theta}(y^n)}(y^n)}.$$\n\nThe numerator is the maximum likelihood attainable for the observed dataset within the model class. The denominator sums the corresponding maximized likelihood over every possible dataset and normalizes the result into a distribution. Its logarithm is the parametric-complexity term, and NML minimizes worst-case regret when the normalizing constant is finite.',
  },
  603: {
    a: 'Fit each candidate class by maximum likelihood on the same dataset. For class $M_j$, compute a total description length consisting of the data-fit term $-\\log p_{\\hat{\\theta}_j}(x^n)$ plus an appropriate class-complexity term, using two-part MDL, NML, or a justified approximation. The linear model may underfit, a high-degree polynomial may fit better but incur more complexity, and a neural model must earn its larger effective class cost through a sufficiently shorter data description. Select the class with minimum total length, not minimum training error alone.',
  },
  605: {
    a: 'Specify candidate classes $M_1, \\dots, M_J$. Within each class, estimate $\\hat{\\theta}_j = \\arg\\max_{\\theta \\in M_j} p_\\theta(x^n)$. Then compute an MDL score $L_j = -\\log p_{\\hat{\\theta}_j}(x^n) + \\operatorname{Comp}(M_j)$, where the complexity is a valid model/class code, an NML parametric-complexity term, or a stated approximation such as $(k_j/2)\\log n$. Select the class with the smallest score and retain its maximum-likelihood fit. Likelihood performs estimation within a class; MDL performs comparison across classes.',
  },
  607: {
    a: 'A universal compressor begins with uncertainty about the source and updates probability estimates from the already encoded and decoded prefix. Both terminals apply the same update rule, so no separate model transmission is needed once initialization is agreed. The extra length relative to a compressor that knew the best model in advance is the adaptation cost or regret:\n\n$$\\operatorname{Regret}(x^n) = L_{\\text{univ}}(x^n) + \\log p_{\\hat{\\theta}(x^n)}(x^n).$$\n\nFor a useful universal code, this overhead grows sublinearly, so regret per symbol vanishes.',
  },
  633: {
    a: 'Given the same posterior $p(x \\mid y)$, the MMSE rule chooses $\\hat{x}_{\\text{MMSE}} = \\mathbb{E}[X \\mid Y = y]$, which minimizes posterior expected squared error. The MAP rule chooses $\\hat{x}_{\\text{MAP}} = \\arg\\max_x p(x \\mid y)$, which selects the most probable state or mode and is natural under zero-one loss for discrete states. They coincide for a symmetric unimodal Gaussian posterior but can differ for skewed or multimodal posteriors.',
  },
  636: {
    a: 'For $x_t = F x_{t-1} + w_{t-1}$ and $y_t = H x_t + v_t$, predict\n\n$$\\hat{x}_t^- = F\\hat{x}_{t-1}^+, \\qquad P_t^- = F P_{t-1}^+ F^\\top + Q.$$\n\nThen compute the innovation, innovation covariance, and Kalman gain:\n\n$$\\nu_t = y_t - H\\hat{x}_t^-, \\qquad S_t = H P_t^- H^\\top + R, \\qquad K_t = P_t^- H^\\top S_t^{-1}.$$\n\nUpdate with $\\hat{x}_t^+ = \\hat{x}_t^- + K_t\\nu_t$ and $P_t^+ = (I - K_t H)P_t^-$. The posterior $(\\hat{x}_t^+, P_t^+)$ initializes the next cycle.',
  },
  638: {
    a: 'Process noise enters the state equation $x_t = F x_{t-1} + w_{t-1}$ with covariance $Q$; it represents unmodeled dynamics and increases predicted uncertainty through $P_t^- = F P_{t-1}^+ F^\\top + Q$. Measurement noise enters $y_t = H x_t + v_t$ with covariance $R$; it increases innovation covariance $S_t = H P_t^- H^\\top + R$ and generally reduces the Kalman gain. Larger $Q$ makes the model less trusted; larger $R$ makes measurements less trusted.',
  },
  639: {
    a: 'The innovation is $\\nu_t = y_t - H\\hat{x}_t^-$, the difference between the actual measurement and its prediction from past data. Its covariance is $S_t = H P_t^- H^\\top + R$. The predicted component $H\\hat{x}_t^-$ is already explained by previous observations and the state model, so $\\nu_t$ is the new measurement information available at time $t$. In a correctly specified linear-Gaussian filter, the innovation sequence is zero mean and temporally uncorrelated.',
  },
  643: {
    a: 'When $y_t$ is missing, perform only prediction: $\\hat{x}_t^- = F\\hat{x}_{t-1}^+$, $P_t^- = F P_{t-1}^+ F^\\top + Q$. Set the current estimate to the prediction, $\\hat{x}_t^+ = \\hat{x}_t^-$, $P_t^+ = P_t^-$, and skip innovation and measurement update. Repeated missing steps usually enlarge uncertainty because process noise accumulates. When observations resume, the larger $P^-$ generally gives the new measurement greater corrective influence.',
  },
  644: {
    a: 'After prediction, process sensor $i$ using $\\nu_i = y_i - H_i\\hat{x}$, $S_i = H_i P H_i^\\top + R_i$, $K_i = P H_i^\\top S_i^{-1}$, then update $\\hat{x}$ and $P$ before processing the next sensor. If measurement noises are mutually independent, this sequence multiplies the same independent Gaussian likelihood factors as a single stacked update. Exact arithmetic therefore gives the same posterior regardless of order, although numerical roundoff can create small differences.',
  },
  650: {
    a: 'Use innovations $\\nu_t = y_t - H\\hat{x}_t^-$ and their predicted covariance $S_t$. Over a moving window, compare empirical innovation means and covariances with the values predicted by the filter. Excess measurement residual variance can motivate an update of $R$; persistent model-prediction discrepancies, after accounting for measurement noise, can motivate an update of $Q$. Updates should be regularized, constrained to positive semidefinite matrices, and made slowly enough to avoid interpreting short random fluctuations as permanent covariance changes.',
  },
  652: {
    a: 'Under linear dynamics and Gaussian noises, the predicted state is Gaussian: $x_t \\mid y_{1:t-1} \\sim \\mathcal{N}(\\hat{x}_t^-, P_t^-)$. The measurement likelihood is also Gaussian. Multiplying these two Gaussian information sources and normalizing yields a Gaussian posterior with mean $\\hat{x}_t^+ = \\hat{x}_t^- + K_t(y_t - H\\hat{x}_t^-)$ and covariance $P_t^+$. Thus every Kalman update is Bayes’ rule specialized to Gaussian distributions, and prediction propagates that posterior through a linear Gaussian transition.',
  },
  715: {
    a: '**(a)**\n\n$$p_{\\text{mix}}(x^n) = \\int p_\\theta(x^n)\\pi(\\theta)\\,d\\theta, \\qquad p_{\\text{NML}}(x^n) = \\frac{p_{\\hat{\\theta}(x^n)}(x^n)}{\\sum_{y^n} p_{\\hat{\\theta}(y^n)}(y^n)}.$$\n\n**(b)** The prior weights parameter values in the mixture. NML normalizes best-fit likelihoods over all datasets and minimizes worst-case regret relative to hindsight ML.\n\n**(c)** With small $n$, the prior is not overwhelmed by data and the finite-sample NML complexity need not match asymptotic approximations, so lengths can differ.\n\n**(d)** NML may have an infinite or intractable normalizer; Bayesian coding depends on a prior that can be subjective or poorly matched.',
  },
  735: {
    a: '**(a)** With a correct linear-Gaussian model, $\\nu_t = y_t - H\\hat{x}_t^-$ is zero mean, has covariance $S_t$, and is uncorrelated over time.\n\n**(b)** An isolated large residual followed by normal behavior suggests an outlier. A persistent innovation mean in one sensor direction suggests bias. Serial correlation or state-dependent residual structure across measurements suggests process or observation-model mismatch. These are diagnostic patterns, not perfectly unique causes.',
  },
  788: {
    a: 'Kraft’s inequality $\\sum_i 2^{-\\ell_i} \\le 1$ is the feasibility condition for codeword lengths of a prefix code, and the corresponding condition characterizes uniquely decodable length sets. It turns code design into an optimization over lengths rather than tree drawings. Combining it with probability weights shows that no lossless uniquely decodable code can have average length below entropy, while Shannon lengths $\\lceil -\\log p_i \\rceil$ satisfy the inequality and achieve less than one bit overhead. Thus Kraft connects combinatorial code structure, achievable average length, and the entropy bound.',
  },
  857: {
    a: 'In a binary prefix tree, a leaf at depth $\\ell_i$ occupies a fraction $2^{-\\ell_i}$ of all sufficiently deep binary paths. Prefix-free leaves have disjoint descendant sets, so their fractions must satisfy $\\sum_i 2^{-\\ell_i} \\le 1$. Conversely, any integer length set satisfying this inequality can be assigned prefix codewords. The geometric nonoverlap condition on a tree is therefore exactly represented by one algebraic inequality, enabling average-length optimization without enumerating every tree.',
  },
  863: {
    a: 'NML competes with an oracle that, after seeing a dataset $y$, chooses its best in-class parameter $\\hat{\\theta}(y)$. To measure regret against that oracle uniformly, each possible dataset must first receive its own maximized likelihood $p_{\\hat{\\theta}(y)}(y)$. These values are then normalized:\n\n$$p_{\\text{NML}}(x) = \\frac{p_{\\hat{\\theta}(x)}(x)}{\\sum_y p_{\\hat{\\theta}(y)}(y)}.$$\n\nUsing one common fitted parameter would compare with a different reference and would not yield the minimax-regret construction.',
  },
  866: {
    a: 'Sampling multiplies a continuous signal by an impulse train. Multiplication in time becomes convolution with an impulse train in frequency:\n\n$$X_s(\\omega) = \\frac{1}{T_s}\\sum_k X(\\omega - k\\omega_s).$$\n\nThus copies of the original spectrum repeat every $\\omega_s$. If the sampling frequency is too small, adjacent copies overlap. The overlapped components add at the same discrete-time frequency, so different analog frequencies become indistinguishable; this is aliasing.',
  },
  630: {
    a: 'For an LTI filter,\n\n$$Y(\\omega) = H(\\omega)X(\\omega) = |H(\\omega)|\\,|X(\\omega)|e^{j(\\angle H(\\omega) + \\angle X(\\omega))}.$$\n\nThe magnitude response attenuates or amplifies each frequency component. The phase response delays components by frequency-dependent amounts and therefore controls their relative timing. Constant group delay, corresponding to approximately linear phase over the signal band, preserves waveform shape apart from delay and magnitude scaling; nonlinear phase can distort transients even when the magnitude response is satisfactory.',
  },
  711: {
    a: '**(a)**\n\n$$X \\xrightarrow{\\text{representation}} Z \\xrightarrow{\\text{quantization}} Z_q \\xrightarrow{\\text{channel}} \\tilde{Z}_q \\xrightarrow{\\text{task model}} \\hat{Y}.$$\n\nLoss can occur in $X \\to Z$, $Z \\to Z_q$, and $Z_q \\to \\tilde{Z}_q$.\n\n**(b)** Data processing yields $I(X; \\tilde{Z}_q) \\le I(X; Z_q) \\le I(X; Z)$, and analogous inequalities hold for task variable $Y$. Later decoding cannot create lost source dependence.\n\n**(c)** Evaluate accuracy successively with uncompressed $X$, clean $Z$, clean quantized $Z_q$, and channel-corrupted $\\tilde{Z}_q$. The incremental drops isolate representation, quantization, and channel contributions.',
  },
  725: {
    a: '**(a)** Multiplication by $e^{j\\omega_c t}$ gives $x(t)e^{j\\omega_c t} \\leftrightarrow X(\\omega - \\omega_c)$, so modulation moves the baseband to the carrier region. Multiplying by the conjugate carrier shifts it back, and low-pass filtering selects baseband.\n\n**(b)** Since $\\cos(\\omega_c t) = (e^{j\\omega_c t} + e^{-j\\omega_c t})/2$,\n\n$$x(t)\\cos(\\omega_c t) \\leftrightarrow \\frac{1}{2}\\bigl[X(\\omega - \\omega_c) + X(\\omega + \\omega_c)\\bigr].$$\n\n**(c)** If the receiver carrier differs by $\\Delta\\omega$, demodulation leaves a factor $e^{j\\Delta\\omega t}$: the recovered complex baseband rotates in phase and can mix quadrature components or distort symbol decisions.',
  },
  985: {
    a: 'A universal code need not assume that one candidate model generated the data exactly. It competes with the best in-class fitted distribution and aims for small regret: $L_{\\text{univ}}(x) - [-\\log p_{\\hat{\\theta}(x)}(x)]$. If this overhead is sublinear, the per-symbol cost approaches that of the best available approximation even under misspecification. Universal coding is therefore useful for unknown parameters, model comparison, and robust compression. It promises competitiveness within a class, not discovery of a true distribution outside it.',
  },
  993: {
    a: 'The innovation is $y_t - H\\hat{x}_t^-$, the error in predicting the current measurement from past information. It drives the Kalman correction and is orthogonal to prior measurement information under the standard model. Its covariance determines the expected new evidence and the gain; posterior covariance reduction quantifies expected information gain in Gaussian settings. The sequence is also diagnostic: nonzero mean, excess variance, or temporal correlation indicates sensor bias, noise mismatch, or incorrect dynamics. Innovation therefore connects updating and model criticism.',
  },
  276: {
    q: 'Explain why choosing Shannon lengths $\\ell_i = \\lceil -\\log_D p_i \\rceil$ guarantees $H_D(X) \\le L < H_D(X) + 1$.',
    a: 'Because $\\ell_i = \\lceil -\\log_D p_i \\rceil$, we have $D^{-\\ell_i} \\le p_i$, so the Kraft sum is at most one and a prefix code exists. Also $-\\log_D p_i \\le \\ell_i < -\\log_D p_i + 1$. Multiplying by $p_i$ and summing gives $H_D(X) \\le L < H_D(X) + 1$.',
  },
  318: {
    q: 'Derive the differentiation property $\\frac{d}{dt}x(t) \\leftrightarrow i 2\\pi f X(f)$ and explain why differentiation emphasizes high frequencies.',
    a: 'Assuming the boundary term vanishes, integration by parts gives\n\n$$\\mathcal{F}\\{x\'(t)\\} = \\Bigl[x(t)e^{-i 2\\pi f t}\\Bigr]_{-\\infty}^{\\infty} + i 2\\pi f X(f) = i 2\\pi f X(f).$$\n\nThe magnitude is multiplied by $2\\pi |f|$, so high-frequency components are amplified relative to low-frequency components. Differentiation is therefore sensitive to rapid changes and noise.',
  },
  1012: {
    q: 'Direct computation of $I(X; T)$ and $I(T; Y)$ is usually intractable for a neural encoder. Suppose $p_\\theta(t \\mid x)$ is the encoder, $q_\\phi(y \\mid t)$ is a variational decoder, and $r(t)$ is a chosen prior.\n\n**(a)** Derive a variational lower bound for $I(T; Y)$ using $q_\\phi(y \\mid t)$.\n\n**(b)** Show why $\\mathbb{E}_{p(x)} D_{\\mathrm{KL}}(p_\\theta(t \\mid x) \\parallel r(t))$ is an upper bound on $I(X; T)$.\n\n**(c)** Identify the two sources of looseness introduced by the variational decoder and the prior.',
    a: '**(a)** Since $D_{\\mathrm{KL}}(p(y \\mid t) \\parallel q_\\phi(y \\mid t)) \\ge 0$,\n\n$$I(T; Y) = H(Y) + \\mathbb{E}\\log p(Y \\mid T) \\ge H(Y) + \\mathbb{E}\\log q_\\phi(Y \\mid T).$$\n\n**(b)**\n\n$$\\mathbb{E}_x D_{\\mathrm{KL}}(p_\\theta(t \\mid x) \\parallel r(t)) = I(X; T) + D_{\\mathrm{KL}}(p_\\theta(t) \\parallel r(t)) \\ge I(X; T).$$\n\n**(c)** The relevance bound is loose when $q_\\phi(y \\mid t)$ poorly approximates the true decoder. The rate bound is loose when the aggregated posterior $p_\\theta(t)$ differs from the chosen prior $r(t)$.',
  },
  1013: {
    q: 'A variational information bottleneck classifier minimizes\n\n$$\\mathbb{E}[-\\log q_\\phi(Y \\mid T)] + \\beta\\,\\mathbb{E}_{p(x)} D_{\\mathrm{KL}}(p_\\theta(T \\mid X) \\parallel r(T)).$$\n\n**(a)** Relate each term to prediction and compression in the original information bottleneck objective.\n\n**(b)** Explain how an excessively large $\\beta$ can cause posterior collapse or loss of task information.\n\n**(c)** Propose at least two diagnostics that would distinguish useful compression from representational collapse.',
    a: '**(a)** The negative log-likelihood is a variational prediction loss and minimizes an upper bound on $H(Y \\mid T)$. The KL term upper-bounds $I(X; T)$ and penalizes input-specific latent information.\n\n**(b)** If $\\beta$ is too large, the encoder minimizes KL by setting $p_\\theta(t \\mid x) \\approx r(t)$ for every $x$. Then $T$ is nearly independent of $X$, so prediction approaches the class-prior baseline.\n\n**(c)** Useful diagnostics include held-out accuracy or $I(T; Y)$, per-dimension KL activity, separation of class-conditional latent distributions, and sensitivity of predictions to replacing $T$ by a prior sample. Collapse gives low KL together with lost prediction performance.',
  },
};

const HYPHEN_FIXES = [
  [/\bcomplexexponential\b/g, 'complex-exponential'],
  [/\bhighdimensional\b/g, 'high-dimensional'],
  [/\bhigh-?dimensional\b/g, 'high-dimensional'],
  [/\blowdimensional\b/g, 'low-dimensional'],
  [/\bfinitelength\b/g, 'finite-length'],
  [/\bfixedlength\b/g, 'fixed-length'],
  [/\bfrequencydependent\b/g, 'frequency-dependent'],
  [/\bhighfrequency\b/g, 'high-frequency'],
  [/\blowfrequency\b/g, 'low-frequency'],
  [/\blowvariance\b/g, 'low-variance'],
  [/\bhighvariance\b/g, 'high-variance'],
  [/\bmodelselection\b/g, 'model-selection'],
  [/\bnearoptimal\b/g, 'near-optimal'],
  [/\bpathconsistency\b/g, 'path-consistency'],
  [/\btesttime\b/g, 'test-time'],
  [/\bthreedimensional\b/g, 'three-dimensional'],
  [/\btimedependent\b/g, 'time-dependent'],
  [/\btimedomain\b/g, 'time-domain'],
  [/\btimefrequency\b/g, 'time-frequency'],
  [/\btimevarying\b/g, 'time-varying'],
  [/\bdiscretetime\b/g, 'discrete-time'],
  [/\bcontinuoustime\b/g, 'continuous-time'],
  [/\bPrefixfree\b/g, 'Prefix-free'],
  [/\bprefixfree\b/g, 'prefix-free'],
  [/\bbandlimited\b/g, 'band-limited'],
  [/\bsafetycritical\b/g, 'safety-critical'],
  [/\bmeasurementupdate\b/g, 'measurement-update'],
  [/\bfalsepositive\b/g, 'false-positive'],
  [/\btruepositive\b/g, 'true-positive'],
  [/\bhighscoring\b/g, 'high-scoring'],
  [/\bmeansquare\b/g, 'mean-square'],
  [/\bminimum-?meansquare\b/g, 'minimum mean-square'],
  [/\blowpass\b/g, 'low-pass'],
  [/\bhighpass\b/g, 'high-pass'],
  [/\bbandpass\b/g, 'band-pass'],
  [/\bnonaliased\b/g, 'non-aliased'],
  [/\bnonoptimal\b/g, 'non-optimal'],
  [/\bnoninformation\b/g, 'non-information'],
  [/\bmultistep\b/g, 'multi-step'],
  [/\bstateestimation\b/g, 'state-estimation'],
];

/**
 * Clean general PDF extraction artifacts and restore crisp inline LaTeX math
 * for all remaining questions not in EXACT_OVERRIDES.
 */
function proofreadText(raw, isQuestion) {
  let s = raw.trim();
  if (isQuestion) {
    s = s.replace(/^Question\s+\d+\.\s*/, '');
  }

  // Normalize whitespace & hyphen-dropped words
  s = s.replace(/\r\n?/g, '\n').replace(/[ \t]+/g, ' ');
  for (const [re, rep] of HYPHEN_FIXES) {
    s = s.replace(re, rep);
  }

  // Clean awkward PDF spaces before punctuation or inside parens
  s = s
    .replace(/\. \. \./g, '…')
    .replace(/· · ·/g, '···')
    .replace(/\s+\)/g, ')')
    .replace(/\(\s+/g, '(')
    .replace(/\s+,/g, ',')
    .replace(/\s+\./g, '.')
    .replace(/\s+;/g, ';')
    .replace(/\s+:/g, ':');

  // Format Background. prefix
  s = s.replace(/^Background\.\s*/, '**Background.** ');

  // Fix stacked numeric fractions inside math/text BEFORE LaTeX wrapping
  // e.g. "P(a) = 1 2, P(b) = 1 4, P(c) = P(d) = 1 8"
  // Careful: only match common fractions where numerator < denominator (or known calc fracs) in numeric contexts
  s = s.replace(
    /(\b(?:P\([^)]+\)|p|q|q1|q2|PX|PY|H|L|LA|LB|¯L|K|K1|K2|R|T|∆f|fN|D\([^)]+\)|I\([^)]+\)|h_b\([^)]+\))\s*=\s*)(\d+)\s+(\d+)(?=[,.;)\s]|$)/g,
    (_, pre, num, den) => `${pre}${num}/${den}`,
  );
  // Distribution tuples like "distributions PX = 1 2, 1 2 , PY = 3 4, 1 4" or "probabilities 1 2, 1 4, 1 4"
  s = s.replace(
    /([=,−+\-·(]\s*)(1|2|3|4|5|7|9|11|13|15|17|19|26|31|45|110|155)\s+(2|3|4|5|6|7|8|9|10|12|14|16|18|19|27|32|47)\b/g,
    (match, pre, num, den) => {
      // Avoid touching "n = 100" or year/quantity expressions like "1 2" only when clearly fractional
      return `${pre}${num}/${den}`;
    },
  );
  // Also "log2 3 4" / "log2 1 4" / "log2 5 8" / "log2 1 8" / "log2 1 2"
  s = s.replace(
    /(log2|log_2|log)\s+(1|3|5|7)\s+(2|4|8|16)\b/g,
    (_, fn, num, den) => `${fn}(${num}/${den})`,
  );
  // "1 2(1) + 1 4(2) + 2 · 1 8(3)" -> "1/2(1) + 1/4(2) + 2·1/8(3)"
  s = s.replace(
    /(^|[\s=+\-−·(])(1|3|5|7)\s+(2|3|4|6|8|9|14|16|19)(\()/g,
    (_, pre, num, den, lp) => `${pre}${num}/${den}${lp}`,
  );

  // Clean stray minus/approx/inequality spacing: "−H" -> " - H", "≈0.286" -> "≈ 0.286"
  // Protect sub-parts (a), (b), (c), (d) by inserting clean line breaks when (a) and (b) both exist
  if (/\(a\)\s/.test(s) && /\(b\)\s/.test(s)) {
    s = s.replace(/(?:^|\s)\(([a-e])\)\s+/g, (m, letter, offset) => {
      return offset === 0 ? `**(${letter})** ` : `\n\n**(${letter})** `;
    });
  }

  // Convert math expressions cleanly to inline LaTeX $...$
  s = formatInlineMath(s);

  return s.trim();
}

/**
 * Carefully convert math fragments in English prose into clean KaTeX inline $...$
 * without breaking prose words or creating nested $$.
 */
function formatInlineMath(text) {
  let out = text;

  const slots = [];
  const unwrapSlots = (s) =>
    s.replace(/\uE000(\d+)\uE001/g, (_, idx) => {
      const val = slots[Number(idx)];
      return val.startsWith('$') && val.endsWith('$') ? val.slice(1, -1) : val;
    });

  const hold = (latex) => {
    // Unwrap any nested placeholders before cleaning so we NEVER get nested $ or leaked PUA chars
    let cleaned = unwrapSlots(latex);
    // Repeat once in case of 2-level nesting
    if (cleaned.includes('\uE000')) cleaned = unwrapSlots(cleaned);

    cleaned = cleaned
      .replace(/−/g, '-')
      .replace(/×/g, '\\times ')
      .replace(/·/g, '\\cdot ')
      .replace(/≤/g, '\\le ')
      .replace(/≥/g, '\\ge ')
      .replace(/≠/g, '\\neq ')
      .replace(/≈/g, '\\approx ')
      .replace(/∼/g, '\\sim ')
      .replace(/←→/g, '\\leftrightarrow ')
      .replace(/⇐⇒/g, '\\Leftrightarrow ')
      .replace(/→/g, '\\to ')
      .replace(/←/g, '\\leftarrow ')
      .replace(/↔/g, '\\leftrightarrow ')
      .replace(/⇒/g, '\\Rightarrow ')
      .replace(/⇐/g, '\\Leftarrow ')
      .replace(/∥/g, '\\parallel ')
      .replace(/\|\|/g, '\\parallel ')
      .replace(/⊥/g, '\\perp ')
      .replace(/∈/g, '\\in ')
      .replace(/∞/g, '\\infty ')
      .replace(/±/g, '\\pm ')
      .replace(/⊕/g, '\\oplus ')
      .replace(/∝/g, '\\propto ')
      .replace(/⪯/g, '\\preceq ')
      .replace(/≲/g, '\\lesssim ')
      .replace(/∠/g, '\\angle ')
      .replace(/⌈/g, '\\lceil ')
      .replace(/⌉/g, '\\rceil ')
      .replace(/∗/g, '*')
      .replace(/′/g, "'")
      .replace(/⊤/g, '^\\top ')
      .replace(/α/g, '\\alpha ')
      .replace(/β/g, '\\beta ')
      .replace(/γ/g, '\\gamma ')
      .replace(/δ/g, '\\delta ')
      .replace(/ϵ/g, '\\epsilon ')
      .replace(/ε/g, '\\varepsilon ')
      .replace(/η/g, '\\eta ')
      .replace(/θ/g, '\\theta ')
      .replace(/ϑ/g, '\\vartheta ')
      .replace(/λ/g, '\\lambda ')
      .replace(/µ/g, '\\mu ')
      .replace(/μ/g, '\\mu ')
      .replace(/ν/g, '\\nu ')
      .replace(/π/g, '\\pi ')
      .replace(/ρ/g, '\\rho ')
      .replace(/σ/g, '\\sigma ')
      .replace(/τ/g, '\\tau ')
      .replace(/ϕ/g, '\\phi ')
      .replace(/φ/g, '\\varphi ')
      .replace(/ω/g, '\\omega ')
      .replace(/∆/g, '\\Delta ')
      .replace(/Δ/g, '\\Delta ')
      .replace(/Θ/g, '\\Theta ')
      .replace(/Φ/g, '\\Phi ')
      .replace(/Ψ/g, '\\Psi ')
      .replace(/Ω/g, '\\Omega ')
      .replace(/√\s*([a-zA-Z0-9.]+)/g, '\\sqrt{$1}')
      .replace(/···/g, '\\cdots ')
      .replace(/…/g, '\\dots ')
      // Ensure space ONLY when a TeX command is glued to an UPPERCASE variable (e.g. \leH -> \le H, \LeftarrowY -> \Leftarrow Y),
      // so lowercase commands like \leftrightarrow or \infty are NEVER split!
      .replace(
        /\\(le|ge|neq|approx|sim|to|leftarrow|leftrightarrow|Rightarrow|Leftarrow|Leftrightarrow|parallel|perp|in|oplus|cdot|times|pm|alpha|beta|gamma|delta|epsilon|varepsilon|eta|theta|vartheta|lambda|mu|nu|pi|rho|sigma|tau|phi|varphi|omega|Delta|Theta|Phi|Psi|Omega|log|ln|min|max|sin|cos|exp|lceil|rceil|infty|propto|preceq|lesssim|angle)([A-Z])/g,
        '\\$1 $2',
      )
      .replace(/\s+/g, ' ')
      .trim();

    const idx = slots.length;
    slots.push(`$${cleaned}$`);
    return `\uE000${idx}\uE001`;
  };

  // Helper to prettify TeX syntax inside an already-identified math fragment
  const texifyMath = (expr) => {
    let e = unwrapSlots(expr);
    // Escape bare set braces { ... } that are NOT TeX command arguments (like {0, 1, e}, {P_θ : θ ∈ Θ}, min{log |X|, log |Y|})
    // Run BEFORE introducing TeX braces like \hat{...} or _{...}
    e = e.replace(/\{([^{}]+)\}/g, '\\{$1\\}');

    // Fix hat/bar/tilde accents that precede a letter: ˆW -> \hat{W}, ¯H -> \bar{H}, ˜Y -> \tilde{Y}
    e = e.replace(/ˆ\s*([A-Za-z]|\\theta|\\mu|\\sigma|\\beta|\\alpha)/g, '\\hat{$1}');
    e = e.replace(/¯\s*([A-Za-z])/g, '\\bar{$1}');
    e = e.replace(/˜\s*([A-Za-z])/g, '\\tilde{$1}');
    // Combining not
    e = e.replace(/=\u0338|\u0338=/g, '\\neq ');
    e = e.replace(/⊥\u0338|\u0338⊥/g, '\\not\\perp ');
    // Standard operators
    e = e.replace(/\blog2\b/g, '\\log_2');
    e = e.replace(/\blogD\b/g, '\\log_D');
    e = e.replace(/(?<!\\)\b(log|ln|min|max|sin|cos|exp)\b/g, '\\$1');
    e = e.replace(/\bhb\(/g, 'h_b(');
    e = e.replace(/\bH_?D\(/g, 'H_D(');
    e = e.replace(/\bD_?KL\b/g, 'D_{\\mathrm{KL}}');
    e = e.replace(/\bDKL\b/g, 'D_{\\mathrm{KL}}');
    e = e.replace(/\bE\[/g, '\\mathbb{E}[');
    e = e.replace(/\bEp\[/g, '\\mathbb{E}_p[');
    e = e.replace(/\bEp\(x\)/g, '\\mathbb{E}_{p(x)}');
    e = e.replace(/\bN\(([^()]+,\s*[^()]+)\)/g, '\\mathcal{N}($1)');
    // Exponents like 2−nH(X), 2nH(X), 2−nI(X;Y), 2nR, 2−li, D−li, 10−5, e−j2πft, ejω0n, σ2, N2
    e = e.replace(/\b2[−-]n(\[[^\]]+\]|\([^)]+\)|[A-Za-z](?:\([^)]+\))?)/g, '2^{-n$1}');
    e = e.replace(/\b2n(\[[^\]]+\]|\([^)]+\)|[A-Za-z](?:\([^)]+\))?)/g, '2^{n$1}');
    e = e.replace(/\b2[−-](\d+|l_?i|\\ell_?i|k|n|m)\b/g, '2^{-$1}');
    e = e.replace(/\b([D3])[−-](\d+|l_?i|\\ell_?i)\b/g, '$1^{-$2}');
    e = e.replace(/\b10[−-](\d+)\b/g, '10^{-$1}');
    e = e.replace(/\b2b\b/g, '2^b');
    e = e.replace(/\b([A-Za-z]|σ|\\sigma)2\b/g, (m, base) => {
      if (/^(?:N|σ|\\sigma|Φ|\\Phi)$/.test(base)) return `${base}^2`;
      return `${base}_2`;
    });
    // Only match complex exponentials like e^{-j2πft}, e^{jωn}, e^{iθ} — NEVER English words like "either" or "eigen"
    e = e.replace(/\be[−-](j|i)([0-9ππωθφ(][^,\s;)]*)/g, 'e^{-$1$2}');
    e = e.replace(/\be(j|i)([0-9ππωθφ(][^,\s;)]*)/g, 'e^{$1$2}');
    e = e.replace(/\be[−-](\\[a-z]+|[0-9]+|[xyzkt])\b/g, 'e^{-$1}');
    // Common subscripts
    e = e.replace(/\bpXY\b/g, 'p_{XY}');
    e = e.replace(/\bpXpY\b/g, 'p_X p_Y');
    e = e.replace(/\bpθ\b/g, 'p_\\theta');
    e = e.replace(/\bPθ\b/g, 'P_\\theta');
    e = e.replace(/\bqϕ\b/g, 'q_\\phi');
    e = e.replace(/\bPe\b/g, 'P_e');
    e = e.replace(/\bfs\b/g, 'f_s');
    e = e.replace(/\bTs\b/g, 'T_s');
    e = e.replace(/\bf0\b/g, 'f_0');
    e = e.replace(/\bfN\b/g, 'f_N');
    e = e.replace(/\bt0\b/g, 't_0');
    e = e.replace(/\bω0\b/g, '\\omega_0');
    e = e.replace(/\bωs\b/g, '\\omega_s');
    e = e.replace(/\bωk\b/g, '\\omega_k');
    e = e.replace(/\bXn\b/g, 'X^n');
    e = e.replace(/\bY\s*n\b/g, 'Y^n');
    e = e.replace(/\bxn\b/g, 'x^n');
    e = e.replace(/\byn\b/g, 'y^n');
    e = e.replace(/\bP\s*−(?=\s*[=,+)\s]|$)/g, 'P^-');
    e = e.replace(/\bP\s*\+(?=\s*[=,+)\s]|$)/g, 'P^+');
    e = e.replace(/\b([xXyYzZpPqQkKhHrRmMtTlLfFcCwWuUvV])([0-9]|k−1|k\|k−1|k\|k|i−1|t−1|[ijkntm])\b/g, (m, v, sub) => {
      if (/^(?:in|is|it|if|to|of|on|or|at|as|an|up|us|no|pi|hi|ok|pm|ms|Hz|kHz|GB|MB|ln|mi|fi|xi)$/i.test(m)) return m;
      if (sub.length > 1) return `${v}_{${sub.replace(/−/g, '-')}}`;
      return `${v}_${sub}`;
    });
    // Handle vertical bars: distinguish |X| (cardinality/abs) from conditional bar ` | ` inside parens/brackets
    e = e.replace(/(\s)\|\s+/g, ' \\mid ');
    // Conditional bar inside H(Y|X), p(y|x), I(X;Y|Z) when there is no spaces around |
    e = e.replace(/([A-Za-z0-9'_])\|([A-Za-z0-9'\\ˆ¯˜])/g, '$1 \\mid $2');
    e = e.replace(/\\mid\s*\\mid/g, '\\parallel');
    return e;
  };

  // 1) Ceiling / floor expressions FIRST so inner q(x) isn't split into nested slots
  out = out.replace(/⌈[^⌉]+⌉/g, (m) => hold(texifyMath(m)));

  // 2) Markov chains & arrow relations: e.g., "W →Xn →Y n →ˆW", "X1 →X2 →· · · →Xn"
  out = out.replace(
    /(?:ˆ|¯|˜)?[A-Za-z][A-Za-z0-9_]*\s*(?:→|←|↔|⇒)\s*(?:(?:ˆ|¯|˜)?[A-Za-z0-9_·…]+\s*(?:→|←|↔|⇒)\s*)*(?:ˆ|¯|˜)?[A-Za-z0-9_]+/g,
    (m) => hold(texifyMath(m)),
  );

  // 3) Full equations / inequalities with functions, balanced parens/brackets/braces, & operators
  const MATH_ATOM = '(?:\\([^()]{1,64}\\)|\\[[^\\[\\]]{1,40}\\]|\\{[^{}]{1,64}\\}|\\|[A-Za-z0-9_\\s()+−\\-]{1,20}\\||[A-Za-z0-9_.,;:|^+−\\-/*∥⊥≈≤≥≠∼∈∞±×·′∗ˆ¯˜⌈⌉⊤α-ωΑ-Ω∆ΦΨΩΘ\\uE000\\uE001]+)';
  const MATH_TERM = `(?:${MATH_ATOM}+)`;
  const MATH_LHS = '(?:[−+-]?\\s*)?(?:(?:ˆ|¯|˜)?(?:[A-Za-z]|[α-ωΑ-Ω∆ΦΨΩΘ])(?:[A-Za-z0-9_′∗^−+-]{0,6})?(?:\\([^()]{1,48}\\)|\\[[^\\[\\]]{1,24}\\])?)';
  const MATH_OP = '(?:=|≤|≥|≈|≠|∼|∈|⊥|∝|⪯|≲|<|>)';

  const SAFE_CONT = `(?:${MATH_TERM}(?:\\s*[+−\\-=≤≥≈≠×·/|∥⊥→⊕]\\s*${MATH_TERM}|\\s+(?:\\|[A-Za-z0-9]+\\||[A-Za-z](?:\\([^()]{1,36}\\)|\\[[^\\[\\]]{1,20}\\])|[α-ωΑ-Ω∆ΦΨΩΘ]|\\d+(?:\\.\\d+)?))*)`;

  const eqRegex = new RegExp(
    `(?<![A-Za-z\\uE000])(${MATH_LHS}\\s*${MATH_OP}\\s*${SAFE_CONT})`,
    'g',
  );
  out = out.replace(eqRegex, (full) => {
    let trimmed = full;
    let suffix = '';
    const trailPunct = trimmed.match(/([.,;:!?]+)$/);
    if (trailPunct) {
      suffix = trailPunct[1];
      trimmed = trimmed.slice(0, -suffix.length);
    }
    const trailWords = trimmed.match(/(\s+(?:bits?(?:\/[a-z]+)?|trits?|bytes?|samples?|Hz|kHz|MHz|ms|s|GB|MB|and|or|is|are|for|where|with|when|while|so|if|then|which|that|to|in|by|of|as|at|on|from|since|because|gives|implies|yields|requires|shows|means|whenever|unless|holds|equals|guarantees|improves|reduces|increases|decreases|depends|approaches|converges|satisfies)\b[\s\S]*)$/i);
    if (trailWords) {
      suffix = trailWords[1] + suffix;
      trimmed = trimmed.slice(0, -trailWords[1].length);
    }
    // Balance parens/brackets/braces at the end
    const pairs = [
      ['(', ')'],
      ['[', ']'],
      ['{', '}'],
    ];
    for (const [op, cl] of pairs) {
      const oc = (trimmed.split(op).length - 1);
      const cc = (trimmed.split(cl).length - 1);
      if (cc > oc) {
        for (let i = 0; i < cc - oc; i++) {
          if (trimmed.endsWith(cl)) {
            trimmed = trimmed.slice(0, -1);
            suffix = cl + suffix;
          }
        }
      }
      if ((trimmed.split(op).length - 1) !== (trimmed.split(cl).length - 1)) {
        return full;
      }
    }
    const lhs = trimmed.split(/[=≤≥≈≠∼∈⊥∝⪯≲<>]/)[0].trim();
    if (/^[a-z]{3,}$/.test(lhs) && !/^(?:log|sin|cos|exp|min|max|arg|det|var|cov|mse|snr|ber|map|mle|mdl|nml|uct|ucb|dft|fft)$/i.test(lhs)) {
      return full;
    }
    if (trimmed.length < 3) return full;
    return hold(texifyMath(trimmed)) + suffix;
  });

  // 4) Standalone named information/signal/probability expressions without '=':
  out = out.replace(
    /(?<![A-Za-z\uE000])((?:[−+-])?(?:H|I|D|h|p|q|P|Q|X|Y|Z|x|y|z|f|g|r|u|c|E|L|J|R|C|W|V|S|K|T|U|O|hb|log2|log_2|log|ln|DKL|E\[|Pr|δ|Φ|σ|λ|ω)\s*(?:\([^()]{1,42}\)|\[[^\[\]]{1,24}\]))/g,
    (m) => {
      if (/\b(?:the|and|for|with|that|this|from|have|will|been|into|only|also|each|both|more|most|some|such|when|then|than|here|case|time|data|code|rate|cost|loss|node|tree|step|part|form|base|true|mean|zero|real|good|best|high|low|long|fast|slow|full|half|same|next|last|new|old|one|two|use|used|uses)\b/i.test(m)) {
        return m;
      }
      return hold(texifyMath(m));
    },
  );

  // 5) Standalone exponential / power tokens (guarded against English hyphenated words like "2-second", "2-point", "D-branch", "D-adic")
  out = out.replace(
    /(?<![A-Za-z0-9\uE000])(?:N\s*log2\s*N|2[−-]n[A-Za-z(\[][^\s,.;)]*|2n[A-Za-z(\[][^\s,.;)]*|2[−-](?:\d+|l_?i|ℓ_?i|[kmn])(?![a-z])|D[−-](?:\d+|l_?i|ℓ_?i)(?![a-z])|10[−-]\d+|e[−-]?[ij][0-9ππωθφ(][0-9ππωa-zA-Z()/+−-]*|σ2|N2)(?![A-Za-z0-9])/g,
    (m) => hold(texifyMath(m)),
  );

  // 6) Standalone hatched/barred/tilded variables: ˆW, ˆx, ¯L, ¯H, ¯P, ˜Y
  out = out.replace(
    /(?<![A-Za-z\uE000])(?:ˆ|¯|˜)\s*[A-Za-zθμσβα](?:_[A-Za-z0-9|+-]+|[0-9]+|[A-Z]{2,4})?/g,
    (m) => hold(texifyMath(m)),
  );

  // 7) Standalone Greek / math symbols that remained outside $...$
  out = out.replace(
    /(?<![A-Za-z\uE000])([αβγδεϵζηθϑλµμνπρστϕφω∆ΔΘΦΨΩ](?:[0-9]|_[a-z0-9]+)?|∞|±\d+)/g,
    (m) => hold(texifyMath(m)),
  );

  // 8) Clean standalone unicode minus before numbers outside math (e.g., "−0.5" -> "$-0.5$")
  out = out.replace(/(?<![\uE000\w])−(\d+(?:\.\d+)?(?:\/\d+)?)/g, (_, num) => hold(`-${num}`));

  // 9) Clean standalone subscripted & log2 identifiers commonly left bare
  out = out.replace(
    /(?<![A-Za-z0-9\uE000])([−-]?log2\s*(?:[a-zA-Z0-9_|]+)|[−-]?log_2\s*(?:[a-zA-Z0-9_|]+)|P_?e|f_?s|T_?s|f_?N|X_?n|Y_?n|X_?[123]|Y_?[123]|T_?[123]|M_?[123]|P\s*[−+]|p_?XY|p_?X\s*p_?Y)(?![A-Za-z0-9])/g,
    (m) => hold(texifyMath(m)),
  );

  // Restore placeholders (repeat in case any remain)
  out = out.replace(/\uE000(\d+)\uE001/g, (_, idx) => slots[Number(idx)]);
  out = out.replace(/\uE000(\d+)\uE001/g, (_, idx) => slots[Number(idx)]);

  // Clean any leftover unicode minus inside prose (e.g. between numbers/ranges)
  out = out.replace(/(\d)\s*−\s*(\d)/g, '$1 - $2');
  // Clean remaining bare unicode math symbols outside $...$
  out = wrapRemainingUnicodeMathOutsideDollars(out);

  // CRITICAL: Never let two inline $...$ touch directly ($$), which would trigger display-math parsing!
  while (/([^$\n])\$\$([^$\n])/.test(out)) {
    out = out.replace(/([^$\n])\$\$([^$\n])/g, '$1 $2');
  }
  // Ensure space ONLY when a TeX command is glued to an UPPERCASE variable
  out = out.replace(
    /\\(le|ge|neq|approx|sim|to|leftarrow|leftrightarrow|Rightarrow|Leftarrow|Leftrightarrow|parallel|perp|in|oplus|cdot|times|pm|alpha|beta|gamma|delta|epsilon|varepsilon|eta|theta|vartheta|lambda|mu|nu|pi|rho|sigma|tau|phi|varphi|omega|Delta|Theta|Phi|Psi|Omega|log|ln|min|max|sin|cos|exp|lceil|rceil|infty|propto|preceq|lesssim|angle)([A-Z])/g,
    '\\$1 $2',
  );
  // Ensure clean space after comma/semicolon before inline math `$`
  out = out.replace(/([,;:])(\$[^$])/g, '$1 $2');

  return out;
}

function wrapRemainingUnicodeMathOutsideDollars(str) {
  // Split by $...$ (respecting $$...$$)
  const parts = str.split(/(\$\$[\s\S]*?\$\$|\$[^$\n]+?\$)/g);
  for (let i = 0; i < parts.length; i += 2) {
    let seg = parts[i];
    if (!seg) continue;
    seg = seg
      .replace(/←→/g, '$\\leftrightarrow$')
      .replace(/⇐⇒/g, '$\\Leftrightarrow$')
      .replace(/≤/g, '$\\le$')
      .replace(/≥/g, '$\\ge$')
      .replace(/≠/g, '$\\neq$')
      .replace(/≈/g, '$\\approx$')
      .replace(/×/g, '$\\times$')
      .replace(/±/g, '$\\pm$')
      .replace(/→/g, '$\\to$')
      .replace(/←/g, '$\\leftarrow$')
      .replace(/↔/g, '$\\leftrightarrow$')
      .replace(/⇒/g, '$\\Rightarrow$')
      .replace(/⇐/g, '$\\Leftarrow$')
      .replace(/∥/g, '$\\parallel$')
      .replace(/⊥/g, '$\\perp$')
      .replace(/∈/g, '$\\in$')
      .replace(/∼/g, '$\\sim$')
      .replace(/⊕/g, '$\\oplus$')
      .replace(/∝/g, '$\\propto$')
      .replace(/⪯/g, '$\\preceq$')
      .replace(/≲/g, '$\\lesssim$')
      .replace(/∠/g, '$\\angle$')
      .replace(/∞/g, '$\\infty$')
      .replace(/·/g, '$\\cdot$')
      .replace(/−/g, '-')
      .replace(/∗/g, '$*$')
      .replace(/′/g, "'")
      .replace(/⊤/g, '$^\\top$')
      .replace(/↑/g, '$\\uparrow$')
      .replace(/↓/g, '$\\downarrow$');
    parts[i] = seg;
  }
  return parts.join('');
}

/**
 * Assign exact structural category from the teacher bank's progression.
 */
function classifyCategory(num, rawQ) {
  if (num >= 1005) return 'frontier';
  if ((num >= 698 && num <= 772) || (num >= 952 && num <= 973) || /^Question\s+\d+\.\s*Background\./i.test(rawQ)) {
    return 'case';
  }
  if ((num >= 773 && num <= 857) || (num >= 974 && num <= 1004)) return 'essay';
  if ((num >= 578 && num <= 697) || (num >= 930 && num <= 951)) return 'design';
  if ((num >= 379 && num <= 577) || (num >= 882 && num <= 929)) return 'calculation';
  if (num >= 199 && num <= 378) return 'derivation';
  return 'concept';
}

/**
 * Assign course chapter code (U01-U10, BIO, CROSS) using high-precision domain scoring.
 */
function classifyChapter(num, prompt, answer) {
  const txt = `${prompt}\n${answer}`.toLowerCase();

  const rules = [
    ['U10', [
      /\bkalman\b/, /\binnovation\b/, /\bstate[- ]space\b/, /\bchapman[–-]kolmogorov\b/,
      /\bprocess[- ]noise\b/, /\bmeasurement[- ]noise\b/, /\bjoseph form\b/,
      /\bconstant[- ]velocity\b/, /\bposterior covariance\b/, /\bpredicted covariance\b/,
      /\bmmse\b/, /\bgauss[–-]markov\b/, /\bblue\b/, /\borthogonality principle\b/,
      /\brecursive bayesian\b/, /\bstate estimation\b/, /\bstate estimator\b/,
    ]],
    ['U09', [
      /\bsampling theorem\b/, /\bnyquist\b/, /\balias(?:ing|ed)?\b/, /\bdtft\b/, /\bdft\b/,
      /\bidft\b/, /\bfft\b/, /\bcooley[–-]tukey\b/, /\bsinc\b/, /\bimpulse train\b/,
      /\bdiscrete[- ]time\b/, /\bfrequency bin\b/, /\bspectral leakage\b/, /\bmulti-?rate\b/,
      /\bdownsampl/, /\bupsampl/, /\bz[- ]transform\b/, /\bradix-2\b/, /\bwindow duration\b/,
    ]],
    ['U08', [
      /\bfourier\b/, /\bconvolution theorem\b/, /\blti\b/, /\bimpulse response\b/,
      /\bfrequency response\b/, /\bspectrum\b/, /\bspectral\b/, /\bparseval\b/,
      /\beuler['’]s\b/, /\bharmonic\b/, /\btime[- ]shift\b/, /\bfrequency[- ]shift\b/,
      /\bmodulation\b/, /\bphase spectrum\b/, /\bmagnitude spectrum\b/, /\bconjugate[- ]symmetry\b/,
      /\bnegative frequency\b/, /\bsinusoid\b/, /\blow[- ]pass\b/, /\bfilter(?:ing)?\b/,
    ]],
    ['U07', [
      /\bmdl\b/, /\bminimum description length\b/, /\bnml\b/, /\bnormalized maximum[- ]likelihood\b/,
      /\buniversal cod/, /\bregret\b/, /\bparametric complexity\b/, /\boccam\b/,
      /\btwo-part\b/, /\brefined mdl\b/, /\bbic\b/, /\bmodel selection\b/, /\bstochastic complexity\b/,
      /\bprequential\b/, /\bjeffreys\b/,
    ]],
    ['U06', [
      /\bfisher\b/, /\bcram[eé]r[–-]rao\b/, /\bmaximum[- ]likelihood\b/, /\bmle\b/,
      /\bmap estimator\b/, /\bposterior mode\b/, /\bbayes['’]?\s+rule\b/, /\bmisspecif/,
      /\bexponential[- ]family\b/, /\blagrange multiplier/, /\bmaximum[- ]entropy\b/,
      /\bgaussian.*maximum[- ]entropy\b/, /\bgeometric distribution.*maximum[- ]entropy\b/,
    ]],
    ['U05', [
      /\binformation bottleneck\b/, /\bvariational information bottleneck\b/, /\bautoencoder\b/,
      /\brate[- ]distortion\b/, /\blossy\b/, /\bquantiz/, /\bneural representation\b/,
      /\bkv[- ]cache\b/, /\bspeculative decoding\b/, /\bdpo\b/, /\bdirect preference\b/,
      /\brag\b/, /\bretrieval[- ]augmented\b/, /\bmixture[- ]of[- ]experts\b/,
      /\btransformer\b/, /\blarge language model\b/, /\blanguage model\b/,
      /\bautoregressive\b/, /\bvision[- ]language[- ]action\b/, /\bworld model\b/,
      /\binference[- ]time\b/,
    ]],
    ['U04', [
      /\bchannel capacity\b/, /\bchannel coding\b/, /\bbsc\b/, /\bbec\b/,
      /\bbinary symmetric channel\b/, /\bbinary erasure channel\b/, /\bdmc\b/,
      /\bdiscrete memoryless channel\b/, /\bfano['’]?s inequality\b/, /\brandom[- ]coding\b/,
      /\bjoint(?:ly)? typical/, /\bcodebook\b/, /\brepetition code\b/, /\bmajority decoding\b/,
      /\bunion bound\b/, /\bconverse\b/, /\bachievability\b/, /\bexpurgat/, /\bmaximum error probability\b/,
      /\baverage error probability\b/, /\bcross[- ]over probability\b/, /\bcrossover probability\b/,
      /\berasure probability\b/, /\bblock length\b/, /\bcode rate\b/,
    ]],
    ['U03', [
      /\bhuffman\b/, /\bkraft\b/, /\bprefix[- ]free\b/, /\bprefix code\b/, /\buniquely decodable\b/,
      /\bnon-?singular\b/, /\bsource coding\b/, /\blossless\b/, /\bcodeword length\b/,
      /\baverage (?:code )?length\b/, /\bcoding efficiency\b/, /\bdyadic\b/, /\bshannon[- ]fano\b/,
      /\barithmetic coding\b/, /\bentropy rate\b/, /\baep\b/, /\btypical set\b/, /\btypical sequence\b/,
      /\basymptotic equipartition\b/, /\bfixed[- ]length\b/, /\bvariable[- ]length\b/,
      /\bcompression\b/, /\bcompressor\b/,
    ]],
    ['U02', [
      /\bshannon entropy\b/, /\bself[- ]information\b/, /\bjoint entropy\b/, /\bconditional entropy\b/,
      /\bmutual information\b/, /\bkl divergence\b/, /\bkullback\b/, /\bcross[- ]entropy\b/,
      /\bchain rule\b/, /\bdata[- ]processing\b/, /\bmarkov chain\b/, /\bmarkov property\b/,
      /\bgibbs['’]?\s+inequality\b/, /\blog[- ]sum\b/, /\bbinary entropy\b/, /\bconditioning\b/,
      /\bpairwise independence\b/, /\bmutual independence\b/, /\bconditional independence\b/,
      /\bmismatch\b/, /\bentropy\b/, /\bsurprise\b/,
    ]],
    ['BIO', [
      /\bdna\b/, /\brna\b/, /\bmrna\b/, /\bcodon\b/, /\bnucleotide\b/, /\bamino acid\b/,
      /\bprotein\b/, /\balphafold\b/, /\bgenome\b/, /\bgenomic\b/, /\bsequencing\b/,
      /\bbioinformatics\b/, /\bcheminformatics\b/, /\bmedical informatics\b/, /\bmolecular\b/,
      /\bdrug[- ]discovery\b/, /\bretrosynthesis\b/, /\bmcts\b/, /\bmonte carlo tree search\b/,
      /\buct\b/, /\bucb\b/, /\ba\*\b/, /\bheuristic\b/, /\bpath[- ]consistency\b/,
      /\bsystem 1\b/, /\bsystem 2\b/, /\bembodied\b/, /\brobot\b/, /\bwarehouse robot\b/,
    ]],
    ['U01', [
      /\binformation, message, and signal\b/, /\bpragmatic information\b/, /\bsemantic information\b/,
      /\bsyntactic\b/, /\bshannon['’]?s (?:framework|model|communication)\b/, /\buncertainty\b/,
      /\bcommunication process\b/, /\bcarrier\b/, /\bmatter nor energy\b/,
    ]],
  ];

  let bestCode = 'CROSS';
  let bestScore = 0;
  let secondScore = 0;

  for (const [code, regexes] of rules) {
    let score = 0;
    for (const re of regexes) {
      if (re.test(txt)) score += 1;
    }
    if (score > bestScore) {
      secondScore = bestScore;
      bestScore = score;
      bestCode = code;
    } else if (score > secondScore) {
      secondScore = score;
    }
  }

  // Explicitly detect cross-chapter synthesis questions
  if (
    bestScore === 0 ||
    (/\b(?:end-to-end|complete intelligent system|theorem chain|from sensing to decision|warehouse robot|remote-sensing system|earthquake-response|smart grid|digital twin)\b/i.test(txt) &&
      secondScore >= 2)
  ) {
    return 'CROSS';
  }
  return bestCode;
}

function extractTags(prompt, answer, chapterCode, category) {
  const txt = `${prompt} ${answer}`.toLowerCase();
  const tagMap = [
    ['Shannon Entropy', /\bentropy\b|h\(x\)/],
    ['KL Divergence', /\bkl divergence\b|d\(p\s*\\parallel/],
    ['Mutual Info', /\bmutual information\b|i\(x;\s*y\)/],
    ['Data Processing', /\bdata[- ]processing\b|\bmarkov\b/],
    ['Fano Inequality', /\bfano/],
    ['Channel Capacity', /\bchannel capacity\b|\bbsc\b|\bbec\b/],
    ['AEP & Typicality', /\baep\b|\btypical\b|\brandom[- ]coding\b/],
    ['Huffman & Kraft', /\bhuffman\b|\bkraft\b|\bprefix/],
    ['MDL & NML', /\bmdl\b|\bnml\b|\buniversal cod|\bregret\b/],
    ['Fisher & MaxEnt', /\bfisher\b|\bmaximum[- ]entropy\b|\blagrange\b/],
    ['Fourier & Spectrum', /\bfourier\b|\bconvolution\b|\bspectrum\b|\bspectral\b/],
    ['Sampling & Aliasing', /\bsampling\b|\bnyquist\b|\balias|\bsinc\b/],
    ['DFT & FFT', /\bdft\b|\bfft\b|\bdtft\b|\bcooley/],
    ['Kalman Filter', /\bkalman\b|\binnovation\b|\bmmse\b|\bblue\b/],
    ['Info Bottleneck', /\bbottleneck\b|\bvariational\b|\bautoencoder\b/],
    ['LLM & Frontier AI', /\btransformer\b|\bkv[- ]cache\b|\bspeculative\b|\bdpo\b|\brag\b|\blanguage model\b|\brobot\b|\bembodied\b/],
    ['Bio & AlphaFold', /\bdna\b|\bcodon\b|\bprotein\b|\balphafold\b|\bmolecular\b|\bgenomic\b/],
    ['Search & MCTS', /\bmcts\b|\buct\b|\bucb\b|\ba\*\b|\bheuristic\b/],
  ];
  const tags = [];
  for (const [label, re] of tagMap) {
    if (re.test(txt)) tags.push(label);
    if (tags.length >= 3) break;
  }
  if (tags.length === 0) {
    tags.push(chapterCode === 'CROSS' ? '跨章综合' : chapterCode);
  }
  return tags;
}

const processed = [];
const katexErrors = [];
const residualIssues = [];

for (const item of rawItems) {
  const number = Number(item.question.match(/^Question\s+(\d+)/)[1]);
  const ov = EXACT_OVERRIDES[number];

  const prompt = ov?.q ?? proofreadText(item.question, true);
  const answer = ov?.a ?? proofreadText(item.answer, false);
  const category = classifyCategory(number, item.question);
  const chapterCode = classifyChapter(number, prompt, answer);
  const hasMath = /\$/.test(prompt) || /\$/.test(answer);
  const hasSubparts = /\*\*\(a\)\*\*/.test(prompt) && /\*\*\(b\)\*\*/.test(prompt);
  const tags = extractTags(prompt, answer, chapterCode, category);

  // Verify ALL math blocks with KaTeX throwOnError: true
  for (const [field, text] of [
    ['prompt', prompt],
    ['answer', answer],
  ]) {
    // Check balanced $ count (strip $$ first)
    const withoutDisplay = text.replace(/\$\$[\s\S]*?\$\$/g, (m) => {
      const inner = m.slice(2, -2).trim();
      try {
        katex.renderToString(inner, { displayMode: true, throwOnError: true, strict: false });
      } catch (err) {
        katexErrors.push({ number, field, expr: inner, err: err.message });
      }
      return '';
    });
    // Extract inline $...$
    const withoutInline = withoutDisplay.replace(/\$([^$\n]+?)\$/g, (_, inner) => {
      try {
        katex.renderToString(inner, { displayMode: false, throwOnError: true, strict: false });
      } catch (err) {
        katexErrors.push({ number, field, expr: inner, err: err.message });
      }
      return '';
    });
    if (withoutInline.includes('$')) {
      katexErrors.push({ number, field, expr: 'UNBALANCED_DOLLAR', err: withoutInline.slice(0, 120) });
    }

    // Audit residual PDF artifacts outside math
    const badPatterns = [
      /[\u0338ˆ¯˜]/,
      /\b(?:eY|bQ|bU|bP)\b/,
      /\?[A-Z]/,
      /\b(?:hoose|est\?|ncoder\?|ecoder\?)/,
      /"\s*\d+\s+\d+/,
      /\bh\s+1\s+0\s+i\b/,
      /(?:^|\s)(?:P|X)\s+(?:x|i|j|k|m|n|w|y|z)(?:\s|$)/,
    ];
    for (const bp of badPatterns) {
      if (bp.test(withoutInline)) {
        const m = withoutInline.match(bp);
        residualIssues.push({ number, field, match: m[0], ctx: withoutInline.slice(Math.max(0, m.index - 20), m.index + 50) });
      }
    }
  }

  processed.push({
    id: `tq-${String(number).padStart(4, '0')}`,
    number,
    chapterCode,
    category,
    prompt,
    answer,
    hasMath,
    hasSubparts,
    proofread: Boolean(ov),
    tags,
  });
}

console.log('Processed total:', processed.length);
console.log('KaTeX errors:', katexErrors.length);
if (katexErrors.length > 0) {
  console.log('Sample KaTeX errors:', katexErrors.slice(0, 15));
}
console.log('Residual PDF issues:', residualIssues.length);
if (residualIssues.length > 0) {
  console.log('Sample residual issues:', residualIssues.slice(0, 20));
}

// Print category & chapter counts
const catCounts = {};
const chapCounts = {};
for (const q of processed) {
  catCounts[q.category] = (catCounts[q.category] || 0) + 1;
  chapCounts[q.chapterCode] = (chapCounts[q.chapterCode] || 0) + 1;
}
console.log('Categories:', catCounts);
console.log('Chapters:', chapCounts);

processed.sort((a, b) => a.number - b.number);
fs.writeFileSync('src/data/teacherBank.json', JSON.stringify(processed, null, 0));
console.log('Wrote src/data/teacherBank.json, bytes:', fs.statSync('src/data/teacherBank.json').size);
