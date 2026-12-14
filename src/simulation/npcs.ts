import type { NewResidentInput, NpcGender, NpcState, ZoneId } from '../types';
import { getRandomHangoutSpot } from './townData';
import { normalizeGender } from './relationships';

interface NpcSeed {
  id: string;
  name: string;
  gender: NpcGender;
  role: string;
  personality: string;
  bio: string;
  speechStyle: string;
  appearance: NpcState['appearance'];
  schedule: NpcState['schedule'];
  initialZoneId: NpcState['currentZoneId'];
  initialActivity: string;
  moodScore: number;
  moodLabel: string;
  initialMemories: string[];
  relationships: NpcState['relationships'];
}

const NPC_SEEDS: NpcSeed[] = [
  {
    id: 'laochen',
    name: '老陈',
    gender: 'male',
    role: '面馆掌柜',
    personality: '热心肠、嘴毒心软、消息灵通',
    bio: '在小镇开了二十年面馆的老师傅，一手鲜笋骨汤面远近闻名，听过村里每家每户的故事。',
    speechStyle: '接地气、带点老街坊的热络，喜欢招呼人“进来喝碗热汤”。',
    appearance: {
      skin: '#E6B89C',
      hair: '#CBD5E1',
      hairStyle: 'short',
      jacket: '#9A3412',
      pants: '#3F2E21',
      accent: '#F59E0B',
      accessory: 'apron',
    },
    schedule: [
      { startHour: 0, endHour: 6, zoneId: 'apartments', activity: '在民宿里歇息养神' },
      { startHour: 6, endHour: 10, zoneId: 'market', activity: '去农夫集市采买鲜笋与香葱' },
      { startHour: 10, endHour: 15, zoneId: 'ramen', activity: '在面馆煮午市鲜笋骨汤面' },
      { startHour: 15, endHour: 17, zoneId: 'plaza', activity: '在喷泉广场摇蒲扇唠家常' },
      { startHour: 17, endHour: 24, zoneId: 'ramen', activity: '在暖汤面馆招呼晚市街坊' },
    ],
    initialZoneId: 'ramen',
    initialActivity: '在暖汤面馆熬制鲜笋骨汤',
    moodScore: 82,
    moodLabel: '爽朗',
    initialMemories: [
      '昨儿阿零又在咖啡馆画图纸画到半夜，我顺手多给他加了两片叉烧。',
      '苏晴清晨送来的新鲜香葱太水灵了，今天的骨汤面格外鲜。',
    ],
    relationships: [
      { targetId: 'linwei', targetName: '林薇', relation: '老街坊', affinity: 82 },
      { targetId: 'zero', targetName: '阿零', relation: '常客晚辈', affinity: 76 },
      { targetId: 'suqing', targetName: '苏晴', relation: '香草供货友', affinity: 78 },
      { targetId: 'akai', targetName: '阿凯', relation: '早报老熟人', affinity: 74 },
    ],
  },
  {
    id: 'linwei',
    name: '林薇',
    gender: 'female',
    role: '乡村医生',
    personality: '冷静专业、外冷内热、细心可靠',
    bio: '曾经在大城市医院担任主治医师，向往慢生活而来到小镇开起乡村诊所，擅长中西医调理。',
    speechStyle: '温和干练，偶有医者叮嘱，习惯先关心对方的作息与气色。',
    appearance: {
      skin: '#F1C6B0',
      hair: '#1E293B',
      hairStyle: 'bob',
      jacket: '#E2E8F0',
      pants: '#334155',
      accent: '#10B981',
      accessory: 'glasses',
    },
    schedule: [
      { startHour: 0, endHour: 7, zoneId: 'apartments', activity: '整理草药医案并早睡休息' },
      { startHour: 7, endHour: 12, zoneId: 'clinic', activity: '在乡村诊所接诊与配草药茶' },
      { startHour: 12, endHour: 14, zoneId: 'ramen', activity: '去老陈面馆吃午餐' },
      { startHour: 14, endHour: 20, zoneId: 'clinic', activity: '为乡邻量血压与调理身体' },
      { startHour: 20, endHour: 24, zoneId: 'izakaya', activity: '下班后去河畔酒馆喝果茶' },
    ],
    initialZoneId: 'clinic',
    initialActivity: '在诊所清点草药罐与听诊器',
    moodScore: 76,
    moodLabel: '专注',
    initialMemories: [
      '艾玛刚搬来不久还有些水土不服，我给她配了安神洋甘菊茶。',
      '小豆干木工活太拼，昨天又擦破了手指，得提醒她戴手套。',
    ],
    relationships: [
      { targetId: 'emma', targetName: '艾玛', relation: '细心照看', affinity: 86 },
      { targetId: 'laochen', targetName: '老陈', relation: '老街坊', affinity: 82 },
      { targetId: 'xiaodou', targetName: '小豆', relation: '叮嘱常客', affinity: 72 },
    ],
  },
  {
    id: 'zero',
    name: '阿零',
    gender: 'male',
    role: '钟表匠人',
    personality: '腼腆傲娇、手工极客、热心暗助',
    bio: '总戴着黄铜放大镜护目镜的少年钟表匠，帮全镇修怀表、风车齿轮和老式留声机。',
    speechStyle: '语速偏快，爱研究齿轮与发条，嘴上嫌麻烦但真有事总第一个帮忙。',
    appearance: {
      skin: '#F3D0B9',
      hair: '#3B82F6',
      hairStyle: 'hood',
      jacket: '#1E3A5F',
      pants: '#334155',
      accent: '#F59E0B',
      accessory: 'visor',
    },
    schedule: [
      { startHour: 0, endHour: 7, zoneId: 'apartments', activity: '拉紧窗帘补觉' },
      { startHour: 7, endHour: 12, zoneId: 'cafe', activity: '喝手冲咖啡画精密齿轮图纸' },
      { startHour: 12, endHour: 16, zoneId: 'arcade', activity: '在乡村礼堂挑战木质弹珠机' },
      { startHour: 16, endHour: 21, zoneId: 'cafe', activity: '帮街坊修理怀表与留声机' },
      { startHour: 21, endHour: 24, zoneId: 'ramen', activity: '去老陈面馆吃深夜热汤面' },
    ],
    initialZoneId: 'cafe',
    initialActivity: '拿着放大镜校准黄铜怀表齿轮',
    moodScore: 72,
    moodLabel: '专注',
    initialMemories: [
      '刚帮小豆画好风车水轮的传动图，下午去工坊试装一下。',
      '月见望远镜的黄铜旋钮有点松，周末去观星塔帮她紧一紧。',
    ],
    relationships: [
      { targetId: 'xiaodou', targetName: '小豆', relation: '青梅竹马', affinity: 88 },
      { targetId: 'laochen', targetName: '老陈', relation: '饭堂长辈', affinity: 76 },
      { targetId: 'yuejian', targetName: '月见', relation: '星象同好', affinity: 74 },
    ],
  },
  {
    id: 'emma',
    name: '艾玛',
    gender: 'female',
    role: '旅居画师',
    personality: '温柔敏感、热爱观察、充满诗意',
    bio: '三个月前背着水彩画板来到小镇旅居的姑娘，喜欢记录清晨的薄雾、鲜花与街坊的笑脸。',
    speechStyle: '温柔细腻，常用色彩和光影形容心情，让人听着格外舒心。',
    appearance: {
      skin: '#F8DFD4',
      hair: '#F472B6',
      hairStyle: 'long',
      jacket: '#475569',
      pants: '#334155',
      accent: '#F472B6',
      accessory: 'halo',
    },
    schedule: [
      { startHour: 0, endHour: 7, zoneId: 'apartments', activity: '整理水彩速写本并安睡' },
      { startHour: 7, endHour: 11, zoneId: 'garden', activity: '在阳光温室写生花卉' },
      { startHour: 11, endHour: 15, zoneId: 'plaza', activity: '在喷泉广场画街景水彩' },
      { startHour: 15, endHour: 19, zoneId: 'clinic', activity: '帮林薇画草药图鉴插图' },
      { startHour: 19, endHour: 24, zoneId: 'plaza', activity: '听阿舟在灯火下弹吉他' },
    ],
    initialZoneId: 'plaza',
    initialActivity: '支起画架描绘喷泉与阳光草坪',
    moodScore: 80,
    moodLabel: '愉悦',
    initialMemories: [
      '林医生说，能被一碗热汤和一缕晨光打动，就是最好的生活。',
      '苏晴送了我一束刚剪下的薰衣草，画室里全是香气。',
    ],
    relationships: [
      { targetId: 'linwei', targetName: '林薇', relation: '闺蜜', affinity: 86 },
      { targetId: 'suqing', targetName: '苏晴', relation: '闺蜜', affinity: 86 },
      { targetId: 'azhou', targetName: '阿舟', relation: '暧昧对象', affinity: 84 },
      { targetId: 'yuejian', targetName: '月见', relation: '画友听众', affinity: 76 },
    ],
  },
  {
    id: 'akai',
    name: '阿凯',
    gender: 'male',
    role: '小镇记者',
    personality: '话痨热情、好奇心爆棚、爱追趣闻',
    bio: '创办《小镇早报》的元气青年，脖子上总挂着复古胶片相机，哪儿热闹哪儿就有他。',
    speechStyle: '充满干劲，像热情的乡村采风主持，总想挖掘全镇最有趣的头条。',
    appearance: {
      skin: '#DFA98A',
      hair: '#78350F',
      hairStyle: 'short',
      jacket: '#0369A1',
      pants: '#334155',
      accent: '#38BDF8',
      accessory: 'glasses',
    },
    schedule: [
      { startHour: 0, endHour: 6, zoneId: 'apartments', activity: '排版明天的小镇早报稿件' },
      { startHour: 6, endHour: 10, zoneId: 'cafe', activity: '喝咖啡整理今日采风选题' },
      { startHour: 10, endHour: 15, zoneId: 'market', activity: '在农夫集市抓拍丰收趣闻' },
      { startHour: 15, endHour: 19, zoneId: 'plaza', activity: '在喷泉广场采访过路街坊' },
      { startHour: 19, endHour: 24, zoneId: 'izakaya', activity: '去河畔酒馆听街坊摆龙门阵' },
    ],
    initialZoneId: 'market',
    initialActivity: '端着胶片相机在农夫集市四处采风',
    moodScore: 84,
    moodLabel: '兴奋',
    initialMemories: [
      '如果今天再没大趣闻，明早的头版就只能写老陈的新鲜笋面啦！',
      '听说小豆在工坊新造了一艘小木船，下午一定得去拍张照片。',
    ],
    relationships: [
      { targetId: 'laochen', targetName: '老陈', relation: '早报老熟人', affinity: 74 },
      { targetId: 'xiaodou', targetName: '小豆', relation: '采访熟人', affinity: 76 },
      { targetId: 'azhou', targetName: '阿舟', relation: '采风好友', affinity: 75 },
    ],
  },
  {
    id: 'xiaodou',
    name: '小豆',
    gender: 'female',
    role: '巧手木匠',
    personality: '古灵精怪、动手天才、精力充沛',
    bio: '19岁的木工与机械巧匠，掌管西桥边的木匠工坊，修水车、造木船、做风铃样样精通。',
    speechStyle: '活泼直爽，动不动掏出木刨和卷尺，对每件手作品都充满自豪。',
    appearance: {
      skin: '#F0C5A8',
      hair: '#F59E0B',
      hairStyle: 'ponytail',
      jacket: '#D97706',
      pants: '#44403C',
      accent: '#38BDF8',
      accessory: 'visor',
    },
    schedule: [
      { startHour: 0, endHour: 7, zoneId: 'apartments', activity: '抱着木雕小猫呼呼大睡' },
      { startHour: 7, endHour: 13, zoneId: 'scrapyard', activity: '在工坊刨木板打造新木船' },
      { startHour: 13, endHour: 15, zoneId: 'ramen', activity: '大口吃老陈的加量骨汤面' },
      { startHour: 15, endHour: 19, zoneId: 'scrapyard', activity: '组装溪畔风车与手工风铃' },
      { startHour: 19, endHour: 24, zoneId: 'arcade', activity: '在乡村礼堂跟阿零下棋玩弹珠' },
    ],
    initialZoneId: 'scrapyard',
    initialActivity: '在工坊打磨松木船桨与风车叶',
    moodScore: 86,
    moodLabel: '得意',
    initialMemories: [
      '新做好的松木风铃挂在温室门口，风一吹清脆极啦！',
      '阿零答应帮我设计水车传动齿轮，这回灌溉农田肯定省力多了。',
    ],
    relationships: [
      { targetId: 'zero', targetName: '阿零', relation: '青梅竹马', affinity: 88 },
      { targetId: 'suqing', targetName: '苏晴', relation: '温室帮手', affinity: 80 },
      { targetId: 'akai', targetName: '阿凯', relation: '采访熟人', affinity: 76 },
      { targetId: 'linwei', targetName: '林薇', relation: '温柔医生', affinity: 72 },
    ],
  },
  {
    id: 'suqing',
    name: '苏晴',
    gender: 'female',
    role: '温室花匠',
    personality: '温润坚韧、热爱自然、治愈系',
    bio: '在西北高崖旁建起玻璃阳光温室的花农姑娘，培育着四季鲜花与香草，总能安抚人心。',
    speechStyle: '轻柔温和，喜欢用草木花期来聊生活，听着让人心静。',
    appearance: {
      skin: '#F3C9B4',
      hair: '#065F46',
      hairStyle: 'long',
      jacket: '#047857',
      pants: '#334155',
      accent: '#34D399',
      accessory: 'none',
    },
    schedule: [
      { startHour: 0, endHour: 6, zoneId: 'apartments', activity: '写下花期观察手账并安眠' },
      { startHour: 6, endHour: 12, zoneId: 'garden', activity: '给温室玫瑰与薄荷浇水松土' },
      { startHour: 12, endHour: 16, zoneId: 'market', activity: '在农夫集市摆摊赠送鲜花束' },
      { startHour: 16, endHour: 20, zoneId: 'garden', activity: '培育新品种蓝铃花与香草' },
      { startHour: 20, endHour: 24, zoneId: 'ramen', activity: '给老陈送新鲜香葱并吃晚面' },
    ],
    initialZoneId: 'garden',
    initialActivity: '在玻璃温室修剪玫瑰与迷迭香',
    moodScore: 88,
    moodLabel: '宁静',
    initialMemories: [
      '三号花盆里的蓝铃花终于抽出花苞啦，待会儿叫艾玛来写生。',
      '小豆帮我修好了温室灌溉水车，浇花轻松多了。',
    ],
    relationships: [
      { targetId: 'emma', targetName: '艾玛', relation: '闺蜜', affinity: 86 },
      { targetId: 'laochen', targetName: '老陈', relation: '暖心邻里', affinity: 78 },
      { targetId: 'xiaodou', targetName: '小豆', relation: '温室帮手', affinity: 80 },
    ],
  },
  {
    id: 'yuejian',
    name: '月见',
    gender: 'female',
    role: '观星占卜师',
    personality: '神秘优雅、洞察人心、语带禅意',
    bio: '住在山崖观星塔的星象姑娘，能通过星辰与风向预判晴雨收成，也常在广场帮人抽塔罗牌。',
    speechStyle: '从容温柔，善用星象与四季草木打比方，总能温和宽慰他人。',
    appearance: {
      skin: '#F5D5C6',
      hair: '#A78BFA',
      hairStyle: 'long',
      jacket: '#312E81',
      pants: '#1E1B4B',
      accent: '#C084FC',
      accessory: 'halo',
    },
    schedule: [
      { startHour: 0, endHour: 7, zoneId: 'observatory', activity: '在山崖观星塔记录星图并休息' },
      { startHour: 7, endHour: 12, zoneId: 'garden', activity: '在玻璃温室品花茶看云卷云舒' },
      { startHour: 12, endHour: 18, zoneId: 'plaza', activity: '在喷泉广场树荫下摆摊占卜' },
      { startHour: 18, endHour: 24, zoneId: 'observatory', activity: '擦亮黄铜望远镜夜观星河' },
    ],
    initialZoneId: 'observatory',
    initialActivity: '在观星塔擦拭黄铜望远镜与星盘',
    moodScore: 78,
    moodLabel: '超然',
    initialMemories: [
      '清晨的风带着松木与海浪的气息，今天小镇会有温柔的好事发生。',
      '阿零帮我修好了望远镜的黄铜齿轮，今晚的星河会更清晰。',
    ],
    relationships: [
      { targetId: 'emma', targetName: '艾玛', relation: '画友听众', affinity: 76 },
      { targetId: 'azhou', targetName: '阿舟', relation: '灵魂共鸣', affinity: 75 },
      { targetId: 'zero', targetName: '阿零', relation: '星象同好', affinity: 74 },
    ],
  },
  {
    id: 'azhou',
    name: '阿舟',
    gender: 'male',
    role: '流浪民谣手',
    personality: '浪漫随性、自由不羁、善于共情',
    bio: '背着一把旧云杉木吉他走过七座山谷的吟游歌手，最终被这里的碧蓝溪流与灯塔留了下来。',
    speechStyle: '温柔带点文艺腔，喜欢把村里见闻写成歌，总能在细微处发现美。',
    appearance: {
      skin: '#E4B99B',
      hair: '#44403C',
      hairStyle: 'ponytail',
      jacket: '#0F766E',
      pants: '#292524',
      accent: '#2DD4BF',
      accessory: 'scarf',
    },
    schedule: [
      { startHour: 0, endHour: 7, zoneId: 'apartments', activity: '写下新歌旋律并安然入睡' },
      { startHour: 7, endHour: 11, zoneId: 'cafe', activity: '喝肉桂拿铁看晨光写歌词' },
      { startHour: 11, endHour: 15, zoneId: 'garden', activity: '在温室树荫下轻声弹吉他' },
      { startHour: 15, endHour: 19, zoneId: 'izakaya', activity: '在河畔星辰酒馆弹唱田园民谣' },
      { startHour: 19, endHour: 24, zoneId: 'pier', activity: '在红白灯塔渔港迎着海风吟唱' },
    ],
    initialZoneId: 'pier',
    initialActivity: '在灯塔渔港怀抱木吉他迎风轻唱',
    moodScore: 82,
    moodLabel: '陶醉',
    initialMemories: [
      '艾玛刚才听完《溪桥午后》后，顺手把我弹吉他的样子画进了速写本。',
      '阿凯说明天早报要专门写一篇关于渔港木吉他之夜的专栏呢。',
    ],
    relationships: [
      { targetId: 'emma', targetName: '艾玛', relation: '暧昧对象', affinity: 84 },
      { targetId: 'yuejian', targetName: '月见', relation: '灵魂共鸣', affinity: 75 },
      { targetId: 'akai', targetName: '阿凯', relation: '采风好友', affinity: 75 },
    ],
  },
];

