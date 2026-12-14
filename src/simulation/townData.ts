import type { Point, TownZone, ZoneId } from '../types';

// Sprawling multi-elevation small town dimensions (more than 3x larger than original)
export const WORLD_WIDTH = 2800;
export const WORLD_HEIGHT = 1960;

// Elevation terrace boundaries & winding river center curve
export const CLIFF_TOP_Y = 486;
export const CLIFF_BOTTOM_Y = 556;
export const MONORAIL_Y = 1282;

export function getRiverCenterY(x: number): number {
  return 1372 + Math.sin(x * 0.0029 + 0.4) * 28 + Math.cos(x * 0.0061) * 10;
}

export const RIVER_HALF_WIDTH = 54;
export const HARBOR_WATER_Y = 1862;

// Major horizontal avenues
export const HIGHLAND_AVE_Y = 434; // Upper Cliffside Terrace Boulevard
export const NORTH_AVE_Y = 616; // Midtown Cliff-Foot Avenue
export const MID_AVE_Y = 938; // Midtown Cross Alley (flanking Quantum Plaza)
export const SOUTH_AVE_Y = 1226; // Riverside Promenade Avenue
export const HARBOR_AVE_Y = 1516; // South Harbor Waterfront Avenue

// Major vertical avenues & stairs/bridges
export const WEST_ST_X = 660;
export const CENTER_ST_X = 1400;
export const EAST_ST_X = 2140;

