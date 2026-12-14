import type {
  ActiveEvent,
  ChronicleEntry,
  MeetupTone,
  NpcState,
  StreetProp,
  StreetPropKind,
  TownGazette,
  WeatherEffect,
  ZoneId,
} from '../types';
import { TOWN_ZONES, ZONE_MAP } from './townData';

export interface StreetPropDefinition {
  kind: StreetPropKind;
  label: string;
  shortDesc: string;
  accentColor: string;
  moodDelta: number;
  moodLabel: string;
  followUpZone?: ZoneId;
}

export const STREET_PROP_CATALOG: StreetPropDefinition[] = [
  {
    kind: 'chip',
    label: '神秘手绘漂流瓶',
    shortDesc: '塞着旧手绘藏宝图与信笺的玻璃瓶，捡到者会兴致勃勃带去咖啡屋细读',
    accentColor: '#38BDF8',
    moodDelta: 8,
    moodLabel: '惊奇',
    followUpZone: 'cafe',
  },
  {
    kind: 'voucher',
    label: '老陈免单面券',
    shortDesc: '烫金手写拉面招待券，捡到的人会立刻兴高采烈奔向老陈暖汤面馆',
    accentColor: '#F59E0B',
    moodDelta: 12,
    moodLabel: '嘴馋',
    followUpZone: 'ramen',
  },
  {
    kind: 'cat',
    label: '流浪小橘猫',
    shortDesc: '圆滚滚会打呼噜蹭裤脚的乡间小橘猫，靠近抚摸的居民瞬间被治愈',
    accentColor: '#FB923C',
    moodDelta: 15,
    moodLabel: '治愈',
  },
  {
    kind: 'tape',
    label: '绝版田园黑胶',
    shortDesc: '录有轻柔乡村民谣的老唱片，激发居民灵感并带去河畔酒馆试听',
    accentColor: '#F472B6',
    moodDelta: 10,
    moodLabel: '陶醉',
    followUpZone: 'izakaya',
  },
  {
    kind: 'mystery_box',
    label: '神秘藤编礼盒',
    shortDesc: '系着丝带的田园惊喜盲盒，打开后随机触发温馨或搞怪小礼物',
    accentColor: '#A78BFA',
    moodDelta: 11,
    moodLabel: '惊喜',
  },
];

export const PROP_MAP: Record<StreetPropKind, StreetPropDefinition> = STREET_PROP_CATALOG.reduce(
  (acc, item) => {
    acc[item.kind] = item;
    return acc;
  },
  {} as Record<StreetPropKind, StreetPropDefinition>,
);

export function findNearestZoneId(x: number, y: number): ZoneId {
  let best: ZoneId = 'plaza';
  let bestDist = Infinity;
  for (const z of TOWN_ZONES) {
    const cx = z.rect.x + z.rect.w / 2;
    const cy = z.rect.y + z.rect.h / 2;
    const d = Math.hypot(x - cx, y - cy);
    if (d < bestDist) {
      bestDist = d;
      best = z.id;
    }
  }
  return best;
}

export interface PropPickupOutcome {
  bubbleText: string;
  memoryText: string;
  chronicleTitle: string;
  chronicleDetail: string;
  moodLabel: string;
  moodDelta: number;
  followUpZone?: ZoneId;
  followUpActivity?: string;
}

