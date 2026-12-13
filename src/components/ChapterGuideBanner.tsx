import React, { useState } from 'react';
import { ChevronDown, ChevronRight, ExternalLink, PlayCircle, Route } from 'lucide-react';
import type { ChapterBridgeGuide } from '../types/learning';

interface ChapterGuideBannerProps {
  chapterCode: string;
  chapterTitle: string;
  guide: ChapterBridgeGuide;
}

export const ChapterGuideBanner: React.FC<ChapterGuideBannerProps> = ({
  chapterCode,
  chapterTitle,
  guide,
}) => {
  const [videosOpen, setVideosOpen] = useState(false);

  return (
    <section
      aria-label="本章主线与配套视频引导"
      className="rounded-xl border border-slate-200 bg-white overflow-hidden"
    >
      <div className="px-4 py-3.5 sm:px-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1 font-semibold text-sky-800">
              <Route className="h-3.5 w-3.5" />
              {chapterCode} 主线衔接
            </span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{chapterTitle}</span>
          </div>
          <p className="text-sm text-slate-800 leading-relaxed">{guide.fromPrevious}</p>
          <p className="text-xs text-slate-600 leading-relaxed">
            <span className="font-semibold text-slate-800">本章目标：</span>
            {guide.chapterMission}
            <span className="mx-1.5 text-slate-300">|</span>
            <span className="font-semibold text-slate-800">闭卷拿分点：</span>
            {guide.examPayoff}
          </p>
        </div>

        <button
          type="button"
          aria-expanded={videosOpen}
          onClick={() => setVideosOpen((v) => !v)}
          className="inline-flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:border-sky-400 hover:bg-sky-50/60 hover:text-sky-900 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
        >
          <span className="inline-flex items-center gap-1.5">
            <PlayCircle className="h-4 w-4 text-sky-700" />
            先看 10 分钟配套视频（{guide.videos.length}）
          </span>
          {videosOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
        </button>
      </div>

      {videosOpen && (
        <div className="border-t border-slate-200 bg-slate-50/60 px-4 py-3.5 sm:px-5 space-y-2.5">
          <div className="text-xs text-slate-600">
            如果觉得抽象，强烈建议先花 10 分钟看一眼下面任意一个可视化视频建立画面感，再回来按 4 步闯关手算：
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {guide.videos.map((v) => (
              <a
                key={v.title}
                href={v.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-3 hover:border-sky-400 transition-colors"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900 group-hover:text-sky-800 leading-snug">
                      {v.title}
                    </span>
                    <ExternalLink className="h-3.5 w-3.5 text-slate-400 group-hover:text-sky-700 shrink-0 mt-0.5" />
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                    <span className="font-medium text-sky-800">{v.platform}</span>
                    <span aria-hidden="true">·</span>
                    <span>{v.creator}</span>
                    <span aria-hidden="true">·</span>
                    <span>{v.durationHint}</span>
                  </div>
                </div>
                <p className="mt-1.5 text-[11px] text-slate-600 leading-relaxed">{v.focus}</p>
              </a>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
