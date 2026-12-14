import type { ActiveEvent, EventSeverity, NpcState, WeatherEffect, ZoneId } from '../types';
import { ZONE_MAP } from './townData';

export interface LocalChatResult {
  reply: string;
  bubbleText: string;
  moodLabel: string;
  moodDelta: number;
  newMemory: string;
  targetZoneId: ZoneId | null;
}

export interface LocalEventReaction {
  npcId: string;
  targetZoneId: ZoneId;
  moodLabel: string;
  moodDelta: number;
  bubbleText: string;
  memory: string;
}

export interface LocalEventResult {
  title: string;
  broadcast: string;
  weatherEffect: WeatherEffect;
  severity: EventSeverity;
  affectedZoneId: ZoneId | 'all';
  durationMinutes: number;
  reactions: LocalEventReaction[];
}

export interface LocalEncounterResult {
  lineA: string;
  lineB: string;
  summary: string;
  affinityDelta: number;
}

function pick<T>(arr: T[], seed?: number): T {
  if (seed !== undefined) {
    return arr[Math.abs(seed) % arr.length];
  }
  return arr[Math.floor(Math.random() * arr.length)];
}

function extractTopicSnippet(text: string): string {
  const cleaned = text
    .replace(/[？?！!。，,、~～""''「」【】（）()]/g, ' ')
    .replace(/(请问|你好|嗨|嘿|那个|一下|觉得|怎么看|是不是|能不能|可以吗|告诉我|聊聊|说说)/g, ' ')
    .trim();
  const parts = cleaned.split(/\s+/).filter((p) => p.length >= 2);
  const candidate = parts.sort((a, b) => b.length - a.length)[0] || text.trim();
  return candidate.slice(0, 10);
}

const ZONE_KEYWORDS: { zoneId: ZoneId; words: string[] }[] = [
  { zoneId: 'observatory', words: ['观星塔', '天文台', '观星', '高地', '悬崖', '望远镜', '崖顶', '星象'] },
  { zoneId: 'apartments', words: ['民宿', '橡木', '回家', '睡觉', '休息', '木屋', '宿舍'] },
  { zoneId: 'garden', words: ['花园', '温室', '花房', '植物', '花', '草药', '树', '瀑布'] },
  { zoneId: 'arcade', words: ['礼堂', '乡村礼堂', '弹珠', '下棋', '游戏', '活动厅'] },
  { zoneId: 'cafe', words: ['咖啡', '烘焙', '面包', '肉桂卷', '咖啡屋', '林间'] },
  { zoneId: 'ramen', words: ['拉面', '面馆', '面摊', '叉烧', '骨汤', '老陈面', '吃面', '宵夜'] },
  { zoneId: 'plaza', words: ['广场', '喷泉', '中心', '公告栏', '花坛', '街头'] },
  { zoneId: 'clinic', words: ['诊所', '医馆', '看病', '医生', '草药', '调理', '医院'] },
  { zoneId: 'izakaya', words: ['酒馆', '星辰酒馆', '喝酒', '果酒', '唱歌', '河畔', '壁炉'] },
  { zoneId: 'scrapyard', words: ['木匠', '铁匠', '工坊', '修船', '农具', '风车', '打铁'] },
  { zoneId: 'market', words: ['集市', '农夫', '市集', '水果', '蔬菜', '古董摊', '摊位', '桥'] },
  { zoneId: 'pier', words: ['码头', '渔港', '灯塔', '海边', '海风', '港口', '渔船', '钓鱼'] },
];

function detectZoneMention(text: string): ZoneId | null {
  for (const item of ZONE_KEYWORDS) {
    if (item.words.some((w) => text.includes(w))) {
      return item.zoneId;
    }
  }
  return null;
}

interface PersonaLines {
  greetings: string[];
  busy: string[];
  secret: string[];
  observer: string[];
  comfort: string[];
  generic: ((topic: string, zoneName: string) => string)[];
  eventPrefix: Record<EventSeverity, string>;
}