export function createInitialNpcs(): NpcState[] {
  return NPC_SEEDS.map((seed, index) => {
    const spot = getRandomHangoutSpot(seed.initialZoneId);
    return {
      id: seed.id,
      name: seed.name,
      gender: seed.gender,
      role: seed.role,
      personality: seed.personality,
      bio: seed.bio,
      speechStyle: seed.speechStyle,
      appearance: seed.appearance,
      schedule: seed.schedule,
      x: spot.x,
      y: spot.y,
      path: [],
      facing: 'down',
      walkPhase: index * 0.7,
      isMoving: false,
      currentZoneId: seed.initialZoneId,
      targetZoneId: seed.initialZoneId,
      currentActivity: seed.initialActivity,
      overrideUntilMinutes: 0,
      moodScore: seed.moodScore,
      moodLabel: seed.moodLabel,
      memories: seed.initialMemories.map((text, idx) => ({
        id: `init_${seed.id}_${idx}`,
        time: '第1天 09:30',
        text,
        kind: 'life',
      })),
      relationships: seed.relationships,
      chatHistory: [],
      bubble: null,
      lastEncounterAt: 0,
    };
  });
}

const VALID_ZONES: ZoneId[] = [
  'observatory',
  'apartments',
  'garden',
  'arcade',
  'cafe',
  'ramen',
  'plaza',
  'clinic',
  'izakaya',
  'scrapyard',
  'market',
  'pier',
];

