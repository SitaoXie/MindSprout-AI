import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { BUILT_IN_CHAPTERS } from '../data/chapters';
import {
  buildPresetPlotPayload,
  evaluateMathCondition,
  evaluateMathScalar,
  evaluatePlotPanel,
  normalizePlotPayload,
} from './plotEngine';
import { runLocalMathFallback } from './pythonSandbox';
import {
  collectSessionImages,
  normalizeAnnotatedImagePayload,
  normalizeAnnotationBoxCoords,
  normalizeDiagramPayload,
} from './imageAnnotator';
import { executeAgentTool, parseAgentToolCalls, type AgentToolContext } from './agentTools';
import {
  buildAgentModelMessages,
  buildAgentSystemPrompt,
  createAgentSession,
  CURRENT_AGENT_CAPABILITIES_VERSION,
  migrateAgentSession,
  runOfflineDemoAgentTurn,
} from './agentMemory';

function makeTestCtx(overrides?: Partial<AgentToolContext>): AgentToolContext {
  return {
    chapters: BUILT_IN_CHAPTERS,
    learningState: {
      completedUnitIds: [],
      attempts: {},
      feynmanNotes: {},
      reviewCards: {},
      mistakes: {},
      studyStreakDays: 1,
      lastStudyDate: '2026-04-01',
    },
    formulaMastery: {},
    examRecords: {},
    teacherBankProgress: {},
    ...overrides,
  };
}

describe('P0 render_plot & P1 interactive_widget engine', () => {
  it('evaluates DSP built-ins and complex mathjs expressions accurately', () => {
    assert.equal(evaluateMathScalar('rect(0)'), 1);
    assert.equal(evaluateMathScalar('rect(0.49)'), 1);
    assert.equal(evaluateMathScalar('rect(0.6)'), 0);
    assert.equal(evaluateMathScalar('sinc(0)'), 1);
    assert.ok(Math.abs(evaluateMathScalar('sinc(1)')) < 1e-9);
    assert.ok(Math.abs(evaluateMathScalar('H2(0.5)') - 1) < 1e-9);
    assert.ok(Math.abs(evaluateMathScalar('abs(exp(i * pi / 2))') - 1) < 1e-9);
    assert.ok(Math.abs(evaluateMathScalar('arg(1 + i)') - Math.PI / 4) < 1e-9);
    assert.ok(Math.abs(evaluateMathScalar('abs(1 / (1 + j))') - 1 / Math.SQRT2) < 1e-9);
  });

  it('normalizes and evaluates Q504 plot with line, stem, impulse, shade, and arrow', () => {
    const payload = normalizePlotPayload({
      title: 'Q504 频移示意',
      layout: 'side_by_side',
      panels: [
        {
          xLabel: 'f (Hz)',
          yLabel: '|X(f)|',
          xRange: [-300, 300],
          traces: [
            { type: 'line', expr: 'rect(f/100)', label: 'X(f)' },
            {
              type: 'stem',
              points: [
                [0, 1],
                [100, 0.5],
                [-100, 0.5],
              ],
              label: '|c_n|',
            },
            {
              type: 'impulse',
              points: [
                [-200, 0.5],
                [200, 0.5],
              ],
              pointLabels: ['0.5δ(f+200)', '0.5δ(f-200)'],
              label: 'cos FT',
            },
          ],
          annotations: [
            { type: 'arrow', from: [0, 1.1], to: [200, 1.1], text: '右移 200 Hz' },
            { type: 'shade', xFrom: -50, xTo: 50, label: '基带' },
          ],
        },
      ],
    });

    assert.ok(payload);
    assert.equal(payload.layout, 'side_by_side');
    assert.equal(payload.panels.length, 1);

    const evaluated = evaluatePlotPanel(payload.panels[0]);
    assert.equal(evaluated.xVar, 'f');
    assert.equal(evaluated.traces[0].type, 'line');
    assert.ok(evaluated.traces[0].segments[0].length > 100);
    assert.equal(evaluated.traces[1].type, 'stem');
    assert.equal(evaluated.traces[1].points.length, 3);
    assert.equal(evaluated.traces[2].type, 'impulse');
    assert.equal(evaluated.traces[2].points[1].pointLabel, '0.5δ(f-200)');
    assert.equal(evaluated.annotations.length, 2);
  });

  it('dynamically updates sampling_aliasing overlap shading when fs < 2B', () => {
    const widget = buildPresetPlotPayload('sampling_aliasing');
    const panel = widget.panels[0];

    // No aliasing when fs = 260, B = 100 (fs >= 2B = 200)
    const noAlias = evaluatePlotPanel(panel, { fs: 260, B: 100 });
    assert.equal(
      noAlias.annotations.filter((a) => a.type === 'shade').length,
      0,
      'Shade overlap must disappear when fs >= 2B',
    );
    assert.equal(evaluateMathCondition('fs < 2 * B', { fs: 260, B: 100 }), false);

    // Aliasing occurs when fs = 150, B = 100 (overlap on [50, 100] and [-100, -50])
    const withAlias = evaluatePlotPanel(panel, { fs: 150, B: 100 });
    const shades = withAlias.annotations.filter((a) => a.type === 'shade');
    assert.equal(shades.length, 2);
    assert.equal(shades[0].xFrom, 50);
    assert.equal(shades[0].xTo, 100);
    assert.equal(evaluateMathCondition('fs < 2 * B', { fs: 150, B: 100 }), true);
  });

  it('builds pulse_sinc_scaling and rotating_phasors presets cleanly', () => {
    const sincWidget = buildPresetPlotPayload('pulse_sinc_scaling');
    assert.equal(sincWidget.layout, 'side_by_side');
    assert.equal(sincWidget.panels.length, 2);
    const freqWide = evaluatePlotPanel(sincWidget.panels[1], { delta: 0.5 });
    const shade = freqWide.annotations.find((a) => a.type === 'shade');
    assert.equal(shade?.xFrom, -2);
    assert.equal(shade?.xTo, 2);

    const phasorWidget = buildPresetPlotPayload('rotating_phasors');
    assert.equal(phasorWidget.preset, 'rotating_phasors');
    assert.equal(phasorWidget.sliders?.length, 2);
  });
});

