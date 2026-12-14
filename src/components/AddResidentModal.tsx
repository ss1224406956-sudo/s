import { useState } from 'react';
import { Check, Copy, Shuffle, UserPlus, X } from 'lucide-react';
import type { NewResidentInput, NpcAppearance, NpcGender, ZoneId } from '../types';
import { TOWN_ZONES } from '../simulation/townData';
import { RANDOM_RESIDENT_PRESETS } from '../simulation/npcs';
import { GENDER_META, normalizeGender } from '../simulation/relationships';
import { NpcPixelAvatar } from './NpcPixelAvatar';

interface AddResidentModalProps {
  open: boolean;
  onClose: () => void;
  onAddResidents: (inputs: NewResidentInput[], syncServer?: boolean) => Promise<number>;
}

const HAIR_OPTIONS: { value: NpcAppearance['hairStyle']; label: string }[] = [
  { value: 'short', label: '利落短发' },
  { value: 'long', label: '飘逸长发' },
  { value: 'bob', label: '齐耳波波' },
  { value: 'ponytail', label: '高马尾' },
  { value: 'mohawk', label: '个性莫霍克' },
  { value: 'hood', label: '连帽兜帽' },
  { value: 'bald', label: '光头硬汉' },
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

const ACCENT_SWATCHES = ['#06B6D4', '#F59E0B', '#F43F5E', '#10B981', '#A78BFA', '#38BDF8'];
const JACKET_SWATCHES = ['#1E293B', '#0369A1', '#9A3412', '#047857', '#581C87', '#BE123C'];

const DEFAULT_APPEARANCE: NpcAppearance = {
  skin: '#ECC3AA',
  hair: '#38BDF8',
  hairStyle: 'short',
  jacket: '#0369A1',
  pants: '#1E293B',
  accent: '#06B6D4',
  accessory: 'visor',
};

const SAMPLE_JSON = `{
  "name": "林风",
  "gender": "male",
  "role": "风景摄影师",
  "personality": "敏锐幽默、喜欢捕捉晨雾光影",
  "bio": "带着复古胶片相机游荡小镇的自由摄影师。",
  "zoneId": "plaza"
}`;

export function AddResidentModal({
  open,
  onClose,
  onAddResidents,
}: AddResidentModalProps) {
  const [tab, setTab] = useState<'form' | 'api'>('form');
  const [name, setName] = useState('');
  const [gender, setGender] = useState<NpcGender>('female');
  const [role, setRole] = useState('');
  const [personality, setPersonality] = useState('');
  const [bio, setBio] = useState('');
  const [zoneId, setZoneId] = useState<ZoneId>('plaza');
  const [appearance, setAppearance] = useState<NpcAppearance>(DEFAULT_APPEARANCE);

  const [jsonInput, setJsonInput] = useState(SAMPLE_JSON);
  const [feedback, setFeedback] = useState<{ kind: 'error' | 'ok'; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  if (!open) return null;

  const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
  const curlSnippet = `curl -X POST "${origin}/api/residents" \\
  -H "Content-Type: application/json" \\
  -d '{"name":"小镇访客","role":"旅行诗人","zoneId":"ramen","personality":"随和健谈"}'`;
  const jsSnippet = `window.neonDistrictApi.addResident({
  name: "星野",
  role: "壁画插画师",
  zoneId: "plaza",
  personality: "随性洒脱"
})`;

  const handleCopy = (key: string, value: string) => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleRandomize = () => {
    const preset =
      RANDOM_RESIDENT_PRESETS[Math.floor(Math.random() * RANDOM_RESIDENT_PRESETS.length)];
    const suffix = Math.random() > 0.65 ? String(Math.floor(10 + Math.random() * 89)) : '';
    setName(`${preset.name}${suffix}`);
    setGender(normalizeGender(preset.gender, 'female'));
    setRole(preset.role || '');
    setPersonality(preset.personality || '');
    setBio(preset.bio || '');
    setZoneId(preset.zoneId || 'plaza');
    setAppearance({
      ...DEFAULT_APPEARANCE,
      ...(preset.appearance || {}),
    });
    setFeedback(null);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFeedback({ kind: 'error', text: '请先输入新居民的姓名。' });
      return;
    }
    setSubmitting(true);
    setFeedback(null);
    const count = await onAddResidents(
      [
        {
          name: name.trim(),
          gender,
          role: role.trim() || undefined,
          personality: personality.trim() || undefined,
          bio: bio.trim() || undefined,
          zoneId,
          appearance,
        },
      ],
      true,
    );
    setSubmitting(false);
    if (count > 0) {
      setName('');
      setRole('');
      setPersonality('');
      setBio('');
      onClose();
    } else {
      setFeedback({ kind: 'error', text: '添加失败，请检查输入信息。' });
    }
  };

  const handleJsonImport = async () => {
    setFeedback(null);
    try {
      const parsed = JSON.parse(jsonInput);
      const list: NewResidentInput[] = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.residents)
          ? parsed.residents
          : [parsed];
      const valid = list.filter((item) => item && typeof item.name === 'string' && item.name.trim());
      if (valid.length === 0) {
        setFeedback({ kind: 'error', text: 'JSON 中至少需要一个包含 name 字段的对象。' });
        return;
      }
      setSubmitting(true);
      const count = await onAddResidents(valid, true);
      setSubmitting(false);
      setFeedback({ kind: 'ok', text: `已成功接入 ${count} 名新居民到小镇！` });
    } catch {
      setFeedback({ kind: 'error', text: 'JSON 格式解析失败，请检查括号与引号。' });
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="随时加入新居民与开放接口"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-xl bg-[#121A2A] border border-slate-700/80 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-100">新增小镇居民与接入接口</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              支持表单快速创建、JSON 批量导入，以及 HTTP / JS 实时编程接入。
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-100 hover:bg-slate-800 rounded-lg transition-colors"
            aria-label="关闭窗口"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-5 pt-3 pb-2 border-b border-slate-800/80">
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#0B101B] rounded-lg">
            <button
              type="button"
              onClick={() => {
                setTab('form');
                setFeedback(null);
              }}
              className={`py-1.5 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'form'
                  ? 'bg-slate-800 text-slate-100'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              快速创建居民
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('api');
                setFeedback(null);
              }}
              className={`py-1.5 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'api'
                  ? 'bg-slate-800 text-slate-100'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              开放接口 / JSON 接入
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-5">
          {tab === 'form' ? (
            <form onSubmit={handleFormSubmit} className="space-y-4">
              {/* Preview + Randomize */}
              <div className="flex items-center justify-between gap-4 pb-3 border-b border-slate-800/70">
                <div className="flex items-center gap-3">
                  <NpcPixelAvatar appearance={appearance} size={52} />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-slate-100">
                        {name.trim() || '未命名新居民'}
                      </span>
                      <span
                        className={`text-[11px] font-medium px-1.5 py-0.5 rounded border ${GENDER_META[gender].badgeCls}`}
                      >
                        {GENDER_META[gender].symbol} {GENDER_META[gender].label}
                      </span>
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5">
                      {role.trim() || '小镇新居民'} ·{' '}
                      {TOWN_ZONES.find((z) => z.id === zoneId)?.name}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleRandomize}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-cyan-300 bg-cyan-500/12 hover:bg-cyan-500/20 border border-cyan-500/30 rounded-lg transition-colors whitespace-nowrap"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  随机人设
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1 text-xs">
                  <span className="text-slate-400">姓名 *</span>
                  <input
                    type="text"
                    required
                    maxLength={14}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="如：星野、白露"
                    className="w-full bg-[#0B101B] text-sm text-slate-100 px-3 py-2 rounded-lg border border-slate-700/75 focus:outline-none focus:border-cyan-500"
                  />
                </label>

                <div className="space-y-1 text-xs">
                  <span className="text-slate-400 block">性别</span>
                  <div className="grid grid-cols-2 gap-1 p-1 bg-[#0B101B] rounded-lg border border-slate-700/75">
                    {(['male', 'female'] as NpcGender[]).map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setGender(g)}
                        className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                          gender === g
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
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    placeholder="如：甜点烘焙师、山谷茶艺师"
                    className="w-full bg-[#0B101B] text-sm text-slate-100 px-3 py-2 rounded-lg border border-slate-700/75 focus:outline-none focus:border-cyan-500"
                  />
                </label>

                <label className="block space-y-1 text-xs">
                  <span className="text-slate-400">性格特点</span>
                  <input
                    type="text"
                    maxLength={48}
                    value={personality}
                    onChange={(e) => setPersonality(e.target.value)}
                    placeholder="如：冷静幽默、夜行动物"
                    className="w-full bg-[#0B101B] text-sm text-slate-100 px-3 py-2 rounded-lg border border-slate-700/75 focus:outline-none focus:border-cyan-500"
                  />
                </label>

                <label className="block space-y-1 text-xs">
                  <span className="text-slate-400">初始出现街区</span>
                  <select
                    value={zoneId}
                    onChange={(e) => setZoneId(e.target.value as ZoneId)}
                    className="w-full bg-[#0B101B] text-sm text-slate-100 px-3 py-2 rounded-lg border border-slate-700/75 focus:outline-none focus:border-cyan-500"
                  >
                    {TOWN_ZONES.map((z) => (
                      <option key={z.id} value={z.id}>
                        {z.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block space-y-1 text-xs">
                <span className="text-slate-400">个人背景简介</span>
                <textarea
                  rows={2}
                  maxLength={160}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="一句话介绍 TA 为什么来到这座小镇……"
                  className="w-full bg-[#0B101B] text-sm text-slate-100 px-3 py-2 rounded-lg border border-slate-700/75 focus:outline-none focus:border-cyan-500 resize-none"
                />
              </label>

              {/* Pixel Appearance Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <label className="block space-y-1 text-xs">
                  <span className="text-slate-400">像素发型</span>
                  <select
                    value={appearance.hairStyle}
                    onChange={(e) =>
                      setAppearance((a) => ({
                        ...a,
                        hairStyle: e.target.value as NpcAppearance['hairStyle'],
                      }))
                    }
                    className="w-full bg-[#0B101B] text-xs text-slate-100 px-2.5 py-2 rounded-lg border border-slate-700/75"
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
                    value={appearance.accessory}
                    onChange={(e) =>
                      setAppearance((a) => ({
                        ...a,
                        accessory: e.target.value as NpcAppearance['accessory'],
                      }))
                    }
                    className="w-full bg-[#0B101B] text-xs text-slate-100 px-2.5 py-2 rounded-lg border border-slate-700/75"
                  >
                    {ACCESSORY_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="space-y-1.5">
                  <span className="text-xs text-slate-400 block">外套色系</span>
                  <div className="flex items-center gap-2">
                    {JACKET_SWATCHES.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setAppearance((a) => ({ ...a, jacket: c }))}
                        style={{ backgroundColor: c }}
                        className={`w-6 h-6 rounded-md border-2 transition-transform ${
                          appearance.jacket === c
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
                  <div className="flex items-center gap-2">
                    {ACCENT_SWATCHES.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setAppearance((a) => ({ ...a, accent: c, hair: c }))}
                        style={{ backgroundColor: c }}
                        className={`w-6 h-6 rounded-md border-2 transition-transform ${
                          appearance.accent === c
                            ? 'border-white scale-110'
                            : 'border-slate-700'
                        }`}
                        aria-label={`服装点缀色 ${c}`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {feedback && (
                <div
                  className={`px-3 py-2 rounded-lg text-xs ${
                    feedback.kind === 'error'
                      ? 'bg-rose-950/50 border border-rose-500/40 text-rose-200'
                      : 'bg-emerald-950/50 border border-emerald-500/40 text-emerald-200'
                  }`}
                >
                  {feedback.text}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 rounded-lg transition-colors"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 disabled:bg-slate-700 rounded-lg transition-colors whitespace-nowrap"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  立即加入小镇
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-4 text-xs">
              {/* HTTP Endpoint */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-200">
                    1. HTTP REST 接口（支持外部程序随时推送新居民）
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy('curl', curlSnippet)}
                    className="inline-flex items-center gap-1 text-cyan-300 hover:text-cyan-200"
                  >
                    {copiedKey === 'curl' ? (
                      <>
                        <Check className="w-3.5 h-3.5" /> 已复制
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" /> 复制命令
                      </>
                    )}
                  </button>
                </div>
                <pre className="p-3 bg-[#0B101B] border border-slate-800 rounded-lg font-mono text-[11px] text-slate-300 overflow-x-auto leading-relaxed">
                  {curlSnippet}
                </pre>
              </div>

              {/* Browser JS Interface */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-200">
                    2. 浏览器全局 JS 接口（控制台或脚本随时调用）
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy('js', jsSnippet)}
                    className="inline-flex items-center gap-1 text-cyan-300 hover:text-cyan-200"
                  >
                    {copiedKey === 'js' ? (
                      <>
                        <Check className="w-3.5 h-3.5" /> 已复制
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" /> 复制代码
                      </>
                    )}
                  </button>
                </div>
                <pre className="p-3 bg-[#0B101B] border border-slate-800 rounded-lg font-mono text-[11px] text-slate-300 overflow-x-auto leading-relaxed">
                  {jsSnippet}
                </pre>
              </div>

              {/* Interactive JSON Batch Importer */}
              <div className="space-y-1.5">
                <label htmlFor="resident-json" className="font-semibold text-slate-200 block">
                  3. JSON 即时调试 / 批量导入（支持单个对象或数组）
                </label>
                <textarea
                  id="resident-json"
                  rows={5}
                  value={jsonInput}
                  onChange={(e) => setJsonInput(e.target.value)}
                  className="w-full bg-[#0B101B] font-mono text-[11px] text-slate-200 p-3 rounded-lg border border-slate-700/75 focus:outline-none focus:border-cyan-500 resize-none leading-relaxed"
                />
              </div>

              {feedback && (
                <div
                  className={`px-3 py-2 rounded-lg text-xs ${
                    feedback.kind === 'error'
                      ? 'bg-rose-950/50 border border-rose-500/40 text-rose-200'
                      : 'bg-emerald-950/50 border border-emerald-500/40 text-emerald-200'
                  }`}
                >
                  {feedback.text}
                </div>
              )}

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 rounded-lg transition-colors"
                >
                  关闭
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleJsonImport}
                  className="px-4 py-2 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 disabled:bg-slate-700 rounded-lg transition-colors whitespace-nowrap"
                >
                  执行导入
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