const HAIR_STYLES: NpcState['appearance']['hairStyle'][] = [
  'short',
  'long',
  'mohawk',
  'bob',
  'bald',
  'ponytail',
  'hood',
];

const ACCESSORIES: NpcState['appearance']['accessory'][] = [
  'none',
  'visor',
  'glasses',
  'apron',
  'headphones',
  'halo',
  'scarf',
  'badge',
];

export function createCustomNpc(
  input: NewResidentInput,
  townTimeStr: string,
  existingNpcs?: NpcState[],
): NpcState | null {
  const name = (input.name || '').trim().slice(0, 14);
  if (!name) return null;

  const zoneId: ZoneId =
    input.zoneId && VALID_ZONES.includes(input.zoneId) ? input.zoneId : 'plaza';
  const spot = getRandomHangoutSpot(zoneId);
  const id =
    input.id && /^[a-zA-Z0-9_-]{2,32}$/.test(input.id)
      ? input.id
      : `custom_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

  const role = (input.role || '').trim().slice(0, 16) || '小镇新居民';
  const personality =
    (input.personality || '').trim().slice(0, 48) || '好奇随和、乐于结交新朋友';
  const bio =
    (input.bio || '').trim().slice(0, 160) ||
    `刚搬来小镇的${role}，对这片阳光绿野和温暖街坊充满好奇。`;
  const speechStyle =
    (input.speechStyle || '').trim().slice(0, 60) || '直率自然、充满新鲜感';
  const moodLabel = (input.moodLabel || '').trim().slice(0, 6) || '新鲜';

  const accents = ['#10B981', '#F59E0B', '#F43F5E', '#38BDF8', '#A78BFA', '#EA580C'];
  const jackets = ['#047857', '#0369A1', '#9A3412', '#6B21A8', '#BE123C', '#475569', '#0F766E'];
  const hairs = ['#78350F', '#F59E0B', '#F472B6', '#CBD5E1', '#1E293B', '#A78BFA', '#065F46'];

  const app = input.appearance ?? {};
  const gender: NpcGender = normalizeGender(
    input.gender,
    app.hairStyle && ['long', 'bob', 'ponytail'].includes(app.hairStyle) ? 'female' : 'male',
  );
  const defaultHairStyle =
    gender === 'female'
      ? (['long', 'bob', 'ponytail'] as const)[Math.floor(Math.random() * 3)]
      : (['short', 'hood', 'mohawk'] as const)[Math.floor(Math.random() * 3)];
  const appearance: NpcState['appearance'] = {
    skin: app.skin || '#ECC3AA',
    hair: app.hair || hairs[Math.floor(Math.random() * hairs.length)],
    hairStyle:
      app.hairStyle && HAIR_STYLES.includes(app.hairStyle)
        ? app.hairStyle
        : defaultHairStyle,
    jacket: app.jacket || jackets[Math.floor(Math.random() * jackets.length)],
    pants: app.pants || '#334155',
    accent: app.accent || accents[Math.floor(Math.random() * accents.length)],
    accessory:
      app.accessory && ACCESSORIES.includes(app.accessory)
        ? app.accessory
        : ACCESSORIES[Math.floor(Math.random() * ACCESSORIES.length)],
  };

  const secondaryZone: ZoneId = zoneId === 'ramen' ? 'plaza' : 'ramen';
  const eveningZone: ZoneId = zoneId === 'izakaya' ? 'plaza' : 'izakaya';

  const peers = (existingNpcs ?? []).filter((n) => n.id !== id).slice(0, 2);
  const initialRelations = peers.map((peer, idx) => ({
    targetId: peer.id,
    targetName: peer.name,
    relation: idx === 0 ? '初识邻里' : '偶遇熟人',
    affinity: idx === 0 ? 68 : 64,
  }));

  return {
    id,
    name,
    gender,
    role,
    personality,
    bio,
    speechStyle,
    appearance,
    schedule: [
      { startHour: 0, endHour: 7, zoneId: 'apartments', activity: '在橡木民宿安睡休整' },
      { startHour: 7, endHour: 12, zoneId, activity: `作为${role}忙碌于小镇日常` },
      { startHour: 12, endHour: 15, zoneId: secondaryZone, activity: '逛集市吃午餐并结识邻里' },
      { startHour: 15, endHour: 20, zoneId, activity: `在小镇开展${role}工作` },
      { startHour: 20, endHour: 24, zoneId: eveningZone, activity: '在暖灯与晚风里散步闲聊' },
    ],
    x: spot.x,
    y: spot.y,
    path: [],
    facing: 'down',
    walkPhase: Math.random() * 5,
    isMoving: false,
    currentZoneId: zoneId,
    targetZoneId: zoneId,
    currentActivity: '初来乍到，正在熟悉小镇风景',
    overrideUntilMinutes: 0,
    moodScore: 82,
    moodLabel,
    memories: [
      {
        id: `init_${id}_0`,
        time: townTimeStr,
        text: `刚刚搬到这座小镇，准备在这里开启${role}的新生活。`,
        kind: 'life',
      },
    ],
    relationships: initialRelations,
    chatHistory: [],
    bubble: {
      text: `大家好，我是${name}！`,
      expiresAt: typeof performance !== 'undefined' ? performance.now() + 6500 : 0,
      tone: 'event',
    },
    lastEncounterAt: 0,
  };
}

export const RANDOM_RESIDENT_PRESETS: NewResidentInput[] = [
  {
    name: '星野',
    gender: 'male',
    role: '壁画插画师',
    personality: '随性浪漫、创意爆棚、爱画晴空',
    bio: '喜欢在乡村木屋墙角和灯塔护栏画上向日葵与飞鸟的年轻插画师。',
    speechStyle: '跳跃随性，常把四季风景比作水彩画布。',
    zoneId: 'arcade',
    appearance: { skin: '#F1C6B0', hair: '#38BDF8', hairStyle: 'short', jacket: '#0369A1', pants: '#334155', accent: '#22D3EE', accessory: 'scarf' },
  },
  {
    name: '阿茶',
    gender: 'female',
    role: '山谷茶艺师',
    personality: '温文尔雅、慢条斯理、爱听故事',
    bio: '提着竹编茶箱游走于小镇各地，擅长用高山清茶与桂花乌龙款待邻里。',
    speechStyle: '轻声细语，喜欢先请对方喝口热茶再慢慢聊。',
    zoneId: 'garden',
    appearance: { skin: '#F3C9B4', hair: '#1E293B', hairStyle: 'ponytail', jacket: '#047857', pants: '#334155', accent: '#34D399', accessory: 'scarf' },
  },
  {
    name: '雷克斯',
    gender: 'male',
    role: '乡村邮差',
    personality: '风风火火、守时如命、爱开玩笑',
    bio: '骑着叮当作响的复古单车穿梭高崖与木桥，号称全镇最准时的信使。',
    speechStyle: '语速飞快、干脆利落，总像赶着送下一封明信片。',
    zoneId: 'market',
    appearance: { skin: '#DFA98A', hair: '#F59E0B', hairStyle: 'short', jacket: '#9A3412', pants: '#334155', accent: '#F59E0B', accessory: 'badge' },
  },
  {
    name: '白露',
    gender: 'female',
    role: '古书修复师',
    personality: '细腻安静、共情力强、眼神清澈',
    bio: '专门帮镇民装订旧相册、修补家谱与手绘童话书的温柔手作人。',
    speechStyle: '温柔沉静，说话带着淡淡的书卷与怀旧气息。',
    zoneId: 'observatory',
    appearance: { skin: '#F8DFD4', hair: '#CBD5E1', hairStyle: 'bob', jacket: '#475569', pants: '#334155', accent: '#A78BFA', accessory: 'glasses' },
  },
  {
    name: '赛拉',
    gender: 'female',
    role: '裁缝铺店主',
    personality: '自信大方、审美出众、热衷手作',
    bio: '擅长用棉麻与碎花布料缝制田园连衣裙与围巾，正筹备一场广场草坪时装秀。',
    speechStyle: '自信明朗，三句话不离布料纹理与配色。',
    zoneId: 'market',
    appearance: { skin: '#E8B89A', hair: '#F472B6', hairStyle: 'long', jacket: '#BE123C', pants: '#334155', accent: '#F43F5E', accessory: 'halo' },
  },
  {
    name: '陆沉',
    gender: 'male',
    role: '民俗作家',
    personality: '沉稳敏锐、观察入微、外冷内热',
    bio: '总在细雨天撑着木柄伞在渔港和集市记录乡间传说的悬疑小说家，随身带着皮面笔记本。',
    speechStyle: '简洁克制，习惯边聊天边记下有趣的细节。',
    zoneId: 'pier',
    appearance: { skin: '#DFB39A', hair: '#1E293B', hairStyle: 'short', jacket: '#374151', pants: '#1F2937', accent: '#38BDF8', accessory: 'scarf' },
  },
  {
    name: '米娅',
    gender: 'female',
    role: '甜点烘焙师',
    personality: '元气满满、热爱烘焙、私下贪吃',
    bio: '每天清晨烤出香喷喷草莓派和蜂蜜司康的元气少女，整个广场都能闻到她的甜品香。',
    speechStyle: '活力十足，动不动就请你试吃刚出炉的小饼干。',
    zoneId: 'cafe',
    appearance: { skin: '#F8DFD4', hair: '#C084FC', hairStyle: 'ponytail', jacket: '#9D174D', pants: '#334155', accent: '#F472B6', accessory: 'apron' },
  },
  {
    name: '巴顿',
    gender: 'male',
    role: '老渔夫船长',
    personality: '一丝不苟、念旧重情、嗓门洪亮',
    bio: '守着红白灯塔渔港三十年的老船长，熟知每一阵海风与潮汐鱼群的去向。',
    speechStyle: '稳重敞亮，喜欢拿大海与潮水来比喻人生。',
    zoneId: 'pier',
    appearance: { skin: '#D6A484', hair: '#CBD5E1', hairStyle: 'bald', jacket: '#1D4ED8', pants: '#1E293B', accent: '#F59E0B', accessory: 'badge' },
  },
  {
    name: '青柠',
    gender: 'female',
    role: '果酒调酒师',
    personality: '古灵精怪、脑洞大开、热衷尝试',
    bio: '用温室薄荷、野莓与蜂蜜酿造四季果酒，据说每杯味道都藏着季节的秘密。',
    speechStyle: '俏皮灵动，喜欢给人推荐当季特调果饮。',
    zoneId: 'izakaya',
    appearance: { skin: '#F0C5A8', hair: '#34D399', hairStyle: 'bob', jacket: '#0F766E', pants: '#334155', accent: '#2DD4BF', accessory: 'apron' },
  },
  {
    name: '夜枭',
    gender: 'male',
    role: '观鸟摄影师',
    personality: '神秘安静、耐心十足、眼神锐利',
    bio: '总披着深色连帽斗篷穿梭于悬崖树林之间，拍遍了小镇所有的候鸟与萤火虫。',
    speechStyle: '轻声细语，说话总带着森林与微风般的克制。',
    zoneId: 'observatory',
    appearance: { skin: '#D6A484', hair: '#334155', hairStyle: 'hood', jacket: '#1F2937', pants: '#1E293B', accent: '#A78BFA', accessory: 'glasses' },
  },
  {
    name: '江禾',
    gender: 'male',
    role: '乡村兽医',
    personality: '细心温和、热爱小动物、略微腼腆',
    bio: '在诊所旁偷偷照料流浪小橘猫、受伤海鸥和小奶狗的暖心兽医。',
    speechStyle: '柔和诚恳，聊起毛茸茸的小动物时会两眼放光。',
    zoneId: 'clinic',
    appearance: { skin: '#F3D0B9', hair: '#78350F', hairStyle: 'short', jacket: '#047857', pants: '#334155', accent: '#34D399', accessory: 'glasses' },
  },
  {
    name: '红叶',
    gender: 'female',
    role: '果园农场主',
    personality: '飒爽直率、活力十足、好胜心强',
    bio: '种出全镇最大南瓜与最甜草莓的传奇农场姑娘，每年丰收节评比都志在夺冠。',
    speechStyle: '干脆带风，说话充满自信与阳光气息。',
    zoneId: 'scrapyard',
    appearance: { skin: '#E6B89C', hair: '#F43F5E', hairStyle: 'long', jacket: '#9A3412', pants: '#334155', accent: '#F43F5E', accessory: 'scarf' },
  },
];

export function createDefaultResidentDrafts(): import('../types').CustomResidentDraft[] {
  return NPC_SEEDS.map((seed) => ({
    id: seed.id,
    seedId: seed.id,
    name: seed.name,
    gender: seed.gender,
    role: seed.role,
    personality: seed.personality,
    bio: seed.bio,
    speechStyle: seed.speechStyle,
    zoneId: seed.initialZoneId,
    moodLabel: seed.moodLabel,
    appearance: { ...seed.appearance },
    relationships: seed.relationships.map((r) => ({ ...r })),
  }));
}

export function npcsToResidentDrafts(
  npcs: NpcState[],
): import('../types').CustomResidentDraft[] {
  return npcs.map((n) => ({
    id: n.id,
    seedId: NPC_SEEDS.some((s) => s.id === n.id) ? n.id : undefined,
    name: n.name,
    gender: normalizeGender(n.gender, ['long', 'bob', 'ponytail'].includes(n.appearance.hairStyle) ? 'female' : 'male'),
    role: n.role,
    personality: n.personality,
    bio: n.bio,
    speechStyle: n.speechStyle,
    zoneId: n.currentZoneId,
    moodLabel: n.moodLabel,
    appearance: { ...n.appearance },
    relationships: n.relationships.map((r) => ({ ...r })),
  }));
}

export function createBlankResidentDraft(
  index = 1,
): import('../types').CustomResidentDraft {
  const accents = ['#10B981', '#F59E0B', '#F43F5E', '#38BDF8', '#A78BFA', '#EA580C'];
  const jackets = ['#047857', '#0369A1', '#9A3412', '#6B21A8', '#BE123C', '#475569'];
  const zoneId = VALID_ZONES[(index - 1) % VALID_ZONES.length];
  const accent = accents[(index - 1) % accents.length];
  const jacket = jackets[(index - 1) % jackets.length];
  const gender: NpcGender = index % 2 === 0 ? 'male' : 'female';
  const hairStyle: NpcState['appearance']['hairStyle'] =
    gender === 'female'
      ? (['long', 'bob', 'ponytail'] as const)[index % 3]
      : (['short', 'hood', 'mohawk'] as const)[index % 3];
  return {
    id: `draft_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    name: `新村民${index}号`,
    gender,
    role: '小镇旅人',
    personality: '好奇随和、热爱田园风光',
    bio: '带着自己的故事搬到这座小镇开启慢生活的自定义居民。',
    speechStyle: '自然直爽，喜欢与街坊聊新鲜事。',
    zoneId,
    moodLabel: '期待',
    appearance: {
      skin: '#ECC3AA',
      hair: '#78350F',
      hairStyle,
      jacket,
      pants: '#334155',
      accent,
      accessory: ACCESSORIES[index % ACCESSORIES.length],
    },
    relationships: [],
  };
}

