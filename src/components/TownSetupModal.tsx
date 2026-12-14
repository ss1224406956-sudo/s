import { useEffect, useMemo, useState } from 'react';
import {
  Copy,
  FileJson,
  GitBranch,
  Play,
  Plus,
  Shuffle,
  Trash2,
  X,
} from 'lucide-react';
import type { CustomResidentDraft, NpcAppearance, NpcGender, ZoneId } from '../types';
import { TOWN_ZONES } from '../simulation/townData';
import {
  createBlankResidentDraft,
  createDefaultResidentDrafts,
  createRandomCastDrafts,
  createRandomResidentDraft,
  generateCastRelationships,
} from '../simulation/npcs';
import {
  GENDER_META,
  getReciprocalRelationLabel,
  getSuggestedRelationPresets,
  isRomanticRelation,
  normalizeGender,
} from '../simulation/relationships';
import { NpcPixelAvatar } from './NpcPixelAvatar';

interface TownSetupModalProps {
  open: boolean;
  initialDrafts: CustomResidentDraft[];
  hasExistingSave: boolean;
  existingSaveCount: number;
  canCancel: boolean;
  onStartTown: (drafts: CustomResidentDraft[]) => void;
  onContinueExisting?: () => void;
  onCancel?: () => void;
}

const HAIR_OPTIONS: { value: NpcAppearance['hairStyle']; label: string }[] = [
  { value: 'short', label: '利落短发' },
  { value: 'long', label: '飘逸长发' },
  { value: 'bob', label: '齐耳波波' },
  { value: 'ponytail', label: '高马尾' },
  { value: 'mohawk', label: '个性莫霍克' },
  { value: 'hood', label: '连帽兜帽' },
  { value: 'bald', label: '硬汉光头' },
];

const ACCESSORY_OPTIONS: { value: NpcAppearance['accessory']; label: string }[] = [
  { value: 'visor', label: '复古护目镜' },
  { value: 'glasses', label: '圆框眼镜' },
  { value: 'headphones', label: '头戴耳机' },
  { value: 'scarf', label: '防风围巾' },
  { value: 'halo', label: '花环发饰' },
  { value: 'badge', label: '执勤徽章' },
  { value: 'apron', label: '工坊围裙' },
  { value: 'none', label: '无配饰' },
];

const SKIN_SWATCHES = ['#F8DFD4', '#F1C6B0', '#E6B89C', '#D6A484', '#C68B6B', '#CBD5E1'];
const HAIR_SWATCHES = ['#0F172A', '#CBD5E1', '#38BDF8', '#F472B6', '#F59E0B', '#A78BFA', '#34D399', '#F43F5E'];
const JACKET_SWATCHES = ['#1E293B', '#0369A1', '#9A3412', '#047857', '#581C87', '#BE123C', '#E2E8F0', '#1D4ED8'];
const ACCENT_SWATCHES = ['#06B6D4', '#F59E0B', '#F43F5E', '#10B981', '#A78BFA', '#38BDF8', '#F472B6', '#2DD4BF'];

const SAMPLE_BATCH_JSON = `[
  {
    "name": "林渊",
    "gender": "male",
    "role": "民俗作家",
    "personality": "冷静敏锐、观察入微",
    "bio": "专程来小镇采风、记录乡野传说的独立作家。",
    "zoneId": "cafe"
  },
  {
    "name": "晴夏",
    "gender": "female",
    "role": "温室花匠",
    "personality": "温暖乐观、热爱自然",
    "bio": "在溪谷玻璃温室培育四季鲜花的少女。",
    "zoneId": "garden"
  }
]`;

