import React, { useState } from 'react';
import { CheckCircle2, Code2, Download, FilePlus2, Trash2, Upload } from 'lucide-react';
import type { Chapter, LearningState } from '../types/learning';
import { getCustomChapterTemplate, validateCustomChapter } from '../utils/curriculumLoader';

interface UnitExtensionViewProps {
  allChapters: Chapter[];
  customChapters: Chapter[];
  learningState: LearningState;
  onAddCustomChapter: (chapter: Chapter) => void;
  onDeleteCustomChapter: (chapterId: string) => void;
  onOpenChapter: (chapterId: string) => void;
}

export const UnitExtensionView: React.FC<UnitExtensionViewProps> = ({
  allChapters,
  customChapters,
  learningState,
  onAddCustomChapter,
  onDeleteCustomChapter,
  onOpenChapter,
}) => {
  const [jsonInput, setJsonInput] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleLoadTemplate = () => {
    setJsonInput(getCustomChapterTemplate());
    setErrors([]);
    setSuccessMsg(null);
  };

  const handleImport = () => {
    setErrors([]);
    setSuccessMsg(null);
    if (!jsonInput.trim()) {
      setErrors(['请先粘贴单元 JSON 或点击「填入标准模板」。']);
      return;
    }
    try {
      const parsed = JSON.parse(jsonInput);
      const res = validateCustomChapter(parsed, allChapters.length);
      if (!res.valid || !res.chapter) {
        setErrors(res.errors);
        return;
      }
      onAddCustomChapter(res.chapter);
      setSuccessMsg(`成功导入扩展单元「${res.chapter.code} · ${res.chapter.title}」（含 ${res.chapter.units.length} 个知识点、${res.chapter.exercises.length} 道练习题）。`);
      setJsonInput('');
    } catch (err) {
      setErrors([`JSON 语法解析失败：${err instanceof Error ? err.message : String(err)}`]);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setJsonInput(String(reader.result ?? ''));
      setErrors([]);
      setSuccessMsg(null);
    };
    reader.readAsText(file);
  };

  const handleExportProgress = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      learningState,
      customChapters,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `infosci-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-[1160px] px-4 sm:px-6 py-6 space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-sky-700">
              高内聚低耦合 · 课程数据驱动架构
            </div>
            <h1 className="mt-1 font-editorial text-2xl font-bold text-slate-950">扩展新单元与数据管理</h1>
            <p className="mt-1 text-xs text-slate-600 max-w-2xl leading-relaxed">
              后续补充新课件（如采样定理、DFT/FFT、卡尔曼滤波、控制论、生命信息学）时，无需修改任何界面代码——只需按统一 JSON 结构导入，即可自动复用全部 Markdown/LaTeX 精讲、费曼输出、SM-2 遗忘曲线、错题本与本地 AI 伴学能力。
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportProgress}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            导出学习进度与自定义单元备份
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: JSON Importer */}
        <section className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
              <FilePlus2 className="h-4 w-4 text-sky-700" />
              导入新课程单元（JSON）
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleLoadTemplate}
                className="inline-flex items-center gap-1 rounded border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-medium text-sky-800 hover:bg-sky-100 cursor-pointer"
              >
                <Code2 className="h-3.5 w-3.5" />
                填入 Lect.09 采样定理模板
              </button>
              <label className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer">
                <Upload className="h-3.5 w-3.5" />
                读取 .json 文件
                <input type="file" accept=".json,application/json" onChange={handleFileUpload} className="hidden" />
              </label>
            </div>
          </div>

          <textarea
            rows={15}
            value={jsonInput}
            onChange={(e) => setJsonInput(e.target.value)}
            placeholder='粘贴符合 Chapter Schema 的 JSON，或点击右上角「填入 Lect.09 采样定理模板」直接试运行...'
            className="w-full rounded-lg border border-slate-300 bg-slate-50/50 p-3 font-mono text-xs leading-relaxed text-slate-800 focus:border-sky-600 focus:bg-white focus:outline-none"
          />

          {errors.length > 0 && (
            <div className="rounded-md border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 space-y-1">
              {errors.map((e, i) => (
                <div key={i}>• {e}</div>
              ))}
            </div>
          )}

          {successMsg && (
            <div className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>{successMsg}</span>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleImport}
              className="rounded-md bg-sky-700 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-800 cursor-pointer"
            >
              校验并热加载到课程路线
            </button>
          </div>
        </section>

        {/* Right: Installed Custom Units & Schema Tips */}
        <section className="lg:col-span-5 space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900">
              已扩展的自定义单元 ({customChapters.length})
            </h2>
            {customChapters.length === 0 ? (
              <p className="text-xs text-slate-500 leading-relaxed">
                当前仅加载了内置的 8 个核心单元（覆盖 Lect.01 ~ Lect.08 全部 12 份课件）。点击左侧「填入模板」并导入，即可立刻体验动态扩展能力。
              </p>
            ) : (
              <div className="space-y-2">
                {customChapters.map((ch) => (
                  <div
                    key={ch.id}
                    className="flex items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50/70 px-3 py-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenChapter(ch.id)}
                      className="text-left min-w-0 cursor-pointer group"
                    >
                      <div className="text-xs font-semibold text-slate-900 group-hover:text-sky-800 truncate">
                        <span className="font-mono text-sky-700 mr-1.5">{ch.code}</span>
                        {ch.title}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {ch.units.length} 个知识点 · {ch.exercises.length} 道练习
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteCustomChapter(ch.id)}
                      aria-label={`删除 ${ch.title}`}
                      className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-2 text-xs text-slate-600 leading-relaxed">
            <h3 className="text-sm font-semibold text-slate-900">快速制作新单元的功利工作流</h3>
            <ol className="list-decimal pl-4 space-y-1.5">
              <li>将新课件 PDF 丢给本地或任意大模型，附上左侧的模板 JSON 作为输出格式约束。</li>
              <li>要求模型按「核心本质 + 直觉 + Markdown/LaTeX 推导 + 闭卷易错陷阱 + 费曼题 + 3~4 道闭卷练习」生成 JSON。</li>
              <li>粘贴到左侧导入框，点击热加载即可立刻开始学、练、复习与错题特训。</li>
            </ol>
          </div>
        </section>
      </div>
    </div>
  );
};