export function resolvePropPickup(npc: NpcState, prop: StreetProp): PropPickupOutcome {
  const zoneName = ZONE_MAP[prop.zoneId]?.name ?? '小镇石板路';
  const def = PROP_MAP[prop.kind];

  switch (prop.kind) {
    case 'chip': {
      const bubble =
        npc.id === 'zero' || npc.id === 'chenmo'
          ? '这玻璃漂流瓶里居然藏着旧地图！拿去仔细看看！'
          : '咦？路边捡到一个装满信纸的神秘漂流瓶！';
      return {
        bubbleText: bubble,
        memoryText: `在${zoneName}意外捡到一个「神秘手绘漂流瓶」，决定带去林间烘焙咖啡屋慢慢读完。`,
        chronicleTitle: `${npc.name} 拾获神秘漂流瓶`,
        chronicleDetail: `${npc.role} ${npc.name} 在${zoneName}发现一只装着旧手绘地图的玻璃漂流瓶，满脸好奇地珍藏起来。`,
        moodLabel: def.moodLabel,
        moodDelta: def.moodDelta,
        followUpZone: 'cafe',
        followUpActivity: '在咖啡屋细读漂流瓶里的旧地图',
      };
    }
    case 'voucher': {
      const bubble =
        npc.id === 'laochen'
          ? '哈哈，谁把我的限量免单面券落路上了？'
          : '哇！老陈的免单面券！今天加双倍鲜笋叉烧！';
      return {
        bubbleText: bubble,
        memoryText: `在${zoneName}捡到一张「老陈免单面券」，美滋滋地准备去嗦一碗热腾腾的鲜笋骨汤面！`,
        chronicleTitle: `${npc.name} 捡到免单面券`,
        chronicleDetail: `${npc.name} 在${zoneName}抢先拾起烫金免单面券，立刻兴冲冲赶往老陈暖汤面馆。`,
        moodLabel: def.moodLabel,
        moodDelta: def.moodDelta,
        followUpZone: 'ramen',
        followUpActivity: '揣着免单券去吃豪华骨汤面',
      };
    }
    case 'cat': {
      const bubble =
        npc.id === 'tiequan'
          ? '哎哟小家伙，来铁哥这儿摸摸头吃鱼干！'
          : '好可爱的胖橘猫！它呼噜呼噜蹭我裤脚啦！';
      return {
        bubbleText: bubble,
        memoryText: `在${zoneName}偶遇一只「流浪小橘猫」，蹲下来挠了挠它毛茸茸的下巴，一整天的疲惫全散了。`,
        chronicleTitle: `${npc.name} 投喂了流浪小橘猫`,
        chronicleDetail: `一只系着红丝带的小橘猫在${zoneName}亲昵地蹭了蹭 ${npc.name}，引来街坊会心一笑。`,
        moodLabel: def.moodLabel,
        moodDelta: def.moodDelta,
      };
    }
    case 'tape': {
      const bubble =
        npc.id === 'zidian' || npc.id === 'azhou'
          ? '绝版田园黑胶！今晚酒馆演出有新灵感啦！'
          : '这张老唱片里的乡村旋律好好听……';
      return {
        bubbleText: bubble,
        memoryText: `在${zoneName}拾获一张「绝版田园黑胶」，封面上画着夕阳下的风车与麦浪。`,
        chronicleTitle: `${npc.name} 发现绝版田园黑胶`,
        chronicleDetail: `${npc.name} 在${zoneName}找到一张保存完好的民谣黑胶唱片，准备拿去河畔星辰酒馆试听。`,
        moodLabel: def.moodLabel,
        moodDelta: def.moodDelta,
        followUpZone: 'izakaya',
        followUpActivity: '带着绝版黑胶去河畔酒馆试听',
      };
    }
    case 'mystery_box': {
      const surprises = [
        {
          item: '一串海风吹过会清脆作响的贝壳风铃',
          bubble: '礼盒开出一串海蓝贝壳风铃，太美啦！',
          delta: 13,
          mood: '惊喜',
        },
        {
          item: '一罐香气扑鼻的手工蜂蜜草莓果酱',
          bubble: '哇，居然是刚熬好的蜂蜜草莓果酱！',
          delta: 12,
          mood: '开心',
        },
        {
          item: '一张写着“愿小镇晴风常伴”的手绘明信片',
          bubble: '礼盒里藏着一张超暖心的祝福明信片！',
          delta: 15,
          mood: '感动',
        },
        {
          item: '一只拧紧发条会扑腾翅膀的松木小鸟',
          bubble: '哈哈，礼盒蹦出一只会拍翅膀的木头小鸟！',
          delta: 12,
          mood: '得意',
        },
      ];
      const pick = surprises[Math.floor(Math.random() * surprises.length)];
      return {
        bubbleText: pick.bubble,
        memoryText: `在${zoneName}拆开一个「神秘藤编礼盒」，开出了${pick.item}！`,
        chronicleTitle: `${npc.name} 拆开神秘藤编礼盒`,
        chronicleDetail: `${npc.name} 在${zoneName}打开系着丝带的藤编礼盒，惊喜收获了${pick.item}。`,
        moodLabel: pick.mood,
        moodDelta: pick.delta,
      };
    }
  }
}

export interface ArrangedMeetupOutcome {
  lineA: string;
  lineB: string;
  summary: string;
  affinityDelta: number;
  newRelationLabel: string;
  moodLabelA: string;
  moodLabelB: string;
}

