import type { NpcGender } from '../types';

export interface GenderMeta {
  label: string;
  shortLabel: string;
  symbol: string;
  textCls: string;
  badgeCls: string;
}

export const GENDER_META: Record<NpcGender, GenderMeta> = {
  male: {
    label: '男',
    shortLabel: '男',
    symbol: '♂',
    textCls: 'text-sky-300',
    badgeCls: 'text-sky-300 bg-sky-500/15 border-sky-500/30',
  },
  female: {
    label: '女',
    shortLabel: '女',
    symbol: '♀',
    textCls: 'text-pink-300',
    badgeCls: 'text-pink-300 bg-pink-500/15 border-pink-500/30',
  },
};

export function normalizeGender(value: unknown, fallback: NpcGender = 'female'): NpcGender {
  if (value === 'male' || value === '男' || value === 'm' || value === 'M') return 'male';
  if (value === 'female' || value === '女' || value === 'f' || value === 'F') return 'female';
  return fallback;
}

export interface RelationPreset {
  label: string;
  affinity: number;
  category: 'romantic' | 'social';
}

export function getSuggestedRelationPresets(
  genderA: NpcGender,
  genderB: NpcGender,
): RelationPreset[] {
  const isOpposite = genderA !== genderB;

  if (isOpposite) {
    const confidantLabel = genderA === 'male' ? '红颜知己' : '蓝颜知己';
    const siblingLabel = genderA === 'male' ? '兄妹' : '姐弟';
    return [
      { label: '恋人', affinity: 92, category: 'romantic' },
      { label: '夫妻', affinity: 96, category: 'romantic' },
      { label: '暧昧对象', affinity: 83, category: 'romantic' },
      { label: '暗恋', affinity: 78, category: 'romantic' },
      { label: '青梅竹马', affinity: 87, category: 'romantic' },
      { label: '欢喜冤家', affinity: 58, category: 'romantic' },
      { label: '前任', affinity: 42, category: 'romantic' },
      { label: confidantLabel, affinity: 84, category: 'social' },
      { label: siblingLabel, affinity: 86, category: 'social' },
      { label: '默契搭档', affinity: 80, category: 'social' },
      { label: '小镇邻里', affinity: 68, category: 'social' },
      { label: '竞争对手', affinity: 36, category: 'social' },
    ];
  }

  const bestieLabel = genderA === 'female' ? '闺蜜' : '铁哥们';
  const siblingLabel = genderA === 'female' ? '姐妹' : '兄弟';
  return [
    { label: bestieLabel, affinity: 86, category: 'social' },
    { label: siblingLabel, affinity: 85, category: 'social' },
    { label: '默契搭档', affinity: 82, category: 'social' },
    { label: '小镇邻里', affinity: 68, category: 'social' },
    { label: '欢喜冤家', affinity: 58, category: 'social' },
    { label: '竞争对手', affinity: 36, category: 'social' },
    { label: '青梅竹马', affinity: 86, category: 'romantic' },
    { label: '恋人', affinity: 92, category: 'romantic' },
    { label: '暧昧对象', affinity: 82, category: 'romantic' },
    { label: '暗恋', affinity: 76, category: 'romantic' },
    { label: '前任', affinity: 42, category: 'romantic' },
  ];
}

export function getReciprocalRelationLabel(
  label: string,
  genderA: NpcGender,
  genderB: NpcGender,
): string {
  const trimmed = label.trim() || '小镇熟人';
  switch (trimmed) {
    case '暗恋':
      return '心仪对象';
    case '心仪对象':
    case '被暗恋':
      return '暗恋';
    case '红颜知己':
      return genderA === 'male' ? '蓝颜知己' : '红颜知己';
    case '蓝颜知己':
      return genderA === 'female' ? '红颜知己' : '蓝颜知己';
    case '男朋友':
      return genderA === 'female' ? '女朋友' : '男朋友';
    case '女朋友':
      return genderA === 'male' ? '男朋友' : '女朋友';
    case '丈夫':
      return genderA === 'female' ? '妻子' : '丈夫';
    case '妻子':
      return genderA === 'male' ? '丈夫' : '妻子';
    case '师父':
      return '徒弟';
    case '徒弟':
      return '师父';
    case '兄妹':
    case '姐弟':
      return genderA !== genderB ? trimmed : genderB === 'female' ? '姐妹' : '兄弟';
    default:
      return trimmed;
  }
}

export function isRomanticRelation(label: string): boolean {
  return /恋人|情侣|夫妻|夫妇|暧昧|暗恋|心仪|青梅竹马|男朋友|女朋友|丈夫|妻子|未婚|伴侣|前任|心动/.test(
    label,
  );
}