const PERSONA_BANK: Record<string, PersonaLines> = {
  laochen: {
    greetings: [
      '哟，稀客呀！站着干嘛，快进来吃碗加蛋加鲜笋的热骨汤面暖暖胃！',
      '哈，今天小镇微风真舒坦，听见你这声音倒挺亲切。刚熬好的骨汤，正香着呢！',
    ],
    busy: [
      '还能忙啥，守着这锅老火骨汤呗！火候差一分，街坊们的舌头可精着呢。',
      '刚擦完木桌，正等着阿零和小豆那几个孩子过来蹭热面呢。',
    ],
    secret: [
      '嗨，在这镇上开面馆二十年，谁家没点暖心故事？不过街坊敞开心扉说的话，老陈嘴严着呢。',
      '悄悄跟你说，老K那老顽童最近总往工坊跑，八成又淘到啥不得了的古董怀表了。',
    ],
    observer: [
      '镇长还是远方来客？管你是谁，只要心善喜欢咱们小镇，老陈这儿随时给你留座！',
      '哈哈，难怪我觉得今儿吹进面馆的风都特别顺心，原来有你在照看着咱们村呀。',
    ],
    comfort: [
      '别耷拉着脸啦，天大的事儿吃完一碗热汤面再说！加双倍葱花和鲜笋，算我请的。',
      '累了就歇歇脚嘛，在小镇慢下来过日子，汤还热乎着呢。',
    ],
    generic: [
      (t, z) => `听你提「${t}」，我在${z}这儿还真头一回这么琢磨！待会儿得跟林医生也唠唠。`,
      (t, z) => `「${t}」啊？哈哈，小镇每天都有新鲜趣事，我在${z}看多了，倒觉得挺有意思。`,
    ],
    eventPrefix: {
      crisis: '哎哟喂，动静这么大！炉火先调小，街坊们都快进面馆避一避！',
      mystery: '奇了怪了，我在小镇生活二十年都没见过这稀罕景儿！',
      lively: '好家伙，今天可真热闹！看来得多备三十碗面才够街坊们吃！',
      calm: '这新鲜事听着倒舒坦，小镇就该多点这种暖洋洋的人情味。',
    },
  },
  linwei: {
    greetings: [
      '你好呀。看你气色不错，如果只是想找人聊聊，我现在刚好泡了一壶洋甘菊茶。',
      '欢迎来到乡村诊所。最近昼夜温差有点大，记得添件外套别着凉。',
    ],
    busy: [
      '正在整理新晒好的薄荷与洋甘菊草药罐，顺便等铁拳过来贴他肩膀的膏药。',
      '刚帮几位老人量完血压，小镇空气好，大家身体比大城市硬朗多了。',
    ],
    secret: [
      '离开大城市医院那年，不少同事觉得可惜，但在这里给每个熟悉名字的邻里看病，我觉得特别踏实。',
      '艾玛刚搬来时常常失眠，现在每天去温室画画，气色好多了，真替她高兴。',
    ],
    observer: [
      '一直默默守护着小镇的人原来是你呀。谢谢你让这片山谷这么安宁温暖。',
      '能俯瞰整座小镇四季更迭的人，一定比任何人都珍惜这里的一草一木吧。',
    ],
    comfort: [
      '深呼吸，放慢节奏。身体累了需要休养，心情累了也一样需要休息。',
      '如果感到疲惫，不妨去玻璃温室坐会儿，苏晴种的薰衣草和薄荷很安神。',
    ],
    generic: [
      (t, z) => `关于「${t}」，我在${z}这边也听乡亲们提过一两句，听着挺有意思的。`,
      (t, z) => `你提到「${t}」很有见地。我在${z}坐诊之余也会多留意大家的近况。`,
    ],
    eventPrefix: {
      crisis: '情况有点紧急，我得立刻备好药箱与姜茶，确保大家平平安安。',
      mystery: '这种奇妙的自然景象很少见，大家欣赏的时候也要注意脚下安全。',
      lively: '难得看到小镇这么喜气洋洋，只要大家别贪杯喝多，我就放心了。',
      calm: '氛围很温和舒心，看来今天诊所可以早点打烊去散步了。',
    },
  },
  zero: {
    greetings: [
      '啊，吓我一跳，差点手滑把这颗黄铜小齿轮掉进桌缝里……你好呀！',
      '嗨，有事慢点说，我刚给这块老怀表上完发条，正听它滴答走准呢！',
    ],
    busy: [
      '在帮小豆画农田水车的传动齿轮图，顺便修一下老K送来的老式留声机。',
      '刚喝完一杯手冲拿铁，打算下午去乡村礼堂破一下木质弹珠机的最高分。',
    ],
    secret: [
      '嘘，小声点。我偷偷帮广场老钟楼校准了报时齿轮，以后整点钟声会更清脆。',
      '别看陈默平时话少，他画的木屋结构草图简直精准得像艺术品。',
    ],
    observer: [
      '等等，你就是一直照看着整座小镇的沙盘主人？难怪风车转得这么顺！',
      '太酷了，能从云端俯瞰整个小镇的感觉一定像看着一座精巧的八音盒吧！',
    ],
    comfort: [
      '呃……我不太会安慰人啦。要不我把刚修好的八音盒拧上发条放给你听？',
      '别丧气了，连生锈的旧发条上点油都能重新转起来，慢慢来肯定会顺的！',
    ],
    generic: [
      (t, z) => `「${t}」？让我在${z}顺着齿轮逻辑琢磨一下……嗯，确实挺巧妙的！`,
      (t, z) => `嘿，我在${z}听人聊起过「${t}」，没想到你也对这个感兴趣。`,
    ],
    eventPrefix: {
      crisis: '哎呀，大家先别慌，我去检查一下风车和水轮装置别出故障！',
      mystery: '这景象太神奇了……我得赶紧把细节画进我的小本本里！',
      lively: '外面这么热闹，连咖啡屋窗玻璃都在震动，走，出去瞧两眼！',
      calm: '风和日丽的，正好安安静静修完这块怀表。',
    },
  },
  emma: {
    greetings: [
      '你好呀……今天的阳光洒在草地上金灿灿的，见到你心情也跟着亮起来啦。',
      '很高兴遇见你！我刚刚还在调水彩颜料，想把溪水那种透明的蓝画出来。',
    ],
    busy: [
      '我在画喷泉广场上聊天的人们，每个人的笑容都像暖融融的小太阳。',
      '苏晴教我认了好多温室里的花名，林医生说多晒太阳，灵感也会慢慢发芽。',
    ],
    secret: [
      '其实我以前在大城市画商业插画画到很迷茫，来到这里后，才重新爱上拿起画笔。',
      '我偷偷把小镇十二个角落都画成了四季明信片，等画满一本就办个小画展！',
    ],
    observer: [
      '你是守护着这片田园山谷的温柔存在吗？谢谢你让这里每一帧都像童话一样美。',
      '月见说温柔的目光会滋养万物，和你聊天，我总觉得心里暖暖的。',
    ],
    comfort: [
      '就算偶尔起风下雨也没关系呀，雨后的草坪和彩虹总是格外动人。',
      '阿舟说，难过的时候听一段轻柔的木吉他，心里的褶皱就会慢慢抚平。',
    ],
    generic: [
      (t, z) => `「${t}」……我把它悄悄记进速写本啦。在${z}听你聊起这个，感觉世界又温柔了一点。`,
      (t, z) => `原来你会这样看待「${t}」呀。站在${z}的微风里，突然好想把这一刻画下来。`,
    ],
    eventPrefix: {
      crisis: '大家看起来都有些紧张……我得去林医生或苏晴身边，看看能不能帮上忙。',
      mystery: '好奇幻的景色呀，天色美得像水彩在宣纸上晕开一样！',
      lively: '哇，街上每个人的嘴角都扬起来了！我也带上速写本去凑凑热闹！',
      calm: '这样轻柔的变化，让整个小镇都显得特别可爱呢。',
    },
  },
  akai: {
    greetings: [
      '嗨！《小镇早报》首席记者阿凯向你问好！今天有没有什么有趣的新鲜事？',
      '哇哦，这气场一看就是主角！介意我用胶片相机给你拍张纪念照吗？',
    ],
    busy: [
      '正在满村找明天的头版素材！小镇这么有意思，每天肯定藏着不少趣闻！',
      '刚跟着周巡长逛了两条街，拍到他帮阿婆抱迷路小鹅的画面，暖爆了！',
    ],
    secret: [
      '其实陈默以前是拿过奖的建筑师，但他想清静种田，我答应过他绝不写进报纸里。',
      '想听八卦找老陈，想淘稀罕玩意儿找老K，想看全镇趣闻？那当然看我的《小镇早报》！',
    ],
    observer: [
      '天哪，真正的沙盘造物主连线我了？！这要是写进特刊，全镇得传阅一整周！',
      '大佬，待会儿要不要在小镇里安排场丰收节或者流星雨？我胶卷都装好啦！',
    ],
    comfort: [
      '打起精神来朋友！每个小低谷都是好故事的铺垫，明天早报一定写满好消息！',
      '走，去河畔酒馆听紫电拉两首欢快手风琴，保证烦恼全吹跑！',
    ],
    generic: [
      (t, z) => `等等！「${t}」这个角度太妙了！我在${z}现场立刻记进采风本！`,
      (t, z) => `关于「${t}」，我在${z}刚问了两位街坊，大家聊得可开心了！`,
    ],
    eventPrefix: {
      crisis: '突发快讯！胶片相机准备就绪，我这就奔赴第一现场记录大家互助的瞬间！',
      mystery: '年度十大田园奇观预定！快让我拍下这难得一见的画面！',
      lively: '太棒了！全镇都在欢呼，明天的早报头版标题我已经想好啦！',
      calm: '暖心乡间特稿素材get！这就去抓拍几个街坊的笑脸。',
    },
  },
  laok: {
    greetings: [
      '呵呵，贵客临门啊。想淘张绝版乡村黑胶，还是看看刚收来的黄铜怀表？',
      '哟，好眼光！咱们先说好，老K这儿童叟无欺，全凭缘分和眼力。',
    ],
    busy: [
      '刚从外岛渔船收到几枚漂亮的琥珀和老怀表，正擦亮了摆在集市摊上呢。',
      '在等一位识货的老主顾，顺便把摊位摆整齐，免得周巡长又来唠叨。',
    ],
    secret: [
      '老物件都有自己的故事，前几天我收的旧音乐盒，上紧发条竟然还能唱出百年前的民谣。',
      '别看我爱讨价还价，真遇到小豆修农具缺铜片，我可都是白送的！',
    ],
    observer: [
      '哦？您就是打理这方田园天地的大人物？失敬失敬，以后集市有稀罕物一定头一个留给您！',
      '能跟小镇造物主搭上线，我老K这辈子的眼力总算没白练！',
    ],
    comfort: [
      '哎呀，潮水有涨落，集市也有淡旺季。喝口温茶，缓过这阵儿好事就来咯。',
      '别为小事烦心，好东西和好福气一样，慢慢挑总会到手里。',
    ],
    generic: [
      (t, z) => `「${t}」？嘿嘿，在${z}摆摊这么多年，我一眼就能看出这里头大有门道。`,
      (t, z) => `你提的「${t}」可真有意思，我在${z}跟茶客们一聊，保准大伙儿都爱听。`,
    ],
    eventPrefix: {
      crisis: '大伙儿先顾好安全！我赶紧把摊上的瓷器怀表收进木箱里！',
      mystery: '稀罕景象现身啦！真想把这瞬间装进相框摆在我的珍藏摊上。',
      lively: '人气旺就是福气旺！今晚集市摊子可得支棱起来多挂两盏灯笼！',
      calm: '风调雨顺的才好悠闲品茶做买卖，呵呵。',
    },
  },
  zidian: {
    greetings: [
      '嘿伙计！这节拍对味了！傍晚要不要来河畔酒馆听我拉手风琴？',
      '哈喽朋友，听见溪水哗啦啦的节奏没？大自然就是咱们小镇最棒的伴奏！',
    ],
    busy: [
      '在把清晨鸟鸣和溪水声编进新曲《溪谷圆舞曲》，晚上首演肯定超欢快！',
      '跟阿舟琢磨木吉他和手风琴怎么合奏，铁拳还在旁边帮我们打拍子呢。',
    ],
    secret: [
      '哈哈，别告诉别人，铁拳每次听我唱温柔的老民谣都会偷偷红眼眶，铁汉柔情着呢！',
      '我把小镇春夏秋冬的声音都记在曲谱里了，合在一起就是咱们村的心跳。',
    ],
    observer: [
      '太酷啦！原来云端一直有位头号听众在看我们生活！下一首安可曲专门献给你！',
      '造物主朋友，待会儿给小镇来场丰收庆典呗，我直接拉通宵舞曲！',
    ],
    comfort: [
      '跟着我拍拍手，把坏情绪全唱进轻快的民谣里甩到海风中去！',
      '生活偶尔跑调没关系，咱们笑着转个调继续唱，日子本来就是一场欢歌！',
    ],
    generic: [
      (t, z) => `「${t}」？这词儿超有画面感！我在${z}脑子里已经响起一段轻快旋律了！`,
      (t, z) => `在${z}聊「${t}」太有灵气了，今晚酒馆开场我就拿这个当即兴主题！`,
    ],
    eventPrefix: {
      crisis: '大家别紧张！越是刮风下雨，越需要一首温暖的合唱稳住大家的心情！',
      mystery: '哇哦，这梦幻氛围绝配我的星空小夜曲，灵感爆棚啦！',
      lively: '全场拍起手来！今天不醉不归，我给大伙儿拉一宿欢快舞曲！',
      calm: '真惬意呀，正好弹一首慢悠悠的午后小调伴着微风。',
    },
  },
  xiaodou: {
    greetings: [
      '哈喽！小心脚下刚刨好的松木花儿，香喷喷的吧！',
      '哇，有人来找我聊天啦！等我把这颗木榫敲紧，三秒钟就好！',
    ],
    busy: [
      '在给溪边的新木船打磨船桨，阿零说帮我设计一套省力的灌溉水车呢！',
      '刚修完老K送来的雕花木盒，顺手给苏晴姐的温室装了新木架。',
    ],
    secret: [
      '嘻嘻，其实我偷偷给周巡长雕了一只迷你木头小狗哨子，打算明天送给他当惊喜！',
      '工坊后院藏着我造了一半的双人风帆小船，等完工了带你去海湾兜风！',
    ],
    observer: [
      '哇塞，你就是设计了整座小镇的超级建筑师吗？木桥和风车看起来是不是超结实！',
      '太厉害啦！从高处看咱们小镇，是不是像一座精致的立体木质模型呀？',
    ],
    comfort: [
      '心情不好就像木头毛刺卡手啦，拿砂纸轻轻打磨一下，很快就会顺滑如新！',
      '来工坊看我新做的风车小鸟转圈圈吧，保准你一秒笑出声！',
    ],
    generic: [
      (t, z) => `「${t}」听起来超有趣！我在${z}琢磨着能不能用松木雕一个小摆件出来！`,
      (t, z) => `我在${z}干活时也听街坊念叨「${t}」，好点子总是聊着聊着就冒出来啦！`,
    ],
    eventPrefix: {
      crisis: '我抄起工具箱立刻出发！大家别慌，需要修门窗加固随时喊我小豆！',
      mystery: '哇！这什么神奇景象？我得带上望远镜跑过去近距离瞧瞧！',
      lively: '太好玩啦！我把新做的一串彩色木风车挂出来给大家助兴！',
      calm: '挺安逸的嘛，正好可以安安静静打磨完这把船桨。',
    },
  },
  chenmo: {
    greetings: [
      '你好。刚沏好一壶山泉绿茶，若不赶时间，一起坐着看会儿云吧。',
      '嗯，我听着呢。小镇清静，慢慢说就好。',
    ],
    busy: [
      '刚帮高地农田翻完土浇了水，顺便在咖啡屋画两张木屋院落的园艺草图。',
      '只是在海风里站一会儿。告别大城市的喧嚣后，才发现发呆也是一种幸福。',
    ],
    secret: [
      '其实我以前在都市建过许多高楼，却从来没像现在亲手种出一颗大南瓜这么开心。',
      '月见劝我别总把心事藏着，现在有你们这些好邻里，我也渐渐话多了些。',
    ],
    observer: [
      '谢谢你把这座小镇打理得如此有温度。山谷、农田与人烟，一切都恰到好处。',
      '如果你俯瞰全镇时发现哪片花圃缺水了，尽管告诉我，我提壶就去。',
    ],
    comfort: [
      '乌云再厚也会散开。稳住呼吸，把目光放回眼前这片温柔的绿意上。',
      '不必独自扛着疲惫，这座小镇里愿意陪你喝茶聊天的人比想象中多。',
    ],
    generic: [
      (t, z) => `「${t}」……很有意思的想法。身在${z}，安静体会这些细微日常挺难得的。`,
      (t, z) => `你提到的「${t}」值得细品。我在${z}慢慢琢磨琢磨。`,
    ],
    eventPrefix: {
      crisis: '天气转骤，我先去帮温室和农田盖好遮雨布，大家注意安全。',
      mystery: '大自然的奇观总是超乎想象，我站远些静静欣赏这一幕。',
      lively: '小镇热闹起来挺好，难得见大家笑得这么开怀。',
      calm: '风轻云淡，正适合安安静静喝一杯热茶。',
    },
  },
  suqing: {
    greetings: [
      '你好呀，闻到薄荷与刚绽放的玫瑰清香了吗？进来花房歇歇脚吧。',
      '愿你今天也被阳光与花香温柔相待。',
    ],
    busy: [
      '正在给新培育的蓝铃花浇山泉水，顺手剪几支迷迭香待会儿送去老陈面馆。',
      '刚采了一篮子新鲜薰衣草，打算送给艾玛插在画室的陶瓶里。',
    ],
    secret: [
      '这座玻璃温室里的第一株玫瑰，是我刚搬来小镇那年亲手从幼苗养大的。',
      '每次有街坊心事重重地来花房坐一会儿，走时眉头松开了，我就觉得守着这片花草特别值。',
    ],
    observer: [
      '原来一直默默照料着小镇晴雨的人就是你呀。谢谢你让这里的草木与人都有阳光可寻。',
      '如果可以的话，偶尔多给我们一点温柔的晴风吧，花儿和蝴蝶都会很开心的。',
    ],
    comfort: [
      '你看这株向日葵，只要朝着光，总会一点点长出饱满的花盘。慢慢来，不必着急。',
      '累了就来玻璃温室吹吹暖风吧，这里的花香永远为你留着位置。',
    ],
    generic: [
      (t, z) => `在${z}听你聊起「${t}」，就像给日常添了一缕花香，让人忍不住微笑呢。`,
      (t, z) => `关于「${t}」，我觉得万物生长自有节律，我在${z}也会静静留意它的变化。`,
    ],
    eventPrefix: {
      crisis: '不好！得立刻关好温室的天窗，千万别让风雨打伤了花苗和街坊！',
      mystery: '好神奇的风呀，连温室里的花瓣都跟着轻轻摇曳起来了。',
      lively: '真是令人欣喜的消息，我也扎几束鲜花送给路过的大家吧！',
      calm: '温柔的微风最滋养草木，今天的小镇格外迷人。',
    },
  },
  patrol734: {
    greetings: [
      '你好，朋友！小镇巡守员周巡长正在值勤，请问需要指路还是帮忙找东西？',
      '向您致敬！今日小镇木桥畅通、集市祥和，一切平安！',
    ],
    busy: [
      '正在执行上午的例行巡查，顺便确认农夫集市摊位有没有摆得整整齐齐。',
      '刚才帮阿婆提了菜篮，还把跑丢的一只大白鹅送回溪边了，心里特别踏实！',
    ],
    secret: [
      '别笑话我呀……其实我巡逻路过老陈面馆时，总忍不住多深吸两口骨汤香味。',
      '老K摆摊虽偶尔爱多占半块石板，但他热心肠，我提醒两句他也就笑眯眯挪回去了。',
    ],
    observer: [
      '原来您就是守护整座小镇的领航人！周巡长随时准备配合您维护村镇安宁！',
      '有您在一旁照看，咱们小镇的幸福指数肯定天天满分！',
    ],
    comfort: [
      '请接受一份郑重而真诚的鼓励：您已经做得很棒了，安心歇会儿吧！',
      '就算偶尔迷了路也没关系，小镇每条石板路最终都会把你带回温暖的广场。',
    ],
    generic: [
      (t, z) => `收到关于「${t}」的热心分享！我已在${z}记在值勤本上啦。`,
      (t, z) => `关于「${t}」确实值得留意，我在${z}巡查时也会帮大家多看顾着。`,
    ],
    eventPrefix: {
      crisis: '大家注意安全！请有序向广场和结实木屋撤离，周巡长立刻前来疏导！',
      mystery: '哇，出现奇特景象！我先赶去现场维持秩序，避免大家挤到溪边。',
      lively: '街坊们聚得真热闹，我去木桥口疏导一下，顺便祝各位玩得尽兴！',
      calm: '小镇一片安宁，继续按节奏悠闲巡逻即可。',
    },
  },
  tiequan: {
    greetings: [
      '哈哈，来啦朋友！别看我一身铁匠煤灰，待人最实诚啦，有重活尽管喊我！',
      '哟！精神不错嘛！家里门窗坏了还是锄头钝了？拿来工坊，哥免费给你打磨！',
    ],
    busy: [
      '刚在炉火边打完三把精钢镰刀，正准备歇口气去老陈那儿干三大碗骨汤面！',
      '在桥头偷偷喂那只流浪小橘猫呢，嘘，可别让阿凯拍到了，怪不好意思的！',
    ],
    secret: [
      '别看我块头大，我最怕的就是林医生一脸严肃举着膏药让我乖乖坐好别乱动……',
      '早年刚来小镇时啥也没有，是老陈和紫电帮我支起的铁匠炉，这份情我记一辈子！',
    ],
    observer: [
      '哦哦！你就是照看着咱们整座小镇的大当家？放心，修桥补路的重活全交给我铁拳！',
      '哈哈，有你照应着，咱们小镇的日子越过越红火！',
    ],
    comfort: [
      '挺直腰杆笑一笑！没啥过不去的坎儿，实在累了就来河畔酒馆喝杯热麦芽汁！',
      '别自己硬扛着，真朋友就该互相搭把手，有事随时喊铁哥！',
    ],
    generic: [
      (t, z) => `「${t}」？哈哈，听着挺有意思！我在${z}随时待命，有需要喊一声！`,
      (t, z) => `我在${z}虽是个粗人，但你说的「${t}」我觉得特别在理！`,
    ],
    eventPrefix: {
      crisis: '出状况了！大伙儿往后退，我铁拳先冲前面帮大伙儿挡风搬东西！',
      mystery: '稀奇事儿！走，我过去瞧瞧，顺便护着街坊们别磕碰着！',
      lively: '痛快！好久没这么喜庆了，今晚酒馆我请大伙儿喝甜果饮！',
      calm: '嘿，挺舒心的小插曲，继续回炉边干活去咯。',
    },
  },
  yuejian: {
    greetings: [
      '星辉与清风交汇之时，你恰好开口了。缘分如此，坐下喝杯花茶聊聊吧。',
      '欢迎，云端的旅人。今晨星盘的微光早已预示了你的来访。',
    ],
    busy: [
      '在山崖观星塔观察云层与风向，顺便看看今年小镇的瓜果收成。',
      '刚为一位路过的街坊抽了张“太阳”牌，愿它照亮一整天的好心情。',
    ],
    secret: [
      '观星并非为了窥探命运，只是提醒我们抬头看看天空，便会觉得眼前的烦恼小了许多。',
      '陈默的茶香里藏着久违的安宁，而艾玛的画笔，正替小镇留住最珍贵的时光。',
    ],
    observer: [
      '我早就从拂过观星塔的微风里察觉到了你的存在。你的每一次心念，都是我们的好天气。',
      '奇妙的是，你在眺望我们，而山谷的四季也在温柔映照着你的心境。',
    ],
    comfort: [
      '星象告诉我们，阵雨之后必有晴空。放宽心，温柔的好运正在赶来的路上。',
      '不必为未发生的事忧虑，此刻眼前的花草与灯火，便是给你的最好回响。',
    ],
    generic: [
      (t, z) => `「${t}」落入心湖，激起了一圈清澈的涟漪。我在${z}静观其变。`,
      (t, z) => `在${z}听闻「${t}」，倒与我今晨观星得出的吉兆隐隐呼应呢。`,
    ],
    eventPrefix: {
      crisis: '风云忽起，正如星象所示。安稳心神，邻里齐心便能安然度过。',
      mystery: '天地间难得一见的奇妙光景，我必须亲自去细细观赏。',
      lively: '欢愉之星升起，今天适合放下忙碌，与全镇同乐。',
      calm: '如微风拂水，柔和的日常最是难得。',
    },
  },
  azhou: {
    greetings: [
      '嘿，你好。刚调完这把旧木吉他的弦，想听一首关于溪桥与灯塔的民谣吗？',
      '今天的微风挺软的，能在这片绿野间听见你的声音，像收到一封老友的明信片。',
    ],
    busy: [
      '在把刚才广场喷泉边的笑声写成副歌，艾玛听得特别入神呢。',
      '待会儿去河畔酒馆找紫电排练，木吉他配上欢快手风琴，意外地浪漫。',
    ],
    secret: [
      '其实我背着吉他走过七座山谷，只有这座小镇的傍晚灯火，让我觉得像回了家。',
      '我偷偷给村里每个人都写了一句歌词，等凑齐了，就在喷泉广场开一场草坪音乐会。',
    ],
    observer: [
      '哇，如果整座小镇是一首田园诗，你就是轻轻翻动书页的那位温柔读者吧？',
      '感谢你带来了这么多鲜活的故事，我的歌词本都快记满啦！',
    ],
    comfort: [
      '把烦恼借给我吧，我帮它谱成一首轻快的民谣，唱完就让海风带走。',
      '别难过，你看山谷虽然辽阔，但总有一盏暖灯、一首歌是为你亮着的。',
    ],
    generic: [
      (t, z) => `「${t}」这个词好有诗意啊，在${z}听你这么说，我都想立刻扫一段和弦了。`,
      (t, z) => `在${z}的阳光下聊起「${t}」，感觉今天又多了一个值得写进歌里的瞬间。`,
    ],
    eventPrefix: {
      crisis: '风势变大了，我先护好木吉他，去广场陪大家安抚一下情绪。',
      mystery: '太梦幻了！这画面简直像宫崎骏动画里的绝美镜头，我一定要亲眼去看看！',
      lively: '太棒了！背上木吉他出发，这种好日子怎么能少了现场弹唱！',
      calm: '淡淡的温柔最动人，正好适合哼一首慢悠悠的歌。',
    },
  },
};

