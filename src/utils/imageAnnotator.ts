import type {
  AgentAnnotatedImagePayload,
  AgentDiagramPayload,
  AgentImageAnnotationBox,
  AgentImageAnnotationSeverity,
  AgentSession,
} from '../types/agent';

export interface SessionImageRef {
  id: string;
  index: number; // 1-based chronological index across session user images
  name: string;
  dataUrl: string;
}

/**
 * Collect all student-uploaded images across a session in chronological order with 1-based indices.
 */
export function collectSessionImages(session: Pick<AgentSession, 'messages'>): SessionImageRef[] {
  const out: SessionImageRef[] = [];
  const seenIds = new Set<string>();
  for (const msg of session.messages) {
    if (msg.role !== 'user' || !msg.images || msg.images.length === 0) continue;
    for (const img of msg.images) {
      if (!img.id || !img.dataUrl || seenIds.has(img.id)) continue;
      seenIds.add(img.id);
      out.push({
        id: img.id,
        index: out.length + 1,
        name: img.name || `图片 ${out.length + 1}`,
        dataUrl: img.dataUrl,
      });
    }
  }
  return out;
}

function clampPct(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(100, Number(v.toFixed(2))));
}

/**
 * Normalizes flexible vision-model bounding box coordinates into CSS percentages (0..100).
 * Supports:
 * - `box_2d` / `bbox` / `box`: `[ymin, xmin, ymax, xmax]` in `0..1000` (Gemini/Qwen-VL standard) OR `0..1` floats
 * - Object `{ x, y, width, height }` (or `left, top, w, h`) in `0..100` percentages OR `0..1` floats OR `0..1000`
 */
export function normalizeAnnotationBoxCoords(
  raw: Record<string, unknown>,
): { topPct: number; leftPct: number; widthPct: number; heightPct: number } | null {
  const arr = raw.box_2d ?? raw.bbox ?? raw.box;
  if (Array.isArray(arr) && arr.length >= 4) {
    const [a, b, c, d] = arr.map(Number);
    if ([a, b, c, d].every(Number.isFinite)) {
      const maxVal = Math.max(Math.abs(a), Math.abs(b), Math.abs(c), Math.abs(d));
      const scale = maxVal <= 1.05 ? 100 : maxVal <= 100.5 ? 1 : 0.1; // 0..1 -> *100, 0..100 -> *1, 0..1000 -> /10
      const ymin = Math.min(a, c) * scale;
      const ymax = Math.max(a, c) * scale;
      const xmin = Math.min(b, d) * scale;
      const xmax = Math.max(b, d) * scale;
      const topPct = clampPct(ymin);
      const leftPct = clampPct(xmin);
      const widthPct = clampPct(Math.max(2, xmax - xmin));
      const heightPct = clampPct(Math.max(2, ymax - ymin));
      return {
        topPct,
        leftPct,
        widthPct: Math.min(100 - leftPct, widthPct),
        heightPct: Math.min(100 - topPct, heightPct),
      };
    }
  }

  const rawX = raw.x ?? raw.left ?? raw.xmin;
  const rawY = raw.y ?? raw.top ?? raw.ymin;
  const rawW = raw.width ?? raw.w;
  const rawH = raw.height ?? raw.h;
  if (
    rawX !== undefined &&
    rawY !== undefined &&
    rawW !== undefined &&
    rawH !== undefined
  ) {
    const x = Number(rawX);
    const y = Number(rawY);
    const w = Number(rawW);
    const h = Number(rawH);
    if ([x, y, w, h].every(Number.isFinite)) {
      const maxVal = Math.max(x + w, y + h, Math.abs(x), Math.abs(y), Math.abs(w), Math.abs(h));
      const scale = maxVal <= 1.05 ? 100 : maxVal <= 100.5 ? 1 : 0.1;
      const leftPct = clampPct(x * scale);
      const topPct = clampPct(y * scale);
      const widthPct = clampPct(Math.max(2, w * scale));
      const heightPct = clampPct(Math.max(2, h * scale));
      return {
        topPct,
        leftPct,
        widthPct: Math.min(100 - leftPct, widthPct),
        heightPct: Math.min(100 - topPct, heightPct),
      };
    }
  }

  return null;
}