export function generateArrangedMeetupOutcome(
  npcA: NpcState,
  npcB: NpcState,
  zoneName: string,
  tone: MeetupTone,
): ArrangedMeetupOutcome {
  if (tone === 'romance') {
    const existing = npcA.relationships.find((r) => r.targetId === npcB.id);
    const alreadyDating = existing && /恋人|夫妻/.test(existing.relation);
    const pairs: [string, string][] = alreadyDating
      ? [
          [
            `${npcB.name}，今天在${zoneName}的阳光下，你笑起来比平时还要好看。`,
            '讨厌啦，当着微风和街坊的面突然说这么甜的话……',
          ],
          [
            `走累了就靠着我歇会儿吧，${npcB.name}，晚点带你去灯塔看星星。`,
            '嗯，只要和你待在一起，小镇的每一刻都很温柔。',
          ],
        ]
      : [
          [
            `${npcB.name}，其实我一直想约你来${zoneName}单独走走……`,
            '我也是！刚才远远看见你，心跳一下子就加快了。',
          ],
          [
            `在${zoneName}吹着微风的时候，我满脑子都是你的样子。`,
            '真的吗？那以后每个晴天，我们都一起散步吧！',
          ],
        ];
    const [lineA, lineB] = pairs[Math.floor(Math.random() * pairs.length)];
    const nextLabel =
      alreadyDating
        ? existing.relation
        : existing && existing.affinity >= 82
          ? '恋人'
          : '暧昧对象';
    return {
      lineA,
      lineB,
      summary: `${npcA.name}与${npcB.name}在${zoneName}共度了一场怦然心动的约会，感情迅速升温为「${nextLabel}」。`,
      affinityDelta: 15,
      newRelationLabel: nextLabel,
      moodLabelA: '心动',
      moodLabelB: '甜蜜',
    };
  }

  if (tone === 'bond') {
    const pairs: [string, string][] = [
      [
        `真巧啊${npcB.name}！总觉得今天在${zoneName}一定会遇见你。`,
        '哈哈，我也是！刚巧想找人一起吹吹风聊聊天。',
      ],
      [
        `${npcB.name}，待会儿忙完要不要一起去吃碗热面或喝杯花茶？`,
        '正合我意！有你作伴，小镇的时光都更温柔啦。',
      ],
      [
        '说出来你可能不信，我刚心里还念叨着你呢！',
        '这就是邻里间的默契吧，咱们可真投缘。',
      ],
    ];
    const [lineA, lineB] = pairs[Math.floor(Math.random() * pairs.length)];
    return {
      lineA,
      lineB,
      summary: `${npcA.name}与${npcB.name}在${zoneName}如约相逢，聊得格外投机，彼此默契迅速升温。`,
      affinityDelta: 10,
      newRelationLabel: '投缘挚友',
      moodLabelA: '欣喜',
      moodLabelB: '暖心',
    };
  }

  if (tone === 'clash') {
    const pairs: [string, string][] = [
      [
        `${npcB.name}，你刚才那句话什么意思？咱们在${zoneName}评评理！`,
        '哼，道理摆在这儿，谁怕跟你当面理论？',
      ],
      [
        `怎么走到${zoneName}都能撞见你，真够冤家路窄的。`,
        '彼此彼此，希望你待会儿别碍着我干正事！',
      ],
    ];
    const [lineA, lineB] = pairs[Math.floor(Math.random() * pairs.length)];
    return {
      lineA,
      lineB,
      summary: `${npcA.name}与${npcB.name}在${zoneName}正面狭路相逢，各执一词互不相让，火药味十足。`,
      affinityDelta: -10,
      newRelationLabel: '针锋相对',
      moodLabelA: '不爽',
      moodLabelB: '倔强',
    };
  }

  const pairs: [string, string][] = [
    [
      `${npcB.name}！我刚灵光一闪，关于${zoneName}有个超有趣的合作点子！`,
      '听着挺有意思！详细说说，咱们说不定能折腾出大惊喜。',
    ],
    [
      `等等${npcB.name}，你有没有觉得今天微风好像特意把我们吹到一起？`,
      '嘿嘿，在小镇里，越奇妙的巧合往往越有好故事开场。',
    ],
  ];
  const [lineA, lineB] = pairs[Math.floor(Math.random() * pairs.length)];
  return {
    lineA,
    lineB,
    summary: `${npcA.name}与${npcB.name}在${zoneName}奇妙偶遇，碰撞出意想不到的有趣灵感。`,
    affinityDelta: 6,
    newRelationLabel: '默契搭档',
    moodLabelA: '好奇',
    moodLabelB: '兴奋',
  };
}

