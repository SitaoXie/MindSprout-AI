import type { Chapter } from '../../types/learning';
import { ch01 } from './ch01';
import { ch02 } from './ch02';
import { ch03 } from './ch03';
import { ch04 } from './ch04';
import { ch05 } from './ch05';
import { ch06 } from './ch06';
import { ch07 } from './ch07';
import { ch08 } from './ch08';
import { ch09 } from './ch09';
import { ch10 } from './ch10';
import { ch11 } from './ch11';

/**
 * Pedagogically optimized Curriculum Learning sequence (not bound to raw lecture order):
 * U01: 导论与香农框架 (Lect.01)
 * U02: 信息度量、散度与不等式 (Lect.02a/b/c)
 * U03: 无损数据压缩：Kraft与Huffman (Lect.04 — immediately gives operational meaning to Entropy & KL)
 * U04: 离散无记忆信道容量与信道编码 (Lect.03a/b — builds on typicality & Fano)
 * U05: 率失真、信息瓶颈与大模型幻觉 (Lect.05 — synthesizes compression + channel duality)
 * U06: 费舍尔信息、CRB与自然梯度 (Lect.07 — placed before MDL so Fisher geometric complexity clicks instantly)
 * U07: 最小描述长度原理 MDL (Lect.06a/b — synthesizes compression + KL + Fisher geometry)
 * U08: 数字信号处理之一：傅里叶分析与频谱 (Lect.08 — signal carrier & frequency domain)
 * U09: 数字信号处理之二：离散信号、抽样定理与 FFT (Lect.09 — discretization, Nyquist aliasing, DFT/FFT)
 * U10: 卡尔曼滤波：正交投影与贝叶斯最优估计 (Lect.10 — state-space recursive MMSE filtering)
 * U11: 量子信息学导论 (Lect.11 — qubits, superposition/interference, entanglement, Grover/Shor/QAOA, BB84 & quantum sensing)
 */
export const BUILT_IN_CHAPTERS: Chapter[] = [
  {
    ...ch01,
    order: 1,
    code: 'U01',
    moduleId: 'foundations',
    moduleTitle: '阶段一 · 信息度量与压缩直觉',
    prerequisites: [],
  },
  {
    ...ch02,
    order: 2,
    code: 'U02',
    moduleId: 'foundations',
    moduleTitle: '阶段一 · 信息度量与压缩直觉',
    prerequisites: ['ch01'],
  },
  {
    ...ch04,
    order: 3,
    code: 'U03',
    moduleId: 'foundations',
    moduleTitle: '阶段一 · 信息度量与压缩直觉',
    prerequisites: ['ch02'],
  },
  {
    ...ch03,
    order: 4,
    code: 'U04',
    moduleId: 'coding-compression',
    moduleTitle: '阶段二 · 信道极限与有损表征',
    prerequisites: ['ch02'],
  },
  {
    ...ch05,
    order: 5,
    code: 'U05',
    moduleId: 'coding-compression',
    moduleTitle: '阶段二 · 信道极限与有损表征',
    prerequisites: ['ch04', 'ch03'],
  },
  {
    ...ch07,
    order: 6,
    code: 'U06',
    moduleId: 'inference-geometry',
    moduleTitle: '阶段三 · 统计几何与归纳压缩',
    prerequisites: ['ch02'],
  },
  {
    ...ch06,
    order: 7,
    code: 'U07',
    moduleId: 'inference-geometry',
    moduleTitle: '阶段三 · 统计几何与归纳压缩',
    prerequisites: ['ch04', 'ch07'],
  },
  {
    ...ch08,
    order: 8,
    code: 'U08',
    moduleId: 'signals-filtering',
    moduleTitle: '阶段四 · 信号频谱、抽样与最优滤波',
    prerequisites: ['ch01'],
  },
  {
    ...ch09,
    order: 9,
    code: 'U09',
    moduleId: 'signals-filtering',
    moduleTitle: '阶段四 · 信号频谱、抽样与最优滤波',
    prerequisites: ['ch08'],
  },
  {
    ...ch10,
    order: 10,
    code: 'U10',
    moduleId: 'signals-filtering',
    moduleTitle: '阶段四 · 信号频谱、抽样与最优滤波',
    prerequisites: ['ch07', 'ch09'],
  },
  {
    ...ch11,
    order: 11,
    code: 'U11',
    moduleId: 'quantum-frontier',
    moduleTitle: '阶段五 · 量子信息与前沿融合',
    prerequisites: ['ch01', 'ch08'],
  },
];