export function resolveTargetSessionImage(
  sessionImages: SessionImageRef[],
  args: Record<string, unknown>,
): SessionImageRef | null {
  if (sessionImages.length === 0) return null;

  const rawId = typeof args.imageId === 'string' ? args.imageId.trim() : '';
  if (rawId) {
    const byId = sessionImages.find((img) => img.id === rawId);
    if (byId) return byId;
  }

  const rawIndex = args.imageIndex ?? args.index;
  if (rawIndex !== undefined && rawIndex !== null && String(rawIndex).trim() !== '') {
    const idx = Math.round(Number(rawIndex));
    if (Number.isFinite(idx) && idx >= 1 && idx <= sessionImages.length) {
      return sessionImages[idx - 1];
    }
  }

  // Default to the most recently uploaded student image
  return sessionImages[sessionImages.length - 1];
}

export function normalizeAnnotatedImagePayload(
  args: Record<string, unknown>,
  sessionImages: SessionImageRef[],
): { payload: AgentAnnotatedImagePayload | null; error?: string } {
  const target = resolveTargetSessionImage(sessionImages, args);
  if (!target) {
    return {
      payload: null,
      error: '当前会话中没有找到学生上传的图片，请先让学生上传手写推导或题干照片后再使用 annotate_image。',
    };
  }

  const rawList = Array.isArray(args.annotations)
    ? args.annotations
    : Array.isArray(args.boxes)
      ? args.boxes
      : [];

  const boxes: AgentImageAnnotationBox[] = [];
  rawList.forEach((item, idx) => {
    if (!item || typeof item !== 'object') return;
    const obj = item as Record<string, unknown>;
    const coords = normalizeAnnotationBoxCoords(obj);
    if (!coords) return;
    const rawSev = String(obj.severity ?? obj.type ?? 'error').trim().toLowerCase();
    const severity: AgentImageAnnotationSeverity =
      rawSev === 'warning' || rawSev === 'warn'
        ? 'warning'
        : rawSev === 'correct' || rawSev === 'ok' || rawSev === 'good'
          ? 'correct'
          : rawSev === 'tip' || rawSev === 'info' || rawSev === 'note'
            ? 'tip'
            : 'error';

    const label = String(obj.label ?? obj.title ?? `批注 ${idx + 1}`).trim();
    const comment = String(obj.comment ?? obj.text ?? obj.note ?? label).trim();

    boxes.push({
      id: `ann-${Date.now()}-${idx + 1}`,
      index: boxes.length + 1,
      label,
      comment,
      severity,
      ...coords,
    });
  });

  if (boxes.length === 0) {
    return {
      payload: null,
      error: 'annotate_image 缺少有效坐标框 annotations（需提供 box_2d: [ymin, xmin, ymax, xmax] 或 x/y/width/height）。',
    };
  }

  return {
    payload: {
      id: `img-ann-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title:
        typeof args.title === 'string' && args.title.trim()
          ? args.title.trim()
          : `手写推导可视化批注 · ${target.name}`,
      summary: typeof args.summary === 'string' && args.summary.trim() ? args.summary.trim() : undefined,
      imageId: target.id,
      imageName: target.name,
      imageDataUrl: target.dataUrl,
      annotations: boxes,
    },
  };
}

export function normalizeDiagramPayload(args: Record<string, unknown>): AgentDiagramPayload | null {
  const rawCode = String(args.code ?? args.mermaid ?? args.diagram ?? '').trim();
  if (!rawCode) return null;

  // Strip accidental ```mermaid ... ``` markdown fences
  const cleaned = rawCode
    .replace(/^```(?:mermaid)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  if (!cleaned) return null;

  return {
    id: `diag-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title:
      typeof args.title === 'string' && args.title.trim()
        ? args.title.trim()
        : '结构与关系示意图',
    diagramType:
      typeof args.diagramType === 'string' && args.diagramType.trim()
        ? args.diagramType.trim()
        : typeof args.kind === 'string' && args.kind.trim()
          ? args.kind.trim()
          : undefined,
    code: cleaned,
    caption: typeof args.caption === 'string' && args.caption.trim() ? args.caption.trim() : undefined,
  };
}