export function TownSetupModal({
  open,
  initialDrafts,
  hasExistingSave,
  existingSaveCount,
  canCancel,
  onStartTown,
  onContinueExisting,
  onCancel,
}: TownSetupModalProps) {
  const [drafts, setDrafts] = useState<CustomResidentDraft[]>(() =>
    initialDrafts.length > 0 ? initialDrafts : createDefaultResidentDrafts(),
  );
  const [selectedId, setSelectedId] = useState<string>(
    () => (initialDrafts[0] ?? createDefaultResidentDrafts()[0]).id,
  );
  const [jsonMode, setJsonMode] = useState(false);
  const [jsonText, setJsonText] = useState(SAMPLE_BATCH_JSON);
  const [feedback, setFeedback] = useState<{ kind: 'error' | 'ok'; text: string } | null>(null);
  const [newRelTargetId, setNewRelTargetId] = useState<string>('');
  const [newRelLabel, setNewRelLabel] = useState<string>('街区好友');
  const [newRelAffinity, setNewRelAffinity] = useState<number>(78);

  useEffect(() => {
    if (!open) return;
    const next = initialDrafts.length > 0 ? initialDrafts : createDefaultResidentDrafts();
    setDrafts(next);
    setSelectedId(next[0]?.id ?? '');
    setJsonMode(false);
    setFeedback(null);
  }, [open, initialDrafts]);

  const activeDraft = useMemo(
    () => drafts.find((d) => d.id === selectedId) ?? drafts[0] ?? null,
    [drafts, selectedId],
  );

  const availableRelTargets = useMemo(() => {
    if (!activeDraft) return [];
    const linked = new Set(activeDraft.relationships.map((r) => r.targetId));
    return drafts.filter((d) => d.id !== activeDraft.id && !linked.has(d.id));
  }, [drafts, activeDraft]);

  const selectedRelTarget = useMemo(
    () => availableRelTargets.find((t) => t.id === newRelTargetId) ?? availableRelTargets[0] ?? null,
    [availableRelTargets, newRelTargetId],
  );

  const suggestedPresets = useMemo(() => {
    if (!activeDraft || !selectedRelTarget) return [];
    return getSuggestedRelationPresets(activeDraft.gender, selectedRelTarget.gender);
  }, [activeDraft, selectedRelTarget]);

  useEffect(() => {
    if (availableRelTargets.length > 0) {
      if (!availableRelTargets.some((t) => t.id === newRelTargetId)) {
        setNewRelTargetId(availableRelTargets[0].id);
      }
    } else {
      setNewRelTargetId('');
    }
  }, [availableRelTargets, newRelTargetId]);

  if (!open) return null;

  const updateActive = (patch: Partial<CustomResidentDraft>) => {
    if (!activeDraft) return;
    const targetId = activeDraft.id;
    setDrafts((prev) =>
      prev.map((d) => {
        if (d.id === targetId) {
          return { ...d, ...patch };
        }
        // Keep targetName synced across reciprocal relationships if name changed
        if (patch.name !== undefined) {
          return {
            ...d,
            relationships: d.relationships.map((r) =>
              r.targetId === targetId ? { ...r, targetName: patch.name ?? r.targetName } : r,
            ),
          };
        }
        return d;
      }),
    );
  };

  const updateAppearance = (patch: Partial<NpcAppearance>) => {
    if (!activeDraft) return;
    updateActive({ appearance: { ...activeDraft.appearance, ...patch } });
  };

  const handleLoadDefault9 = () => {
    const next = createDefaultResidentDrafts();
    setDrafts(next);
    setSelectedId(next[0].id);
    setJsonMode(false);
    setFeedback({ kind: 'ok', text: '已载入默认 9 位经典居民模板，点击任意角色即可修改。' });
  };

  const handleLoadRandomCast = (count: number) => {
    const next = createRandomCastDrafts(count);
    setDrafts(next);
    setSelectedId(next[0].id);
    setJsonMode(false);
    setFeedback({ kind: 'ok', text: `已随机生成 ${count} 位全新居民与初始关系网。` });
  };

  const handleStartBlank = () => {
    const first = createBlankResidentDraft(1);
    setDrafts([first]);
    setSelectedId(first.id);
    setJsonMode(false);
    setFeedback({ kind: 'ok', text: '已切换为空白自建模式，点击「新增角色」可继续添加全员。' });
  };

  const handleAddCharacter = (random = false) => {
    const existingNames = new Set(drafts.map((d) => d.name.trim()));
    const created = random
      ? createRandomResidentDraft(existingNames)
      : createBlankResidentDraft(drafts.length + 1);
    setDrafts((prev) => [...prev, created]);
    setSelectedId(created.id);
    setJsonMode(false);
    setFeedback(null);
  };

  const handleDuplicateCharacter = (draft: CustomResidentDraft) => {
    const existingNames = new Set(drafts.map((d) => d.name.trim()));
    let nextName = `${draft.name}2`;
    let idx = 2;
    while (existingNames.has(nextName)) {
      idx += 1;
      nextName = `${draft.name}${idx}`;
    }
    const copy: CustomResidentDraft = {
      ...draft,
      id: `draft_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      seedId: undefined,
      name: nextName.slice(0, 14),
      appearance: { ...draft.appearance },
      relationships: [],
    };
    setDrafts((prev) => [...prev, copy]);
    setSelectedId(copy.id);
    setFeedback(null);
  };

  const handleDeleteCharacter = (id: string) => {
    if (drafts.length <= 1) {
      setFeedback({ kind: 'error', text: '小镇开局至少需要保留 1 位居民。' });
      return;
    }
    const next = drafts
      .filter((d) => d.id !== id)
      .map((d) => ({
        ...d,
        relationships: d.relationships.filter((r) => r.targetId !== id),
      }));
    setDrafts(next);
    if (selectedId === id) {
      setSelectedId(next[0]?.id ?? '');
    }
    setFeedback(null);
  };

  const handleRandomizeCurrent = () => {
    if (!activeDraft) return;
    const existingNames = new Set(
      drafts.filter((d) => d.id !== activeDraft.id).map((d) => d.name.trim()),
    );
    const rnd = createRandomResidentDraft(existingNames);
    updateActive({
      seedId: undefined,
      name: rnd.name,
      gender: rnd.gender,
      role: rnd.role,
      personality: rnd.personality,
      bio: rnd.bio,
      speechStyle: rnd.speechStyle,
      zoneId: rnd.zoneId,
      moodLabel: rnd.moodLabel,
      appearance: rnd.appearance,
    });
    setFeedback(null);
  };

  const handleWeaveRelationships = () => {
    if (drafts.length < 2) {
      setFeedback({ kind: 'error', text: '至少需要 2 位居民才能自动生成关系网。' });
      return;
    }
    setDrafts((prev) => generateCastRelationships(prev));
    setFeedback({ kind: 'ok', text: `已为当前 ${drafts.length} 位居民随机编织了好友与竞争关系。` });
  };

  const handleAddRelationship = (overrideLabel?: string, overrideAffinity?: number) => {
    if (!activeDraft || !newRelTargetId) return;
    const target = drafts.find((d) => d.id === newRelTargetId);
    if (!target) return;
    const label = (overrideLabel ?? newRelLabel).trim() || '小镇熟人';
    const reciprocalLabel = getReciprocalRelationLabel(label, activeDraft.gender, target.gender);
    const aff = Math.max(5, Math.min(100, overrideAffinity ?? newRelAffinity));

    setDrafts((prev) =>
      prev.map((d) => {
        if (d.id === activeDraft.id) {
          return {
            ...d,
            relationships: [
              ...d.relationships.filter((r) => r.targetId !== target.id),
              { targetId: target.id, targetName: target.name, relation: label, affinity: aff },
            ],
          };
        }
        if (d.id === target.id) {
          return {
            ...d,
            relationships: [
              ...d.relationships.filter((r) => r.targetId !== activeDraft.id),
              {
                targetId: activeDraft.id,
                targetName: activeDraft.name,
                relation: reciprocalLabel,
                affinity: aff,
              },
            ],
          };
        }
        return d;
      }),
    );
  };

  const handleUpdateRelationship = (
    targetId: string,
    patch: { relation?: string; affinity?: number },
  ) => {
    if (!activeDraft) return;
    const target = drafts.find((d) => d.id === targetId);
    const reciprocalPatch =
      patch.relation !== undefined && target
        ? {
            ...patch,
            relation: getReciprocalRelationLabel(patch.relation, activeDraft.gender, target.gender),
          }
        : patch;
    setDrafts((prev) =>
      prev.map((d) => {
        if (d.id === activeDraft.id) {
          return {
            ...d,
            relationships: d.relationships.map((r) =>
              r.targetId === targetId ? { ...r, ...patch } : r,
            ),
          };
        }
        if (d.id === targetId) {
          return {
            ...d,
            relationships: d.relationships.map((r) =>
              r.targetId === activeDraft.id ? { ...r, ...reciprocalPatch } : r,
            ),
          };
        }
        return d;
      }),
    );
  };

  const handleRemoveRelationship = (targetId: string) => {
    if (!activeDraft) return;
    setDrafts((prev) =>
      prev.map((d) => {
        if (d.id === activeDraft.id) {
          return { ...d, relationships: d.relationships.filter((r) => r.targetId !== targetId) };
        }
        if (d.id === targetId) {
          return {
            ...d,
            relationships: d.relationships.filter((r) => r.targetId !== activeDraft.id),
          };
        }
        return d;
      }),
    );
  };

  const handleJsonApply = (replaceAll: boolean) => {
    setFeedback(null);
    try {
      const parsed = JSON.parse(jsonText) as unknown;
      const rawList: unknown[] = Array.isArray(parsed)
        ? parsed
        : parsed &&
            typeof parsed === 'object' &&
            Array.isArray((parsed as { residents?: unknown[] }).residents)
          ? ((parsed as { residents: unknown[] }).residents)
          : [parsed];
      const converted: CustomResidentDraft[] = [];
      rawList.forEach((rawItem: unknown, idx: number) => {
        if (!rawItem || typeof rawItem !== 'object') return;
        const item = rawItem as Record<string, unknown>;
        if (typeof item.name !== 'string' || !item.name.trim()) return;
        const base = createBlankResidentDraft(idx + 1);
        converted.push({
          ...base,
          name: item.name.trim().slice(0, 14),
          gender: normalizeGender(item.gender, base.gender),
          role: typeof item.role === 'string' && item.role.trim() ? item.role.trim().slice(0, 16) : base.role,
          personality:
            typeof item.personality === 'string' && item.personality.trim()
              ? item.personality.trim().slice(0, 48)
              : base.personality,
          bio: typeof item.bio === 'string' && item.bio.trim() ? item.bio.trim().slice(0, 160) : base.bio,
          speechStyle:
            typeof item.speechStyle === 'string' && item.speechStyle.trim()
              ? item.speechStyle.trim().slice(0, 60)
              : base.speechStyle,
          zoneId: TOWN_ZONES.some((z) => z.id === item.zoneId) ? (item.zoneId as ZoneId) : base.zoneId,
          moodLabel:
            typeof item.moodLabel === 'string' && item.moodLabel.trim()
              ? item.moodLabel.trim().slice(0, 6)
              : base.moodLabel,
          appearance: {
            ...base.appearance,
            ...(item.appearance && typeof item.appearance === 'object'
              ? (item.appearance as Partial<NpcAppearance>)
              : {}),
          },
        });
      });

      if (converted.length === 0) {
        setFeedback({ kind: 'error', text: 'JSON 中至少需要一个包含 name 字段的角色对象。' });
        return;
      }

      const nextList = replaceAll
        ? generateCastRelationships(converted)
        : [...drafts, ...converted];
      setDrafts(nextList);
      setSelectedId(converted[0].id);
      setJsonMode(false);
      setFeedback({
        kind: 'ok',
        text: replaceAll
          ? `已用 JSON 替换全员名单，共导入 ${converted.length} 位自定义居民。`
          : `已向名单追加 ${converted.length} 位自定义居民。`,
      });
    } catch {
      setFeedback({ kind: 'error', text: 'JSON 解析失败，请检查引号、逗号与方括号格式。' });
    }
  };

  const handleConfirmLaunch = () => {
    const cleaned = drafts.filter((d) => d.name.trim().length > 0);
    if (cleaned.length === 0) {
      setFeedback({ kind: 'error', text: '请至少填写 1 位有效居民姓名再开局。' });
      return;
    }
    onStartTown(cleaned);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="开局居民自定义工坊"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-3 sm:p-5"
    >
      <div className="w-full max-w-5xl h-[min(90vh,780px)] bg-[#0F172A]/96 border border-slate-700/80 rounded-xl shadow-2xl overflow-hidden flex flex-col">
        {/* Top Studio Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-slate-800/90 shrink-0">
          <div className="min-w-0">
            <h1 className="text-lg font-bold tracking-tight text-slate-50 font-[var(--font-display)]">
              开局居民自定义工坊
            </h1>
            <p className="text-xs text-slate-400 mt-0.5 flex items-center gap-2 flex-wrap">
              <span className="font-mono tabular-nums text-cyan-300">共 {drafts.length} 位居民</span>
              <span aria-hidden="true">·</span>
              <span>开局前可自由增删、修改全员姓名、人设、外观与初始关系</span>
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {hasExistingSave && onContinueExisting && (
              <button
                type="button"
                onClick={onContinueExisting}
                className="px-3.5 py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                继续上次存档 ({existingSaveCount}人)
              </button>
            )}
            {canCancel && onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="p-2 text-slate-400 hover:text-slate-100 hover:bg-slate-800 rounded-lg transition-colors"
                aria-label="关闭工坊"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Main 2-Column Workspace */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row">
          {/* Left Column: Full Cast Roster */}
          <aside className="w-full md:w-[310px] lg:w-[340px] border-b md:border-b-0 md:border-r border-slate-800/90 flex flex-col shrink-0 max-h-[38%] md:max-h-none bg-[#0B101B]/65">
            {/* Starting Mode Presets */}
            <div className="p-3.5 border-b border-slate-800/80 space-y-2.5 shrink-0">
              <div className="grid grid-cols-3 gap-1 p-1 bg-[#080D17] rounded-lg border border-slate-800/80">
                <button
                  type="button"
                  onClick={handleLoadDefault9}
                  className="py-1.5 px-2 text-xs font-medium text-slate-300 hover:text-slate-50 hover:bg-slate-800/90 rounded-md transition-colors whitespace-nowrap"
                >
                  默认9人
                </button>
                <button
                  type="button"
                  onClick={() => handleLoadRandomCast(6)}
                  className="py-1.5 px-2 text-xs font-medium text-slate-300 hover:text-slate-50 hover:bg-slate-800/90 rounded-md transition-colors whitespace-nowrap"
                >
                  随机6人
                </button>
                <button
                  type="button"
                  onClick={handleStartBlank}
                  className="py-1.5 px-2 text-xs font-medium text-slate-300 hover:text-slate-50 hover:bg-slate-800/90 rounded-md transition-colors whitespace-nowrap"
                >
                  空白自建
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleAddCharacter(false)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold text-cyan-300 bg-cyan-500/12 hover:bg-cyan-500/20 border border-cyan-500/30 rounded-lg transition-colors whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  新增角色
                </button>
                <button
                  type="button"
                  onClick={handleWeaveRelationships}
                  title="为当前全员随机生成好友与竞争关系"
                  className="inline-flex items-center justify-center gap-1 py-2 px-2.5 text-xs font-medium text-slate-300 hover:text-slate-100 bg-slate-800/75 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
                >
                  <GitBranch className="w-3.5 h-3.5" />
                  生成关系
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setJsonMode((v) => !v);
                    setFeedback(null);
                  }}
                  title="通过 JSON 批量导入角色"
                  className={`inline-flex items-center justify-center p-2 rounded-lg transition-colors ${
                    jsonMode
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                      : 'text-slate-400 hover:text-slate-100 bg-slate-800/75 hover:bg-slate-800'
                  }`}
                  aria-label="JSON 批量导入"
                >
                  <FileJson className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Scrollable Resident Roster */}
            <div className="flex-1 overflow-y-auto divide-y divide-slate-800/60">
              {drafts.map((item, idx) => {
                const isSelected = !jsonMode && activeDraft?.id === item.id;
                const zoneName = TOWN_ZONES.find((z) => z.id === item.zoneId)?.name ?? '中心喷泉广场';
                return (
                  <div
                    key={item.id}
                    className={`flex items-center gap-2.5 px-3.5 py-2.5 transition-colors cursor-pointer ${
                      isSelected ? 'bg-cyan-500/12' : 'hover:bg-slate-800/45'
                    }`}
                    onClick={() => {
                      setSelectedId(item.id);
                      setJsonMode(false);
                    }}
                  >
                    <span className="w-5 text-[11px] font-mono tabular-nums text-slate-500 shrink-0 text-right">
                      {idx + 1}
                    </span>
                    <NpcPixelAvatar appearance={item.appearance} size={36} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-semibold text-slate-100 truncate">
                          {item.name.trim() || '未命名角色'}
                        </span>
                        <span className={`text-[11px] font-medium shrink-0 ${GENDER_META[item.gender].textCls}`}>
                          {GENDER_META[item.gender].symbol}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 truncate mt-0.5">
                        {item.role.trim() || '小镇居民'} · {zoneName}
                      </div>
                    </div>
                    <div
                      className="flex items-center gap-0.5 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => handleDuplicateCharacter(item)}
                        className="p-1.5 text-slate-500 hover:text-cyan-300 hover:bg-slate-800 rounded-md transition-colors"
                        title="复制此角色"
                        aria-label={`复制 ${item.name}`}
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCharacter(item.id)}
                        className="p-1.5 text-slate-500 hover:text-rose-400 hover:bg-rose-950/50 rounded-md transition-colors"
                        title="删除此角色"
                        aria-label={`删除 ${item.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </aside>

          {/* Right Column: Live Character Editor OR Batch JSON Importer */}
          <section className="flex-1 min-w-0 overflow-y-auto p-5 sm:p-6">
            {jsonMode ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-100">JSON 批量导入全员名单</h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      粘贴角色数组即可一次性生成全部开局人物，支持替换当前名单或追加到末尾。
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setJsonMode(false)}
                    className="px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
                  >
                    返回单人编辑
                  </button>
                </div>

                <textarea
                  rows={13}
                  value={jsonText}
                  onChange={(e) => setJsonText(e.target.value)}
                  className="w-full bg-[#080D17] font-mono text-xs text-slate-200 p-3.5 rounded-lg border border-slate-700/80 focus:outline-none focus:border-cyan-500 leading-relaxed resize-y"
                />

                <div className="flex flex-wrap items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleJsonApply(false)}
                    className="px-4 py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap"
                  >
                    追加到当前名单
                  </button>
                  <button
                    type="button"
                    onClick={() => handleJsonApply(true)}
                    className="px-4 py-2 text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors whitespace-nowrap"
                  >
                    替换全部开局人物
                  </button>
                </div>
              </div>
            ) : activeDraft ? (
              <div className="space-y-6">
                {/* Character Preview Hero Strip */}
                <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-800/80">
                  <div className="flex items-center gap-4 min-w-0">
                    <NpcPixelAvatar appearance={activeDraft.appearance} size={68} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-base font-bold text-slate-50 truncate">
                          {activeDraft.name.trim() || '未命名角色'}
                        </span>
                        <span
                          className={`text-[11px] font-medium px-1.5 py-0.5 rounded border shrink-0 ${GENDER_META[activeDraft.gender].badgeCls}`}
                        >
                          {GENDER_META[activeDraft.gender].symbol} {GENDER_META[activeDraft.gender].label}
                        </span>
                      </div>
                      <div className="text-xs text-slate-400 mt-1 flex items-center gap-2 flex-wrap">
                        <span>{activeDraft.role.trim() || '小镇居民'}</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-cyan-300">
                          {TOWN_ZONES.find((z) => z.id === activeDraft.zoneId)?.name}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>初始心情：{activeDraft.moodLabel || '期待'}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleRandomizeCurrent}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-cyan-300 bg-cyan-500/12 hover:bg-cyan-500/20 border border-cyan-500/30 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <Shuffle className="w-3.5 h-3.5" />
                      随机此角色
                    </button>
                  </div>
                </div>

                {/* Section 1: Basic Identity */}
                <div className="space-y-3">
                  <h2 className="text-xs font-semibold text-slate-300">基础身份</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                    <label className="block space-y-1 text-xs">
                      <span className="text-slate-400">姓名</span>
                      <input
                        type="text"
                        maxLength={14}
                        value={activeDraft.name}
                        onChange={(e) => updateActive({ name: e.target.value })}
                        placeholder="输入角色姓名"
                        className="w-full bg-[#080D17] text-sm text-slate-100 px-3 py-2 rounded-lg border border-slate-700/80 focus:outline-none focus:border-cyan-500"
                      />
                    </label>

                    <div className="space-y-1 text-xs">
                      <span className="text-slate-400 block">性别</span>
                      <div className="grid grid-cols-2 gap-1 p-1 bg-[#080D17] rounded-lg border border-slate-700/80">
                        {(['male', 'female'] as NpcGender[]).map((g) => (
                          <button
                            key={g}
                            type="button"
                            onClick={() => updateActive({ gender: g })}
                            className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                              activeDraft.gender === g
                                ? g === 'male'
                                  ? 'bg-sky-500/20 text-sky-200 border border-sky-500/40'
                                  : 'bg-pink-500/20 text-pink-200 border border-pink-500/40'
                                : 'text-slate-400 hover:text-slate-200 border border-transparent'
                            }`}
                          >
                            {GENDER_META[g].symbol} {GENDER_META[g].label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <label className="block space-y-1 text-xs">
                      <span className="text-slate-400">职业身份</span>
                      <input
                        type="text"
                        maxLength={16}
                        value={activeDraft.role}
                        onChange={(e) => updateActive({ role: e.target.value })}
                        placeholder="如：花匠、烘焙师"
                        className="w-full bg-[#080D17] text-sm text-slate-100 px-3 py-2 rounded-lg border border-slate-700/80 focus:outline-none focus:border-cyan-500"
                      />
                    </label>

                    <label className="block space-y-1 text-xs">
                      <span className="text-slate-400">初始所在街区</span>
                      <select
                        value={activeDraft.zoneId}
                        onChange={(e) => updateActive({ zoneId: e.target.value as ZoneId })}
                        className="w-full bg-[#080D17] text-sm text-slate-100 px-3 py-2 rounded-lg border border-slate-700/80 focus:outline-none focus:border-cyan-500"
                      >
                        {TOWN_ZONES.map((z) => (
                          <option key={z.id} value={z.id}>
                            {z.name}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block space-y-1 text-xs">
                      <span className="text-slate-400">初始心情</span>
                      <input
                        type="text"
                        maxLength={6}
                        value={activeDraft.moodLabel}
                        onChange={(e) => updateActive({ moodLabel: e.target.value })}
                        placeholder="如：期待、冷静"
                        className="w-full bg-[#080D17] text-sm text-slate-100 px-3 py-2 rounded-lg border border-slate-700/80 focus:outline-none focus:border-cyan-500"
                      />
                    </label>
                  </div>
                </div>

                {/* Section 2: Personality & Bio */}
                <div className="space-y-3 pt-5 border-t border-slate-800/80">
                  <h2 className="text-xs font-semibold text-slate-300">性格与故事背景</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block space-y-1 text-xs">
                      <span className="text-slate-400">性格标签</span>
                      <input
                        type="text"
                        maxLength={48}
                        value={activeDraft.personality}
                        onChange={(e) => updateActive({ personality: e.target.value })}
                        placeholder="如：热心肠、嘴毒心软、消息灵通"
                        className="w-full bg-[#080D17] text-sm text-slate-100 px-3 py-2 rounded-lg border border-slate-700/80 focus:outline-none focus:border-cyan-500"
                      />
                    </label>

                    <label className="block space-y-1 text-xs">
                      <span className="text-slate-400">说话风格</span>
                      <input
                        type="text"
                        maxLength={60}
                        value={activeDraft.speechStyle}
                        onChange={(e) => updateActive({ speechStyle: e.target.value })}
                        placeholder="如：温和幽默、说话带点田园诗意"
                        className="w-full bg-[#080D17] text-sm text-slate-100 px-3 py-2 rounded-lg border border-slate-700/80 focus:outline-none focus:border-cyan-500"
                      />
                    </label>
                  </div>

                  <label className="block space-y-1 text-xs">
                    <span className="text-slate-400">人物背景简介</span>
                    <textarea
                      rows={2}
                      maxLength={160}
                      value={activeDraft.bio}
                      onChange={(e) => updateActive({ bio: e.target.value })}
                      placeholder="写下 TA 的过往故事或来到小镇的理由……"
                      className="w-full bg-[#080D17] text-sm text-slate-100 px-3 py-2 rounded-lg border border-slate-700/80 focus:outline-none focus:border-cyan-500 resize-none"
                    />
                  </label>
                </div>

                {/* Section 3: Pixel Appearance */}
                <div className="space-y-4 pt-5 border-t border-slate-800/80">
                  <h2 className="text-xs font-semibold text-slate-300">像素外观定制</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block space-y-1 text-xs">
                      <span className="text-slate-400">像素发型</span>
                      <select
                        value={activeDraft.appearance.hairStyle}
                        onChange={(e) =>
                          updateAppearance({
                            hairStyle: e.target.value as NpcAppearance['hairStyle'],
                          })
                        }
                        className="w-full bg-[#080D17] text-xs text-slate-100 px-3 py-2 rounded-lg border border-slate-700/80"
                      >
                        {HAIR_OPTIONS.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block space-y-1 text-xs">
                      <span className="text-slate-400">角色配饰</span>
                      <select
                        value={activeDraft.appearance.accessory}
                        onChange={(e) =>
                          updateAppearance({
                            accessory: e.target.value as NpcAppearance['accessory'],
                          })
                        }
                        className="w-full bg-[#080D17] text-xs text-slate-100 px-3 py-2 rounded-lg border border-slate-700/80"
                      >
                        {ACCESSORY_OPTIONS.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <span className="text-xs text-slate-400 block">肤色</span>
                      <div className="flex items-center gap-2 flex-wrap">
                        {SKIN_SWATCHES.map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => updateAppearance({ skin: c })}
                            style={{ backgroundColor: c }}
                            className={`w-6 h-6 rounded-md border-2 transition-transform ${
                              activeDraft.appearance.skin === c
                                ? 'border-white scale-110'
                                : 'border-slate-700'
                            }`}
                            aria-label={`肤色 ${c}`}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-xs text-slate-400 block">发色</span>
                      <div className="flex items-center gap-2 flex-wrap">
                        {HAIR_SWATCHES.map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => updateAppearance({ hair: c })}
                            style={{ backgroundColor: c }}
                            className={`w-6 h-6 rounded-md border-2 transition-transform ${
                              activeDraft.appearance.hair === c
                                ? 'border-white scale-110'
                                : 'border-slate-700'
                            }`}
                            aria-label={`发色 ${c}`}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-xs text-slate-400 block">外套色系</span>
                      <div className="flex items-center gap-2 flex-wrap">
                        {JACKET_SWATCHES.map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => updateAppearance({ jacket: c })}
                            style={{ backgroundColor: c }}
                            className={`w-6 h-6 rounded-md border-2 transition-transform ${
                              activeDraft.appearance.jacket === c
                                ? 'border-white scale-110'
                                : 'border-slate-700'
                            }`}
                            aria-label={`外套颜色 ${c}`}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-xs text-slate-400 block">服装点缀色</span>
                      <div className="flex items-center gap-2 flex-wrap">
                        {ACCENT_SWATCHES.map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => updateAppearance({ accent: c })}
                            style={{ backgroundColor: c }}
                            className={`w-6 h-6 rounded-md border-2 transition-transform ${
                              activeDraft.appearance.accent === c
                                ? 'border-white scale-110'
                                : 'border-slate-700'
                            }`}
                            aria-label={`点缀色 ${c}`}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Section 4: Initial Relationships Editor */}
                <div className="space-y-3 pt-5 border-t border-slate-800/80">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-xs font-semibold text-slate-300">
                      初始人际关系（支持男女情感关系与亲友关系，双向同步）
                    </h2>
                    <span className="text-[11px] text-slate-500 font-mono tabular-nums">
                      已连线 {activeDraft.relationships.length} 人
                    </span>
                  </div>

                  {activeDraft.relationships.length > 0 ? (
                    <div className="space-y-2">
                      {activeDraft.relationships.map((rel) => {
                        const targetDraft = drafts.find((d) => d.id === rel.targetId);
                        const romantic = isRomanticRelation(rel.relation);
                        return (
                          <div
                            key={rel.targetId}
                            className="flex flex-wrap items-center gap-2.5 py-2 border-b border-slate-800/60 text-xs"
                          >
                            <span className="font-semibold text-slate-200 w-24 truncate shrink-0 flex items-center gap-1">
                              <span className="truncate">{rel.targetName}</span>
                              {targetDraft && (
                                <span className={`text-[11px] shrink-0 ${GENDER_META[targetDraft.gender].textCls}`}>
                                  {GENDER_META[targetDraft.gender].symbol}
                                </span>
                              )}
                            </span>
                            <input
                              type="text"
                              maxLength={10}
                              value={rel.relation}
                              onChange={(e) =>
                                handleUpdateRelationship(rel.targetId, { relation: e.target.value })
                              }
                              className={`w-28 bg-[#080D17] text-xs px-2.5 py-1.5 rounded-md border focus:outline-none ${
                                romantic
                                  ? 'text-pink-200 border-pink-500/45 focus:border-pink-400'
                                  : 'text-slate-200 border-slate-700/75 focus:border-cyan-500'
                              }`}
                            />
                            <div className="flex items-center gap-2 flex-1 min-w-[140px]">
                              <input
                                type="range"
                                min={10}
                                max={98}
                                value={rel.affinity}
                                onChange={(e) =>
                                  handleUpdateRelationship(rel.targetId, {
                                    affinity: Number(e.target.value),
                                  })
                                }
                                className={`flex-1 ${romantic ? 'accent-pink-400' : 'accent-cyan-400'}`}
                                aria-label={`与 ${rel.targetName} 的好感度`}
                              />
                              <span
                                className={`w-16 text-right font-mono tabular-nums text-[11px] ${
                                  romantic
                                    ? 'text-pink-300'
                                    : rel.affinity >= 75
                                      ? 'text-cyan-300'
                                      : rel.affinity < 50
                                        ? 'text-rose-400'
                                        : 'text-slate-300'
                                }`}
                              >
                                {rel.affinity} · {romantic ? '情感' : rel.affinity >= 75 ? '亲密' : rel.affinity < 50 ? '敌对' : '友善'}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRemoveRelationship(rel.targetId)}
                              className="p-1.5 text-slate-500 hover:text-rose-400 rounded-md transition-colors"
                              aria-label={`移除与 ${rel.targetName} 的关系`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">
                      暂未指定关系。开局时若保持为空，系统会自动为其匹配 1–2 位初始街坊。
                    </p>
                  )}

                  {availableRelTargets.length > 0 && selectedRelTarget && (
                    <div className="space-y-2.5 pt-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={newRelTargetId}
                          onChange={(e) => setNewRelTargetId(e.target.value)}
                          className="bg-[#080D17] text-xs text-slate-200 px-2.5 py-1.5 rounded-lg border border-slate-700/80"
                        >
                          {availableRelTargets.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.name}（{GENDER_META[t.gender].symbol} · {t.role}）
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          maxLength={10}
                          value={newRelLabel}
                          onChange={(e) => setNewRelLabel(e.target.value)}
                          placeholder="关系称呼"
                          className="w-28 bg-[#080D17] text-xs text-slate-200 px-2.5 py-1.5 rounded-lg border border-slate-700/80"
                        />
                        <select
                          value={newRelAffinity}
                          onChange={(e) => setNewRelAffinity(Number(e.target.value))}
                          className="bg-[#080D17] text-xs text-slate-200 px-2.5 py-1.5 rounded-lg border border-slate-700/80"
                        >
                          <option value={95}>深情相守 (95)</option>
                          <option value={86}>亲密心动 (86)</option>
                          <option value={68}>普通熟人 (68)</option>
                          <option value={38}>微妙/敌对 (38)</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => handleAddRelationship()}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-cyan-300 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          添加连线
                        </button>
                      </div>

                      {/* Quick Gender-Aware Relationship Presets */}
                      <div className="space-y-1.5">
                        <div className="text-[11px] text-slate-500">
                          快捷选择与 {selectedRelTarget.name}（{GENDER_META[selectedRelTarget.gender].label}）的关系：
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {suggestedPresets.map((preset) => (
                            <button
                              key={preset.label}
                              type="button"
                              onClick={() => {
                                setNewRelLabel(preset.label);
                                setNewRelAffinity(preset.affinity);
                                handleAddRelationship(preset.label, preset.affinity);
                              }}
                              className={`px-2 py-1 text-[11px] rounded-md border transition-colors whitespace-nowrap ${
                                preset.category === 'romantic'
                                  ? 'text-pink-200 bg-pink-500/10 hover:bg-pink-500/20 border-pink-500/30'
                                  : 'text-slate-300 bg-slate-800/70 hover:bg-slate-700/80 border-slate-700/70'
                              }`}
                            >
                              {preset.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : null}

            {feedback && (
              <div
                className={`mt-5 px-3.5 py-2.5 rounded-lg text-xs ${
                  feedback.kind === 'error'
                    ? 'bg-rose-950/50 border border-rose-500/40 text-rose-200'
                    : 'bg-emerald-950/45 border border-emerald-500/35 text-emerald-200'
                }`}
              >
                {feedback.text}
              </div>
            )}
          </section>
        </div>

        {/* Bottom Action Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 border-t border-slate-800/90 bg-[#0B101B]/85 shrink-0">
          <div className="text-xs text-slate-400">
            开局后仍可随时通过底部「加入人员」或开放接口增删新角色
          </div>
          <div className="flex items-center gap-2.5">
            {canCancel && onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
              >
                暂不重开
              </button>
            )}
            <button
              type="button"
              onClick={handleConfirmLaunch}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              以这 {drafts.length} 位居民开启小镇
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
