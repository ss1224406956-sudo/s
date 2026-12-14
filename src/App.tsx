import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CloudFog,
  CloudRain,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  UserPlus,
  Volume2,
  VolumeX,
  Wand2,
  Wind,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  ActiveEvent,
  ChronicleEntry,
  CustomResidentDraft,
  MeetupTone,
  NewResidentInput,
  NpcGender,
  NpcState,
  PendingMeetup,
  StreetProp,
  StreetPropKind,
  TownGazette,
  TownSaveData,
  WeatherEffect,
  ZoneId,
} from './types';
import {
  buildCustomTownNpcs,
  createCustomNpc,
  createDefaultResidentDrafts,
  createInitialNpcs,
  npcsToResidentDrafts,
} from './simulation/npcs';
import {
  GENDER_META,
  getReciprocalRelationLabel,
  normalizeGender,
} from './simulation/relationships';
import { computeStreetPath, getRandomHangoutSpot, ZONE_MAP } from './simulation/townData';
import {
  directNpcToZone,
  formatTownTime,
  stepSimulationTick,
} from './simulation/engine';
import {
  generateLocalEncounter,
  generateLocalNpcReply,
  simulateLocalCustomEvent,
} from './simulation/localBrain';
import {
  findNearestZoneId,
  generateArrangedMeetupOutcome,
  generateDailyGazette,
  PROP_MAP,
  resolvePropPickup,
} from './simulation/sandboxOps';
import { TownCanvas, type TownCanvasHandle } from './components/TownCanvas';
import { NpcDrawer } from './components/NpcDrawer';
import { TownSidePanel, type LeftPanelTab } from './components/TownSidePanel';
import { EventConsole } from './components/EventConsole';
import { AddResidentModal } from './components/AddResidentModal';
import { TownSetupModal } from './components/TownSetupModal';
import { CreatorToolboxModal } from './components/CreatorToolboxModal';
import { GazetteModal } from './components/GazetteModal';
import { SynthwavePlayer } from './components/SynthwavePlayer';
import { soundEngine } from './utils/sound';

const STORAGE_KEY = 'village_sandbox_save_v4';
const INITIAL_MINUTES = 10 * 60 + 15; // Day 1 10:15 sunlit morning

const WEATHER_LABELS: Record<WeatherEffect, string> = {
  normal: '晴朗微风',
  rain: '细雨绵绵',
  blackout: '雷雨停电',
  neon_surge: '彩虹极光',
  glitch: '飞花旋风',
  celebration: '丰收庆典',
  fog: '溪谷晨雾',
};

function createInitialChronicle(npcs?: NpcState[]): ChronicleEntry[] {
  const count = npcs?.length ?? 9;
  const previewNames = npcs
    ? npcs
        .slice(0, 4)
        .map((n) => n.name)
        .join('、')
    : '';
  return [
    {
      id: 'init_welcome',
      time: '第1天 10:15',
      type: 'system',
      title: '阳光洒满小镇',
      detail: previewNames
        ? `${previewNames}${count > 4 ? `等 ${count} 位` : ''}居民正在各自街区开启田园日常。点击任意居民即可实时对话，或点击右上角「投放事件」改写小镇故事。`
        : `${count} 位居民正在各自街区忙碌。点击任意居民即可展开实时对话，或点击右上角「投放事件」改写小镇故事。`,
      zoneId: 'plaza',
    },
  ];
}

function loadSavedTown(): TownSaveData | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as TownSaveData;
    if (!data || !Array.isArray(data.npcs) || data.npcs.length < 1) return null;
    const needsMapMigration = (data.version ?? 1) < 2;
    // Clear stale speech bubbles on load and re-seat legacy 1600x1040 saves into v2 2800x1960 zones
    data.npcs = data.npcs.map((n) => {
      const safeZoneId: ZoneId = ZONE_MAP[n.currentZoneId] ? n.currentZoneId : 'plaza';
      const safeGender = normalizeGender((n as Partial<NpcState>).gender, 'female');
      if (needsMapMigration) {
        const spot = getRandomHangoutSpot(safeZoneId);
        return {
          ...n,
          gender: safeGender,
          currentZoneId: safeZoneId,
          targetZoneId: safeZoneId,
          x: spot.x,
          y: spot.y,
          path: [],
          isMoving: false,
          bubble: null,
        };
      }
      return { ...n, gender: safeGender, currentZoneId: safeZoneId, bubble: null };
    });
    return data;
  } catch {
    return null;
  }
}

