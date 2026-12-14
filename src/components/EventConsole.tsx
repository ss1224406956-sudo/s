import { useState } from 'react';
import { Loader2, Send, X } from 'lucide-react';
import type { ZoneId } from '../types';
import { EVENT_INSPIRATIONS, TOWN_ZONES } from '../simulation/townData';

interface EventConsoleProps {
  open: boolean;
  submitting: boolean;
  error: string | null;
  onClose: () => void;
  onSubmitEvent: (prompt: string, scopeZoneId: ZoneId | 'all') => Promise<boolean>;
  onClearError: () => void;
}

export function EventConsole({
  open,
  submitting,
  error,
  onClose,
  onSubmitEvent,
  onClearError,
}: EventConsoleProps) {
  const [prompt, setPrompt] = useState('');
  const [scopeZoneId, setScopeZoneId] = useState<ZoneId | 'all'>('all');

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = prompt.trim();
    if (!trimmed || submitting) return;
    const ok = await onSubmitEvent(trimmed, scopeZoneId);
    if (ok) {
      setPrompt('');
      onClose();
    }
  };

  return (
    <div
      role="dialog"
      aria-label="自定义沙盘事件控制台"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[620px] max-w-[calc(100vw-24px)] bg-[#121A2A]/96 backdrop-blur-md border border-slate-700/75 rounded-xl shadow-2xl overflow-hidden"
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800/90">
        <div>
          <h2 className="text-sm font-semibold text-slate-100">投放自定义沙盘事件</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            输入任意脑洞剧情，小镇天气光影与 14 名居民的行动、对话和记忆将实时演化。
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            onClearError();
            onClose();
          }}
          className="p-2 text-slate-400 hover:text-slate-100 hover:bg-slate-800 rounded-lg transition-colors"
          aria-label="关闭事件控制台"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="p-4 space-y-3.5">
        {/* Inspiration quick-fills */}
        <div className="space-y-1.5">
          <div className="text-xs text-slate-500">灵感示例（点击填入并可自由改写）</div>
          <div className="flex flex-wrap gap-1.5">
            {EVENT_INSPIRATIONS.map((item) => (
              <button
                key={item.label}
                type="button"
                disabled={submitting}
                onClick={() => {
                  setPrompt(item.prompt);
                  setScopeZoneId(item.scope);
                  onClearError();
                }}
                className="px-2.5 py-1.5 text-xs text-slate-300 bg-[#0B101B] hover:bg-slate-800 border border-slate-800 rounded-lg transition-colors whitespace-nowrap"
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Custom Scenario Input */}
        <textarea
          rows={3}
          value={prompt}
          onChange={(e) => {
            setPrompt(e.target.value);
            if (error) onClearError();
          }}
          disabled={submitting}
          placeholder="例如：天空突然降下一场发光的蓝色电子雨，月光居酒屋门口出现一台神秘时光贩卖机……"
          className="w-full bg-[#0B101B] text-sm text-slate-100 placeholder:text-slate-500 p-3 rounded-lg border border-slate-700/75 focus:outline-none focus:border-cyan-500/80 resize-none leading-relaxed"
        />

        {error && (
          <div className="px-3 py-2 bg-rose-950/50 border border-rose-500/40 rounded-lg text-xs text-rose-200">
            {error}
          </div>
        )}

        {/* Scope & Submit */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2 text-xs">
            <label htmlFor="event-scope" className="text-slate-400 whitespace-nowrap">
              影响范围
            </label>
            <select
              id="event-scope"
              value={scopeZoneId}
              disabled={submitting}
              onChange={(e) => setScopeZoneId(e.target.value as ZoneId | 'all')}
              className="bg-[#0B101B] text-slate-200 text-xs px-2.5 py-2 rounded-lg border border-slate-700/75 focus:outline-none focus:border-cyan-500/80"
            >
              <option value="all">全城同步</option>
              {TOWN_ZONES.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-3.5 py-2 text-xs font-medium text-slate-300 hover:text-slate-100 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={!prompt.trim() || submitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 disabled:bg-slate-700 disabled:text-slate-400 rounded-lg transition-colors whitespace-nowrap"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  正在推演全城反应…
                </>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5" />
                  投放事件
                </>
              )}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
