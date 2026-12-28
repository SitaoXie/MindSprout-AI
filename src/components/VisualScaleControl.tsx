import React from 'react';
import {
  clampVisualScalePct,
  DEFAULT_VISUAL_SCALE_PCT,
  MAX_VISUAL_SCALE_PCT,
  MIN_VISUAL_SCALE_PCT,
  VISUAL_SCALE_PRESETS,
  VISUAL_SCALE_STEP_PCT,
} from '../utils/blackboard';

interface VisualScaleControlProps {
  scalePct: number;
  onChange: (nextScalePct: number) => void;
  showPresets?: boolean;
  testIdPrefix?: string;
}

export const VisualScaleControl: React.FC<VisualScaleControlProps> = ({
  scalePct,
  onChange,
  showPresets = true,
  testIdPrefix = 'visual-scale',
}) => {
  const current = clampVisualScalePct(scalePct);

  return (
    <div
      data-testid={`${testIdPrefix}-control`}
      className="inline-flex items-center gap-1 shrink-0"
      title="调节图表显示尺寸（双击百分比恢复 100%）"
    >
      {showPresets && (
        <div className="inline-flex items-center rounded border border-slate-300 bg-white divide-x divide-slate-200 text-[11px]">
          {VISUAL_SCALE_PRESETS.map((preset) => {
            const active = current === preset.pct;
            return (
              <button
                key={preset.id}
                type="button"
                data-testid={`${testIdPrefix}-preset-${preset.id}`}
                aria-pressed={active}
                onClick={() => onChange(preset.pct)}
                className={`px-1.5 py-0.5 font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-sky-50 hover:text-sky-800'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      )}

      <div className="inline-flex items-center rounded border border-slate-300 bg-white divide-x divide-slate-200 text-[11px]">
        <button
          type="button"
          data-testid={`${testIdPrefix}-dec`}
          aria-label="缩小图表尺寸"
          disabled={current <= MIN_VISUAL_SCALE_PCT}
          onClick={() => onChange(clampVisualScalePct(current - VISUAL_SCALE_STEP_PCT))}
          className="px-1.5 py-0.5 font-semibold text-slate-700 hover:bg-sky-50 hover:text-sky-800 disabled:opacity-35 disabled:hover:bg-transparent disabled:cursor-not-allowed cursor-pointer"
        >
          −
        </button>
        <button
          type="button"
          data-testid={`${testIdPrefix}-value`}
          onDoubleClick={() => onChange(DEFAULT_VISUAL_SCALE_PCT)}
          title="当前图表缩放比例（双击恢复默认 100%）"
          className="px-1.5 py-0.5 font-mono text-[10px] text-slate-600 tabular-nums hover:text-sky-800 cursor-pointer"
        >
          {current}%
        </button>
        <button
          type="button"
          data-testid={`${testIdPrefix}-inc`}
          aria-label="放大图表尺寸"
          disabled={current >= MAX_VISUAL_SCALE_PCT}
          onClick={() => onChange(clampVisualScalePct(current + VISUAL_SCALE_STEP_PCT))}
          className="px-1.5 py-0.5 font-semibold text-slate-700 hover:bg-sky-50 hover:text-sky-800 disabled:opacity-35 disabled:hover:bg-transparent disabled:cursor-not-allowed cursor-pointer"
        >
          +
        </button>
      </div>
    </div>
  );
};