export const TOWN_ZONES: TownZone[] = [
  // ==================== NORTH HIGHLAND TERRACE (ELEVATED UPPER VILLAGE) ====================
  {
    id: 'observatory',
    name: '山崖观星塔',
    subtitle: '石砌高台观星阁与风向塔楼',
    desc: '坐落在西北高崖之巅的石砌观星阁，能俯瞰整片绿野田园、溪谷木桥与远海航道。',
    rect: { x: 96, y: 78, w: 468, h: 300 },
    entrance: { x: 330, y: 396 },
    hangoutSpots: [
      { x: 230, y: 394 },
      { x: 330, y: 396 },
      { x: 432, y: 394 },
      { x: 520, y: 392 },
    ],
    accentColor: '#818CF8',
    secondaryColor: '#38BDF8',
    signText: '山崖观星塔',
    elevation: 'highland',
  },
  {
    id: 'apartments',
    name: '橡木民宿村',
    subtitle: '双栋木瓦乡舍与阳光花台',
    desc: '小镇居民的温馨栖身木屋，原木外墙与斜顶红瓦错落相映，阳台上开满天竺葵。',
    rect: { x: 754, y: 64, w: 544, h: 314 },
    entrance: { x: 1026, y: 396 },
    hangoutSpots: [
      { x: 860, y: 394 },
      { x: 964, y: 396 },
      { x: 1084, y: 394 },
      { x: 1200, y: 396 },
    ],
    accentColor: '#F59E0B',
    secondaryColor: '#D97706',
    signText: '橡木民宿',
    elevation: 'highland',
  },
  {
    id: 'garden',
    name: '溪谷玻璃温室',
    subtitle: '高崖阳光花房与山泉溪瀑',
    desc: '建在崖畔的拱形玻璃花房，山泉顺着青石奔涌入中城溪谷，四季花香与草木葱茏。',
    rect: { x: 1498, y: 72, w: 544, h: 306 },
    entrance: { x: 1770, y: 396 },
    hangoutSpots: [
      { x: 1612, y: 394 },
      { x: 1716, y: 396 },
      { x: 1834, y: 394 },
      { x: 1948, y: 396 },
    ],
    accentColor: '#10B981',
    secondaryColor: '#34D399',
    signText: '阳光温室',
    elevation: 'highland',
  },
  {
    id: 'arcade',
    name: '星露乡村礼堂',
    subtitle: '红瓦木屋活动厅与游艺棋室',
    desc: '挂满彩旗的村镇木屋礼堂，摆着木质弹珠桌、国际象棋和吉他角，是年轻人最爱聚会的地方。',
    rect: { x: 2236, y: 74, w: 468, h: 304 },
    entrance: { x: 2470, y: 396 },
    hangoutSpots: [
      { x: 2340, y: 394 },
      { x: 2456, y: 396 },
      { x: 2564, y: 394 },
      { x: 2630, y: 392 },
    ],
    accentColor: '#EC4899',
    secondaryColor: '#FACC15',
    signText: '乡村礼堂',
    elevation: 'highland',
  },

  // ==================== MIDTOWN VILLAGE CORE (MAIN LEVEL) ====================
  {
    id: 'cafe',
    name: '林间烘焙咖啡屋',
    subtitle: '现磨手冲咖啡与肉桂卷面包房',
    desc: '藏在西街树荫下的斜顶咖啡木屋，飘着烘焙咖啡豆与黄油可颂香气，安静又惬意。',
    rect: { x: 148, y: 676, w: 432, h: 224 },
    entrance: { x: 364, y: 916 },
    hangoutSpots: [
      { x: 238, y: 912 },
      { x: 342, y: 916 },
      { x: 446, y: 914 },
      { x: 540, y: 916 },
    ],
    accentColor: '#D97706',
    secondaryColor: '#F59E0B',
    signText: '林间咖啡',
    elevation: 'midtown',
  },
  {
    id: 'ramen',
    name: '老陈暖汤面馆',
    subtitle: '红灯笼巷口小馆与鲜笋骨汤面',
    desc: '挂满暖红纸灯笼与暖帘的街角老面馆，每天清晨就熬起浓郁骨汤，飘着全镇最香的烟火气。',
    rect: { x: 148, y: 970, w: 432, h: 214 },
    entrance: { x: 364, y: 1196 },
    hangoutSpots: [
      { x: 234, y: 1194 },
      { x: 340, y: 1198 },
      { x: 448, y: 1194 },
      { x: 548, y: 1196 },
    ],
    accentColor: '#F59E0B',
    secondaryColor: '#FB7185',
    signText: '老陈面馆',
    elevation: 'midtown',
  },
  {
    id: 'plaza',
    name: '中心喷泉广场',
    subtitle: '石砌喷泉、公告木板与花坛广场',
    desc: '整座小镇的心脏地带，清澈喷泉、镇务公告木板与缤纷花坛环绕四周，邻里们最爱在此闲聊。',
    rect: { x: 754, y: 684, w: 1292, h: 492 },
    entrance: { x: 1400, y: 940 },
    hangoutSpots: [
      { x: 910, y: 808 },
      { x: 1090, y: 1046 },
      { x: 1220, y: 820 },
      { x: 1400, y: 1084 },
      { x: 1580, y: 820 },
      { x: 1720, y: 1054 },
      { x: 1890, y: 824 },
      { x: 1060, y: 938 },
      { x: 1740, y: 938 },
      { x: 1400, y: 786 },
    ],
    accentColor: '#10B981',
    secondaryColor: '#F59E0B',
    signText: '喷泉广场',
    isOutdoor: true,
    elevation: 'midtown',
  },
  {
    id: 'clinic',
    name: '林氏乡村诊所',
    subtitle: '白墙绿瓦医馆与草药调理室',
    desc: '整洁温馨的小镇医疗所，架上摆满草药瓶与常备医疗箱，细心照料着每位街坊的健康。',
    rect: { x: 2220, y: 674, w: 468, h: 226 },
    entrance: { x: 2454, y: 916 },
    hangoutSpots: [
      { x: 2320, y: 914 },
      { x: 2436, y: 916 },
      { x: 2548, y: 914 },
      { x: 2630, y: 916 },
    ],
    accentColor: '#22C55E',
    secondaryColor: '#34D399',
    signText: '乡村诊所',
    elevation: 'midtown',
  },
  {
    id: 'izakaya',
    name: '河畔星辰酒馆',
    subtitle: '临水木屋小酒馆与壁炉民谣夜',
    desc: '傍溪而建的暖木小酒馆，灯火倒映在碧蓝溪面上，傍晚时分飘着果酒香与悠扬手风琴声。',
    rect: { x: 2220, y: 968, w: 468, h: 216 },
    entrance: { x: 2454, y: 1196 },
    hangoutSpots: [
      { x: 2324, y: 1194 },
      { x: 2436, y: 1198 },
      { x: 2550, y: 1194 },
      { x: 2632, y: 1196 },
    ],
    accentColor: '#F43F5E',
    secondaryColor: '#F59E0B',
    signText: '河畔酒馆',
    elevation: 'midtown',
  },

  // ==================== SOUTH HARBOR & FARMERS WATERFRONT (ACROSS THE CREEK) ====================
  {
    id: 'scrapyard',
    name: '木匠铁匠工坊',
    subtitle: '原木车棚、暖炉铁砧与手工坊',
    desc: '跨过西木桥便是充满原木与炉火香气的工坊，堆满松木板、铁艺农具与精致木雕小车。',
    rect: { x: 116, y: 1574, w: 744, h: 256 },
    entrance: { x: 488, y: 1554 },
    hangoutSpots: [
      { x: 260, y: 1552 },
      { x: 420, y: 1556 },
      { x: 560, y: 1554 },
      { x: 740, y: 1554 },
    ],
    accentColor: '#EA580C',
    secondaryColor: '#F59E0B',
    signText: '木匠工坊',
    elevation: 'waterfront',
  },
  {
    id: 'market',
    name: '河岸农夫集市',
    subtitle: '彩色条纹篷布摊、果蔬花市与旧物角',
    desc: '横跨河畔与港湾的烟火气露天市集，红白与蓝白条纹篷布下摆满鲜果、果酱、鲜花与古董摊。',
    rect: { x: 968, y: 1574, w: 864, h: 260 },
    entrance: { x: 1400, y: 1690 },
    hangoutSpots: [
      { x: 1096, y: 1686 },
      { x: 1244, y: 1712 },
      { x: 1400, y: 1688 },
      { x: 1556, y: 1712 },
      { x: 1708, y: 1686 },
      { x: 1400, y: 1560 },
    ],
    accentColor: '#F59E0B',
    secondaryColor: '#10B981',
    signText: '农夫集市',
    isOutdoor: true,
    elevation: 'waterfront',
  },
  {
    id: 'pier',
    name: '红白灯塔渔港',
    subtitle: '海湾木栈桥、红白灯塔与垂钓码头',
    desc: '延伸进碧蓝海湾的松木栈桥码头，红白条纹灯塔守望潮汐，停泊着往来海岛的木帆船。',
    rect: { x: 1940, y: 1574, w: 744, h: 264 },
    entrance: { x: 2312, y: 1554 },
    hangoutSpots: [
      { x: 2070, y: 1556 },
      { x: 2224, y: 1554 },
      { x: 2376, y: 1556 },
      { x: 2540, y: 1554 },
    ],
    accentColor: '#0EA5E9',
    secondaryColor: '#F43F5E',
    signText: '灯塔渔港',
    elevation: 'waterfront',
  },
];