function buildDynamicPersona(npc: NpcState): PersonaLines {
  return {
    greetings: [
      `嗨！我是${npc.name}，在小镇里当${npc.role}，很高兴认识你！`,
      '你好呀，这座田园小镇的风景比我想象中还要治愈。你也喜欢在溪边散步吗？',
    ],
    busy: [
      `作为一名${npc.role}，我正按自己的节奏忙碌着——${npc.currentActivity}。`,
      `${npc.bio.slice(0, 42)}${npc.bio.length > 42 ? '……' : ''}每天都有不少新鲜趣事。`,
    ],
    secret: [
      '说来不怕你笑话，我搬来这座小镇就是为了寻找慢下来好好生活的节奏。',
      '别看村里平时安安静静的，老陈面馆和河畔酒馆里每天都在流传最暖心的八卦呢。',
    ],
    observer: [
      '哇，原来你就是照看着整座小镇的沙盘主人！谢谢你赋予我在这里生活的机会。',
      '能和你直接聊天太开心了，接下来我在小镇的故事就拜托你见证啦！',
    ],
    comfort: [
      `别太紧绷啦，作为${npc.role}我也常遇到累的时候，深呼吸，咱们慢慢来。`,
      '走，去溪边吹吹风或者去面馆喝碗热汤，坏心情很快就会散掉的。',
    ],
    generic: [
      (t, z) => `听你聊起「${t}」，我在${z}这边也挺有共鸣的！毕竟我性格就是${npc.personality.slice(0, 14)}嘛。`,
      (t, z) => `「${t}」确实很有意思！作为${npc.role}，我在${z}一直挺关注这类新鲜话题的。`,
    ],
    eventPrefix: {
      crisis: `哇，这阵仗可真不小！作为${npc.role}，我也得赶紧帮街坊们搭把手！`,
      mystery: '这也太神奇了吧！在小镇遇上这种奇景，真是大开眼界！',
      lively: '好热闹！我就喜欢这种充满烟火气的小镇庆典！',
      calm: '挺舒服的小插曲，小镇的氛围真是越来越让我喜欢了。',
    },
  };
}