export function createRandomResidentDraft(
  existingNames?: Set<string>,
): import('../types').CustomResidentDraft {
  const pool = [...RANDOM_RESIDENT_PRESETS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const unused = pool.find((p) => !existingNames?.has(p.name));
  const picked = unused ?? pool[0];
  let finalName = picked.name;
  if (existingNames?.has(finalName)) {
    let suffix = 2;
    while (existingNames.has(`${picked.name}${suffix}`)) suffix += 1;
    finalName = `${picked.name}${suffix}`;
  }

  return {
    id: `draft_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    name: finalName,
    gender: normalizeGender(picked.gender, 'female'),
    role: picked.role || '小镇居民',
    personality: picked.personality || '随性洒脱、充满好奇',
    bio: picked.bio || `在小镇享受田园生活的${picked.role || '居民'}。`,
    speechStyle: picked.speechStyle || '直率生动、富有个性。',
    zoneId: picked.zoneId || VALID_ZONES[Math.floor(Math.random() * VALID_ZONES.length)],
    moodLabel: '愉悦',
    appearance: {
      skin: picked.appearance?.skin || '#ECC3AA',
      hair: picked.appearance?.hair || '#78350F',
      hairStyle: picked.appearance?.hairStyle || 'short',
      jacket: picked.appearance?.jacket || '#047857',
      pants: picked.appearance?.pants || '#334155',
      accent: picked.appearance?.accent || '#10B981',
      accessory: picked.appearance?.accessory || 'scarf',
    },
    relationships: [],
  };
}

const SAME_GENDER_TEMPLATES: { labelFemale: string; labelMale: string; min: number; max: number }[] = [
  { labelFemale: '闺蜜', labelMale: '铁哥们', min: 80, max: 92 },
  { labelFemale: '默契搭档', labelMale: '默契搭档', min: 76, max: 88 },
  { labelFemale: '小镇熟邻', labelMale: '小镇熟邻', min: 62, max: 76 },
  { labelFemale: '欢喜冤家', labelMale: '欢喜冤家', min: 48, max: 62 },
  { labelFemale: '竞争对手', labelMale: '竞争对手', min: 34, max: 46 },
];

const OPPOSITE_GENDER_TEMPLATES: { label: string; min: number; max: number }[] = [
  { label: '恋人', min: 88, max: 96 },
  { label: '暧昧对象', min: 80, max: 88 },
  { label: '青梅竹马', min: 82, max: 92 },
  { label: '欢喜冤家', min: 52, max: 66 },
  { label: '默契搭档', min: 74, max: 85 },
  { label: '小镇熟邻', min: 62, max: 74 },
  { label: '前任', min: 36, max: 48 },
];

export function generateCastRelationships(
  drafts: import('../types').CustomResidentDraft[],
): import('../types').CustomResidentDraft[] {
  const cloned = drafts.map((d) => ({
    ...d,
    relationships: [] as NpcState['relationships'],
  }));
  const count = cloned.length;
  if (count < 2) return cloned;

  const pairSet = new Set<string>();
  const addPair = (i: number, j: number, tplIdx: number) => {
    if (i === j) return;
    const key = i < j ? `${i}:${j}` : `${j}:${i}`;
    if (pairSet.has(key)) return;
    pairSet.add(key);

    const a = cloned[i];
    const b = cloned[j];
    let label: string;
    let affinity: number;
    if (a.gender !== b.gender) {
      const tpl = OPPOSITE_GENDER_TEMPLATES[tplIdx % OPPOSITE_GENDER_TEMPLATES.length];
      label = tpl.label;
      affinity = tpl.min + Math.floor(Math.random() * (tpl.max - tpl.min + 1));
    } else {
      const tpl = SAME_GENDER_TEMPLATES[tplIdx % SAME_GENDER_TEMPLATES.length];
      label = a.gender === 'female' ? tpl.labelFemale : tpl.labelMale;
      affinity = tpl.min + Math.floor(Math.random() * (tpl.max - tpl.min + 1));
    }

    a.relationships.push({
      targetId: b.id,
      targetName: b.name,
      relation: label,
      affinity,
    });
    b.relationships.push({
      targetId: a.id,
      targetName: a.name,
      relation: label,
      affinity,
    });
  };

  for (let i = 0; i < count; i++) {
    addPair(i, (i + 1) % count, i);
    if (count >= 4) {
      const cross = (i + 2 + (i % Math.max(1, count - 3))) % count;
      addPair(i, cross, i + 3);
    }
  }
  return cloned;
}

export function createRandomCastDrafts(
  count = 6,
): import('../types').CustomResidentDraft[] {
  const used = new Set<string>();
  const list: import('../types').CustomResidentDraft[] = [];
  for (let i = 0; i < count; i++) {
    const draft = createRandomResidentDraft(used);
    used.add(draft.name);
    list.push(draft);
  }
  return generateCastRelationships(list);
}

export function buildCustomTownNpcs(
  drafts: import('../types').CustomResidentDraft[],
  townTimeStr: string,
): NpcState[] {
  const sanitized = drafts
    .map((d, idx) => ({
      ...d,
      name: d.name.trim().slice(0, 14) || `村民${idx + 1}`,
      role: d.role.trim().slice(0, 16) || '小镇居民',
      personality: d.personality.trim().slice(0, 48) || '随和好奇、热爱田园生活',
      bio: d.bio.trim().slice(0, 160) || `生活在这座田园小镇的${d.role.trim() || '居民'}。`,
      speechStyle: d.speechStyle.trim().slice(0, 60) || '自然直爽、充满个性',
      moodLabel: d.moodLabel.trim().slice(0, 6) || '期待',
      zoneId: VALID_ZONES.includes(d.zoneId) ? d.zoneId : 'plaza',
    }))
    .filter((d) => d.name.length > 0);

  const idMap = new Map<string, string>();
  const nameByFinalId = new Map<string, string>();
  const usedFinalIds = new Set<string>();

  const resolvedMeta = sanitized.map((draft, idx) => {
    const matchingSeed = draft.seedId
      ? NPC_SEEDS.find((s) => s.id === draft.seedId)
      : undefined;
    const keepSeedId =
      matchingSeed &&
      matchingSeed.name === draft.name &&
      matchingSeed.role === draft.role &&
      !usedFinalIds.has(matchingSeed.id);

    let finalId = keepSeedId
      ? matchingSeed.id
      : `custom_${Date.now().toString(36)}_${idx}_${Math.random().toString(36).slice(2, 5)}`;
    while (usedFinalIds.has(finalId)) {
      finalId = `${finalId}_${idx}`;
    }
    usedFinalIds.add(finalId);
    idMap.set(draft.id, finalId);
    nameByFinalId.set(finalId, draft.name);
    return { draft, finalId, matchingSeed: keepSeedId ? matchingSeed : undefined };
  });

  const npcs: NpcState[] = resolvedMeta.map(({ draft, finalId, matchingSeed }, idx) => {
    const spot = getRandomHangoutSpot(draft.zoneId);
    const secondaryZone: ZoneId = draft.zoneId === 'ramen' ? 'plaza' : 'ramen';
    const eveningZone: ZoneId = draft.zoneId === 'izakaya' ? 'plaza' : 'izakaya';

    const schedule = matchingSeed
      ? matchingSeed.schedule.map((s) => ({ ...s }))
      : [
          { startHour: 0, endHour: 7, zoneId: 'apartments' as ZoneId, activity: '在橡木民宿安睡休整' },
          { startHour: 7, endHour: 12, zoneId: draft.zoneId, activity: `作为${draft.role}开启日常工作` },
          { startHour: 12, endHour: 15, zoneId: secondaryZone, activity: '外出吃午饭并与邻里寒暄' },
          { startHour: 15, endHour: 20, zoneId: draft.zoneId, activity: `专注${draft.role}事务` },
          { startHour: 20, endHour: 24, zoneId: eveningZone, activity: '在小镇微风与暖灯下散步' },
        ];

    const mappedRelations: NpcState['relationships'] = [];
    const seenTargets = new Set<string>();
    for (const rel of draft.relationships) {
      const mappedTargetId = idMap.get(rel.targetId);
      if (!mappedTargetId || mappedTargetId === finalId || seenTargets.has(mappedTargetId)) {
        continue;
      }
      seenTargets.add(mappedTargetId);
      mappedRelations.push({
        targetId: mappedTargetId,
        targetName: nameByFinalId.get(mappedTargetId) || rel.targetName,
        relation: rel.relation.trim() || '小镇熟人',
        affinity: Math.max(5, Math.min(100, Math.round(rel.affinity))),
      });
    }

    const initialMemories = matchingSeed
      ? matchingSeed.initialMemories.map((text, mIdx) => ({
          id: `init_${finalId}_${mIdx}`,
          time: townTimeStr,
          text,
          kind: 'life' as const,
        }))
      : [
          {
            id: `init_${finalId}_0`,
            time: townTimeStr,
            text: `今天正式在小镇开启了作为${draft.role}的新生活。`,
            kind: 'life' as const,
          },
        ];

    return {
      id: finalId,
      name: draft.name,
      gender: normalizeGender(draft.gender, 'female'),
      role: draft.role,
      personality: draft.personality,
      bio: draft.bio,
      speechStyle: draft.speechStyle,
      appearance: { ...draft.appearance },
      schedule,
      x: spot.x,
      y: spot.y,
      path: [],
      facing: 'down',
      walkPhase: idx * 0.7,
      isMoving: false,
      currentZoneId: draft.zoneId,
      targetZoneId: draft.zoneId,
      currentActivity: matchingSeed
        ? matchingSeed.initialActivity
        : `作为${draft.role}享受小镇日常`,
      overrideUntilMinutes: 0,
      moodScore: matchingSeed ? matchingSeed.moodScore : 80,
      moodLabel: draft.moodLabel,
      memories: initialMemories,
      relationships: mappedRelations,
      chatHistory: [],
      bubble: null,
      lastEncounterAt: 0,
    };
  });

  if (npcs.length >= 2) {
    for (let i = 0; i < npcs.length; i++) {
      if (npcs[i].relationships.length === 0) {
        const partner = npcs[(i + 1) % npcs.length];
        const isOpposite = npcs[i].gender !== partner.gender;
        const label = isOpposite
          ? OPPOSITE_GENDER_TEMPLATES[i % OPPOSITE_GENDER_TEMPLATES.length].label
          : npcs[i].gender === 'female'
            ? SAME_GENDER_TEMPLATES[i % SAME_GENDER_TEMPLATES.length].labelFemale
            : SAME_GENDER_TEMPLATES[i % SAME_GENDER_TEMPLATES.length].labelMale;
        const affinity = isOpposite ? 78 : 74;
        npcs[i].relationships.push({
          targetId: partner.id,
          targetName: partner.name,
          relation: label,
          affinity,
        });
        if (!partner.relationships.some((r) => r.targetId === npcs[i].id)) {
          partner.relationships.push({
            targetId: npcs[i].id,
            targetName: npcs[i].name,
            relation: label,
            affinity,
          });
        }
      }
    }
  }

  return npcs;
}