export const ZONE_MAP: Record<ZoneId, TownZone> = TOWN_ZONES.reduce(
  (acc, zone) => {
    acc[zone.id] = zone;
    return acc;
  },
  {} as Record<ZoneId, TownZone>,
);

interface WaypointNode {
  id: string;
  x: number;
  y: number;
  neighbors: string[];
}

// Multi-level connected street, cliff-staircase & river-bridge navigation graph
export const WAYPOINTS: WaypointNode[] = [
  // ---- Highland Cliff Avenue (y = 434) ----
  { id: 'h_obs', x: 330, y: HIGHLAND_AVE_Y, neighbors: ['ent_observatory', 'h_west'] },
  { id: 'h_west', x: WEST_ST_X, y: HIGHLAND_AVE_Y, neighbors: ['h_obs', 'h_apt', 'stair_w_mid'] },
  { id: 'h_apt', x: 1026, y: HIGHLAND_AVE_Y, neighbors: ['ent_apartments', 'h_west', 'h_center'] },
  { id: 'h_center', x: CENTER_ST_X, y: HIGHLAND_AVE_Y, neighbors: ['h_apt', 'h_garden', 'stair_c_mid'] },
  { id: 'h_garden', x: 1770, y: HIGHLAND_AVE_Y, neighbors: ['ent_garden', 'h_center', 'h_east'] },
  { id: 'h_east', x: EAST_ST_X, y: HIGHLAND_AVE_Y, neighbors: ['h_garden', 'h_arcade', 'stair_e_mid'] },
  { id: 'h_arcade', x: 2470, y: HIGHLAND_AVE_Y, neighbors: ['ent_arcade', 'h_east'] },

  // ---- Grand Cliff Staircases (connecting Highland <-> Midtown) ----
  { id: 'stair_w_mid', x: WEST_ST_X, y: 522, neighbors: ['h_west', 'n_west'] },
  { id: 'stair_c_mid', x: CENTER_ST_X, y: 522, neighbors: ['h_center', 'n_center'] },
  { id: 'stair_e_mid', x: EAST_ST_X, y: 522, neighbors: ['h_east', 'n_east'] },

  // ---- Midtown North Avenue (y = 616) ----
  { id: 'n_west_end', x: 364, y: NORTH_AVE_Y, neighbors: ['n_west'] },
  { id: 'n_west', x: WEST_ST_X, y: NORTH_AVE_Y, neighbors: ['stair_w_mid', 'n_west_end', 'n_center', 'm_west'] },
  { id: 'n_center', x: CENTER_ST_X, y: NORTH_AVE_Y, neighbors: ['stair_c_mid', 'n_west', 'n_east', 'plaza_n'] },
  { id: 'n_east', x: EAST_ST_X, y: NORTH_AVE_Y, neighbors: ['stair_e_mid', 'n_center', 'n_east_end', 'm_east'] },
  { id: 'n_east_end', x: 2454, y: NORTH_AVE_Y, neighbors: ['n_east'] },

  // ---- Midtown Cross Alleys & Plaza Ring (y = 938) ----
  { id: 'm_cafe', x: 364, y: MID_AVE_Y, neighbors: ['ent_cafe', 'm_west'] },
  { id: 'm_west', x: WEST_ST_X, y: MID_AVE_Y, neighbors: ['n_west', 's_west', 'm_cafe', 'plaza_w'] },
  { id: 'plaza_n', x: CENTER_ST_X, y: 740, neighbors: ['n_center', 'ent_plaza'] },
  { id: 'plaza_w', x: 860, y: MID_AVE_Y, neighbors: ['m_west', 'ent_plaza'] },
  { id: 'plaza_e', x: 1940, y: MID_AVE_Y, neighbors: ['m_east', 'ent_plaza'] },
  { id: 'plaza_s', x: CENTER_ST_X, y: 1126, neighbors: ['s_center', 'ent_plaza'] },
  { id: 'm_east', x: EAST_ST_X, y: MID_AVE_Y, neighbors: ['n_east', 's_east', 'plaza_e', 'm_clinic'] },
  { id: 'm_clinic', x: 2454, y: MID_AVE_Y, neighbors: ['ent_clinic', 'm_east'] },

  // ---- Midtown South Riverside Avenue (y = 1226) ----
  { id: 's_ramen', x: 364, y: SOUTH_AVE_Y, neighbors: ['ent_ramen', 's_west'] },
  { id: 's_west', x: WEST_ST_X, y: SOUTH_AVE_Y, neighbors: ['m_west', 's_ramen', 's_center', 'bridge_w'] },
  { id: 's_center', x: CENTER_ST_X, y: SOUTH_AVE_Y, neighbors: ['plaza_s', 's_west', 's_east', 'bridge_c'] },
  { id: 's_east', x: EAST_ST_X, y: SOUTH_AVE_Y, neighbors: ['m_east', 's_center', 's_izakaya', 'bridge_e'] },
  { id: 's_izakaya', x: 2454, y: SOUTH_AVE_Y, neighbors: ['ent_izakaya', 's_east'] },

  // ---- 3 Arched River Bridges (crossing Winding Cyber River) ----
  { id: 'bridge_w', x: WEST_ST_X, y: 1372, neighbors: ['s_west', 'hb_west'] },
  { id: 'bridge_c', x: CENTER_ST_X, y: 1372, neighbors: ['s_center', 'hb_center'] },
  { id: 'bridge_e', x: EAST_ST_X, y: 1372, neighbors: ['s_east', 'hb_east'] },

  // ---- South Harbor Avenue (y = 1516) ----
  { id: 'hb_scrap', x: 488, y: HARBOR_AVE_Y, neighbors: ['ent_scrapyard', 'hb_west'] },
  { id: 'hb_west', x: WEST_ST_X, y: HARBOR_AVE_Y, neighbors: ['bridge_w', 'hb_scrap', 'hb_center'] },
  { id: 'hb_center', x: CENTER_ST_X, y: HARBOR_AVE_Y, neighbors: ['bridge_c', 'hb_west', 'hb_east', 'ent_market'] },
  { id: 'hb_east', x: EAST_ST_X, y: HARBOR_AVE_Y, neighbors: ['bridge_e', 'hb_center', 'hb_pier'] },
  { id: 'hb_pier', x: 2312, y: HARBOR_AVE_Y, neighbors: ['ent_pier', 'hb_east'] },

  // ---- All 12 District Entrances ----
  { id: 'ent_observatory', x: 330, y: 396, neighbors: ['h_obs'] },
  { id: 'ent_apartments', x: 1026, y: 396, neighbors: ['h_apt'] },
  { id: 'ent_garden', x: 1770, y: 396, neighbors: ['h_garden'] },
  { id: 'ent_arcade', x: 2470, y: 396, neighbors: ['h_arcade'] },
  { id: 'ent_cafe', x: 364, y: 916, neighbors: ['m_cafe'] },
  { id: 'ent_ramen', x: 364, y: 1196, neighbors: ['s_ramen'] },
  { id: 'ent_plaza', x: 1400, y: 940, neighbors: ['plaza_n', 'plaza_w', 'plaza_e', 'plaza_s'] },
  { id: 'ent_clinic', x: 2454, y: 916, neighbors: ['m_clinic'] },
  { id: 'ent_izakaya', x: 2454, y: 1196, neighbors: ['s_izakaya'] },
  { id: 'ent_scrapyard', x: 488, y: 1554, neighbors: ['hb_scrap'] },
  { id: 'ent_market', x: 1400, y: 1690, neighbors: ['hb_center'] },
  { id: 'ent_pier', x: 2312, y: 1554, neighbors: ['hb_pier'] },
];

