import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, BookOpen, Heart, RotateCcw, Send, Trash2, X } from 'lucide-react';
import type { ActiveEvent, NpcGender, NpcMemory, NpcState } from '../types';
import { ZONE_MAP } from '../simulation/townData';
import {
  GENDER_META,
  getSuggestedRelationPresets,
  isRomanticRelation,
} from '../simulation/relationships';
import { generateResidentDiarySummary } from '../simulation/sandboxOps';
import { NpcPixelAvatar } from './NpcPixelAvatar';
import { NpcVoiceCallPanel, type NpcVoiceCallHandle } from './NpcVoiceCallPanel';

interface NpcDrawerProps {
  npc: NpcState;
  allNpcs: NpcState[];
  activeEvent: ActiveEvent | null;
  townTime: string;
  sending: boolean;
  error: string | null;
  onClose: () => void;
  onSendMessage: (npcId: string, text: string) => void;
  onVoiceTurnComplete: (npcId: string, userText: string, npcReply: string) => void;
  onSelectOtherNpc: (npcId: string) => void;
  onSetRelationship: (npcAId: string, npcBId: string, relation: string, affinity: number) => void;
  onUpdateNpcGender: (npcId: string, gender: NpcGender) => void;
  onClearError: () => void;
  onDeleteNpc: (npcId: string) => void;
}

