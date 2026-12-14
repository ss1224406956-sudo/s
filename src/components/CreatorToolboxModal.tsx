import { useEffect, useState } from 'react';
import {
  Crosshair,
  Gift,
  Heart,
  HeartHandshake,
  MapPin,
  Sparkles,
  Swords,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type { MeetupTone, NpcState, StreetProp, StreetPropKind, ZoneId } from '../types';
import { TOWN_ZONES, ZONE_MAP } from '../simulation/townData';
import { STREET_PROP_CATALOG } from '../simulation/sandboxOps';
import {
  GENDER_META,
  getSuggestedRelationPresets,
  isRomanticRelation,
} from '../simulation/relationships';
import { NpcPixelAvatar } from './NpcPixelAvatar';

interface CreatorToolboxModalProps {
  open: boolean;
  npcs: NpcState[];
  activeProps: StreetProp[];
  onClose: () => void;
  onArrangeMeetup: (npcAId: string, npcBId: string, zoneId: ZoneId, tone: MeetupTone) => void;
  onSetRelationship: (npcAId: string, npcBId: string, relation: string, affinity: number) => void;
  onStartCanvasDrop: (kind: StreetPropKind) => void;
  onDropPropInZone: (kind: StreetPropKind, zoneId: ZoneId) => void;
  onRemoveProp: (propId: string) => void;
}

export function CreatorToolboxModal({
  open,
  npcs,
  activeProps,
  onClose,
  onArrangeMeetup,
  onSetRelationship,
  onStartCanvasDrop,
  onDropPropInZone,
  onRemoveProp,
}: CreatorToolboxModalProps) {
  const [tab, setTab] = useState<'meetup' | 'props'>('meetup');
  const [npcAId, setNpcAId] = useState<string>('');
  const [npcBId, setNpcBId] = useState<string>('');
  const [meetupZone, setMeetupZone] = useState<ZoneId>('plaza');
  const [meetupTone, setMeetupTone] = useState<MeetupTone>('romance');
  const [propZone, setPropZone] = useState<ZoneId>('plaza');
  const [relSavedHint, setRelSavedHint] = useState<string | null>(null);

  useEffect(() => {
    if (!open || npcs.length === 0) return;
    if (!npcs.some((n) => n.id === npcAId)) {
      setNpcAId(npcs[0].id);
    }
    if (!npcs.some((n) => n.id === npcBId) || npcBId === npcAId) {
      const alt = npcs.find((n) => n.id !== (npcs.some((n) => n.id === npcAId) ? npcAId : npcs[0].id));
      setNpcBId(alt?.id ?? '');
    }
  }, [open, npcs, npcAId, npcBId]);

  if (!open) return null;

  const npcA = npcs.find((n) => n.id === npcAId);
  const npcB = npcs.find((n) => n.id === npcBId);
  const canMeet = Boolean(npcA && npcB && npcA.id !== npcB.id);
  const currentRelation =
    npcA && npcB ? npcA.relationships.find((r) => r.targetId === npcB.id) ?? null : null;
  const relationPresets =
    npcA && npcB ? getSuggestedRelationPresets(npcA.gender, npcB.gender) : [];

  const handleLaunchMeetup = () => {
    if (!canMeet || !npcA || !npcB) return;
    onArrangeMeetup(npcA.id, npcB.id, meetupZone, meetupTone);
    onClose();
  };

  const handleQuickSetRelation = (label: string, affinity: number) => {
    if (!npcA || !npcB) return;
    onSetRelationship(npcA.id, npcB.id, label, affinity);
    setRelSavedHint(`已将 ${npcA.name} 与 ${npcB.name} 设为「${label}」`);
    window.setTimeout(() => setRelSavedHint(null), 2400);
  };

  const handleRandomPair = () => {
    if (npcs.length < 2) return;
    const shuffled = [...npcs].sort(() => Math.random() - 0.5);
    setNpcAId(shuffled[0].id);
    setNpcBId(shuffled[1].id);
    setMeetupZone(TOWN_ZONES[Math.floor(Math.random() * TOWN_ZONES.length)].id);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="造物主微操工具箱"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[600px] max-h-[88vh] flex flex-col bg-[#121A2A] border border-slate-700/75 rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800/90">
          <div>
            <h2 className="text-base font-semibold text-slate-100 font-[var(--font-display)]">
              造物主微操工具箱
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              直接撮合居民约会、设定男女或亲友关系，或在街角投放奇物道具
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-100 hover:bg-slate-800 rounded-lg transition-colors"
            aria-label="关闭工具箱"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Segmented Tabs */}
        <div className="px-5 pt-3 pb-2 border-b border-slate-800/80 bg-[#0E1524]">
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#090E19] rounded-lg">
            <button
              type="button"
              onClick={() => setTab('meetup')}
              className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'meetup'
                  ? 'bg-slate-800 text-cyan-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              牵线搭桥 · 关系设定
            </button>
            <button
              type="button"
              onClick={() => setTab('props')}
              className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'props'
                  ? 'bg-slate-800 text-amber-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Gift className="w-3.5 h-3.5" />
              投放街头道具
              {activeProps.length > 0 && (
                <span className="font-mono text-[11px] text-amber-400">({activeProps.length})</span>
              )}
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {tab === 'meetup' ? (
            <div className="space-y-5">
              {npcs.length < 2 ? (
                <p className="text-sm text-slate-400 text-center py-6">
                  小镇至少需要 2 位居民才能安排碰面哦。
                </p>
              ) : (
                <>
                  {/* Two Resident Selectors with Live Pixel Previews */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-3 bg-[#0D1423] border border-slate-800 rounded-xl space-y-2.5">
                      <div className="flex items-center gap-2.5">
                        {npcA && <NpcPixelAvatar appearance={npcA.appearance} size={40} />}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between text-[11px] text-slate-400">
                            <span>居民 A</span>
                            {npcA && (
                              <span className={GENDER_META[npcA.gender].textCls}>
                                {GENDER_META[npcA.gender].symbol} {GENDER_META[npcA.gender].label}
                              </span>
                            )}
                          </div>
                          <select
                            value={npcAId}
                            onChange={(e) => setNpcAId(e.target.value)}
                            className="mt-0.5 w-full bg-[#151F33] text-xs font-medium text-slate-100 px-2.5 py-1.5 rounded-lg border border-slate-700/70 focus:outline-none focus:border-cyan-500"
                          >
                            {npcs.map((n) => (
                              <option key={n.id} value={n.id}>
                                {n.name}（{GENDER_META[n.gender].symbol}）· {n.role}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                      {npcA && (
                        <div className="text-[11px] text-slate-500 truncate">
                          当前在 {ZONE_MAP[npcA.currentZoneId]?.name}
                        </div>
                      )}
                    </div>

                    <div className="p-3 bg-[#0D1423] border border-slate-800 rounded-xl space-y-2.5">
                      <div className="flex items-center gap-2.5">
                        {npcB && <NpcPixelAvatar appearance={npcB.appearance} size={40} />}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between text-[11px] text-slate-400">
                            <span>居民 B</span>
                            {npcB && (
                              <span className={GENDER_META[npcB.gender].textCls}>
                                {GENDER_META[npcB.gender].symbol} {GENDER_META[npcB.gender].label}
                              </span>
                            )}
                          </div>
                          <select
                            value={npcBId}
                            onChange={(e) => setNpcBId(e.target.value)}
                            className="mt-0.5 w-full bg-[#151F33] text-xs font-medium text-slate-100 px-2.5 py-1.5 rounded-lg border border-slate-700/70 focus:outline-none focus:border-cyan-500"
                          >
                            {npcs
                              .filter((n) => n.id !== npcAId)
                              .map((n) => (
                                <option key={n.id} value={n.id}>
                                  {n.name}（{GENDER_META[n.gender].symbol}）· {n.role}
                                </option>
                              ))}
                          </select>
                        </div>
                      </div>
                      {npcB && (
                        <div className="text-[11px] text-slate-500 truncate">
                          当前在 {ZONE_MAP[npcB.currentZoneId]?.name}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Direct Instant Relationship Setter */}
                  {npcA && npcB && (
                    <div className="p-3.5 bg-[#0D1423] border border-slate-800 rounded-xl space-y-2.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-slate-200">
                          直接设定二人关系
                        </span>
                        <span className="text-[11px] text-slate-400">
                          当前：
                          {currentRelation ? (
                            <span
                              className={
                                isRomanticRelation(currentRelation.relation)
                                  ? 'text-pink-300 font-medium'
                                  : 'text-cyan-300 font-medium'
                              }
                            >
                              {currentRelation.relation}（好感 {currentRelation.affinity}）
                            </span>
                          ) : (
                            '暂未建立关系'
                          )}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {relationPresets.map((preset) => {
                          const isCurrent = currentRelation?.relation === preset.label;
                          return (
                            <button
                              key={preset.label}
                              type="button"
                              onClick={() => handleQuickSetRelation(preset.label, preset.affinity)}
                              className={`px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap ${
                                isCurrent
                                  ? preset.category === 'romantic'
                                    ? 'bg-pink-500/25 text-pink-100 border-pink-400'
                                    : 'bg-cyan-500/25 text-cyan-100 border-cyan-400'
                                  : preset.category === 'romantic'
                                    ? 'text-pink-200 bg-pink-500/10 hover:bg-pink-500/20 border-pink-500/30'
                                    : 'text-slate-300 bg-slate-800/75 hover:bg-slate-700 border-slate-700/70'
                              }`}
                            >
                              {preset.label}
                            </button>
                          );
                        })}
                      </div>
                      {relSavedHint && (
                        <div className="text-[11px] text-emerald-300">{relSavedHint}</div>
                      )}
                    </div>
                  )}

                  {/* Meeting District */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-medium text-slate-300">碰面地标</label>
                      <button
                        type="button"
                        onClick={handleRandomPair}
                        className="text-xs text-cyan-400 hover:text-cyan-300 transition-colors"
                      >
                        随机拉一对
                      </button>
                    </div>
                    <select
                      value={meetupZone}
                      onChange={(e) => setMeetupZone(e.target.value as ZoneId)}
                      className="w-full bg-[#0D1423] text-sm text-slate-100 px-3 py-2.5 rounded-lg border border-slate-700/70 focus:outline-none focus:border-cyan-500"
                    >
                      {TOWN_ZONES.map((z) => (
                        <option key={z.id} value={z.id}>
                          {z.name}（{z.subtitle}）
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Meetup Tone */}
                  <div className="space-y-2">
                    <div className="text-xs font-medium text-slate-300">约会 / 碰面氛围</div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {(
                        [
                          {
                            id: 'romance',
                            label: '心动约会',
                            desc: '升温暧昧/恋人',
                            icon: Heart,
                            cls: 'border-pink-500/60 bg-pink-500/15 text-pink-200',
                          },
                          {
                            id: 'bond',
                            label: '升温羁绊',
                            desc: '好感大幅提升',
                            icon: HeartHandshake,
                            cls: 'border-emerald-500/60 bg-emerald-500/12 text-emerald-200',
                          },
                          {
                            id: 'spark',
                            label: '奇遇火花',
                            desc: '激发跨界灵感',
                            icon: Sparkles,
                            cls: 'border-cyan-500/60 bg-cyan-500/12 text-cyan-200',
                          },
                          {
                            id: 'clash',
                            label: '狭路相逢',
                            desc: '制造戏剧冲突',
                            icon: Swords,
                            cls: 'border-rose-500/60 bg-rose-500/12 text-rose-200',
                          },
                        ] as const
                      ).map((opt) => {
                        const Icon = opt.icon;
                        const active = meetupTone === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setMeetupTone(opt.id)}
                            className={`p-2.5 rounded-xl border text-left transition-colors space-y-1 ${
                              active
                                ? opt.cls
                                : 'border-slate-800 bg-[#0D1423] text-slate-300 hover:border-slate-700'
                            }`}
                          >
                            <div className="flex items-center gap-1.5 text-xs font-semibold">
                              <Icon className="w-3.5 h-3.5 shrink-0" />
                              <span>{opt.label}</span>
                            </div>
                            <div className="text-[11px] opacity-75">{opt.desc}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!canMeet}
                    onClick={handleLaunchMeetup}
                    className={`w-full py-2.5 text-sm font-semibold rounded-xl transition-colors disabled:bg-slate-700 disabled:text-slate-400 ${
                      meetupTone === 'romance'
                        ? 'text-white bg-pink-500 hover:bg-pink-400'
                        : 'text-slate-950 bg-cyan-400 hover:bg-cyan-300'
                    }`}
                  >
                    安排 {npcA?.name} 与 {npcB?.name} 立刻前往{meetupTone === 'romance' ? '约会' : '碰面'}
                  </button>
                </>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {/* Quick Target District for 1-click drop */}
              <div className="flex items-center justify-between gap-3 p-3 bg-[#0D1423] border border-slate-800 rounded-xl">
                <div className="flex items-center gap-2 text-xs text-slate-300 shrink-0">
                  <MapPin className="w-3.5 h-3.5 text-amber-400" />
                  <span>一键投放目标街区</span>
                </div>
                <select
                  value={propZone}
                  onChange={(e) => setPropZone(e.target.value as ZoneId)}
                  className="bg-[#151F33] text-xs text-slate-100 px-2.5 py-1.5 rounded-lg border border-slate-700/70 focus:outline-none focus:border-amber-400"
                >
                  {TOWN_ZONES.map((z) => (
                    <option key={z.id} value={z.id}>
                      {z.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Catalog of 5 Interactive Cyber Props */}
              <div className="space-y-2.5">
                {STREET_PROP_CATALOG.map((prop) => (
                  <div
                    key={prop.kind}
                    className="p-3.5 bg-[#0D1423] border border-slate-800 hover:border-slate-700 rounded-xl flex items-center justify-between gap-3 transition-colors"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-sm shrink-0"
                          style={{ backgroundColor: prop.accentColor }}
                        />
                        <span className="text-sm font-semibold text-slate-100">{prop.label}</span>
                      </div>
                      <p className="text-xs text-slate-400 leading-relaxed">{prop.shortDesc}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onStartCanvasDrop(prop.kind);
                          onClose();
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-cyan-300 bg-cyan-500/12 hover:bg-cyan-500/22 border border-cyan-500/35 rounded-lg transition-colors whitespace-nowrap"
                        title="在地图上自由点击任意位置投放"
                      >
                        <Crosshair className="w-3.5 h-3.5" />
                        地图点放
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onDropPropInZone(prop.kind, propZone);
                          onClose();
                        }}
                        className="px-2.5 py-1.5 text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors whitespace-nowrap"
                      >
                        直接投放
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Active unclaimed props currently on the map */}
              {activeProps.length > 0 && (
                <div className="pt-2 border-t border-slate-800/80 space-y-2">
                  <div className="text-xs font-medium text-slate-400">
                    当前地图待拾取道具（{activeProps.length}）
                  </div>
                  <div className="space-y-1.5">
                    {activeProps.map((p) => {
                      const hunter = npcs.find((n) => n.id === p.targetNpcId);
                      return (
                        <div
                          key={p.id}
                          className="flex items-center justify-between gap-2 px-3 py-2 bg-[#0B111F] border border-slate-800/80 rounded-lg text-xs"
                        >
                          <div className="min-w-0 truncate text-slate-200">
                            <span className="font-medium text-amber-300">{p.label}</span>
                            <span className="mx-1.5 text-slate-600">·</span>
                            <span className="text-slate-400">{ZONE_MAP[p.zoneId]?.name}</span>
                            {hunter && (
                              <>
                                <span className="mx-1.5 text-slate-600">·</span>
                                <span className="text-cyan-300">{hunter.name} 正赶去拾取</span>
                              </>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => onRemoveProp(p.id)}
                            className="p-1 text-slate-500 hover:text-rose-400 transition-colors shrink-0"
                            title="回收道具"
                            aria-label="回收道具"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