const WAYPOINT_MAP = new Map(WAYPOINTS.map((w) => [w.id, w]));

export function computeStreetPath(from: Point, toZoneId: ZoneId, finalSpot: Point): Point[] {
  let startId = WAYPOINTS[0].id;
  let bestDist = Infinity;
  for (const w of WAYPOINTS) {
    const d = Math.hypot(w.x - from.x, w.y - from.y);
    if (d < bestDist) {
      bestDist = d;
      startId = w.id;
    }
  }

  const targetId = `ent_${toZoneId}`;
  if (startId === targetId) {
    return [finalSpot];
  }

  // Dijkstra shortest path across stairs, streets, alleys & bridges
  const dist = new Map<string, number>();
  const prev = new Map<string, string | null>();
  const unvisited = new Set<string>(WAYPOINTS.map((w) => w.id));

  for (const w of WAYPOINTS) {
    dist.set(w.id, Infinity);
    prev.set(w.id, null);
  }
  dist.set(startId, 0);

  while (unvisited.size > 0) {
    let currId: string | null = null;
    let currBest = Infinity;
    for (const id of unvisited) {
      const d = dist.get(id) ?? Infinity;
      if (d < currBest) {
        currBest = d;
        currId = id;
      }
    }
    if (!currId || currId === targetId) break;
    unvisited.delete(currId);

    const node = WAYPOINT_MAP.get(currId);
    if (!node) continue;

    for (const nbId of node.neighbors) {
      if (!unvisited.has(nbId)) continue;
      const nb = WAYPOINT_MAP.get(nbId);
      if (!nb) continue;
      const alt = currBest + Math.hypot(nb.x - node.x, nb.y - node.y);
      if (alt < (dist.get(nbId) ?? Infinity)) {
        dist.set(nbId, alt);
        prev.set(nbId, currId);
      }
    }
  }

  const route: Point[] = [];
  let cursor: string | null = targetId;
  while (cursor) {
    const node = WAYPOINT_MAP.get(cursor);
    if (node) route.unshift({ x: node.x, y: node.y });
    cursor = prev.get(cursor) ?? null;
  }

  // Subtle lane jitter so pedestrians walk organically without stacking
  const jitterX = (Math.random() - 0.5) * 18;
  const jitterY = (Math.random() - 0.5) * 14;
  const smoothed = route.map((p, idx) =>
    idx === route.length - 1 ? p : { x: p.x + jitterX, y: p.y + jitterY },
  );
  smoothed.push(finalSpot);
  return smoothed;
}