export function NpcDrawer({
  npc,
  allNpcs,
  activeEvent,
  townTime,
  sending,
  error,
  onClose,
  onSendMessage,
  onVoiceTurnComplete,
  onSelectOtherNpc,
  onSetRelationship,
  onUpdateNpcGender,
  onClearError,
  onDeleteNpc,
}: NpcDrawerProps) {
  const [tab, setTab] = useState<'chat' | 'diary' | 'profile'>('chat');
  const [input, setInput] = useState('');
  const [lastFailedText, setLastFailedText] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [voiceCallLive, setVoiceCallLive] = useState(false);
  const [editRelTargetId, setEditRelTargetId] = useState<string>('');
  const endRef = useRef<HTMLDivElement | null>(null);
  const voiceCallRef = useRef<NpcVoiceCallHandle | null>(null);

  const otherNpcs = useMemo(
    () => allNpcs.filter((n) => n.id !== npc.id),
    [allNpcs, npc.id],
  );

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [npc.chatHistory.length, sending, tab]);

  useEffect(() => {
    setLastFailedText(null);
    setConfirmDelete(false);
    setEditRelTargetId((prev) =>
      otherNpcs.some((n) => n.id === prev) ? prev : otherNpcs[0]?.id ?? '',
    );
    onClearError();
  }, [npc.id, otherNpcs, onClearError]);

  const genderMeta = GENDER_META[npc.gender];
  const editTargetNpc = otherNpcs.find((n) => n.id === editRelTargetId) ?? otherNpcs[0] ?? null;
  const suggestedPresets = useMemo(
    () =>
      editTargetNpc
        ? getSuggestedRelationPresets(npc.gender, editTargetNpc.gender)
        : [],
    [npc.gender, editTargetNpc],
  );

  const zone = ZONE_MAP[npc.currentZoneId];

  const diarySummary = useMemo(() => generateResidentDiarySummary(npc), [npc]);

  const groupedMemories = useMemo(() => {
    const groups: { dayLabel: string; items: NpcMemory[] }[] = [];
    const byDay = new Map<string, NpcMemory[]>();
    for (const mem of [...npc.memories].reverse()) {
      const match = mem.time.match(/^第\d+天/);
      const dayLabel = match ? match[0] : '近期记录';
      const arr = byDay.get(dayLabel);
      if (arr) arr.push(mem);
      else byDay.set(dayLabel, [mem]);
    }
    for (const [dayLabel, items] of byDay.entries()) {
      groups.push({ dayLabel, items });
    }
    return groups;
  }, [npc.memories]);

  const quickPrompts = activeEvent
    ? [
        `你对刚才「${activeEvent.title}」怎么看？`,
        '你现在打算去哪儿？',
        '小镇最近还有什么新鲜事吗？',
      ]
    : [
        '你好，今天在小镇过得怎么样？',
        '你现在正在忙什么呢？',
        '聊聊你认识的其他乡邻吧。',
      ];

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || sending) return;
    if (voiceCallRef.current?.sendTextToVoiceCall(trimmed)) {
      setInput('');
      return;
    }
    setLastFailedText(trimmed);
    setInput('');
    onSendMessage(npc.id, trimmed);
  };

  const handleRetry = () => {
    if (!lastFailedText || sending) return;
    onClearError();
    onSendMessage(npc.id, lastFailedText);
  };

  return (
    <aside
      aria-label={`${npc.name} 居民档案与对话`}
      className="fixed top-14 right-3 bottom-3 w-[380px] max-w-[calc(100vw-24px)] z-30 flex flex-col bg-[#121A2A]/95 backdrop-blur-md border border-slate-700/60 rounded-xl shadow-2xl overflow-hidden"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 p-4 border-b border-slate-800/90">
        <div className="flex items-center gap-3 min-w-0">
          <NpcPixelAvatar appearance={npc.appearance} size={46} />
          <div className="min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="text-base font-semibold text-slate-100 truncate font-[var(--font-display)]">
                {npc.name}
              </h2>
              <button
                type="button"
                onClick={() =>
                  onUpdateNpcGender(npc.id, npc.gender === 'male' ? 'female' : 'male')
                }
                className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[11px] font-medium rounded border transition-opacity hover:opacity-85 shrink-0 ${genderMeta.badgeCls}`}
                title="点击切换人物性别"
                aria-label={`当前性别：${genderMeta.label}，点击切换`}
              >
                <span>{genderMeta.symbol}</span>
                <span>{genderMeta.label}</span>
              </button>
            </div>
            <p className="text-xs text-slate-400 truncate mt-0.5">
              <span>{npc.role}</span>
              <span className="mx-1.5 text-slate-600" aria-hidden="true">·</span>
              <span>{zone.name}</span>
              <span className="mx-1.5 text-slate-600" aria-hidden="true">·</span>
              <span className="text-cyan-300 tabular-nums">
                {npc.moodLabel} {npc.moodScore}
              </span>
            </p>
            <p className="text-xs text-slate-500 truncate mt-0.5">
              当前：{npc.currentActivity}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {confirmDelete ? (
            <button
              type="button"
              onClick={() => onDeleteNpc(npc.id)}
              className="px-2.5 py-1.5 text-xs font-medium text-white bg-rose-600 hover:bg-rose-500 rounded-lg transition-colors whitespace-nowrap"
            >
              确认删除
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="p-2 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors"
              aria-label={`删除居民 ${npc.name}`}
              title="删除该居民"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-100 hover:bg-slate-800 rounded-lg transition-colors"
            aria-label="关闭面板"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Segmented Tabs */}
      <div className="px-4 pt-3 pb-2 border-b border-slate-800/80">
        <div className="grid grid-cols-3 gap-1 p-1 bg-[#0B101B] rounded-lg">
          <button
            type="button"
            onClick={() => setTab('chat')}
            className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === 'chat'
                ? 'bg-slate-800 text-slate-100'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            实时对话
          </button>
          <button
            type="button"
            onClick={() => setTab('diary')}
            className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === 'diary'
                ? 'bg-slate-800 text-amber-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            人生日记
          </button>
          <button
            type="button"
            onClick={() => setTab('profile')}
            className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === 'profile'
                ? 'bg-slate-800 text-slate-100'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            档案关系
          </button>
        </div>
      </div>

      {/* Tab Body */}
      {tab === 'chat' ? (
        <div className="flex-1 flex flex-col min-h-0">
          <NpcVoiceCallPanel
            ref={voiceCallRef}
            npc={npc}
            activeEvent={activeEvent}
            townTime={townTime}
            onVoiceTurnComplete={onVoiceTurnComplete}
            onLiveStateChange={setVoiceCallLive}
          />
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3.5">
            {npc.chatHistory.length === 0 ? (
              <div className="py-4 space-y-4">
                <div className="text-sm text-slate-300 leading-relaxed">
                  {npc.bio}
                </div>
                <div className="text-xs text-slate-400">
                  作为小镇的神秘观测者，你可以随时向 {npc.name} 传话。你的对话会实时写入 TA 的记忆，并影响 TA 的情绪与去向。
                </div>
                <div className="space-y-1.5 pt-1">
                  <div className="text-xs text-slate-500">快捷开场</div>
                  {quickPrompts.map((q) => (
                    <button
                      key={q}
                      type="button"
                      disabled={sending}
                      onClick={() => {
                        if (voiceCallRef.current?.sendTextToVoiceCall(q)) return;
                        setLastFailedText(q);
                        onSendMessage(npc.id, q);
                      }}
                      className="w-full text-left px-3 py-2 text-xs text-slate-300 bg-[#0D1422] hover:bg-slate-800/90 border border-slate-800 rounded-lg transition-colors disabled:opacity-50"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              npc.chatHistory.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    msg.sender === 'player' ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={`max-w-[86%] px-3.5 py-2.5 text-sm leading-relaxed rounded-xl ${
                      msg.sender === 'player'
                        ? 'bg-cyan-500/20 text-cyan-50 border border-cyan-500/30'
                        : 'bg-[#192338] text-slate-100 border border-slate-700/70'
                    }`}
                  >
                    {msg.text}
                  </div>
                  <span className="text-[11px] text-slate-500 mt-1 px-1 tabular-nums">
                    {msg.sender === 'player' ? '观测者' : npc.name} · {msg.time}
                  </span>
                </div>
              ))
            )}

            {sending && (
              <div className="flex items-start">
                <div className="px-3.5 py-2.5 text-xs text-slate-400 bg-[#192338] border border-slate-700/60 rounded-xl">
                  {npc.name} 正在思索回应…
                </div>
              </div>
            )}

            {error && (
              <div className="p-3 bg-rose-950/50 border border-rose-500/40 rounded-lg text-xs text-rose-200 space-y-2">
                <p>{error}</p>
                {lastFailedText && (
                  <button
                    type="button"
                    onClick={handleRetry}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-rose-500/20 hover:bg-rose-500/30 text-rose-100 rounded-md transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    重新发送
                  </button>
                )}
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Composer */}
          <form
            onSubmit={handleSubmit}
            className="p-3 border-t border-slate-800/90 bg-[#0E1524] flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                voiceCallLive
                  ? `通话中：直接说话，或打字让 ${npc.name} 语音回复…`
                  : `对 ${npc.name} 说点什么…`
              }
              disabled={sending}
              className="flex-1 min-w-0 bg-[#151F33] text-sm text-slate-100 placeholder:text-slate-500 px-3.5 py-2.5 rounded-lg border border-slate-700/70 focus:outline-none focus:border-cyan-500/80 transition-colors"
            />
            <button
              type="submit"
              disabled={!input.trim() || sending}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 disabled:bg-slate-700 disabled:text-slate-400 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              发送
            </button>
          </form>
        </div>
      ) : tab === 'diary' ? (
        <div className="flex-1 overflow-y-auto p-4 space-y-5 text-sm">
          {/* First-person Mood Journal Reflection */}
          <section className="p-3.5 bg-[#0D1423] border border-amber-500/30 rounded-xl space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-amber-300">
                <BookOpen className="w-3.5 h-3.5" />
                {npc.name} 的今日心境手记
              </span>
              <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                心情 {npc.moodScore} · {npc.moodLabel}
              </span>
            </div>
            <p className="text-xs text-slate-200 leading-6">{diarySummary}</p>
          </section>

          {/* Day-Grouped Life Timeline */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-400">
                人生时间线（{npc.memories.length} 条印记）
              </h3>
            </div>

            {groupedMemories.map((group) => (
              <div key={group.dayLabel} className="space-y-2.5">
                <div className="text-[11px] font-mono font-semibold text-cyan-300/90 tracking-wide">
                  {group.dayLabel}
                </div>
                <ol className="relative border-l border-slate-700/80 ml-1.5 pl-4 space-y-3">
                  {group.items.map((mem) => {
                    const kindLabel =
                      mem.kind === 'event'
                        ? '事件'
                        : mem.kind === 'chat'
                          ? '对话'
                          : mem.kind === 'encounter'
                            ? '奇遇'
                            : mem.kind === 'prop'
                              ? '拾宝'
                              : '日常';
                    const dotColor =
                      mem.kind === 'event'
                        ? 'bg-amber-400'
                        : mem.kind === 'chat'
                          ? 'bg-cyan-400'
                          : mem.kind === 'encounter'
                            ? 'bg-emerald-400'
                            : mem.kind === 'prop'
                              ? 'bg-orange-400'
                              : 'bg-slate-400';
                    const clockOnly = mem.time.replace(/^第\d+天\s*/, '');
                    return (
                      <li key={mem.id} className="relative text-xs leading-relaxed">
                        <span
                          className={`absolute -left-[21px] top-1.5 w-2 h-2 rounded-full ${dotColor}`}
                          aria-hidden="true"
                        />
                        <div className="flex items-center gap-2 text-[11px] text-slate-500">
                          <span className="font-mono tabular-nums">{clockOnly || mem.time}</span>
                          <span aria-hidden="true">·</span>
                          <span className="text-slate-400">{kindLabel}</span>
                        </div>
                        <p className="text-slate-200 mt-0.5">{mem.text}</p>
                      </li>
                    );
                  })}
                </ol>
              </div>
            ))}
          </section>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-4 space-y-5 text-sm">
          {/* Bio & Personality */}
          <section className="space-y-1.5">
            <h3 className="text-xs font-semibold text-slate-400">个人简介</h3>
            <p className="text-slate-200 leading-relaxed">{npc.bio}</p>
            <p className="text-xs text-slate-400 pt-1">
              性格特征：{npc.personality}
            </p>
          </section>

          <hr className="border-slate-800/80" />

          {/* Relationships */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-semibold text-slate-400">人际关系网</h3>
            <div className="space-y-1.5">
              {npc.relationships.map((rel) => {
                const peer = allNpcs.find((n) => n.id === rel.targetId);
                const romantic = isRomanticRelation(rel.relation);
                return (
                  <button
                    key={rel.targetId}
                    type="button"
                    onClick={() => onSelectOtherNpc(rel.targetId)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-lg transition-colors text-left border ${
                      romantic
                        ? 'bg-pink-500/8 hover:bg-pink-500/15 border-pink-500/25'
                        : 'bg-[#0D1422] hover:bg-slate-800/80 border-transparent'
                    }`}
                  >
                    <div className="min-w-0 flex items-center gap-1.5">
                      {romantic && <Heart className="w-3.5 h-3.5 text-pink-400 shrink-0" />}
                      <span className="text-sm font-medium text-slate-100 truncate">
                        {rel.targetName}
                      </span>
                      {peer && (
                        <span className={`text-xs shrink-0 ${GENDER_META[peer.gender].textCls}`}>
                          {GENDER_META[peer.gender].symbol}
                        </span>
                      )}
                      <span className="text-slate-600" aria-hidden="true">·</span>
                      <span
                        className={`text-xs truncate ${
                          romantic ? 'text-pink-300 font-medium' : 'text-slate-400'
                        }`}
                      >
                        {rel.relation}
                      </span>
                    </div>
                    <div
                      className={`flex items-center gap-1.5 text-xs tabular-nums shrink-0 ${
                        romantic ? 'text-pink-300' : 'text-cyan-300'
                      }`}
                    >
                      <span>好感 {rel.affinity}</span>
                      <ArrowUpRight className="w-3.5 h-3.5 text-slate-500" />
                    </div>
                  </button>
                );
              })}
            </div>

            {editTargetNpc && (
              <div className="p-3 bg-[#0C1322] border border-slate-800/90 rounded-lg space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-300">调整 / 新增关系</span>
                  <span className="text-[11px] text-slate-500">
                    {npc.gender !== editTargetNpc.gender ? '异性关系推荐' : '同性关系推荐'}
                  </span>
                </div>
                <select
                  value={editTargetNpc.id}
                  onChange={(e) => setEditRelTargetId(e.target.value)}
                  aria-label="选择要设定关系的居民"
                  className="w-full bg-[#131C2E] text-xs text-slate-100 px-2.5 py-1.5 rounded-md border border-slate-700/75 focus:outline-none focus:border-pink-400"
                >
                  {otherNpcs.map((other) => (
                    <option key={other.id} value={other.id}>
                      {GENDER_META[other.gender].symbol} {other.name} · {other.role}
                    </option>
                  ))}
                </select>
                <div className="flex flex-wrap gap-1.5">
                  {suggestedPresets.slice(0, 9).map((preset) => {
                    const currentRel = npc.relationships.find(
                      (r) => r.targetId === editTargetNpc.id,
                    );
                    const isCurrent = currentRel?.relation === preset.label;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() =>
                          onSetRelationship(
                            npc.id,
                            editTargetNpc.id,
                            preset.label,
                            preset.affinity,
                          )
                        }
                        className={`px-2 py-1 text-[11px] rounded-md border transition-colors ${
                          isCurrent
                            ? preset.category === 'romantic'
                              ? 'bg-pink-500/25 border-pink-400 text-pink-200 font-medium'
                              : 'bg-cyan-500/20 border-cyan-400 text-cyan-200 font-medium'
                            : preset.category === 'romantic'
                              ? 'bg-pink-500/8 border-pink-500/25 text-pink-300/90 hover:bg-pink-500/18'
                              : 'bg-[#131C2E] border-slate-700/70 text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          <hr className="border-slate-800/80" />

          {/* Memories */}
          <section className="space-y-2">
            <h3 className="text-xs font-semibold text-slate-400">
              近期记忆（{npc.memories.length}）
            </h3>
            <ul className="space-y-2.5">
              {[...npc.memories].reverse().map((mem) => (
                <li key={mem.id} className="text-xs leading-relaxed">
                  <div className="text-slate-500 tabular-nums">{mem.time}</div>
                  <div className="text-slate-200 mt-0.5">{mem.text}</div>
                </li>
              ))}
            </ul>
          </section>

          <hr className="border-slate-800/80" />

          {/* Daily Schedule */}
          <section className="space-y-2">
            <h3 className="text-xs font-semibold text-slate-400">日常作息</h3>
            <div className="space-y-1.5 text-xs">
              {npc.schedule.map((slot, i) => (
                <div
                  key={`${slot.startHour}_${i}`}
                  className="flex items-baseline justify-between gap-2 text-slate-300"
                >
                  <span className="font-mono text-slate-500 tabular-nums shrink-0">
                    {String(slot.startHour).padStart(2, '0')}:00–
                    {String(slot.endHour).padStart(2, '0')}:00
                  </span>
                  <span className="truncate text-right">
                    {ZONE_MAP[slot.zoneId].name} · {slot.activity}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </aside>
  );
}