export function generateLocalNpcReply(params: {
  npc: NpcState;
  message: string;
  allNpcs: NpcState[];
  activeEvent: ActiveEvent | null;
}): LocalChatResult {
  const { npc, message, allNpcs, activeEvent } = params;
  const text = message.trim();
  const bank = PERSONA_BANK[npc.id] ?? buildDynamicPersona(npc);
  const zoneName = ZONE_MAP[npc.currentZoneId].name;
  const turnSeed = npc.chatHistory.length + text.length;

  let reply = '';
  let moodLabel = npc.moodLabel;
  let moodDelta = 2;
  let targetZoneId: ZoneId | null = null;

  const mentionedNpc = allNpcs.find((other) => other.id !== npc.id && text.includes(other.name));
  const mentionedZone = detectZoneMention(text);
  const wantsMove = /(去|逛|走|看看|找|一起|集合|赶紧|快去|出发)/.test(text);

  const asksEvent =
    activeEvent &&
    (/(事件|刚才|外面|发生|怎么看|现在|天气|停电|雨|彩虹|流星|免单|狂欢|丰收)/.test(text) ||
      text.includes(activeEvent.title.slice(0, 3)));

  if (asksEvent && activeEvent) {
    reply = `${bank.eventPrefix[activeEvent.severity]} 关于「${activeEvent.title}」，${activeEvent.description.slice(0, 28)}……我现在正留意着呢。`;
    moodLabel = activeEvent.severity === 'crisis' ? '警觉' : activeEvent.severity === 'lively' ? '兴奋' : '好奇';
    moodDelta = activeEvent.severity === 'crisis' ? -4 : 6;
    if (activeEvent.affectedZoneId !== 'all' && activeEvent.affectedZoneId !== npc.currentZoneId) {
      targetZoneId = activeEvent.affectedZoneId;
    }
  } else if (mentionedNpc) {
    const rel = npc.relationships.find((r) => r.targetId === mentionedNpc.id);
    const otherZone = ZONE_MAP[mentionedNpc.currentZoneId].name;
    if (rel) {
      reply = `你说${mentionedNpc.name}啊？咱们是${rel.relation}（平时处得不错）。TA这会儿应该在${otherZone}${mentionedNpc.currentActivity}吧，有空你可以直接去找TA聊聊天。`;
      moodLabel = '亲切';
      moodDelta = 4;
    } else {
      reply = `${mentionedNpc.name}是小镇里的${mentionedNpc.role}，性格挺有意思的。刚刚好像看见TA在${otherZone}附近转悠。`;
      moodLabel = '健谈';
      moodDelta = 3;
    }
    if (wantsMove && mentionedNpc.currentZoneId !== npc.currentZoneId) {
      targetZoneId = mentionedNpc.currentZoneId;
      reply += `正好我也顺路，这就去${otherZone}瞅一眼！`;
    }
  } else if (mentionedZone && (wantsMove || text.length < 18)) {
    const z = ZONE_MAP[mentionedZone];
    if (mentionedZone === npc.currentZoneId) {
      reply = `我这会儿就在${z.name}呢！${z.desc.slice(0, 22)}，待着挺舒服的。`;
      moodLabel = '惬意';
      moodDelta = 3;
    } else {
      targetZoneId = mentionedZone;
      reply = `去${z.name}？好主意！我手头刚好告一段落，这就动身往${z.name}走一趟。`;
      moodLabel = '期待';
      moodDelta = 5;
    }
  } else if (/(观测者|造物主|镇长|上帝|你是谁|玩家|系统|真实)/.test(text)) {
    reply = pick(bank.observer, turnSeed);
    moodLabel = '惊奇';
    moodDelta = 5;
  } else if (/(秘密|过去|故事|背景|八卦|隐藏|内幕)/.test(text)) {
    reply = pick(bank.secret, turnSeed);
    moodLabel = '感慨';
    moodDelta = 3;
  } else if (/(累|难过|开心不起来|压力|焦虑|孤单|安慰|抱抱|丧)/.test(text)) {
    reply = pick(bank.comfort, turnSeed);
    moodLabel = '关切';
    moodDelta = 6;
  } else if (/(忙什么|干嘛|在做什么|现在|计划|打算)/.test(text)) {
    reply = `${pick(bank.busy, turnSeed)}（目前正在${zoneName}：${npc.currentActivity}）`;
    moodLabel = '投入';
    moodDelta = 2;
  } else if (/(你好|嗨|哈喽|早安|晚安|在吗|聊聊|怎么样|过得)/.test(text)) {
    reply = pick(bank.greetings, turnSeed);
    moodLabel = '愉快';
    moodDelta = 4;
  } else {
    const topic = extractTopicSnippet(text);
    reply = pick(bank.generic, turnSeed)(topic, zoneName);
    moodLabel = '好奇';
    moodDelta = 3;
  }

  const bubbleText = reply
    .replace(/[（(][^）)]*[）)]/g, '')
    .split(/[。！？!?\n]/)[0]
    .slice(0, 18);

  const topicMem = extractTopicSnippet(text);
  const newMemory = targetZoneId
    ? `听朋友聊起「${topicMem}」，决定去${ZONE_MAP[targetZoneId].name}看看。`
    : `和朋友在${zoneName}聊了「${topicMem}」，心情变得${moodLabel}。`;

  return {
    reply,
    bubbleText: bubbleText || '原来如此……',
    moodLabel,
    moodDelta,
    newMemory,
    targetZoneId,
  };
}