export function getRandomHangoutSpot(zoneId: ZoneId): Point {
  const zone = ZONE_MAP[zoneId] ?? ZONE_MAP.plaza;
  const spots = zone.hangoutSpots;
  const base = spots[Math.floor(Math.random() * spots.length)];
  return {
    x: base.x + (Math.random() - 0.5) * 28,
    y: base.y + (Math.random() - 0.5) * 18,
  };
}

export const EVENT_INSPIRATIONS: { label: string; prompt: string; scope: ZoneId | 'all' }[] = [
  {
    label: '全镇突然雷雨停电',
    prompt: '一阵突如其来的雷阵雨刮过小镇，高崖风车跳闸，全镇点起暖黄应急蜡烛与马灯，邻里纷纷互助避雨。',
    scope: 'all',
  },
  {
    label: '老陈面馆宣布今日免单',
    prompt: '老陈在暖汤面馆门口挂出木牌“丰收喜庆，今日全镇免费加蛋加笋”，鲜美骨汤香气飘遍整条石板街。',
    scope: 'ramen',
  },
  {
    label: '广场上空出现双道彩虹',
    prompt: '微风拂过中心喷泉广场，阳光穿过水雾折射出绚丽的双道彩虹与漫天蒲公英，街坊们纷纷停步拍照。',
    scope: 'plaza',
  },
  {
    label: '河岸集市举办丰收灯笼节',
    prompt: '河岸农夫集市与灯塔渔港联合挂起百盏暖红纸灯笼，渔船鸣笛，全镇居民跨过木桥齐聚品尝草莓派与果酒。',
    scope: 'market',
  },
  {
    label: '山崖观星塔迎来流星雨',
    prompt: '西北山崖观星塔预告今夜将有璀璨英仙座流星雨划过绿野与海湾，月见邀全镇居民上崖顶许愿。',
    scope: 'observatory',
  },
];