const WEATHER_DESC_MAP: Record<WeatherEffect, string> = {
  normal: '晴朗微风 · 阳光和煦',
  rain: '细雨绵绵 · 草木润泽',
  blackout: '雷雨停电 · 马灯微明',
  neon_surge: '彩虹极光 · 天空绚丽',
  glitch: '飞花旋风 · 花瓣漫舞',
  celebration: '丰收庆典 · 彩旗欢歌',
  fog: '溪谷晨雾 · 朦胧诗意',
};

export function generateDailyGazette(params: {
  issueNumber: number;
  day: number;
  publishedTime: string;
  npcs: NpcState[];
  chronicle: ChronicleEntry[];
  activeEvent: ActiveEvent | null;
  weather: WeatherEffect;
}): TownGazette {
  const { issueNumber, day, publishedTime, npcs, chronicle, activeEvent, weather } = params;

  const dayPrefix = `第${day}天`;
  const todayEntries = chronicle.filter((c) => c.time.startsWith(dayPrefix));
  const pool = todayEntries.length > 0 ? todayEntries : chronicle.slice(0, 12);

  const leadEvent = pool.find((c) => c.type === 'event');
  const leadPropOrMeetup = pool.find(
    (c) =>
      c.type === 'encounter' ||
      c.title.includes('拾获') ||
      c.title.includes('捡到') ||
      c.title.includes('橘猫') ||
      c.title.includes('礼盒') ||
      c.title.includes('黑胶'),
  );

  let headline = `小镇第 ${day} 日风和日丽，田园与渔港生机勃勃`;
  let subhead = '高崖观星塔至红白灯塔游人如织，街坊日常烟火气十足';
  let leadBody =
    '本报综合高崖花房、中城广场与河岸农夫集市多路采风：今日小镇整体祥和热闹，居民们穿梭于石阶、石板街与木桥之间，骨汤面香与吉他民谣交织成最迷人的乡村日常。';

  if (leadEvent) {
    headline = `头版快讯：${leadEvent.title.replace(/^事件爆发\s*·\s*/, '')}`;
    subhead = activeEvent
      ? `受「${WEATHER_DESC_MAP[activeEvent.weatherEffect]}」影响，全镇多处地标引发热议`
      : '新鲜奇闻席卷小镇，多位街坊第一时间赶赴现场见证';
    leadBody = `${leadEvent.detail} 据《小镇早报》记者阿凯现场采访，事发后乡邻们迅速在中心喷泉广场与周边街区聚拢议论，成为今日全镇热度最高的头号话题。`;
  } else if (leadPropOrMeetup) {
    headline = `小镇趣闻：${leadPropOrMeetup.title}`;
    subhead = '街巷田间惊喜频出，邻里互动热度持续攀升';
    leadBody = `${leadPropOrMeetup.detail} 目击街坊纷纷笑着表示，在这座绿意盎然的小镇里，正是这些意想不到的巧遇与人情味让人流连忘返。`;
  }

  const zoneCounts = new Map<ZoneId, number>();
  for (const n of npcs) {
    zoneCounts.set(n.currentZoneId, (zoneCounts.get(n.currentZoneId) ?? 0) + 1);
  }
  let hottestZoneId: ZoneId = 'plaza';
  let hottestCount = 0;
  for (const [zid, cnt] of zoneCounts.entries()) {
    if (cnt > hottestCount) {
      hottestCount = cnt;
      hottestZoneId = zid;
    }
  }
  const hottestZone = ZONE_MAP[hottestZoneId] ?? TOWN_ZONES[0];

  let topBond: { a: string; b: string; rel: string; val: number } | null = null;
  let topRival: { a: string; b: string; rel: string; val: number } | null = null;
  for (const npc of npcs) {
    for (const rel of npc.relationships) {
      if (!topBond || rel.affinity > topBond.val) {
        topBond = { a: npc.name, b: rel.targetName, rel: rel.relation, val: rel.affinity };
      }
      if (!topRival || rel.affinity < topRival.val) {
        topRival = { a: npc.name, b: rel.targetName, rel: rel.relation, val: rel.affinity };
      }
    }
  }
  let relationshipSpotlight = '目前全镇邻里和睦融洽，更多温暖羁绊正在悄悄发芽。';
  if (topBond && topRival && topRival.val < 52) {
    relationshipSpotlight = `默契榜首：${topBond.a} 与 ${topBond.b}（${topBond.rel} · 亲密度 ${topBond.val}）堪称全镇最佳拍档；而 ${topRival.a} 与 ${topRival.b}（${topRival.rel} · 好感 ${topRival.val}）近期仍有些小摩擦，备受街坊关注。`;
  } else if (topBond) {
    relationshipSpotlight = `全镇最佳默契归属 ${topBond.a} 与 ${topBond.b}（${topBond.rel} · 亲密度 ${topBond.val}），二人频频同框，成为小镇人际网中最温暖的风景线。`;
  }

  const streetFinds = pool
    .filter((c) => c.id !== leadEvent?.id)
    .slice(0, 4)
    .map((c) => `${c.title} — ${c.detail.slice(0, 46)}${c.detail.length > 46 ? '…' : ''}`);
  if (streetFinds.length === 0) {
    streetFinds.push('溪谷木船悠然漂流，红白灯塔守望着蔚蓝海湾与归帆。');
  }

  const quotePool = npcs.length > 0 ? npcs : [];
  const chosen =
    quotePool.find((n) => n.chatHistory.length > 0) ??
    quotePool[Math.floor((day + issueNumber) % Math.max(1, quotePool.length))];
  const lastNpcMsg = chosen?.chatHistory
    .slice()
    .reverse()
    .find((m) => m.sender === 'npc');
  const lastMem = chosen?.memories[chosen.memories.length - 1];

  const residentQuote = chosen
    ? {
        npcName: chosen.name,
        npcRole: chosen.role,
        text: lastNpcMsg
          ? lastNpcMsg.text.slice(0, 58)
          : lastMem
            ? lastMem.text
            : `在${ZONE_MAP[chosen.currentZoneId]?.name ?? '小镇'}度过了惬意充实的一天，阳光真好。`,
      }
    : {
        npcName: '小镇早报社',
        npcRole: '编辑部',
        text: '愿每一缕清风与灯火，都照亮小镇里认真生活的人。',
      };

  const avgMood =
    npcs.length > 0
      ? Math.round(npcs.reduce((sum, n) => sum + n.moodScore, 0) / npcs.length)
      : 78;

  return {
    id: `gazette_${issueNumber}_${Date.now()}`,
    issueNumber,
    day,
    publishedTime,
    weatherLabel: WEATHER_DESC_MAP[weather],
    headline,
    subhead,
    leadBody,
    hottestZoneName: hottestZone.name,
    hottestZoneCount: hottestCount,
    hottestZoneNote: hottestZone.desc,
    relationshipSpotlight,
    streetFinds,
    residentQuote,
    stats: {
      residentCount: npcs.length,
      avgMood,
      chronicleCount: pool.length,
    },
  };
}

export function generateResidentDiarySummary(npc: NpcState): string {
  const zoneName = ZONE_MAP[npc.currentZoneId]?.name ?? '小镇';
  const topRel = [...npc.relationships].sort((a, b) => b.affinity - a.affinity)[0];
  const latestMem = npc.memories[npc.memories.length - 1];

  const moodTone =
    npc.moodScore >= 82
      ? `今天的心情格外「${npc.moodLabel}」，连路边的野花和微风看着都格外亲切。`
      : npc.moodScore >= 60
        ? `整体状态挺「${npc.moodLabel}」，正按自己的节奏在${zoneName}忙着「${npc.currentActivity}」。`
        : `心头略有些「${npc.moodLabel}」，在${zoneName}吹了会儿清风才慢慢静下来。`;

  const memLine = latestMem ? `脑海里印象最深的，还是「${latestMem.text}」` : '';
  const relLine = topRel
    ? ` 有空真该多找${topRel.targetName}（我的${topRel.relation}）聚一聚。`
    : ' 期待明天能在这座田园小镇里结识更多有趣的新邻居。';

  return `${moodTone}${memLine}${relLine}`;
}