export function simulateLocalCustomEvent(params: {
  eventPrompt: string;
  scopeZoneId: ZoneId | 'all';
  npcs: NpcState[];
}): LocalEventResult {
  const { eventPrompt, scopeZoneId, npcs } = params;
  const raw = eventPrompt.trim();

  let weatherEffect: WeatherEffect = 'neon_surge';
  let severity: EventSeverity = 'lively';

  if (/(停电|断电|跳闸|漆黑|黑暗|熄灭|雷雨|暴风)/.test(raw)) {
    weatherEffect = 'blackout';
    severity = 'crisis';
  } else if (/(雨|暴雨|阵雨|台风|雷电|闪电|洪水|积水)/.test(raw)) {
    weatherEffect = 'rain';
    severity = /(暴雨|雷电|台风|淹)/.test(raw) ? 'crisis' : 'mystery';
  } else if (/(花瓣|飞花|樱花|蒲公英|旋风|刮风|奇风|花粉)/.test(raw)) {
    weatherEffect = 'glitch';
    severity = 'mystery';
  } else if (/(免费|免单|狂欢|派对|庆典|烟花|音乐会|丰收|婚礼|打折|美食|干杯|舞会|节日|灯笼)/.test(raw)) {
    weatherEffect = 'celebration';
    severity = 'lively';
  } else if (/(雾|迷雾|晨雾|失踪|神秘|谜团|秘密|传说|幻影)/.test(raw)) {
    weatherEffect = 'fog';
    severity = 'mystery';
  } else if (/(彩虹|极光|流星|陨石|降临|光芒|宝箱|奇迹|星雨)/.test(raw)) {
    weatherEffect = 'neon_surge';
    severity = 'mystery';
  } else if (/(安静|散步|温暖|猫|狗|开花|咖啡|茶|晴朗|日出)/.test(raw)) {
    weatherEffect = 'normal';
    severity = 'calm';
  }

  const detectedZone = detectZoneMention(raw);
  const affectedZoneId: ZoneId | 'all' =
    scopeZoneId !== 'all' ? scopeZoneId : detectedZone ?? 'all';
  const focusZone: ZoneId = affectedZoneId === 'all' ? 'plaza' : affectedZoneId;
  const zoneLabel = affectedZoneId === 'all' ? '整座小镇' : ZONE_MAP[affectedZoneId].name;

  const cleanFirstClause = raw.split(/[，,。！？!?\n]/)[0].trim();
  const title =
    cleanFirstClause.length <= 14
      ? cleanFirstClause
      : `${cleanFirstClause.slice(0, 12)}…`;

  const weatherFlavor: Record<WeatherEffect, string> = {
    blackout: '一阵雷雨袭来，各家木屋纷纷点起暖黄蜡烛与马灯，',
    rain: '天穹飘落细密春雨，石板路与草坪泛起湿润光泽，',
    glitch: '漫天樱花瓣与金黄蒲公英随旋风在屋檐间起舞，',
    celebration: '彩旗飘扬、彩纸与暖红灯火在小镇上空升腾，',
    fog: '一层洁白柔和的溪谷晨雾缓缓漫过木桥与草坪，',
    neon_surge: '一道绚丽的彩虹极光柔光洒满整片山谷与海湾，',
    normal: '一阵清新微风拂过草坪与花坛，',
  };

  const broadcast = `${weatherFlavor[weatherEffect]}${zoneLabel}传来新动静：${raw.slice(0, 44)}${raw.length > 44 ? '…' : ''} 乡亲们正纷纷奔走相告！`;

  const topicWord = extractTopicSnippet(raw);
  const shuffled = [...npcs].sort((a, b) => {
    const score = (id: string) =>
      id.startsWith('custom_') ||
      ['akai', 'patrol734', 'zero', 'laochen', 'linwei', 'emma', 'zidian', 'xiaodou', 'laok', 'yuejian'].includes(id)
        ? 0
        : 1;
    return score(a.id) - score(b.id) + (Math.random() - 0.5) * 0.6;
  });
  const reactingNpcs = shuffled.slice(0, Math.min(12, shuffled.length));

  const reactions: LocalEventReaction[] = reactingNpcs.map((npc) => {
    let targetZoneId: ZoneId = focusZone;
    let moodLabel = '惊奇';
    let moodDelta = 4;
    let bubbleText = `快看！「${topicWord}」真的发生了！`;

    switch (npc.id) {
      case 'akai':
        targetZoneId = focusZone;
        moodLabel = '狂喜';
        moodDelta = 12;
        bubbleText = `大新闻！快冲去${ZONE_MAP[focusZone].name}拍照！`;
        break;
      case 'patrol734':
        targetZoneId = focusZone;
        moodLabel = severity === 'crisis' ? '戒备' : '恪职';
        moodDelta = severity === 'crisis' ? -4 : 3;
        bubbleText = severity === 'crisis' ? '大家别慌，周巡长来照应！' : '乡亲们真多，我来疏导秩序！';
        break;
      case 'linwei':
        targetZoneId = severity === 'crisis' ? 'clinic' : focusZone;
        moodLabel = severity === 'crisis' ? '关切' : '关注';
        moodDelta = severity === 'crisis' ? -3 : 4;
        bubbleText = severity === 'crisis' ? '我回诊所煮姜茶备好药箱！' : `「${topicWord}」？去瞧一眼别磕着。`;
        break;
      case 'laochen':
        targetZoneId = severity === 'lively' && focusZone === 'ramen' ? 'ramen' : focusZone;
        moodLabel = severity === 'crisis' ? '担心' : '热闹';
        moodDelta = severity === 'crisis' ? -3 : 8;
        bubbleText = severity === 'crisis' ? '快进面馆躲雨喝口热汤！' : `好家伙！${topicWord}可真热闹！`;
        break;
      case 'zero':
        targetZoneId = weatherEffect === 'blackout' ? 'cafe' : focusZone;
        moodLabel = '兴奋';
        moodDelta = 8;
        bubbleText = weatherEffect === 'blackout' ? '停电啦？我去看看风车水轮！' : `这「${topicWord}」太有意思啦！`;
        break;
      case 'emma':
        targetZoneId = severity === 'crisis' ? 'garden' : focusZone;
        moodLabel = severity === 'crisis' ? '担心' : '惊叹';
        moodDelta = severity === 'crisis' ? -5 : 10;
        bubbleText = severity === 'crisis' ? '花房没事吧……我去看看苏晴。' : `哇，快把「${topicWord}」画下来！`;
        break;
      case 'laok':
        targetZoneId = focusZone === 'plaza' ? 'market' : focusZone;
        moodLabel = '精明';
        moodDelta = 7;
        bubbleText = `嘿嘿，「${topicWord}」肯定带来好人气！`;
        break;
      case 'zidian':
        targetZoneId = severity === 'lively' ? 'izakaya' : focusZone;
        moodLabel = '欢快';
        moodDelta = 11;
        bubbleText = severity === 'crisis' ? '点起蜡烛来首合唱压压惊！' : `太棒了！为「${topicWord}」拉首舞曲！`;
        break;
      case 'xiaodou':
        targetZoneId = weatherEffect === 'blackout' ? 'scrapyard' : focusZone;
        moodLabel = '好奇';
        moodDelta = 8;
        bubbleText = `带上工具去近距离看看「${topicWord}」！`;
        break;
      case 'chenmo':
        targetZoneId = severity === 'crisis' ? 'garden' : 'pier';
        moodLabel = '沉稳';
        moodDelta = -2;
        bubbleText = `「${topicWord}」真难得，我去高处静静看着。`;
        break;
      case 'suqing':
        targetZoneId = severity === 'crisis' || weatherEffect === 'rain' ? 'garden' : focusZone;
        moodLabel = severity === 'crisis' ? '担忧' : '欣喜';
        moodDelta = severity === 'crisis' ? -4 : 8;
        bubbleText = weatherEffect === 'rain' ? '快回花房关天窗护住花苗！' : `好奇妙的「${topicWord}」呀！`;
        break;
      case 'tiequan':
        targetZoneId = focusZone;
        moodLabel = '豪爽';
        moodDelta = 6;
        bubbleText = severity === 'crisis' ? '大伙儿别怕，搬东西找铁哥！' : '凑个热闹去，大伙儿让让道！';
        break;
      case 'yuejian':
        targetZoneId = severity === 'mystery' ? 'observatory' : 'plaza';
        moodLabel = '洞察';
        moodDelta = 5;
        bubbleText = `星盘早有吉兆，「${topicWord}」应验了。`;
        break;
      case 'azhou':
        targetZoneId = severity === 'calm' ? 'pier' : focusZone;
        moodLabel = '灵感';
        moodDelta = 9;
        bubbleText = `这幕「${topicWord}」必须写进新歌里！`;
        break;
    }

    return {
      npcId: npc.id,
      targetZoneId,
      moodLabel,
      moodDelta,
      bubbleText: bubbleText.slice(0, 22),
      memory: `在小镇亲历了「${title}」，赶往${ZONE_MAP[targetZoneId].name}见证。`,
    };
  });

  return {
    title,
    broadcast,
    weatherEffect,
    severity,
    affectedZoneId,
    durationMinutes: 150,
    reactions,
  };
}

