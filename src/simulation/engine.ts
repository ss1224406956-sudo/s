import type { NpcState, ZoneId } from '../types';
import { computeStreetPath, getRandomHangoutSpot, ZONE_MAP } from './townData';

export function formatTownTime(totalMinutes: number): {
  day: number;
  hour: number;
  minute: number;
  clockStr: string;
  fullStr: string;
  phaseLabel: string;
} {
  const safe = Math.max(0, Math.floor(totalMinutes));
  const day = Math.floor(safe / 1440) + 1;
  const minsOfDay = safe % 1440;
  const hour = Math.floor(minsOfDay / 60);
  const minute = minsOfDay % 60;
  const clockStr = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;

  let phaseLabel = '深夜';
  if (hour >= 5 && hour < 8) phaseLabel = '拂晓';
  else if (hour >= 8 && hour < 12) phaseLabel = '上午';
  else if (hour >= 12 && hour < 17) phaseLabel = '午后';
  else if (hour >= 17 && hour < 20) phaseLabel = '黄昏';
  else if (hour >= 20 && hour < 24) phaseLabel = '星夜';

  return {
    day,
    hour,
    minute,
    clockStr,
    fullStr: `第${day}天 ${clockStr}`,
    phaseLabel,
  };
}

export function getScheduledSlot(npc: NpcState, hour: number) {
  const found = npc.schedule.find((s) => hour >= s.startHour && hour < s.endHour);
  return found ?? npc.schedule[0];
}

export function directNpcToZone(
  npc: NpcState,
  targetZoneId: ZoneId,
  activity?: string,
  overrideUntilMinutes?: number,
): NpcState {
  const dest = getRandomHangoutSpot(targetZoneId);
  const path = computeStreetPath({ x: npc.x, y: npc.y }, targetZoneId, dest);
  return {
    ...npc,
    targetZoneId,
    path,
    isMoving: path.length > 0,
    currentActivity: activity ?? `前往${ZONE_MAP[targetZoneId].name}`,
    overrideUntilMinutes:
      overrideUntilMinutes !== undefined ? overrideUntilMinutes : npc.overrideUntilMinutes,
  };
}

const LOCAL_BANTER_POOL: [string, string][] = [
  ['今天草坪上的野花开得真旺啊。', '阳光这么好，空气里都是青草香！'],
  ['忙了一上午，待会儿去老陈那儿嗦碗热汤面？', '正合我意，叫上我一起！'],
  ['你听说了吗？温室里的蓝铃花今早盛开了。', '真漂亮，下午我也想去花房看看。'],
  ['溪边吹来的微风真舒服呀。', '是啊，待会儿去木桥上看小船划过。'],
  ['农夫集市今天来了不少新鲜草莓和果酱。', '太棒了，我得趁早去挑两罐带回家！'],
];

export function getQuickLocalBanter(): [string, string] {
  return LOCAL_BANTER_POOL[Math.floor(Math.random() * LOCAL_BANTER_POOL.length)];
}

/**
 * Advances NPC positions along paths and updates schedules.
 * Mutates a cloned array cleanly for 60fps canvas tick usage.
 */
export function stepSimulationTick(
  npcs: NpcState[],
  dtSeconds: number,
  speedMultiplier: number,
  totalMinutes: number,
  nowMs: number,
): {
  updated: boolean;
  nearbyPair: [NpcState, NpcState] | null;
} {
  const { hour } = formatTownTime(totalMinutes);
  const moveSpeed = 94 * Math.max(0.5, Math.min(speedMultiplier, 3.5)); // pixels per second
  let updated = false;

  for (let i = 0; i < npcs.length; i++) {
    const npc = npcs[i];

    // Expire old speech bubbles
    if (npc.bubble && nowMs >= npc.bubble.expiresAt) {
      npc.bubble = null;
      updated = true;
    }

    // Move along path if walking
    if (npc.path.length > 0) {
      const next = npc.path[0];
      const dx = next.x - npc.x;
      const dy = next.y - npc.y;
      const dist = Math.hypot(dx, dy);
      const step = moveSpeed * dtSeconds;

      if (Math.abs(dx) > Math.abs(dy)) {
        npc.facing = dx > 0 ? 'right' : 'left';
      } else if (Math.abs(dy) > 0.5) {
        npc.facing = dy > 0 ? 'down' : 'up';
      }

      if (dist <= step) {
        npc.x = next.x;
        npc.y = next.y;
        npc.path.shift();
        if (npc.path.length === 0) {
          npc.isMoving = false;
          npc.currentZoneId = npc.targetZoneId;
          updated = true;
        }
      } else {
        npc.x += (dx / dist) * step;
        npc.y += (dy / dist) * step;
        npc.isMoving = true;
        npc.walkPhase += dtSeconds * (5.5 + speedMultiplier * 1.4);
      }
    } else {
      // Idle behavior: check schedule if no active override
      if (totalMinutes >= npc.overrideUntilMinutes) {
        const slot = getScheduledSlot(npc, hour);
        if (slot.zoneId !== npc.currentZoneId) {
          const dest = getRandomHangoutSpot(slot.zoneId);
          npc.targetZoneId = slot.zoneId;
          npc.path = computeStreetPath({ x: npc.x, y: npc.y }, slot.zoneId, dest);
          npc.isMoving = true;
          npc.currentActivity = slot.activity;
          updated = true;
        } else if (npc.currentActivity !== slot.activity) {
          npc.currentActivity = slot.activity;
          updated = true;
        }
      }

      // Subtle occasional micro-stroll inside current zone
      if (Math.random() < dtSeconds * 0.055 * speedMultiplier) {
        const stroll = getRandomHangoutSpot(npc.currentZoneId);
        npc.path = [stroll];
        npc.isMoving = true;
      }
    }
  }

  // Detect candidate pair of idle nearby NPCs for autonomous social encounter
  let nearbyPair: [NpcState, NpcState] | null = null;
  const ENCOUNTER_COOLDOWN_MS = 28000;

  for (let i = 0; i < npcs.length; i++) {
    const a = npcs[i];
    if (a.isMoving || a.bubble || nowMs - a.lastEncounterAt < ENCOUNTER_COOLDOWN_MS) continue;
    for (let j = i + 1; j < npcs.length; j++) {
      const b = npcs[j];
      if (b.isMoving || b.bubble || nowMs - b.lastEncounterAt < ENCOUNTER_COOLDOWN_MS) continue;
      if (a.currentZoneId !== b.currentZoneId) continue;
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (dist < 130) {
        nearbyPair = [a, b];
        break;
      }
    }
    if (nearbyPair) break;
  }

  return { updated, nearbyPair };
}