describe('P0 run_python local mathjs sandbox fallback', () => {
  it('verifies log2(0.625), binary entropy, Parseval identity, and 8-point FFT magnitude', () => {
    const code = [
      'import math',
      'import numpy as np',
      'p = 0.625',
      'lv = math.log2(p)',
      'x = [1, 1, 1, 1, 0, 0, 0, 0]',
      'E_time = sum(v * v for v in x)',
      'X_mag = np.abs(np.fft.fft(x))',
      'E_freq = sum(m * m for m in X_mag) / len(x)',
      'print(f"log2={lv:.6f}")',
      'print(f"E_time={E_time:.2f}, E_freq={E_freq:.2f}")',
    ].join('\n');

    const res = runLocalMathFallback(code, { title: 'Parseval 验算' });
    assert.equal(res.ok, true);
    assert.equal(res.engine, 'local-mathjs');
    assert.ok(res.stdout.includes('log2=-0.678072'), `unexpected stdout: ${res.stdout}`);
    assert.ok(res.stdout.includes('E_time=4.00, E_freq=4.00'), `unexpected stdout: ${res.stdout}`);
  });
});

describe('P1 render_diagram & P2 annotate_image utilities', () => {
  it('strips markdown fences from Mermaid diagram payloads', () => {
    const diag = normalizeDiagramPayload({
      title: 'DPI 马尔可夫链',
      code: '```mermaid\ngraph LR\n  X --> Y --> Z\n```',
    });
    assert.ok(diag);
    assert.equal(diag.code, 'graph LR\n  X --> Y --> Z');
  });

  it('normalizes 0..1000 box_2d, 0..1 box_2d, and percentage x/y/width/height coordinates', () => {
    const b1000 = normalizeAnnotationBoxCoords({ box_2d: [250, 100, 450, 700] });
    assert.deepEqual(b1000, { topPct: 25, leftPct: 10, widthPct: 60, heightPct: 20 });

    const bUnit = normalizeAnnotationBoxCoords({ box_2d: [0.2, 0.15, 0.5, 0.85] });
    assert.deepEqual(bUnit, { topPct: 20, leftPct: 15, widthPct: 70, heightPct: 30 });

    const bXY = normalizeAnnotationBoxCoords({ x: 12, y: 34, width: 40, height: 18 });
    assert.deepEqual(bXY, { topPct: 34, leftPct: 12, widthPct: 40, heightPct: 18 });
  });

  it('resolves student uploaded images by index, id, or latest default', () => {
    const session = createAgentSession('批改手写');
    session.messages.push({
      id: 'u1',
      role: 'user',
      content: '帮我看看这两张手写',
      images: [
        { id: 'img-a', name: 'page1.png', mimeType: 'image/png', dataUrl: 'data:image/png;base64,AAA' },
        { id: 'img-b', name: 'page2.png', mimeType: 'image/png', dataUrl: 'data:image/png;base64,BBB' },
      ],
      timestamp: 1,
    });
    const refs = collectSessionImages(session);
    assert.equal(refs.length, 2);
    assert.equal(refs[0].index, 1);
    assert.equal(refs[1].index, 2);

    const byIdx = normalizeAnnotatedImagePayload(
      {
        imageIndex: 1,
        annotations: [{ box_2d: [100, 100, 200, 400], label: '符号错误', comment: '-(-1) 漏变号' }],
      },
      refs,
    );
    assert.equal(byIdx.payload?.imageId, 'img-a');
    assert.equal(byIdx.payload?.annotations[0].index, 1);

    const byDefault = normalizeAnnotatedImagePayload(
      {
        annotations: [{ box_2d: [300, 200, 500, 800], label: '结论正确', severity: 'correct' }],
      },
      refs,
    );
    assert.equal(byDefault.payload?.imageId, 'img-b');
  });
});