const PAIR_DIALOGUES: Record<string, [string, string][]> = {
  'laochen|zero': [
    ['阿零，又熬夜修怀表啦？坐下喝口热骨汤！', '老陈你汤太香了，上完这颗螺丝马上来！'],
    ['你小子今天帮我把墙上挂钟调准没？', '放心吧，比太阳升起还准时！'],
  ],
  'emma|linwei': [
    ['林医生，今天我把温室里的薄荷和迷迭香都画进图鉴啦。', '画得真细腻，比书上的插图还要鲜活呢！'],
    ['谢谢你的洋甘菊茶，昨晚睡得特别香。', '那就好，有空多晒晒太阳散散步。'],
  ],
  'emma|suqing': [
    ['苏晴，那束蓝铃花放在窗台简直美极了！', '哈哈，说明你画室里阳光刚好呢！'],
    ['玻璃温室里的草木香总是让人特别安心。', '随时欢迎你来画花喝花茶呀。'],
  ],
  'tiequan|zidian': [
    ['紫电，昨晚那首新圆舞曲太带劲了，大伙儿手都拍红了！', '哈哈，待会儿酒馆请你喝两大杯冰麦芽汁！'],
    ['木舞台那块松动的木板我替你钉牢啦！', '不愧是我铁哥们，酒馆有你稳如泰山！'],
  ],
  'xiaodou|zero': [
    ['阿零，水车传动齿轮图画好没？我想开工啦！', '催催催，刚装订好带来给你，保证丝滑！'],
    ['工坊新到了几块上等红松木！', '留一小块给我雕八音盒外壳，请你吃老陈加蛋面！'],
  ],
  'laok|patrol734': [
    ['周巡长，我今儿摊位绝对没越过石板线一寸！', '嗯，摆放非常整齐规范，值得表扬！'],
    ['巡逻辛苦啦，喝瓶冰镇梨汁不？', '值班不收礼……但谢谢老K你的好意！'],
  ],
  'chenmo|yuejian': [
    ['月见，昨晚观星塔看云象，这周该是大晴天吧？', '风清云淡，高地的南瓜和小麦都会长得很好。'],
    ['有时候真羡慕你能这么从容地看四季轮转。', '你也早就把日子过成诗啦，陈默。'],
  ],
  'azhou|zidian': [
    ['紫电，明晚木吉他加手风琴的即兴合奏准备好了吗？', '早就手痒啦！保证把整个河畔酒馆唱暖！'],
    ['刚才在木桥边写了两句新词，给你哼哼？', '来吧，我帮你配一段轻快伴奏！'],
  ],
  'azhou|emma': [
    ['艾玛，刚才那首《溪桥午后》是专门写给你画室窗光的。', '怪不得听着心里暖暖的，待会儿把你也画进画里好不好？'],
    ['晚点一起去红白灯塔看日落吧，风很轻。', '好呀，我带上速写本，你带上木吉他！'],
  ],
};

