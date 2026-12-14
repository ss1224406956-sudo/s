import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Newspaper, Printer, X } from 'lucide-react';
import type { TownGazette } from '../types';

interface GazetteModalProps {
  open: boolean;
  gazettes: TownGazette[];
  onClose: () => void;
  onPublishSpecial: () => void;
}

export function GazetteModal({
  open,
  gazettes,
  onClose,
  onPublishSpecial,
}: GazetteModalProps) {
  const [selectedIndex, setSelectedIndex] = useState(0);

  useEffect(() => {
    if (open) {
      setSelectedIndex(0);
    }
  }, [open, gazettes.length]);

  if (!open) return null;

  const issue = gazettes[selectedIndex] ?? gazettes[0] ?? null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-950/78 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="小镇早报"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[780px] max-h-[90vh] flex flex-col bg-[#141720] border-2 border-amber-400/50 rounded-xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Control Bar */}
        <div className="flex items-center justify-between gap-3 px-4 py-2.5 bg-[#0C0F17] border-b border-slate-800">
          <div className="flex items-center gap-2 text-xs text-slate-300">
            <Newspaper className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="font-medium">小镇早报归档</span>
            {gazettes.length > 1 && (
              <div className="flex items-center gap-1 ml-2 pl-2 border-l border-slate-800">
                <button
                  type="button"
                  disabled={selectedIndex >= gazettes.length - 1}
                  onClick={() => setSelectedIndex((i) => Math.min(gazettes.length - 1, i + 1))}
                  className="p-1 text-slate-400 hover:text-slate-100 disabled:opacity-35 rounded transition-colors"
                  aria-label="上一期"
                  title="上一期"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="font-mono text-[11px] text-amber-300 tabular-nums px-1">
                  第 {issue?.issueNumber ?? 1} 期 / 共 {gazettes.length} 期
                </span>
                <button
                  type="button"
                  disabled={selectedIndex <= 0}
                  onClick={() => setSelectedIndex((i) => Math.max(0, i - 1))}
                  className="p-1 text-slate-400 hover:text-slate-100 disabled:opacity-35 rounded transition-colors"
                  aria-label="下一期"
                  title="下一期"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onPublishSpecial}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              即时刊印今日特刊
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-100 hover:bg-slate-800 rounded-lg transition-colors"
              aria-label="关闭早报"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Village Broadsheet Paper Body */}
        <div className="flex-1 overflow-y-auto p-6 bg-[#171B26] text-slate-100">
          {!issue ? (
            <div className="py-16 text-center space-y-3">
              <p className="text-sm text-slate-400">尚未刊印任何一期《小镇早报》</p>
              <button
                type="button"
                onClick={onPublishSpecial}
                className="px-4 py-2 text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors"
              >
                立即刊印创刊号
              </button>
            </div>
          ) : (
            <article className="space-y-5">
              {/* Broadsheet Masthead */}
              <header className="border-y-2 border-amber-400/60 py-3 space-y-2">
                <div className="flex items-center justify-between text-[11px] font-mono text-amber-300/90 tabular-nums">
                  <span>NO.{String(issue.issueNumber).padStart(3, '0')} · 第 {issue.day} 天版</span>
                  <span className="hidden sm:inline">小镇报社手印馆 · 田园像素版</span>
                  <span>{issue.publishedTime}</span>
                </div>
                <div className="text-center py-1">
                  <h2 className="text-3xl sm:text-4xl font-black tracking-[0.22em] text-amber-50 font-[var(--font-display)]">
                    小镇早报
                  </h2>
                  <p className="text-[11px] tracking-[0.28em] text-slate-400 font-mono mt-1 uppercase">
                    VILLAGE SANDBOX · DAILY GAZETTE
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-700/80 text-xs text-slate-300">
                  <span>气象台播报：{issue.weatherLabel}</span>
                  <span className="font-mono text-slate-400 tabular-nums">
                    在籍居民 {issue.stats.residentCount} 人 · 平均心情 {issue.stats.avgMood} · 纪事 {issue.stats.chronicleCount} 条
                  </span>
                </div>
              </header>

              {/* Lead Front-Page Headline Story */}
              <section className="p-4 sm:p-5 bg-[#101521] border border-slate-700/75 rounded-lg space-y-2.5">
                <div className="text-[11px] font-mono font-semibold text-amber-400 tracking-wider">
                  头版头条 · FRONT PAGE
                </div>
                <h3 className="text-xl sm:text-2xl font-bold text-slate-50 leading-snug font-[var(--font-display)]">
                  {issue.headline}
                </h3>
                <p className="text-xs sm:text-sm font-medium text-cyan-300/95">
                  {issue.subhead}
                </p>
                <p className="text-sm text-slate-300 leading-7 pt-1 border-t border-slate-800">
                  {issue.leadBody}
                </p>
              </section>

              {/* Lower Broadsheet 3-Column Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Col 1: Street Finds & Short Briefs */}
                <section className="md:col-span-2 p-4 bg-[#101521] border border-slate-800 rounded-lg space-y-3">
                  <h4 className="text-xs font-bold text-amber-300 tracking-wider pb-1.5 border-b border-slate-800">
                    街头速递与奇闻拾遗
                  </h4>
                  <ul className="space-y-2.5 text-xs text-slate-300 leading-relaxed">
                    {issue.streetFinds.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="font-mono text-amber-400/90 shrink-0 mt-0.5">
                          {String(idx + 1).padStart(2, '0')}.
                        </span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="pt-3 border-t border-slate-800 space-y-1.5">
                    <h4 className="text-xs font-bold text-cyan-300 tracking-wider">
                      人际风云榜
                    </h4>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {issue.relationshipSpotlight}
                    </p>
                  </div>
                </section>

                {/* Col 2: Hottest District & Quote of the Day */}
                <div className="space-y-4">
                  <section className="p-4 bg-[#101521] border border-slate-800 rounded-lg space-y-2">
                    <h4 className="text-xs font-bold text-emerald-300 tracking-wider pb-1.5 border-b border-slate-800">
                      今日最热地标
                    </h4>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-base font-bold text-slate-100">
                        {issue.hottestZoneName}
                      </span>
                      <span className="text-xs font-mono text-emerald-300 tabular-nums">
                        {issue.hottestZoneCount} 人聚集
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      {issue.hottestZoneNote}
                    </p>
                  </section>

                  <section className="p-4 bg-[#121928] border border-amber-500/35 rounded-lg space-y-2">
                    <h4 className="text-xs font-bold text-amber-300 tracking-wider">
                      街坊今日热评
                    </h4>
                    <blockquote className="text-xs text-slate-200 leading-relaxed italic">
                      “{issue.residentQuote.text}”
                    </blockquote>
                    <div className="text-[11px] text-slate-400 text-right">
                      —— {issue.residentQuote.npcName}（{issue.residentQuote.npcRole}）
                    </div>
                  </section>
                </div>
              </div>
            </article>
          )}
        </div>
      </div>
    </div>
  );
}
