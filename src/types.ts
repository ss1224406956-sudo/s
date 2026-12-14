export type ZoneId =
  | 'observatory'
  | 'apartments'
  | 'garden'
  | 'arcade'
  | 'cafe'
  | 'ramen'
  | 'plaza'
  | 'clinic'
  | 'izakaya'
  | 'scrapyard'
  | 'market'
  | 'pier';

export type WeatherEffect =
  | 'normal'
  | 'rain'
  | 'blackout'
  | 'neon_surge'
  | 'glitch'
  | 'celebration'
  | 'fog';

export type EventSeverity = 'calm' | 'lively' | 'mystery' | 'crisis';

export interface Point {
  x: number;
  y: number;
}

export interface TownZone {
  id: ZoneId;
  name: string;
  subtitle: string;
  desc: string;
  rect: { x: number; y: number; w: number; h: number };
  entrance: Point;
  hangoutSpots: Point[];
  accentColor: string;
  secondaryColor: string;
  signText: string;
  isOutdoor?: boolean;
  elevation?: 'highland' | 'midtown' | 'waterfront';
}

export type NpcGender = 'male' | 'female';

export interface NpcAppearance {
  skin: string;
  hair: string;
  hairStyle: 'short' | 'long' | 'mohawk' | 'bob' | 'bald' | 'ponytail' | 'hood';
  jacket: string;
  pants: string;
  accent: string;
  accessory: 'none' | 'visor' | 'glasses' | 'apron' | 'headphones' | 'halo' | 'scarf' | 'badge';
}

export interface NpcRelationship {
  targetId: string;
  targetName: string;
  relation: string;
  affinity: number; // 0-100
}

export interface NpcMemory {
  id: string;
  time: string;
  text: string;
  kind: 'life' | 'chat' | 'event' | 'encounter' | 'prop';
}

export type StreetPropKind = 'chip' | 'voucher' | 'cat' | 'tape' | 'mystery_box';

export interface StreetProp {
  id: string;
  kind: StreetPropKind;
  label: string;
  x: number;
  y: number;
  zoneId: ZoneId;
  droppedAtMs: number;
  targetNpcId?: string;
}

export type MeetupTone = 'bond' | 'romance' | 'spark' | 'clash';

export interface PendingMeetup {
  id: string;
  npcAId: string;
  npcBId: string;
  zoneId: ZoneId;
  spot: Point;
  tone: MeetupTone;
  createdAtMinutes: number;
}

export interface TownGazette {
  id: string;
  issueNumber: number;
  day: number;
  publishedTime: string;
  weatherLabel: string;
  headline: string;
  subhead: string;
  leadBody: string;
  hottestZoneName: string;
  hottestZoneCount: number;
  hottestZoneNote: string;
  relationshipSpotlight: string;
  streetFinds: string[];
  residentQuote: {
    npcName: string;
    npcRole: string;
    text: string;
  };
  stats: {
    residentCount: number;
    avgMood: number;
    chronicleCount: number;
  };
}

export interface ChatMessage {
  id: string;
  sender: 'player' | 'npc';
  text: string;
  time: string;
}

export interface ScheduleSlot {
  startHour: number;
  endHour: number;
  zoneId: ZoneId;
  activity: string;
}

export interface NpcBubble {
  text: string;
  expiresAt: number; // performance.now() ms
  tone: 'normal' | 'chat' | 'event' | 'encounter';
}

export interface NpcState {
  id: string;
  name: string;
  gender: NpcGender;
  role: string;
  personality: string;
  bio: string;
  speechStyle: string;
  appearance: NpcAppearance;
  schedule: ScheduleSlot[];
  x: number;
  y: number;
  path: Point[];
  facing: 'down' | 'up' | 'left' | 'right';
  walkPhase: number;
  isMoving: boolean;
  currentZoneId: ZoneId;
  targetZoneId: ZoneId;
  currentActivity: string;
  overrideUntilMinutes: number; // game total minutes until event/chat override expires
  moodScore: number; // 0-100
  moodLabel: string;
  memories: NpcMemory[];
  relationships: NpcRelationship[];
  chatHistory: ChatMessage[];
  bubble: NpcBubble | null;
  lastEncounterAt: number;
}

export interface ActiveEvent {
  id: string;
  title: string;
  rawPrompt: string;
  description: string;
  weatherEffect: WeatherEffect;
  severity: EventSeverity;
  affectedZoneId: ZoneId | 'all';
  startedAtMinutes: number;
  expiresAtMinutes: number;
}

export interface ChronicleEntry {
  id: string;
  time: string;
  type: 'event' | 'encounter' | 'chat' | 'system';
  title: string;
  detail: string;
  npcIds?: string[];
  zoneId?: ZoneId | 'all';
  severity?: EventSeverity;
}

export interface TownSaveData {
  version: number;
  totalMinutes: number;
  npcs: NpcState[];
  activeEvent: ActiveEvent | null;
  chronicle: ChronicleEntry[];
  gazettes?: TownGazette[];
  setupCompleted?: boolean;
}

export interface CustomResidentDraft {
  id: string;
  seedId?: string;
  name: string;
  gender: NpcGender;
  role: string;
  personality: string;
  bio: string;
  speechStyle: string;
  zoneId: ZoneId;
  moodLabel: string;
  appearance: NpcAppearance;
  relationships: NpcRelationship[];
}

export interface NewResidentInput {
  id?: string;
  name: string;
  gender?: NpcGender;
  role?: string;
  personality?: string;
  bio?: string;
  speechStyle?: string;
  zoneId?: ZoneId;
  moodLabel?: string;
  appearance?: Partial<NpcAppearance>;
}

export interface NeonDistrictGlobalApi {
  addResident: (input: NewResidentInput) => NpcState | null;
  addResidents: (inputs: NewResidentInput[]) => NpcState[];
  listResidents: () => { id: string; name: string; gender: NpcGender; role: string; currentZoneId: ZoneId }[];
  removeResident: (id: string) => boolean;
  triggerEvent: (prompt: string, scopeZoneId?: ZoneId | 'all') => Promise<boolean>;
}

declare global {
  interface Window {
    neonDistrictApi?: NeonDistrictGlobalApi;
  }
}