export function generateLocalEncounter(params: {
  npcA: NpcState;
  npcB: NpcState;
  zoneName: string;
  activeEvent: ActiveEvent | null;
}): LocalEncounterResult {
  const { npcA, npcB, zoneName, activeEvent } = params;

  if (activeEvent) {
    const lineA = `你也看到「${activeEvent.title}」了吧？`;
    const lineB =
      activeEvent.severity === 'crisis'
        ? '可不是，咱们结伴待在一块儿互相照应着点！'
        : '太稀奇了，今天小镇可真够热闹的！';
    return {
      lineA: lineA.slice(0, 22),
      lineB,
      summary: `${npcA.name}与${npcB.name}在${zoneName}热议「${activeEvent.title}」。`,
      affinityDelta: 2,
    };
  }

  // Relation-aware romantic & emotional encounters
  const relAB = npcA.relationships.find((r) => r.targetId === npcB.id);
  const relLabel = relAB?.relation ?? '';
  if (/恋人|夫妻|情侣|伴侣|男朋友|女朋友|丈夫|妻子/.test(relLabel)) {
    const sweetPairs: [string, string][] = [
      [`${npcB.name}，在${zoneName}一眼就看到你了，手给我牵一下。`, '傻瓜，街坊看着呢……不过我也正好想你啦。'],
      [`晚点忙完我们去灯塔吹海风好不好，${npcB.name}？`, '好呀，今天还想顺路喝一杯热腾腾的花茶！'],
      ['路过集市看到你最爱的草莓派，我偷偷留了一块给你。', '你总是这么细心，今天心情一下子满分啦！'],
    ];
    const [lineA, lineB] = pick(sweetPairs);
    return {
      lineA,
      lineB,
      summary: `${npcA.name}与${npcB.name}（${relLabel}）在${zoneName}甜蜜相伴，羡煞旁人。`,
      affinityDelta: 2,
    };
  }
  if (/暧昧|暗恋|心仪/.test(relLabel)) {
    const crushPairs: [string, string][] = [
      [`咦，${npcB.name}你也来${zoneName}呀？真、真巧呢……`, '嗯，其实路过这儿时也在想会不会遇见你。'],
      [`${npcB.name}，今天的阳光照在你身上特别温柔。`, '突然夸得我都不好意思了，待会儿一起走走吧？'],
    ];
    const [lineA, lineB] = pick(crushPairs);
    return {
      lineA,
      lineB,
      summary: `${npcA.name}与${npcB.name}（${relLabel}）在${zoneName}悄悄红了脸，空气里满是心动气息。`,
      affinityDelta: 3,
    };
  }
  if (/前任/.test(relLabel)) {
    const exPairs: [string, string][] = [
      [`好久不见，${npcB.name}，最近在小镇过得还好吗？`, '挺好的，过去的事就让它随溪水流走吧。'],
      [`没想到会在${zoneName}撞见你……`, '小镇就这么大，以后碰面也平常心打个招呼吧。'],
    ];
    const [lineA, lineB] = pick(exPairs);
    return {
      lineA,
      lineB,
      summary: `${npcA.name}与${npcB.name}（前任）在${zoneName}意外重逢，言语间带着几分微妙感慨。`,
      affinityDelta: 1,
    };
  }

  const pairKey = [npcA.id, npcB.id].sort().join('|');
  const pairList = PAIR_DIALOGUES[pairKey];
  if (pairList) {
    const [first, second] = pick(pairList);
    const flipped = npcA.id > npcB.id;
    const lineA = flipped ? second : first;
    const lineB = flipped ? first : second;
    return {
      lineA,
      lineB,
      summary: `${npcA.name}与${npcB.name}在${zoneName}聊起了日常近况。`,
      affinityDelta: 2,
    };
  }

  const genericPairs: [string, string][] = [
    [`${npcB.name}，在${zoneName}忙什么呢？`, `刚忙完一阵，${npcA.name}要不要歇会儿？`],
    ['今天小镇的阳光和微风真舒服呀。', '是啊，草坪上的野花开得可好看了！'],
    ['待会儿收工去老陈那儿嗦碗骨汤面不？', '算我一个，多加点鲜笋和葱花！'],
    ['农夫集市今天来了不少新摘的草莓。', '真的呀？待会儿咱俩一块去挑点！'],
    [`最近${zoneName}人来人往的，热闹了不少。`, '有烟火气才像咱们温馨的小镇嘛。'],
  ];

  const [lineA, lineB] = pick(genericPairs);
  return {
    lineA,
    lineB,
    summary: `${npcA.name}与${npcB.name}在${zoneName}街头偶遇寒暄。`,
    affinityDelta: 1,
  };
}