describe('Agent tool chain integration, legacy v4 migration & offline demos', () => {
  it('parses and executes all 5 new tools cleanly', () => {
    const raw = `
<tool_call>{"name":"render_plot","arguments":{"title":"余弦频谱","panels":[{"xLabel":"f","yLabel":"|X|","xRange":[-10,10],"traces":[{"type":"impulse","points":[[-5,0.5],[5,0.5]]}]}]}}</tool_call>
<tool_call>{"name":"run_python","arguments":{"code":"print(round(math.log2(0.625), 4))"}}</tool_call>
<tool_call>{"name":"interactive_widget","arguments":{"preset":"rotating_phasors"}}</tool_call>
<tool_call>{"name":"render_diagram","arguments":{"title":"BSC","code":"graph LR\\n  X0 --> Y0"}}</tool_call>
<tool_call>{"name":"annotate_image","arguments":{"annotations":[{"box_2d":[100,100,300,500],"label":"err","comment":"fix sign"}]}}</tool_call>
    `;
    const { toolCalls } = parseAgentToolCalls(raw);
    assert.equal(toolCalls.length, 5);

    const ctx = makeTestCtx({
      sessionImages: [
        { id: 'img-1', index: 1, name: 'work.png', dataUrl: 'data:image/png;base64,TEST' },
      ],
    });
    const outcomes = toolCalls.map((tc) => executeAgentTool(tc, ctx));
    assert.ok(outcomes[0].emittedPlot && outcomes[0].trace.ok);
    assert.ok(outcomes[1].emittedPythonRun && outcomes[1].trace.ok);
    assert.equal(outcomes[2].emittedPlot?.preset, 'rotating_phasors');
    assert.ok(outcomes[3].emittedDiagram && outcomes[3].trace.ok);
    assert.ok(outcomes[4].emittedAnnotatedImage && outcomes[4].trace.ok);
  });

  it('auto-upgrades legacy sessions to v5, injects worked-example directive, and tags uploaded images in prompt messages', () => {
    assert.equal(CURRENT_AGENT_CAPABILITIES_VERSION, 5);
    const legacy = {
      ...createAgentSession('老对话'),
      capabilitiesVersion: 4,
      pendingCapabilitySync: false,
      messages: [
        {
          id: 'u1',
          role: 'user' as const,
          content: '帮我看下这张推导图',
          images: [
            { id: 'img-9', name: 'hw.png', mimeType: 'image/png', dataUrl: 'data:image/png;base64,XYZ' },
          ],
          timestamp: 10,
        },
        { id: 'a1', role: 'assistant' as const, content: '好的', timestamp: 20 },
      ],
    };

    const { session, migrated } = migrateAgentSession(legacy);
    assert.equal(migrated, true);
    assert.equal(session.capabilitiesVersion, 5);
    assert.equal(session.pendingCapabilitySync, true);

    const promptMsgs = buildAgentModelMessages(session);
    const systemPrompt = buildAgentSystemPrompt();
    assert.ok(systemPrompt.includes('render_plot'));
    assert.ok(systemPrompt.includes('run_python'));
    assert.ok(systemPrompt.includes('interactive_widget'));
    assert.ok(systemPrompt.includes('render_diagram'));
    assert.ok(systemPrompt.includes('annotate_image'));
    assert.ok(
      systemPrompt.includes('首次讲解必须用带完整答案的示范例题（Worked Example）'),
      'System prompt must instruct AI tutor to use worked examples with full answers on first explanation',
    );
    assert.ok(
      promptMsgs.some((m) => m.content.includes('带完整分步推导与最终标准答案的示范例题（Worked Example）')),
      'Legacy v4->v5 upgrade directive must carry the worked-example rule into existing sessions',
    );
    assert.ok(
      promptMsgs.some((m) => m.content.includes('#1 (id="img-9"')),
      'Uploaded user images must be indexed for vision annotate_image',
    );
  });

  it('supports deterministic offline demo turns for all 5 new tools', () => {
    const sess = createAgentSession('离线演练');
    const ctx = makeTestCtx({
      sessionImages: [
        { id: 'img-1', index: 1, name: 'draft.png', dataUrl: 'data:image/png;base64,ABC' },
      ],
    });

    const plotDemo = runOfflineDemoAgentTurn('请画一下 Q504 频移示意', ctx, sess);
    assert.equal(plotDemo.plots?.length, 1);

    const pyDemo = runOfflineDemoAgentTurn('用 Python 验算帕塞瓦尔等式和 FFT', ctx, sess);
    assert.equal(pyDemo.pythonRuns?.length, 1);
    assert.equal(pyDemo.plots?.length, 1);

    const sliderDemo = runOfflineDemoAgentTurn('展示采样率 fs 混叠滑块实验', ctx, sess);
    assert.equal(sliderDemo.plots?.[0].preset, 'sampling_aliasing');

    const diagramDemo = runOfflineDemoAgentTurn('画一个 Huffman 树结构图', ctx, sess);
    assert.equal(diagramDemo.diagrams?.length, 1);

    const annDemo = runOfflineDemoAgentTurn('在我的手写照片上圈出错误批注', ctx, sess);
    assert.equal(annDemo.annotatedImages?.length, 1);
  });
});
