import { useState } from 'react';
import { MapPin, Trash2, UserPlus, X } from 'lucide-react';
import type { ChronicleEntry, NpcState, ZoneId } from '../types';
import { TOWN_ZONES, ZONE_MAP } from '../simulation/townData';
import { GENDER_META } from '../simulation/relationships';
import { NpcPixelAvatar } from './NpcPixelAvatar';
import { RelationshipGraph } from './RelationshipGraph';

export type LeftPanelTab = 'chronicle' | 'residents' | 'network' | 'districts';

interface TownSidePanelProps {
  activeTab: LeftPanelTab;
  onChangeTab: (tab: LeftPanelTab) => void;
  onClose: () => void;
  chronicle: ChronicleEntry[];
  npcs: NpcState[];
  selectedNpcId: string | null;
  onSelectNpc: (npcId: string) => void;
  onFocusZone: (zoneId: ZoneId) => void;
  onOpenAddResident: () => void;
  onDeleteNpc: (npcId: string) => void;
  onDeduplicateNpcs: () => void;
}

export function TownSidePanel({
  activeTab,
  onChangeTab,
  onClose,
  chronicle,
  npcs,
  selectedNpcId,
  onSelectNpc,
  onFocusZone,
  onOpenAddResident,
  onDeleteNpc,
  onDeduplicateNpcs,
}: TownSidePanelProps) {
  const [filter, setFilter] = useState<'all' | 'event' | 'encounter' | 'chat'>('all');

  const duplicateCount = (() => {
    const seen = new Set<string>();
    let dupes = 0;
    for (const n of npcs) {
      const key = n.name.trim();
      if (seen.has(key)) dupes++;
      else seen.add(key);
    }
    return dupes;
  })();

  const filteredChronicle =
    filter === 'all' ? chronicle : chronicle.filter((c) => c.type === filter);

  const typeLabelMap: Record<ChronicleEntry['type'], string> = {
    event: '沙盘事件',
    encounter: '街头偶遇',
    chat: '观测者对话',
    system: '小镇播报',
  };

  return (
    <aside
      aria-label="小镇信息面板"
      className={`fixed top-14 left-3 bottom-16 max-w-[calc(100vw-24px)] z-20 flex flex-col bg-[#121A2A]/95 backdrop-blur-md border border-slate-700/60 rounded-xl shadow-2xl overflow-hidden transition-[width] duration-200 ${
        activeTab === 'network' ? 'w-[420px]' : 'w-[340px]'
      }`}
    >
      {/* Header & Tabs */}
      <div className="flex items-center justify-between gap-2 px-3 pt-3 pb-2.5 border-b border-slate-800/90">
        <div className="flex items-center gap-1 p-1 bg-[#0B101B] rounded-lg flex-1 min-w-0">
          {(
            [
              ['chronicle', '纪事'],
              ['residents', '居民'],
              ['network', '关系网'],
              ['districts', '街区'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => onChangeTab(id)}
              className={`flex-1 py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                activeTab === id
                  ? 'bg-slate-800 text-slate-100'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 text-slate-400 hover:text-slate-100 hover:bg-slate-800 rounded-lg transition-colors shrink-0"
          aria-label="收起左侧面板"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Content */}
      {activeTab === 'chronicle' && (
        <div className="flex-1 flex flex-col min-h-0">
          <div className="flex items-center gap-1 px-3 py-2 border-b border-slate-800/70">
            {(
              [
                ['all', '全部'],
                ['event', '事件'],
                ['encounter', '偶遇'],
                ['chat', '对话'],
              ] as const
            ).map(([f, label]) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap ${
                  filter === f
                    ? 'bg-slate-800 text-cyan-300 font-medium'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-800/70">
            {filteredChronicle.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                暂无此类记录，点击居民聊天或投放自定义事件即可开启新剧情。
              </div>
            ) : (
              filteredChronicle.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => {
                    if (entry.npcIds && entry.npcIds.length > 0) {
                      onSelectNpc(entry.npcIds[0]);
                    } else if (entry.zoneId && entry.zoneId !== 'all') {
                      onFocusZone(entry.zoneId);
                    }
                  }}
                  className="w-full text-left px-4 py-3 hover:bg-slate-800/50 transition-colors space-y-1"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                    <span
                      className={
                        entry.type === 'event'
                          ? 'text-amber-400 font-medium'
                          : entry.type === 'chat'
                            ? 'text-cyan-400'
                            : 'text-slate-400'
                      }
                    >
                      {typeLabelMap[entry.type]}
                    </span>
                    <span className="font-mono tabular-nums">{entry.time}</span>
                  </div>
                  <div className="text-sm font-medium text-slate-100 leading-snug">
                    {entry.title}
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed line-clamp-2">
                    {entry.detail}
                  </p>
                </button>
              ))
            )}
          </div>
        </div>
      )}

      {activeTab === 'residents' && (
        <div className="flex-1 flex flex-col min-h-0">
          <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-slate-800/70 bg-[#0E1524]">
            <span className="text-xs text-slate-400 font-mono tabular-nums whitespace-nowrap">
              共 {npcs.length} 人
            </span>
            <div className="flex items-center gap-1.5">
              {duplicateCount > 0 && (
                <button
                  type="button"
                  onClick={onDeduplicateNpcs}
                  className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-amber-300 bg-amber-500/12 hover:bg-amber-500/22 border border-amber-500/30 rounded-md transition-colors whitespace-nowrap"
                  title="保留首个同名居民，清理其余重复人物"
                >
                  清理重名 ({duplicateCount})
                </button>
              )}
              <button
                type="button"
                onClick={onOpenAddResident}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-cyan-300 bg-cyan-500/12 hover:bg-cyan-500/22 border border-cyan-500/30 rounded-md transition-colors whitespace-nowrap"
              >
                <UserPlus className="w-3.5 h-3.5" />
                添加居民
              </button>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-slate-800/70">
            {npcs.map((npc) => {
              const isSel = npc.id === selectedNpcId;
              return (
                <div
                  key={npc.id}
                  className={`group flex items-center gap-1.5 pr-2 transition-colors ${
                    isSel ? 'bg-cyan-500/12' : 'hover:bg-slate-800/55'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectNpc(npc.id)}
                    className="flex-1 min-w-0 flex items-center gap-3 pl-4 py-2.5 text-left"
                  >
                    <NpcPixelAvatar appearance={npc.appearance} size={36} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-sm font-medium text-slate-100 truncate">
                          {npc.name}
                          <span
                            className={`ml-1 text-xs font-normal ${GENDER_META[npc.gender].textCls}`}
                            aria-label={GENDER_META[npc.gender].label}
                          >
                            {GENDER_META[npc.gender].symbol}
                          </span>
                        </span>
                        <span className="text-xs text-cyan-300/90 shrink-0">
                          {npc.moodLabel}
                        </span>
                      </div>
                      <div className="text-xs text-slate-400 truncate mt-0.5">
                        {npc.role}
                        <span className="mx-1 text-slate-600" aria-hidden="true">·</span>
                        {ZONE_MAP[npc.currentZoneId].name}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteNpc(npc.id)}
                    className="p-2 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-md transition-colors shrink-0"
                    aria-label={`删除居民 ${npc.name}`}
                    title={`删除 ${npc.name}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {activeTab === 'network' && (
        <RelationshipGraph
          npcs={npcs}
          selectedNpcId={selectedNpcId}
          onSelectNpc={onSelectNpc}
        />
      )}

      {activeTab === 'districts' && (
        <div className="flex-1 overflow-y-auto">
          {(
            [
              { key: 'highland', title: '高地台地 · 崖顶上城', accent: 'text-violet-300' },
              { key: 'midtown', title: '中城核心 · 立体商圈', accent: 'text-cyan-300' },
              { key: 'waterfront', title: '滨海港区 · 运河彼岸', accent: 'text-amber-300' },
            ] as const
          ).map((tier) => {
            const tierZones = TOWN_ZONES.filter((z) => z.elevation === tier.key);
            if (tierZones.length === 0) return null;
            return (
              <div key={tier.key} className="border-b border-slate-800/80 last:border-b-0">
                <div className="sticky top-0 z-10 px-4 py-1.5 bg-[#0D1424]/95 backdrop-blur-sm border-b border-slate-800/70 flex items-center justify-between">
                  <span className={`text-[11px] font-semibold tracking-wide ${tier.accent}`}>
                    {tier.title}
                  </span>
                  <span className="text-[10px] text-slate-500 font-mono tabular-nums">
                    {tierZones.length} 处地标
                  </span>
                </div>
                <div className="divide-y divide-slate-800/60">
                  {tierZones.map((zone) => {
                    const count = npcs.filter((n) => n.currentZoneId === zone.id).length;
                    return (
                      <button
                        key={zone.id}
                        type="button"
                        onClick={() => onFocusZone(zone.id)}
                        className="w-full text-left px-4 py-2.5 hover:bg-slate-800/55 transition-colors space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium text-slate-100 flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                            {zone.name}
                          </span>
                          <span className="text-xs text-slate-400 font-mono tabular-nums">
                            {count} 位居民
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 leading-relaxed">{zone.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </aside>
  );
}
