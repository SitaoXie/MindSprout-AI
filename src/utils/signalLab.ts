export interface SineAliasingResult {
  f: number;
  fs: number;
  delta: number;
  nyquistRate: number;
  foldFreq: number;
  status: 'safe' | 'critical' | 'aliased';
  aliasedFreq: number;
  aliasedPhase: number;
  phaseFlipped: boolean;
}

/**
 * Exact sine-wave sampling & aliasing model from Lect.09:
 * s(t) = sin(2*pi*f*t + phase) sampled at interval Delta = 1/fs.
 * When f > fs/2, there exists integer m such that -fs/2 <= f - m*fs <= fs/2:
 * - if d = f - m*fs >= 0: f1 = d, phase1 = phase
 * - if d = f - m*fs < 0:  f1 = -d, phase1 = pi - phase
 */
export function computeSineAliasing(f: number, fs: number, phase = Math.PI / 6): SineAliasingResult {
  const safeFs = Math.max(0.5, fs);
  const safeF = Math.max(0.1, f);
  const delta = 1 / safeFs;
  const nyquistRate = 2 * safeF;
  const foldFreq = safeFs / 2;

  const eps = 1e-4;
  let status: 'safe' | 'critical' | 'aliased' = 'safe';
  if (Math.abs(safeFs - nyquistRate) <= eps) {
    status = 'critical';
  } else if (safeFs < nyquistRate - eps) {
    status = 'aliased';
  }

  if (status === 'safe') {
    return {
      f: safeF,
      fs: safeFs,
      delta,
      nyquistRate,
      foldFreq,
      status,
      aliasedFreq: safeF,
      aliasedPhase: phase,
      phaseFlipped: false,
    };
  }

  const m = Math.round(safeF / safeFs);
  const diff = safeF - m * safeFs;
  if (diff >= -eps) {
    return {
      f: safeF,
      fs: safeFs,
      delta,
      nyquistRate,
      foldFreq,
      status,
      aliasedFreq: Math.max(0, diff),
      aliasedPhase: phase,
      phaseFlipped: false,
    };
  }

  return {
    f: safeF,
    fs: safeFs,
    delta,
    nyquistRate,
    foldFreq,
    status,
    aliasedFreq: Math.abs(diff),
    aliasedPhase: Math.PI - phase,
    phaseFlipped: true,
  };
}

export interface KalmanStepPoint {
  k: number;
  truth: number;
  measurement: number;
  estimate: number;
  gain: number;
  variance: number;
}

export interface Kalman1DSimulation {
  points: KalmanStepPoint[];
  steadyGain: number;
  steadyVariance: number;
  rawMse: number;
  kfMse: number;
  mseReductionPct: number;
}

// Deterministic zero-mean ~unit-variance sensor noise sequence (36 samples)
const UNIT_SENSOR_NOISE = [
  0.62, -1.14, 0.48, 1.35, -0.78, -0.42, 1.18, -1.52, 0.31, 0.89, -0.95, 0.54,
  -1.28, 0.76, 1.41, -0.63, -0.84, 1.07, -0.22, -1.36, 0.92, 0.45, -1.09, 1.24,
  -0.57, -0.91, 0.83, 1.15, -1.44, 0.38, 0.67, -0.73, 1.02, -0.49, -1.11, 0.59,
];

/**
 * Deterministic 1D Scalar Kalman Filter simulator (Phi = 1, H = 1):
 * Predict: x_{k|k-1} = x_{k-1|k-1}, P_{k|k-1} = P_{k-1|k-1} + Q
 * Update:  K_k = P_{k|k-1} / (P_{k|k-1} + R)
 *          x_{k|k} = x_{k|k-1} + K_k (z_k - x_{k|k-1})
 *          P_{k|k} = (1 - K_k) P_{k|k-1}
 */
export function simulateKalman1D(q: number, r: number): Kalman1DSimulation {
  const safeQ = Math.max(0.01, q);
  const safeR = Math.max(0.05, r);
  const sigmaR = Math.sqrt(safeR);

  const points: KalmanStepPoint[] = [];
  let xEst = 0;
  let pEst = 1.5;

  let rawSqSum = 0;
  let kfSqSum = 0;

  for (let k = 0; k < UNIT_SENSOR_NOISE.length; k++) {
    // Smooth drifting target trajectory
    const truth = 1.5 * Math.sin(0.22 * k) + 0.045 * k - 0.6;
    const measurement = truth + sigmaR * UNIT_SENSOR_NOISE[k];

    // Time update (predict)
    const xPred = xEst;
    const pPred = pEst + safeQ;

    // Measurement update (correct)
    const gain = pPred / (pPred + safeR);
    xEst = xPred + gain * (measurement - xPred);
    pEst = (1 - gain) * pPred;

    rawSqSum += (measurement - truth) ** 2;
    kfSqSum += (xEst - truth) ** 2;

    points.push({
      k,
      truth,
      measurement,
      estimate: xEst,
      gain,
      variance: pEst,
    });
  }

  // Exact steady-state solution of P^2 + Q*P - Q*R = 0
  const steadyVariance = (-safeQ + Math.sqrt(safeQ * safeQ + 4 * safeQ * safeR)) / 2;
  const steadyGain = (steadyVariance + safeQ) / (steadyVariance + safeQ + safeR);

  const n = points.length;
  const rawMse = rawSqSum / n;
  const kfMse = kfSqSum / n;
  const mseReductionPct = rawMse > 1e-6 ? ((rawMse - kfMse) / rawMse) * 100 : 0;

  return {
    points,
    steadyGain,
    steadyVariance,
    rawMse,
    kfMse,
    mseReductionPct,
  };
}