export default function App() {
  const initialSave = useRef<TownSaveData | null>(null);
  if (initialSave.current === null && typeof window !== 'undefined') {
    initialSave.current = loadSavedTown();
  }

  // Authoritative simulation refs for 60fps canvas + React state snapshots for UI
  const npcsRef = useRef<NpcState[]>(
    initialSave.current?.npcs ?? createInitialNpcs(),
  );
  const totalMinutesRef = useRef<number>(
    initialSave.current?.totalMinutes ?? INITIAL_MINUTES,
  );
  const activeEventRef = useRef<ActiveEvent | null>(
    initialSave.current?.activeEvent ?? null,
  );

  const [npcsSnapshot, setNpcsSnapshot] = useState<NpcState[]>(() => [
    ...npcsRef.current,
  ]);
  const [totalMinutes, setTotalMinutes] = useState<number>(
    totalMinutesRef.current,
  );
  const [activeEvent, setActiveEvent] = useState<ActiveEvent | null>(
    activeEventRef.current,
  );
  const [chronicle, setChronicle] = useState<ChronicleEntry[]>(
    initialSave.current?.chronicle ?? createInitialChronicle(),
  );

  // UI controls
  const [speed, setSpeed] = useState<number>(1); // 0 = paused, 1, 2, 4
  const [selectedNpcId, setSelectedNpcId] = useState<string | null>(null);
  const [hoveredNpc, setHoveredNpc] = useState<NpcState | null>(null);
  const [leftPanelOpen, setLeftPanelOpen] = useState<boolean>(false);
  const [leftTab, setLeftTab] = useState<LeftPanelTab>('chronicle');
  const [eventConsoleOpen, setEventConsoleOpen] = useState<boolean>(false);
  const [addResidentOpen, setAddResidentOpen] = useState<boolean>(false);
  const [toolboxOpen, setToolboxOpen] = useState<boolean>(false);
  const [gazetteOpen, setGazetteOpen] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(false);
  const [ambientWeather, setAmbientWeather] = useState<WeatherEffect>('normal');
  const ambientWeatherRef = useRef<WeatherEffect>(ambientWeather);
  ambientWeatherRef.current = ambientWeather;

  // Creator micro-manipulation: interactive street props & arranged meetups
  const propsRef = useRef<StreetProp[]>([]);
  const [activeProps, setActiveProps] = useState<StreetProp[]>([]);
  const [placingPropKind, setPlacingPropKind] = useState<StreetPropKind | null>(null);
  const meetupsRef = useRef<PendingMeetup[]>([]);

  // Retro Pixel Town Gazette (《小镇早报》) archive
  const [gazettes, setGazettes] = useState<TownGazette[]>(() => {
    if (initialSave.current?.gazettes && initialSave.current.gazettes.length > 0) {
      return initialSave.current.gazettes;
    }
    return [
      generateDailyGazette({
        issueNumber: 1,
        day: 1,
        publishedTime: '第1天 10:15',
        npcs: npcsRef.current,
        chronicle: initialSave.current?.chronicle ?? createInitialChronicle(),
        activeEvent: initialSave.current?.activeEvent ?? null,
        weather: 'normal',
      }),
    ];
  });
  const gazettesRef = useRef<TownGazette[]>(gazettes);
  gazettesRef.current = gazettes;
  const [unreadGazettes, setUnreadGazettes] = useState<number>(0);
  const lastGazetteDayRef = useRef<number>(formatTownTime(totalMinutesRef.current).day);
  const chronicleRef = useRef<ChronicleEntry[]>(chronicle);
  chronicleRef.current = chronicle;

  // Opening full-cast customization studio
  const hasPriorSave = Boolean(initialSave.current);
  const [setupOpen, setSetupOpen] = useState<boolean>(
    () => !initialSave.current?.setupCompleted,
  );
  const [setupCanCancel, setSetupCanCancel] = useState<boolean>(false);
  const [setupInitialDrafts, setSetupInitialDrafts] = useState<CustomResidentDraft[]>(() =>
    initialSave.current
      ? npcsToResidentDrafts(initialSave.current.npcs)
      : createDefaultResidentDrafts(),
  );
  const setupCompletedRef = useRef<boolean>(Boolean(initialSave.current?.setupCompleted));
  const setupOpenRef = useRef<boolean>(setupOpen);
  setupOpenRef.current = setupOpen;

  // Async API states
  const [chatSending, setChatSending] = useState<boolean>(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [eventSubmitting, setEventSubmitting] = useState<boolean>(false);
  const [eventError, setEventError] = useState<string | null>(null);

  const canvasRef = useRef<TownCanvasHandle | null>(null);
  const speedRef = useRef<number>(speed);
  speedRef.current = speed;

  const lastChronicleEncounterRef = useRef<number>(0);

  const syncNpcsToUi = useCallback(() => {
    setNpcsSnapshot(npcsRef.current.map((n) => ({ ...n })));
  }, []);

  const pushChronicle = useCallback((entry: Omit<ChronicleEntry, 'id'>) => {
    setChronicle((prev) => [
      { ...entry, id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}` },
      ...prev.slice(0, 79),
    ]);
  }, []);

  const saveTownNow = useCallback((chronicleList: ChronicleEntry[]) => {
    try {
      const payload: TownSaveData = {
        version: 2,
        totalMinutes: totalMinutesRef.current,
        npcs: npcsRef.current.map((n) => ({ ...n, bubble: null })),
        activeEvent: activeEventRef.current,
        chronicle: chronicleList.slice(0, 60),
        gazettes: gazettesRef.current.slice(0, 20),
        setupCompleted: setupCompletedRef.current,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota issues silently
    }
  }, []);

  // Debounced LocalStorage auto-save (skip while still in initial pre-start setup)
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!setupCompletedRef.current) return;
      saveTownNow(chronicle);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [chronicle, saveTownNow]);

  // Trigger 100% local autonomous encounter between two nearby NPCs
  const triggerAutonomousEncounter = useCallback(
    (npcA: NpcState, npcB: NpcState) => {
      const now = performance.now();
      npcA.lastEncounterAt = now;
      npcB.lastEncounterAt = now;

      const zoneName = ZONE_MAP[npcA.currentZoneId].name;
      const townTime = formatTownTime(totalMinutesRef.current).fullStr;

      const data = generateLocalEncounter({
        npcA,
        npcB,
        zoneName,
        activeEvent: activeEventRef.current,
      });

      npcA.bubble = { text: data.lineA, expiresAt: now + 5400, tone: 'encounter' };
      window.setTimeout(() => {
        const bRef = npcsRef.current.find((n) => n.id === npcB.id);
        if (bRef) {
          bRef.bubble = {
            text: data.lineB,
            expiresAt: performance.now() + 5400,
            tone: 'encounter',
          };
        }
      }, 1700);

      // Record encounters in Town Chronicle at a comfortable reading pace
      if (now - lastChronicleEncounterRef.current > 18000) {
        lastChronicleEncounterRef.current = now;
        pushChronicle({
          time: townTime,
          type: 'encounter',
          title: `${npcA.name} 与 ${npcB.name} 在${zoneName}偶遇`,
          detail: data.summary,
          npcIds: [npcA.id, npcB.id],
          zoneId: npcA.currentZoneId,
        });

        if (data.affinityDelta !== 0) {
          const rA = npcA.relationships.find((r) => r.targetId === npcB.id);
          if (rA) rA.affinity = Math.max(0, Math.min(100, rA.affinity + data.affinityDelta));
          const rB = npcB.relationships.find((r) => r.targetId === npcA.id);
          if (rB) rB.affinity = Math.max(0, Math.min(100, rB.affinity + data.affinityDelta));
          syncNpcsToUi();
        }
      }
    },
    [pushChronicle, syncNpcsToUi],
  );

  // Main 60fps simulation loop
  useEffect(() => {
    let rafId = 0;
    let lastMs = performance.now();
    let uiClockAcc = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastMs) / 1000);
      lastMs = now;

      const spd = setupOpenRef.current ? 0 : speedRef.current;
      if (spd > 0) {
        // 1x speed = 2.4 in-game minutes per real second (1 full day ~ 10 min)
        totalMinutesRef.current += dt * 2.4 * spd;

        // Check active event expiry
        if (
          activeEventRef.current &&
          totalMinutesRef.current >= activeEventRef.current.expiresAtMinutes
        ) {
          const ended = activeEventRef.current;
          activeEventRef.current = null;
          setActiveEvent(null);
          pushChronicle({
            time: formatTownTime(totalMinutesRef.current).fullStr,
            type: 'system',
            title: `「${ended.title}」逐渐平息`,
            detail: '小镇的日常节奏逐渐恢复平静，乡邻们仍在回味刚才的经历。',
            zoneId: ended.affectedZoneId,
          });
        }

        const { updated, nearbyPair } = stepSimulationTick(
          npcsRef.current,
          dt,
          spd,
          totalMinutesRef.current,
          now,
        );

        let extraUiSync = false;

        // Check if any NPC reached a dropped street prop
        if (propsRef.current.length > 0) {
          const remainingProps: StreetProp[] = [];
          const timeStr = formatTownTime(totalMinutesRef.current).fullStr;

          for (const prop of propsRef.current) {
            const finder = npcsRef.current.find(
              (n) => Math.hypot(n.x - prop.x, n.y - prop.y) < 34,
            );
            if (finder) {
              const outcome = resolvePropPickup(finder, prop);
              finder.moodLabel = outcome.moodLabel;
              finder.moodScore = Math.max(5, Math.min(100, finder.moodScore + outcome.moodDelta));
              finder.bubble = {
                text: outcome.bubbleText,
                expiresAt: now + 6800,
                tone: 'event',
              };
              finder.memories = [
                ...finder.memories.slice(-19),
                {
                  id: `prop_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
                  time: timeStr,
                  text: outcome.memoryText,
                  kind: 'prop',
                },
              ];

              if (outcome.followUpZone && ZONE_MAP[outcome.followUpZone]) {
                const redirected = directNpcToZone(
                  finder,
                  outcome.followUpZone,
                  outcome.followUpActivity ?? `前往${ZONE_MAP[outcome.followUpZone].name}`,
                  totalMinutesRef.current + 90,
                );
                Object.assign(finder, redirected);
              } else {
                finder.currentActivity = `把玩刚拾获的${prop.label}`;
                finder.overrideUntilMinutes = totalMinutesRef.current + 45;
              }

              pushChronicle({
                time: timeStr,
                type: 'system',
                title: outcome.chronicleTitle,
                detail: outcome.chronicleDetail,
                npcIds: [finder.id],
                zoneId: prop.zoneId,
              });
              soundEngine.playMessage();
              extraUiSync = true;
            } else {
              // Ensure an assigned hunter stays routed toward the unclaimed prop
              const assigned = prop.targetNpcId
                ? npcsRef.current.find((n) => n.id === prop.targetNpcId)
                : undefined;
              if (!assigned || (!assigned.isMoving && Math.hypot(assigned.x - prop.x, assigned.y - prop.y) >= 34)) {
                const nearest = [...npcsRef.current].sort(
                  (a, b) => Math.hypot(a.x - prop.x, a.y - prop.y) - Math.hypot(b.x - prop.x, b.y - prop.y),
                )[0];
                if (nearest) {
                  prop.targetNpcId = nearest.id;
                  nearest.targetZoneId = prop.zoneId;
                  nearest.path = computeStreetPath({ x: nearest.x, y: nearest.y }, prop.zoneId, {
                    x: prop.x,
                    y: prop.y,
                  });
                  nearest.isMoving = nearest.path.length > 0;
                  nearest.currentActivity = `好奇地走向「${prop.label}」`;
                  nearest.overrideUntilMinutes = totalMinutesRef.current + 90;
                }
              }
              remainingProps.push(prop);
            }
          }

          if (remainingProps.length !== propsRef.current.length) {
            propsRef.current = remainingProps;
            setActiveProps([...remainingProps]);
          }
        }

        // Check if any arranged meetup pair has converged
        if (meetupsRef.current.length > 0) {
          const remainingMeetups: PendingMeetup[] = [];
          const timeStr = formatTownTime(totalMinutesRef.current).fullStr;

          for (const m of meetupsRef.current) {
            const npcA = npcsRef.current.find((n) => n.id === m.npcAId);
            const npcB = npcsRef.current.find((n) => n.id === m.npcBId);
            if (!npcA || !npcB || totalMinutesRef.current - m.createdAtMinutes > 260) {
              continue; // expire stale or deleted meetup
            }
            const distAB = Math.hypot(npcA.x - npcB.x, npcA.y - npcB.y);
            const bothNearSpot =
              Math.hypot(npcA.x - m.spot.x, npcA.y - m.spot.y) < 110 &&
              Math.hypot(npcB.x - m.spot.x, npcB.y - m.spot.y) < 110;

            if (distAB < 82 && (bothNearSpot || (!npcA.isMoving && !npcB.isMoving))) {
              npcA.path = [];
              npcB.path = [];
              npcA.isMoving = false;
              npcB.isMoving = false;
              npcA.currentZoneId = m.zoneId;
              npcB.currentZoneId = m.zoneId;
              npcA.facing = npcB.x >= npcA.x ? 'right' : 'left';
              npcB.facing = npcA.x >= npcB.x ? 'right' : 'left';

              const zoneName = ZONE_MAP[m.zoneId]?.name ?? '小镇石板路';
              const outcome = generateArrangedMeetupOutcome(npcA, npcB, zoneName, m.tone);

              npcA.moodLabel = outcome.moodLabelA;
              npcB.moodLabel = outcome.moodLabelB;
              const moodDelta = m.tone === 'clash' ? -6 : m.tone === 'romance' ? 10 : 8;
              npcA.moodScore = Math.max(5, Math.min(100, npcA.moodScore + moodDelta));
              npcB.moodScore = Math.max(5, Math.min(100, npcB.moodScore + moodDelta));
              npcA.currentActivity =
                m.tone === 'romance' ? `与${npcB.name}甜蜜约会中` : `与${npcB.name}热聊中`;
              npcB.currentActivity =
                m.tone === 'romance' ? `与${npcA.name}甜蜜约会中` : `与${npcA.name}热聊中`;
              npcA.overrideUntilMinutes = totalMinutesRef.current + 50;
              npcB.overrideUntilMinutes = totalMinutesRef.current + 50;

              npcA.bubble = { text: outcome.lineA, expiresAt: now + 6200, tone: 'encounter' };
              window.setTimeout(() => {
                const liveB = npcsRef.current.find((n) => n.id === npcB.id);
                if (liveB) {
                  liveB.bubble = {
                    text: outcome.lineB,
                    expiresAt: performance.now() + 6200,
                    tone: 'encounter',
                  };
                }
              }, 1500);

              // Update or establish reciprocal relationship
              const upsertRel = (owner: NpcState, peer: NpcState, relLabel: string) => {
                const existing = owner.relationships.find((r) => r.targetId === peer.id);
                if (existing) {
                  existing.affinity = Math.max(
                    5,
                    Math.min(100, existing.affinity + outcome.affinityDelta),
                  );
                  if (m.tone === 'romance') {
                    existing.relation = relLabel;
                  }
                } else {
                  const base =
                    m.tone === 'clash'
                      ? 36
                      : m.tone === 'romance'
                        ? 84
                        : m.tone === 'bond'
                          ? 76
                          : 68;
                  owner.relationships.push({
                    targetId: peer.id,
                    targetName: peer.name,
                    relation: relLabel,
                    affinity: base,
                  });
                }
              };
              upsertRel(npcA, npcB, outcome.newRelationLabel);
              upsertRel(
                npcB,
                npcA,
                getReciprocalRelationLabel(outcome.newRelationLabel, npcA.gender, npcB.gender),
              );

              npcA.memories = [
                ...npcA.memories.slice(-19),
                {
                  id: `meet_${Date.now()}_a`,
                  time: timeStr,
                  text: `在${zoneName}与${npcB.name}相逢：${outcome.summary}`,
                  kind: 'encounter',
                },
              ];
              npcB.memories = [
                ...npcB.memories.slice(-19),
                {
                  id: `meet_${Date.now()}_b`,
                  time: timeStr,
                  text: `在${zoneName}与${npcA.name}相逢：${outcome.summary}`,
                  kind: 'encounter',
                },
              ];

              pushChronicle({
                time: timeStr,
                type: 'encounter',
                title: `${npcA.name} 与 ${npcB.name} 在${zoneName}相约碰面`,
                detail: outcome.summary,
                npcIds: [npcA.id, npcB.id],
                zoneId: m.zoneId,
              });
              soundEngine.playEventBroadcast();
              extraUiSync = true;
            } else {
              remainingMeetups.push(m);
            }
          }
          meetupsRef.current = remainingMeetups;
        }

        // Auto-publish a new 《小镇早报》 edition whenever a new in-game day dawns
        const currentClock = formatTownTime(totalMinutesRef.current);
        if (currentClock.day > lastGazetteDayRef.current) {
          lastGazetteDayRef.current = currentClock.day;
          const nextIssueNo = (gazettesRef.current[0]?.issueNumber ?? 0) + 1;
          const edition = generateDailyGazette({
            issueNumber: nextIssueNo,
            day: currentClock.day,
            publishedTime: currentClock.fullStr,
            npcs: npcsRef.current,
            chronicle: chronicleRef.current,
            activeEvent: activeEventRef.current,
            weather: activeEventRef.current?.weatherEffect ?? ambientWeatherRef.current,
          });
          setGazettes((prev) => [edition, ...prev.slice(0, 19)]);
          setUnreadGazettes((c) => c + 1);
          pushChronicle({
            time: currentClock.fullStr,
            type: 'system',
            title: `《小镇早报》第 ${nextIssueNo} 期已发行`,
            detail: `头版头条：${edition.headline}`,
          });
        }

        if (nearbyPair) {
          triggerAutonomousEncounter(nearbyPair[0], nearbyPair[1]);
        }

        uiClockAcc += dt;
        if (uiClockAcc >= 0.6 || updated || extraUiSync) {
          uiClockAcc = 0;
          setTotalMinutes(Math.floor(totalMinutesRef.current));
          if (updated || extraUiSync) {
            syncNpcsToUi();
          }
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [pushChronicle, syncNpcsToUi, triggerAutonomousEncounter]);

  // Spawn one or more residents locally (with optional HTTP POST sync)
  const addResidentsLocal = useCallback(
    (inputs: NewResidentInput[], focusLast = true): NpcState[] => {
      const timeStr = formatTownTime(totalMinutesRef.current).fullStr;
      const spawned: NpcState[] = [];

      for (const input of inputs) {
        if (input.id && npcsRef.current.some((n) => n.id === input.id)) {
          continue;
        }
        const created = createCustomNpc(input, timeStr, npcsRef.current);
        if (!created) continue;
        npcsRef.current.push(created);
        spawned.push(created);

        pushChronicle({
          time: timeStr,
          type: 'system',
          title: `新居民抵达 · ${created.name}`,
          detail: `${created.role} ${created.name} 刚刚搬进${ZONE_MAP[created.currentZoneId].name}，随时可点击交流！`,
          npcIds: [created.id],
          zoneId: created.currentZoneId,
        });
      }

      if (spawned.length > 0) {
        syncNpcsToUi();
        soundEngine.playMessage();
        if (focusLast) {
          const newest = spawned[spawned.length - 1];
          canvasRef.current?.focusPoint(newest.x, newest.y, 1.35);
          setSelectedNpcId(newest.id);
        }
      }
      return spawned;
    },
    [pushChronicle, syncNpcsToUi],
  );

  const handleAddResidentsWithApi = useCallback(
    async (inputs: NewResidentInput[], syncServer = true): Promise<number> => {
      if (syncServer) {
        try {
          const res = await fetch('/api/residents', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(inputs.length === 1 ? inputs[0] : { residents: inputs }),
          });
          if (res.ok) {
            const data = await res.json();
            const serverList: NewResidentInput[] = Array.isArray(data.residents)
              ? data.residents
              : data.resident
                ? [data.resident]
                : inputs;
            return addResidentsLocal(serverList, true).length;
          }
        } catch {
          // Graceful local fallback if server is unavailable
        }
      }
      return addResidentsLocal(inputs, true).length;
    },
    [addResidentsLocal],
  );

  const removeResidentById = useCallback(
    (id: string, syncServer = true): boolean => {
      const idx = npcsRef.current.findIndex((n) => n.id === id);
      if (idx < 0) return false;
      const [removed] = npcsRef.current.splice(idx, 1);
      if (selectedNpcId === id) setSelectedNpcId(null);
      if (hoveredNpc?.id === id) setHoveredNpc(null);

      pushChronicle({
        time: formatTownTime(totalMinutesRef.current).fullStr,
        type: 'system',
        title: `居民离开 · ${removed.name}`,
        detail: `${removed.role} ${removed.name} 已离开小镇。`,
      });

      syncNpcsToUi();

      if (syncServer) {
        fetch(`/api/residents/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {});
      }
      return true;
    },
    [selectedNpcId, hoveredNpc, pushChronicle, syncNpcsToUi],
  );

  const deduplicateResidents = useCallback(() => {
    const seen = new Set<string>();
    const toRemove: string[] = [];
    for (const npc of npcsRef.current) {
      const key = npc.name.trim();
      if (seen.has(key)) {
        toRemove.push(npc.id);
      } else {
        seen.add(key);
      }
    }
    if (toRemove.length === 0) return;

    npcsRef.current = npcsRef.current.filter((n) => !toRemove.includes(n.id));
    if (selectedNpcId && toRemove.includes(selectedNpcId)) {
      setSelectedNpcId(null);
    }
    if (hoveredNpc && toRemove.includes(hoveredNpc.id)) {
      setHoveredNpc(null);
    }

    pushChronicle({
      time: formatTownTime(totalMinutesRef.current).fullStr,
      type: 'system',
      title: `已清理 ${toRemove.length} 位重名居民`,
      detail: '已保留每位居民的首个档案并移除了多余重复分身。',
    });

    syncNpcsToUi();
    for (const id of toRemove) {
      fetch(`/api/residents/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {});
    }
  }, [selectedNpcId, hoveredNpc, pushChronicle, syncNpcsToUi]);

  // Listen to /ws/town for external HTTP POST /api/residents real-time spawns
  useEffect(() => {
    let ws: WebSocket | null = null;
    try {
      const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      ws = new WebSocket(`${wsProto}//${window.location.host}/ws/town`);
      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'resident_added' && msg.resident) {
            addResidentsLocal([msg.resident], true);
          } else if (msg.type === 'sync_residents' && Array.isArray(msg.residents)) {
            addResidentsLocal(msg.residents, false);
          } else if (msg.type === 'resident_removed' && typeof msg.id === 'string') {
            removeResidentById(msg.id, false);
          }
        } catch {
          // Ignore malformed ws event
        }
      };
    } catch {
      // Offline / static preview without WS
    }
    return () => {
      ws?.close();
    };
  }, [addResidentsLocal, removeResidentById]);

  // Esc key closes drawers/modals/placement cleanly
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (placingPropKind) setPlacingPropKind(null);
        else if (setupOpen && setupCanCancel) setSetupOpen(false);
        else if (toolboxOpen) setToolboxOpen(false);
        else if (gazetteOpen) setGazetteOpen(false);
        else if (addResidentOpen) setAddResidentOpen(false);
        else if (eventConsoleOpen) setEventConsoleOpen(false);
        else if (selectedNpcId) setSelectedNpcId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    placingPropKind,
    setupOpen,
    setupCanCancel,
    toolboxOpen,
    gazetteOpen,
    addResidentOpen,
    eventConsoleOpen,
    selectedNpcId,
  ]);

  const handleSelectNpc = useCallback((npcId: string | null) => {
    setSelectedNpcId(npcId);
    if (npcId) {
      soundEngine.playSelect();
    }
  }, []);

  const handleFocusZone = useCallback((zoneId: ZoneId) => {
    setSelectedNpcId(null);
    canvasRef.current?.focusZone(zoneId);
    soundEngine.playSelect();
  }, []);

  const handleOpenLeftTab = (tab: LeftPanelTab) => {
    if (leftPanelOpen && leftTab === tab) {
      setLeftPanelOpen(false);
    } else {
      setLeftTab(tab);
      setLeftPanelOpen(true);
    }
  };

  // Pure local in-browser NPC Chat handler
  const handleSendMessage = useCallback(
    async (npcId: string, text: string) => {
      const target = npcsRef.current.find((n) => n.id === npcId);
      if (!target) return;

      const timeStr = formatTownTime(totalMinutesRef.current).fullStr;
      const userMsg = {
        id: `msg_${Date.now()}_p`,
        sender: 'player' as const,
        text,
        time: timeStr,
      };
      target.chatHistory = [...target.chatHistory, userMsg];
      syncNpcsToUi();

      setChatSending(true);
      setChatError(null);

      // Brief natural typing beat (260ms) so conversation feels alive
      await new Promise((r) => window.setTimeout(r, 260));

      const liveTarget = npcsRef.current.find((n) => n.id === npcId);
      if (!liveTarget) {
        setChatSending(false);
        return;
      }

      const data = generateLocalNpcReply({
        npc: liveTarget,
        message: text,
        allNpcs: npcsRef.current,
        activeEvent: activeEventRef.current,
      });

      const replyTime = formatTownTime(totalMinutesRef.current).fullStr;
      liveTarget.chatHistory = [
        ...liveTarget.chatHistory,
        {
          id: `msg_${Date.now()}_n`,
          sender: 'npc',
          text: data.reply,
          time: replyTime,
        },
      ];
      liveTarget.moodLabel = data.moodLabel;
      liveTarget.moodScore = Math.max(
        5,
        Math.min(100, liveTarget.moodScore + data.moodDelta),
      );
      liveTarget.bubble = {
        text: data.bubbleText,
        expiresAt: performance.now() + 7000,
        tone: 'chat',
      };

      if (data.newMemory) {
        liveTarget.memories = [
          ...liveTarget.memories.slice(-14),
          {
            id: `mem_${Date.now()}`,
            time: replyTime,
            text: data.newMemory,
            kind: 'chat',
          },
        ];
      }

      if (data.targetZoneId && ZONE_MAP[data.targetZoneId]) {
        const zId = data.targetZoneId;
        const updatedNpc = directNpcToZone(
          liveTarget,
          zId,
          `因对话决定前往${ZONE_MAP[zId].name}`,
          totalMinutesRef.current + 90,
        );
        Object.assign(liveTarget, updatedNpc);
      }

      pushChronicle({
        time: replyTime,
        type: 'chat',
        title: `与 ${liveTarget.name} 实时对话`,
        detail: `${liveTarget.name}：「${data.reply}」`,
        npcIds: [liveTarget.id],
        zoneId: liveTarget.currentZoneId,
      });

      soundEngine.playMessage();
      syncNpcsToUi();
      setChatSending(false);
    },
    [pushChronicle, syncNpcsToUi],
  );

  // Record a completed real-time voice turn into NPC chat history, memories, bubble, and chronicle
  const handleRecordVoiceTurn = useCallback(
    (npcId: string, userText: string, npcReply: string) => {
      const liveTarget = npcsRef.current.find((n) => n.id === npcId);
      if (!liveTarget) return;

      const timeStr = formatTownTime(totalMinutesRef.current).fullStr;
      const nowId = Date.now();
      const nextHistory = [...liveTarget.chatHistory];

      if (userText.trim()) {
        nextHistory.push({
          id: `v_p_${nowId}`,
          sender: 'player',
          text: userText.trim(),
          time: timeStr,
        });
      }
      if (npcReply.trim()) {
        nextHistory.push({
          id: `v_n_${nowId + 1}`,
          sender: 'npc',
          text: npcReply.trim(),
          time: timeStr,
        });
      }

      liveTarget.chatHistory = nextHistory.slice(-40);
      liveTarget.moodScore = Math.min(100, liveTarget.moodScore + 2);

      if (npcReply.trim()) {
        liveTarget.bubble = {
          text: npcReply.trim().slice(0, 26),
          expiresAt: performance.now() + 6500,
          tone: 'chat',
        };
        liveTarget.memories = [
          ...liveTarget.memories.slice(-14),
          {
            id: `vmem_${nowId}`,
            time: timeStr,
            text: `和观测者语音聊了一会儿：「${(userText.trim() || npcReply.trim()).slice(0, 32)}」`,
            kind: 'chat',
          },
        ];
        pushChronicle({
          time: timeStr,
          type: 'chat',
          title: `与 ${liveTarget.name} 语音通话`,
          detail: `${liveTarget.name}：「${npcReply.trim().slice(0, 90)}」`,
          npcIds: [liveTarget.id],
          zoneId: liveTarget.currentZoneId,
        });
      }

      syncNpcsToUi();
    },
    [pushChronicle, syncNpcsToUi],
  );

  // Pure local Custom Sandbox Event Simulation Handler
  const handleSubmitEvent = useCallback(
    async (eventPrompt: string, scopeZoneId: ZoneId | 'all'): Promise<boolean> => {
      setEventSubmitting(true);
      setEventError(null);

      await new Promise((r) => window.setTimeout(r, 320));

      const timeStr = formatTownTime(totalMinutesRef.current).fullStr;
      const data = simulateLocalCustomEvent({
        eventPrompt,
        scopeZoneId,
        npcs: npcsRef.current,
      });

      const duration = data.durationMinutes;
      const newEvent: ActiveEvent = {
        id: `evt_${Date.now()}`,
        title: data.title,
        rawPrompt: eventPrompt,
        description: data.broadcast,
        weatherEffect: data.weatherEffect,
        severity: data.severity,
        affectedZoneId: data.affectedZoneId,
        startedAtMinutes: totalMinutesRef.current,
        expiresAtMinutes: totalMinutesRef.current + duration,
      };

      activeEventRef.current = newEvent;
      setActiveEvent(newEvent);

      data.reactions.forEach((rx, index) => {
        const npc = npcsRef.current.find((n) => n.id === rx.npcId);
        if (!npc) return;

        npc.moodLabel = rx.moodLabel || npc.moodLabel;
        npc.moodScore = Math.max(5, Math.min(100, npc.moodScore + rx.moodDelta));
        npc.memories = [
          ...npc.memories.slice(-14),
          {
            id: `evmem_${Date.now()}_${index}`,
            time: timeStr,
            text: rx.memory,
            kind: 'event',
          },
        ];

        const directed = directNpcToZone(
          npc,
          rx.targetZoneId,
          `响应「${newEvent.title}」`,
          totalMinutesRef.current + duration,
        );
        Object.assign(npc, directed);

        window.setTimeout(() => {
          const live = npcsRef.current.find((n) => n.id === rx.npcId);
          if (live) {
            live.bubble = {
              text: rx.bubbleText,
              expiresAt: performance.now() + 7200,
              tone: 'event',
            };
          }
        }, index * 460);
      });

      pushChronicle({
        time: timeStr,
        type: 'event',
        title: `事件爆发 · ${newEvent.title}`,
        detail: newEvent.description,
        zoneId: newEvent.affectedZoneId,
        severity: newEvent.severity,
      });

      if (newEvent.affectedZoneId !== 'all') {
        canvasRef.current?.focusZone(newEvent.affectedZoneId);
      } else {
        canvasRef.current?.resetCamera();
      }

      if (speedRef.current === 0) {
        setSpeed(1);
      }

      soundEngine.playEventBroadcast();
      syncNpcsToUi();
      setEventSubmitting(false);
      return true;
    },
    [pushChronicle, syncNpcsToUi],
  );

  // Expose window.neonDistrictApi & window.postMessage interface for anytime resident injection
  useEffect(() => {
    window.neonDistrictApi = {
      addResident: (input: NewResidentInput) => {
        const list = addResidentsLocal([input], true);
        return list[0] ?? null;
      },
      addResidents: (inputs: NewResidentInput[]) => addResidentsLocal(inputs, true),
      listResidents: () =>
        npcsRef.current.map((n) => ({
          id: n.id,
          name: n.name,
          gender: n.gender,
          role: n.role,
          currentZoneId: n.currentZoneId,
        })),
      removeResident: (id: string) => removeResidentById(id),
      triggerEvent: (prompt: string, scopeZoneId: ZoneId | 'all' = 'all') =>
        handleSubmitEvent(prompt, scopeZoneId),
    };

    const onWindowMessage = (event: MessageEvent) => {
      const data = event.data;
      if (!data || typeof data !== 'object') return;
      if (data.type === 'NEON_ADD_RESIDENT' && data.payload) {
        const items = Array.isArray(data.payload) ? data.payload : [data.payload];
        addResidentsLocal(items, true);
      }
    };

    window.addEventListener('message', onWindowMessage);
    return () => {
      window.removeEventListener('message', onWindowMessage);
      delete window.neonDistrictApi;
    };
  }, [addResidentsLocal, removeResidentById, handleSubmitEvent]);

  const handleStartCustomTown = useCallback(
    (drafts: CustomResidentDraft[]) => {
      const built = buildCustomTownNpcs(drafts, '第1天 10:15');
      const finalNpcs = built.length > 0 ? built : createInitialNpcs();
      npcsRef.current = finalNpcs;
      totalMinutesRef.current = INITIAL_MINUTES;
      activeEventRef.current = null;
      setActiveEvent(null);
      setTotalMinutes(INITIAL_MINUTES);
      setSelectedNpcId(null);
      setHoveredNpc(null);

      const freshChronicle = createInitialChronicle(finalNpcs);
      setChronicle(freshChronicle);
      setupCompletedRef.current = true;
      setSetupOpen(false);
      setSetupCanCancel(false);
      if (speedRef.current === 0) setSpeed(1);
      syncNpcsToUi();
      saveTownNow(freshChronicle);
      canvasRef.current?.resetCamera();
      soundEngine.playEventBroadcast();
    },
    [saveTownNow, syncNpcsToUi],
  );

  const handleContinueSavedTown = useCallback(() => {
    setupCompletedRef.current = true;
    setSetupOpen(false);
    setSetupCanCancel(false);
    saveTownNow(chronicle);
    soundEngine.playSelect();
  }, [chronicle, saveTownNow]);

  const handleOpenRestartSetup = useCallback(() => {
    setSetupInitialDrafts(npcsToResidentDrafts(npcsRef.current));
    setSetupCanCancel(true);
    setSetupOpen(true);
  }, []);

  // Creator Toolbox: Drop interactive prop at world (x, y) & dispatch nearest NPC
  const handleDropPropAt = useCallback(
    (kind: StreetPropKind, x: number, y: number, explicitZoneId?: ZoneId) => {
      const def = PROP_MAP[kind];
      const zoneId = explicitZoneId ?? findNearestZoneId(x, y);
      const nearest = [...npcsRef.current].sort(
        (a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y),
      )[0];

      const prop: StreetProp = {
        id: `sprop_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        kind,
        label: def.label,
        x,
        y,
        zoneId,
        droppedAtMs: performance.now(),
        targetNpcId: nearest?.id,
      };

      propsRef.current = [...propsRef.current, prop];
      setActiveProps([...propsRef.current]);
      setPlacingPropKind(null);

      if (nearest) {
        nearest.targetZoneId = zoneId;
        nearest.path = computeStreetPath({ x: nearest.x, y: nearest.y }, zoneId, { x, y });
        nearest.isMoving = nearest.path.length > 0;
        nearest.currentActivity = `好奇地走向「${def.label}」`;
        nearest.overrideUntilMinutes = totalMinutesRef.current + 90;
        nearest.bubble = {
          text: `咦？前面好像有个${def.label}！`,
          expiresAt: performance.now() + 4500,
          tone: 'event',
        };
        syncNpcsToUi();
      }

      pushChronicle({
        time: formatTownTime(totalMinutesRef.current).fullStr,
        type: 'system',
        title: `造物主投放 · ${def.label}`,
        detail: `一枚「${def.label}」悄然出现在${ZONE_MAP[zoneId]?.name ?? '街区'}，${nearest ? `${nearest.name} 最先注意到了它！` : '静待有缘居民发现。'}`,
        zoneId,
      });

      canvasRef.current?.focusPoint(x, y, 1.15);
      if (speedRef.current === 0) setSpeed(1);
      soundEngine.playSelect();
    },
    [pushChronicle, syncNpcsToUi],
  );

  const handleDropPropInZone = useCallback(
    (kind: StreetPropKind, zoneId: ZoneId) => {
      const spot = getRandomHangoutSpot(zoneId);
      handleDropPropAt(kind, spot.x, spot.y, zoneId);
    },
    [handleDropPropAt],
  );

  const handleRemoveProp = useCallback((propId: string) => {
    propsRef.current = propsRef.current.filter((p) => p.id !== propId);
    setActiveProps([...propsRef.current]);
  }, []);

  // Creator Toolbox: Arrange Meetup / Matchmaking between two NPCs
  const handleArrangeMeetup = useCallback(
    (npcAId: string, npcBId: string, zoneId: ZoneId, tone: MeetupTone) => {
      const npcA = npcsRef.current.find((n) => n.id === npcAId);
      const npcB = npcsRef.current.find((n) => n.id === npcBId);
      if (!npcA || !npcB || npcA.id === npcB.id) return;

      const spot = getRandomHangoutSpot(zoneId);
      const spotA = { x: spot.x - 22, y: spot.y };
      const spotB = { x: spot.x + 22, y: spot.y };
      const zoneName = ZONE_MAP[zoneId]?.name ?? '中心喷泉广场';

      npcA.targetZoneId = zoneId;
      npcA.path = computeStreetPath({ x: npcA.x, y: npcA.y }, zoneId, spotA);
      npcA.isMoving = npcA.path.length > 0;
      npcA.currentActivity = `前往${zoneName}与${npcB.name}碰面`;
      npcA.overrideUntilMinutes = totalMinutesRef.current + 120;
      npcA.bubble = {
        text: `去${zoneName}找${npcB.name}聊聊吧！`,
        expiresAt: performance.now() + 4200,
        tone: 'encounter',
      };

      npcB.targetZoneId = zoneId;
      npcB.path = computeStreetPath({ x: npcB.x, y: npcB.y }, zoneId, spotB);
      npcB.isMoving = npcB.path.length > 0;
      npcB.currentActivity = `前往${zoneName}与${npcA.name}碰面`;
      npcB.overrideUntilMinutes = totalMinutesRef.current + 120;
      npcB.bubble = {
        text: `听说${npcA.name}也在往${zoneName}走？`,
        expiresAt: performance.now() + 4200,
        tone: 'encounter',
      };

      meetupsRef.current = [
        ...meetupsRef.current.filter(
          (m) => m.npcAId !== npcAId && m.npcBId !== npcAId && m.npcAId !== npcBId && m.npcBId !== npcBId,
        ),
        {
          id: `meetup_${Date.now()}`,
          npcAId,
          npcBId,
          zoneId,
          spot,
          tone,
          createdAtMinutes: totalMinutesRef.current,
        },
      ];

      canvasRef.current?.focusPoint(spot.x, spot.y, 1.05);
      if (speedRef.current === 0) setSpeed(1);
      syncNpcsToUi();
      soundEngine.playSelect();
    },
    [syncNpcsToUi],
  );

  // Directly set or update a reciprocal relationship between any two NPCs
  const handleSetRelationship = useCallback(
    (npcAId: string, npcBId: string, relation: string, affinity: number) => {
      const npcA = npcsRef.current.find((n) => n.id === npcAId);
      const npcB = npcsRef.current.find((n) => n.id === npcBId);
      if (!npcA || !npcB || npcA.id === npcB.id) return;

      const labelA = relation.trim() || '小镇熟人';
      const labelB = getReciprocalRelationLabel(labelA, npcA.gender, npcB.gender);
      const safeAffinity = Math.max(5, Math.min(100, Math.round(affinity)));
      const timeStr = formatTownTime(totalMinutesRef.current).fullStr;

      const upsert = (owner: NpcState, peer: NpcState, relLabel: string) => {
        const existing = owner.relationships.find((r) => r.targetId === peer.id);
        if (existing) {
          existing.relation = relLabel;
          existing.affinity = safeAffinity;
          existing.targetName = peer.name;
        } else {
          owner.relationships = [
            ...owner.relationships,
            {
              targetId: peer.id,
              targetName: peer.name,
              relation: relLabel,
              affinity: safeAffinity,
            },
          ];
        }
      };

      upsert(npcA, npcB, labelA);
      upsert(npcB, npcA, labelB);

      npcA.memories = [
        ...npcA.memories.slice(-19),
        {
          id: `rel_${Date.now()}_a`,
          time: timeStr,
          text: `与${npcB.name}的关系变成了「${labelA}」。`,
          kind: 'encounter',
        },
      ];
      npcB.memories = [
        ...npcB.memories.slice(-19),
        {
          id: `rel_${Date.now()}_b`,
          time: timeStr,
          text: `与${npcA.name}的关系变成了「${labelB}」。`,
          kind: 'encounter',
        },
      ];

      pushChronicle({
        time: timeStr,
        type: 'system',
        title: `关系设定 · ${npcA.name} 与 ${npcB.name}`,
        detail: `${npcA.name} 与 ${npcB.name} 如今已是「${labelA}」（好感度 ${safeAffinity}）。`,
        npcIds: [npcA.id, npcB.id],
      });

      syncNpcsToUi();
      soundEngine.playSelect();
    },
    [pushChronicle, syncNpcsToUi],
  );

  // Toggle or update an NPC's gender in real time
  const handleUpdateNpcGender = useCallback(
    (npcId: string, gender: NpcGender) => {
      const target = npcsRef.current.find((n) => n.id === npcId);
      if (!target || target.gender === gender) return;
      target.gender = gender;
      syncNpcsToUi();
      soundEngine.playSelect();
    },
    [syncNpcsToUi],
  );

  // Instant publish special edition of 《小镇早报》
  const handlePublishSpecialGazette = useCallback(() => {
    const nowClock = formatTownTime(totalMinutesRef.current);
    const nextIssueNo = (gazettesRef.current[0]?.issueNumber ?? 0) + 1;
    const edition = generateDailyGazette({
      issueNumber: nextIssueNo,
      day: nowClock.day,
      publishedTime: nowClock.fullStr,
      npcs: npcsRef.current,
      chronicle: chronicleRef.current,
      activeEvent: activeEventRef.current,
      weather: activeEventRef.current?.weatherEffect ?? ambientWeatherRef.current,
    });
    setGazettes((prev) => [edition, ...prev.slice(0, 19)]);
    setUnreadGazettes(0);
    soundEngine.playMessage();
  }, []);

  const handleOpenGazette = () => {
    setUnreadGazettes(0);
    setGazetteOpen((v) => !v);
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.muted = next;
  };

  const selectedNpc = selectedNpcId
    ? npcsSnapshot.find((n) => n.id === selectedNpcId) ?? null
    : null;

  const clock = formatTownTime(totalMinutes);
  const remainingEventMins = activeEvent
    ? Math.max(0, Math.ceil(activeEvent.expiresAtMinutes - totalMinutes))
    : 0;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#0B101B] text-slate-100 select-none">
      {/* Full-Viewport 16-bit Pastoral Village Canvas */}
      <TownCanvas
        ref={canvasRef}
        npcsRef={npcsRef}
        propsRef={propsRef}
        selectedNpcId={selectedNpcId}
        totalMinutesRef={totalMinutesRef}
        activeEventRef={activeEventRef}
        ambientWeather={ambientWeather}
        placingPropKind={placingPropKind}
        onDropPropAt={(x, y) => {
          if (placingPropKind) handleDropPropAt(placingPropKind, x, y);
        }}
        onCancelPlacement={() => setPlacingPropKind(null)}
        onSelectNpc={handleSelectNpc}
        onHoverNpc={setHoveredNpc}
      />

      {/* Top Bar (Strict 3-Zone Contract) */}
      <header className="fixed top-0 inset-x-0 h-12 z-30 flex items-center justify-between gap-8 px-5 bg-[#0B101B]/88 backdrop-blur-md border-b border-slate-800/80">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => canvasRef.current?.resetCamera()}
          className="text-base font-bold tracking-tight text-slate-100 hover:text-emerald-300 transition-colors whitespace-nowrap shrink-0 font-[var(--font-display)]"
        >
          小镇沙盘模拟器
        </button>

        {/* Zone 2: Clean single-line navigation links + live tabular town clock */}
        <nav className="flex items-center gap-6 text-xs font-medium text-slate-400 overflow-x-auto">
          <button
            type="button"
            onClick={() => handleOpenLeftTab('chronicle')}
            className={`hover:text-slate-100 transition-colors whitespace-nowrap shrink-0 ${
              leftPanelOpen && leftTab === 'chronicle'
                ? 'text-cyan-300 underline underline-offset-8 decoration-cyan-400'
                : ''
            }`}
          >
            小镇纪事
          </button>
          <button
            type="button"
            onClick={() => handleOpenLeftTab('residents')}
            className={`hover:text-slate-100 transition-colors whitespace-nowrap shrink-0 ${
              leftPanelOpen && leftTab === 'residents'
                ? 'text-cyan-300 underline underline-offset-8 decoration-cyan-400'
                : ''
            }`}
          >
            居民名录
          </button>
          <button
            type="button"
            onClick={() => handleOpenLeftTab('network')}
            className={`hover:text-slate-100 transition-colors whitespace-nowrap shrink-0 ${
              leftPanelOpen && leftTab === 'network'
                ? 'text-cyan-300 underline underline-offset-8 decoration-cyan-400'
                : ''
            }`}
          >
            关系网
          </button>
          <button
            type="button"
            onClick={() => handleOpenLeftTab('districts')}
            className={`hover:text-slate-100 transition-colors whitespace-nowrap shrink-0 ${
              leftPanelOpen && leftTab === 'districts'
                ? 'text-cyan-300 underline underline-offset-8 decoration-cyan-400'
                : ''
            }`}
          >
            街区导览
          </button>
          <button
            type="button"
            onClick={handleOpenGazette}
            className={`hover:text-slate-100 transition-colors whitespace-nowrap shrink-0 ${
              gazetteOpen
                ? 'text-amber-300 underline underline-offset-8 decoration-amber-400'
                : unreadGazettes > 0
                  ? 'text-amber-300'
                  : ''
            }`}
          >
            小镇早报{unreadGazettes > 0 ? ` (${unreadGazettes})` : ''}
          </button>
          <span
            className="hidden sm:inline text-slate-300 font-mono tabular-nums whitespace-nowrap shrink-0 pl-2 border-l border-slate-800"
            aria-label="当前小镇时间"
          >
            第{clock.day}天 {clock.clockStr} · {clock.phaseLabel}
          </span>
        </nav>

        {/* Zone 3: Single primary action CTA */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => setEventConsoleOpen((v) => !v)}
            className="px-4 py-1.5 text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            投放事件
          </button>
        </div>
      </header>

      {/* Active Event Broadcast Strip (only visible while a custom event is active) */}
      {activeEvent && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-20 max-w-[min(560px,calc(100vw-24px))] bg-[#151E30]/95 backdrop-blur-md border border-amber-500/45 rounded-xl px-4 py-2.5 shadow-xl flex items-start justify-between gap-4">
          <div className="min-w-0 space-y-0.5">
            <div className="text-xs text-amber-300 font-semibold flex items-center gap-2 flex-wrap">
              <span>{activeEvent.title}</span>
              <span className="text-slate-500 font-normal" aria-hidden="true">·</span>
              <span className="text-slate-300 font-normal">
                {WEATHER_LABELS[activeEvent.weatherEffect]}
              </span>
              <span className="text-slate-500 font-normal" aria-hidden="true">·</span>
              <span className="text-slate-400 font-mono tabular-nums font-normal">
                约剩 {remainingEventMins} 分
              </span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed line-clamp-2">
              {activeEvent.description}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              activeEventRef.current = null;
              setActiveEvent(null);
            }}
            className="p-1.5 text-slate-400 hover:text-slate-100 hover:bg-slate-800 rounded-md transition-colors shrink-0"
            aria-label="结束当前事件"
            title="结束当前事件"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Subtle Hover Tooltip when pointing at an NPC */}
      {hoveredNpc && hoveredNpc.id !== selectedNpcId && (
        <div className="fixed bottom-16 left-1/2 -translate-x-1/2 z-20 pointer-events-none px-3.5 py-2 bg-[#0F172A]/92 border border-slate-700/70 rounded-lg text-xs text-slate-200 shadow-lg whitespace-nowrap">
          <span className="font-semibold text-slate-50">{hoveredNpc.name}</span>
          <span className={`ml-1 ${GENDER_META[hoveredNpc.gender].textCls}`}>
            {GENDER_META[hoveredNpc.gender].symbol}
          </span>
          <span className="mx-1.5 text-slate-600" aria-hidden="true">·</span>
          <span className="text-slate-400">{hoveredNpc.role}</span>
          <span className="mx-1.5 text-slate-600" aria-hidden="true">·</span>
          <span className="text-cyan-300">{hoveredNpc.currentActivity}</span>
          <span className="ml-2 text-slate-500">点击对话</span>
        </div>
      )}

      {/* Left Collapsible Side Panel */}
      {leftPanelOpen && (
        <TownSidePanel
          activeTab={leftTab}
          onChangeTab={setLeftTab}
          onClose={() => setLeftPanelOpen(false)}
          chronicle={chronicle}
          npcs={npcsSnapshot}
          selectedNpcId={selectedNpcId}
          onSelectNpc={handleSelectNpc}
          onFocusZone={handleFocusZone}
          onOpenAddResident={() => setAddResidentOpen(true)}
          onDeleteNpc={(id) => removeResidentById(id, true)}
          onDeduplicateNpcs={deduplicateResidents}
        />
      )}

      {/* Right NPC Inspector & Real-Time Text / Voice Chat Drawer */}
      {selectedNpc && (
        <NpcDrawer
          npc={selectedNpc}
          allNpcs={npcsSnapshot}
          activeEvent={activeEvent}
          townTime={clock.fullStr}
          sending={chatSending}
          error={chatError}
          onClose={() => setSelectedNpcId(null)}
          onSendMessage={handleSendMessage}
          onVoiceTurnComplete={handleRecordVoiceTurn}
          onSelectOtherNpc={handleSelectNpc}
          onSetRelationship={handleSetRelationship}
          onUpdateNpcGender={handleUpdateNpcGender}
          onClearError={() => setChatError(null)}
          onDeleteNpc={(id) => removeResidentById(id, true)}
        />
      )}

      {/* Custom Sandbox Event Console */}
      <EventConsole
        open={eventConsoleOpen}
        submitting={eventSubmitting}
        error={eventError}
        onClose={() => setEventConsoleOpen(false)}
        onSubmitEvent={handleSubmitEvent}
        onClearError={() => setEventError(null)}
      />

      {/* Dynamic Resident Addition & Open API Modal */}
      <AddResidentModal
        open={addResidentOpen}
        onClose={() => setAddResidentOpen(false)}
        onAddResidents={handleAddResidentsWithApi}
      />

      {/* Creator Micro-Manipulation Toolbox (Arrange Meetups & Drop Interactive Props) */}
      <CreatorToolboxModal
        open={toolboxOpen}
        npcs={npcsSnapshot}
        activeProps={activeProps}
        onClose={() => setToolboxOpen(false)}
        onArrangeMeetup={handleArrangeMeetup}
        onSetRelationship={handleSetRelationship}
        onStartCanvasDrop={(kind) => setPlacingPropKind(kind)}
        onDropPropInZone={handleDropPropInZone}
        onRemoveProp={handleRemoveProp}
      />

      {/* Retro Village Broadsheet Newspaper (《小镇早报》) */}
      <GazetteModal
        open={gazetteOpen}
        gazettes={gazettes}
        onClose={() => setGazetteOpen(false)}
        onPublishSpecial={handlePublishSpecialGazette}
      />

      {/* Bottom-Left Compact Sandbox Toolbar (Time Speed, Camera, Audio, Reset) */}
      <div className="fixed bottom-3 left-3 z-20 flex items-center gap-2 bg-[#121A2A]/92 backdrop-blur-md border border-slate-700/60 rounded-xl px-2.5 py-1.5 shadow-xl">
        {/* Simulation Speed Controls */}
        <div className="flex items-center gap-0.5 pr-2 border-r border-slate-800">
          <button
            type="button"
            onClick={() => setSpeed((s) => (s === 0 ? 1 : 0))}
            className="p-1.5 text-slate-300 hover:text-cyan-300 hover:bg-slate-800 rounded-md transition-colors"
            aria-label={speed === 0 ? '继续模拟' : '暂停模拟'}
            title={speed === 0 ? '继续' : '暂停'}
          >
            {speed === 0 ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
          </button>
          {[1, 2, 4].map((mult) => (
            <button
              key={mult}
              type="button"
              onClick={() => setSpeed(mult)}
              className={`px-2 py-1 text-xs font-mono tabular-nums rounded-md transition-colors ${
                speed === mult
                  ? 'bg-cyan-500/20 text-cyan-300 font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {mult}x
            </button>
          ))}
        </div>

        {/* Ambient Weather Atmosphere Switcher */}
        <div className="hidden md:flex items-center gap-0.5 pr-2 border-r border-slate-800">
          {(
            [
              { id: 'normal', label: '晴风', title: '晴朗微风', icon: Wind, activeCls: 'bg-slate-700/70 text-slate-100' },
              { id: 'rain', label: '细雨', title: '细雨绵绵', icon: CloudRain, activeCls: 'bg-sky-500/20 text-sky-300' },
              { id: 'glitch', label: '飞花', title: '飞花旋风', icon: Sparkles, activeCls: 'bg-rose-500/20 text-rose-300' },
              { id: 'fog', label: '晨雾', title: '溪谷晨雾', icon: CloudFog, activeCls: 'bg-emerald-500/20 text-emerald-300' },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const effectiveWeather = activeEvent?.weatherEffect ?? ambientWeather;
            const isActive = effectiveWeather === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setAmbientWeather(item.id);
                  soundEngine.playSelect();
                }}
                className={`inline-flex items-center gap-1 px-1.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                  isActive ? item.activeCls : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/70'
                }`}
                title={activeEvent ? `事件「${activeEvent.title}」天气生效中，点击可设定默认氛围：${item.title}` : item.title}
                aria-label={item.title}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden xl:inline">{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Synthwave Background Music Synthesizer & Volume Control */}
        <SynthwavePlayer />

        {/* Camera Zoom & Reset View */}
        <div className="flex items-center gap-0.5 pr-2 border-r border-slate-800">
          <button
            type="button"
            onClick={() => canvasRef.current?.zoomBy(1.18)}
            className="p-1.5 text-slate-300 hover:text-slate-100 hover:bg-slate-800 rounded-md transition-colors"
            aria-label="放大地图"
            title="放大"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => canvasRef.current?.zoomBy(0.84)}
            className="p-1.5 text-slate-300 hover:text-slate-100 hover:bg-slate-800 rounded-md transition-colors"
            aria-label="缩小地图"
            title="缩小"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => canvasRef.current?.resetCamera()}
            className="p-1.5 text-slate-300 hover:text-slate-100 hover:bg-slate-800 rounded-md transition-colors"
            aria-label="重置全景视角"
            title="全景视角"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Creator Toolbox, Add Resident, Audio & Reset Town */}
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => setToolboxOpen(true)}
            className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-amber-300 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap"
            aria-label="打开造物主微操工具箱"
            title="造物主微操工具箱（拉郎配 / 投放道具）"
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span>微操</span>
          </button>
          <button
            type="button"
            onClick={() => setAddResidentOpen(true)}
            className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-cyan-300 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap"
            aria-label="添加新居民或查看接入接口"
            title="添加新居民 / 开放接口"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>加入人员</span>
          </button>
          <button
            type="button"
            onClick={toggleMute}
            className="p-1.5 text-slate-300 hover:text-slate-100 hover:bg-slate-800 rounded-md transition-colors"
            aria-label={muted ? '开启交互音效' : '静音交互音效'}
            title={muted ? '开启交互音效' : '静音交互音效'}
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={handleOpenRestartSetup}
            className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-300 hover:text-amber-300 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap"
            aria-label="自定义全员重新开局"
            title="自定义全员重新开局"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>自定义开局</span>
          </button>
        </div>
      </div>

      {/* Opening Full-Cast Customization Studio */}
      <TownSetupModal
        open={setupOpen}
        initialDrafts={setupInitialDrafts}
        hasExistingSave={!setupCanCancel && hasPriorSave}
        existingSaveCount={initialSave.current?.npcs.length ?? 0}
        canCancel={setupCanCancel}
        onStartTown={handleStartCustomTown}
        onContinueExisting={handleContinueSavedTown}
        onCancel={() => setSetupOpen(false)}
      />
    </div>
  );
}
