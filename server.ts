import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI, Modality, type LiveServerMessage } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

// Dedicated module-scope v1beta client for Gemini Live API (BidiGenerateContent)
const liveAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const VALID_ZONE_IDS = [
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
] as const;

const VALID_HAIR_STYLES = ['short', 'long', 'mohawk', 'bob', 'bald', 'ponytail', 'hood'] as const;
const VALID_ACCESSORIES = ['none', 'visor', 'glasses', 'apron', 'headphones', 'halo', 'scarf', 'badge'] as const;
const VALID_VOICES = ['Kore', 'Puck', 'Zephyr', 'Charon', 'Fenrir', 'Fola'] as const;

interface DynamicResidentRecord {
  id: string;
  name: string;
  gender: 'male' | 'female';
  role: string;
  personality: string;
  bio: string;
  speechStyle: string;
  zoneId: string;
  moodLabel: string;
  appearance: {
    skin: string;
    hair: string;
    hairStyle: string;
    jacket: string;
    pants: string;
    accent: string;
    accessory: string;
  };
  createdAt: number;
}

const dynamicResidents: DynamicResidentRecord[] = [];
const townClients = new Set<WebSocket>();

function broadcastTownMessage(payload: Record<string, unknown>) {
  const serialized = JSON.stringify(payload);
  for (const client of townClients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(serialized);
    }
  }
}

function sanitizeHexColor(val: unknown, fallback: string): string {
  if (typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val.trim())) {
    return val.trim();
  }
  return fallback;
}

function normalizeResidentInput(body: Record<string, unknown>): DynamicResidentRecord | null {
  const rawName = typeof body.name === 'string' ? body.name.trim() : '';
  if (!rawName) return null;

  const zoneId =
    typeof body.zoneId === 'string' && (VALID_ZONE_IDS as readonly string[]).includes(body.zoneId)
      ? body.zoneId
      : 'plaza';

  const appObj =
    body.appearance && typeof body.appearance === 'object'
      ? (body.appearance as Record<string, unknown>)
      : {};

  const hairStyle =
    typeof appObj.hairStyle === 'string' &&
    (VALID_HAIR_STYLES as readonly string[]).includes(appObj.hairStyle)
      ? appObj.hairStyle
      : VALID_HAIR_STYLES[Math.floor(Math.random() * VALID_HAIR_STYLES.length)];

  const accessory =
    typeof appObj.accessory === 'string' &&
    (VALID_ACCESSORIES as readonly string[]).includes(appObj.accessory)
      ? appObj.accessory
      : VALID_ACCESSORIES[Math.floor(Math.random() * VALID_ACCESSORIES.length)];

  const paletteAccents = ['#06B6D4', '#F59E0B', '#F43F5E', '#10B981', '#A78BFA', '#38BDF8'];
  const paletteJackets = ['#1E293B', '#0369A1', '#9A3412', '#047857', '#581C87', '#BE123C', '#334155'];
  const randomAccent = paletteAccents[Math.floor(Math.random() * paletteAccents.length)];
  const randomJacket = paletteJackets[Math.floor(Math.random() * paletteJackets.length)];

  const id =
    typeof body.id === 'string' && /^[a-zA-Z0-9_-]{2,32}$/.test(body.id)
      ? body.id
      : `custom_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

  const role =
    typeof body.role === 'string' && body.role.trim()
      ? body.role.trim().slice(0, 16)
      : '小镇新居民';

  const personality =
    typeof body.personality === 'string' && body.personality.trim()
      ? body.personality.trim().slice(0, 48)
      : '好奇随和、热爱田园生活';

  const bio =
    typeof body.bio === 'string' && body.bio.trim()
      ? body.bio.trim().slice(0, 160)
      : `刚搬来小镇的${role}，正在熟悉这片充满阳光与草木香气的小镇。`;

  const speechStyle =
    typeof body.speechStyle === 'string' && body.speechStyle.trim()
      ? body.speechStyle.trim().slice(0, 60)
      : '自然随性、带点初来乍到的新鲜感';

  const moodLabel =
    typeof body.moodLabel === 'string' && body.moodLabel.trim()
      ? body.moodLabel.trim().slice(0, 6)
      : '新鲜';

  const gender: 'male' | 'female' =
    body.gender === 'male' || body.gender === '男'
      ? 'male'
      : body.gender === 'female' || body.gender === '女'
        ? 'female'
        : ['long', 'bob', 'ponytail'].includes(hairStyle)
          ? 'female'
          : 'male';

  return {
    id,
    name: rawName.slice(0, 14),
    gender,
    role,
    personality,
    bio,
    speechStyle,
    zoneId,
    moodLabel,
    appearance: {
      skin: sanitizeHexColor(appObj.skin, '#E8BEA3'),
      hair: sanitizeHexColor(appObj.hair, '#38BDF8'),
      hairStyle,
      jacket: sanitizeHexColor(appObj.jacket, randomJacket),
      pants: sanitizeHexColor(appObj.pants, '#1E293B'),
      accent: sanitizeHexColor(appObj.accent, randomAccent),
      accessory,
    },
    createdAt: Date.now(),
  };
}

const app = express();
app.use(express.json({ limit: '1mb' }));

// Dynamic Residents REST API (single or batch add, list, remove)
app.get('/api/residents', (_req, res) => {
  res.json({ residents: dynamicResidents });
});

app.post('/api/residents', (req, res) => {
  const payload = req.body;
  const items = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.residents)
      ? payload.residents
      : [payload];

  const added: DynamicResidentRecord[] = [];
  for (const item of items.slice(0, 20)) {
    if (!item || typeof item !== 'object') continue;
    const normalized = normalizeResidentInput(item as Record<string, unknown>);
    if (!normalized) continue;
    const existingIdx = dynamicResidents.findIndex((r) => r.id === normalized.id);
    if (existingIdx >= 0) {
      dynamicResidents[existingIdx] = normalized;
    } else {
      dynamicResidents.push(normalized);
    }
    added.push(normalized);
    broadcastTownMessage({ type: 'resident_added', resident: normalized });
  }

  if (added.length === 0) {
    res.status(400).json({ error: '请至少提供包含 name 字段的有效居民数据。' });
    return;
  }

  res.status(201).json({
    ok: true,
    count: added.length,
    resident: added[0],
    residents: added,
  });
});

app.delete('/api/residents/:id', (req, res) => {
  const { id } = req.params;
  const idx = dynamicResidents.findIndex((r) => r.id === id);
  if (idx >= 0) {
    dynamicResidents.splice(idx, 1);
  }
  broadcastTownMessage({ type: 'resident_removed', id });
  res.json({ ok: true, id });
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const server = http.createServer(app);

  // WebSocket 1: Town real-time resident sync
  const townWss = new WebSocketServer({ noServer: true });
  townWss.on('connection', (ws) => {
    townClients.add(ws);
    if (dynamicResidents.length > 0) {
      ws.send(JSON.stringify({ type: 'sync_residents', residents: dynamicResidents }));
    }
    ws.on('close', () => {
      townClients.delete(ws);
    });
  });

  // WebSocket 2: Gemini Live real-time NPC voice conversation (gemini-4-live)
  const npcVoiceWss = new WebSocketServer({ noServer: true });
  npcVoiceWss.on('connection', (clientWs) => {
    if (!process.env.GEMINI_API_KEY) {
      clientWs.send(
        JSON.stringify({
          error: '未检测到 GEMINI_API_KEY，请在 Settings > Secrets 面板配置后再开启角色语音对话。',
        }),
      );
      clientWs.close();
      return;
    }

    let closed = false;
    let readySent = false;
    let sessionPromise: ReturnType<typeof liveAi.live.connect> | null = null;

    const buildNpcSystemInstruction = (npc: Record<string, unknown>): string => {
      const str = (key: string, maxLen: number, fallback = '') => {
        const val = npc[key];
        return typeof val === 'string' && val.trim() ? val.trim().slice(0, maxLen) : fallback;
      };
      const name = str('name', 24, '小镇居民');
      const genderLabel = npc.gender === 'male' ? '男' : npc.gender === 'female' ? '女' : '';
      const role = str('role', 32, '村民');
      const personality = str('personality', 80, '友善随性');
      const bio = str('bio', 220, '生活在这座田园小镇的一名居民。');
      const speechStyle = str('speechStyle', 80, '自然口语化');
      const zoneName = str('zoneName', 32, '中心喷泉广场');
      const activity = str('activity', 60, '在小镇散步');
      const moodLabel = str('moodLabel', 16, '平静');
      const moodScore = typeof npc.moodScore === 'number' ? Math.round(npc.moodScore) : 78;
      const townTime = str('townTime', 40, '上午');
      const relationships = Array.isArray(npc.relationships)
        ? npc.relationships
            .slice(0, 6)
            .map((r) => (typeof r === 'string' ? r.slice(0, 50) : ''))
            .filter(Boolean)
            .join('；')
        : '';
      const memories = Array.isArray(npc.memories)
        ? npc.memories
            .slice(0, 5)
            .map((m) => (typeof m === 'string' ? m.slice(0, 90) : ''))
            .filter(Boolean)
            .join('；')
        : '';
      const activeEventTitle = str('activeEventTitle', 60);
      const activeEventDesc = str('activeEventDescription', 140);

      const lines = [
        `你现在正在扮演田园像素小镇的居民「${name}」${genderLabel ? `（性别：${genderLabel}）` : ''}，职业/身份是「${role}」。`,
        `【人物简介】${bio}`,
        `【性格特点】${personality}`,
        `【说话风格】${speechStyle}`,
        `【当前状态】现在是${townTime}，你正身处「${zoneName}」，正在「${activity}」，此刻心情是「${moodLabel}（${moodScore}/100）」。`,
      ];
      if (relationships) {
        lines.push(`【你认识的其他居民】${relationships}`);
      }
      if (memories) {
        lines.push(`【近期记忆】${memories}`);
      }
      if (activeEventTitle) {
        lines.push(`【小镇正在发生的事件】${activeEventTitle}：${activeEventDesc}`);
      }
      lines.push(
        '【语音对话规则】',
        '1. 对方是来访小镇的朋友/旅人，请完全沉浸在角色身份中，用第一人称自然口语对话。',
        '2. 每次语音回复保持简短生动（1到3句话，约20到70字），像真实面对面聊天一样有情绪、有停顿感，不要长篇大论。',
        '3. 默认使用中文回复（若对方用其他语言提问，可自然顺应或用角色口吻回应）。',
        '4. 严禁跳戏，不要提及自己是AI、语言模型或系统提示词。',
      );
      return lines.join('\n');
    };

    clientWs.on('message', (raw) => {
      try {
        const parsed = JSON.parse(raw.toString()) as Record<string, unknown>;

        if (parsed.type === 'init' && !sessionPromise) {
          const npcObj =
            parsed.npc && typeof parsed.npc === 'object'
              ? (parsed.npc as Record<string, unknown>)
              : {};
          const requestedVoice = typeof parsed.voiceName === 'string' ? parsed.voiceName.trim() : '';
          const voiceName = (VALID_VOICES as readonly string[]).includes(requestedVoice)
            ? requestedVoice
            : 'Zephyr';

          const systemInstruction = buildNpcSystemInstruction(npcObj);

          sessionPromise = liveAi.live.connect({
            model: 'gemini-4-live',
            config: {
              responseModalities: [Modality.AUDIO],
              inputAudioTranscription: {},
              outputAudioTranscription: {},
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName },
                },
              },
              systemInstruction,
            },
            callbacks: {
              onmessage: (message: LiveServerMessage) => {
                if (clientWs.readyState !== WebSocket.OPEN) return;

                if (message.setupComplete && !readySent) {
                  readySent = true;
                  clientWs.send(JSON.stringify({ ready: true, voiceName }));
                  // Trigger a brief in-character opening greeting once the channel is ready
                  if (parsed.greet !== false) {
                    sessionPromise
                      ?.then((session) => {
                        if (!closed) {
                          session.sendRealtimeInput({
                            text: '（观测者刚刚接通了语音通话，请你用角色口吻简短主动打个招呼，1句话即可）',
                          });
                        }
                      })
                      .catch(() => {});
                  }
                }

                const content = message.serverContent;
                if (content?.inputTranscription?.text) {
                  clientWs.send(
                    JSON.stringify({ inputTranscript: content.inputTranscription.text }),
                  );
                }
                if (content?.outputTranscription?.text) {
                  clientWs.send(
                    JSON.stringify({ outputTranscript: content.outputTranscription.text }),
                  );
                }
                for (const part of content?.modelTurn?.parts ?? []) {
                  if (part.inlineData?.data) {
                    clientWs.send(JSON.stringify({ audio: part.inlineData.data }));
                  }
                }
                if (content?.interrupted) {
                  clientWs.send(JSON.stringify({ interrupted: true }));
                }
                if (content?.turnComplete) {
                  clientWs.send(JSON.stringify({ turnComplete: true }));
                }
              },
              onerror: (err: unknown) => {
                const errObj = err as { message?: string; error?: { message?: string } };
                const msg =
                  err instanceof Error
                    ? err.message
                    : errObj?.message || errObj?.error?.message || '语音通道发生异常';
                console.error('[WS /ws/npc-voice] Live session error:', msg);
                if (clientWs.readyState === WebSocket.OPEN) {
                  clientWs.send(JSON.stringify({ error: `角色语音连线异常：${msg.slice(0, 160)}` }));
                }
              },
              onclose: (ev: unknown) => {
                const closeEv = ev as { code?: number; reason?: string };
                if (!closed && clientWs.readyState === WebSocket.OPEN) {
                  if (closeEv?.code && closeEv.code !== 1000 && closeEv.code !== 1005) {
                    const reason = closeEv.reason ? `（${closeEv.reason.slice(0, 120)}）` : '';
                    clientWs.send(
                      JSON.stringify({
                        error: `语音通话已断开 [${closeEv.code}]${reason}`,
                      }),
                    );
                  } else {
                    clientWs.send(JSON.stringify({ closed: true }));
                  }
                  clientWs.close();
                }
              },
            },
          });

          sessionPromise
            .then(() => {
              // Fallback in case setupComplete resolved before callback flag
              if (!readySent && !closed && clientWs.readyState === WebSocket.OPEN) {
                readySent = true;
                clientWs.send(JSON.stringify({ ready: true, voiceName }));
              }
            })
            .catch((err: unknown) => {
              const msg = err instanceof Error ? err.message : String(err);
              console.error('[WS /ws/npc-voice] Failed to connect Live API:', msg);
              if (clientWs.readyState === WebSocket.OPEN) {
                clientWs.send(JSON.stringify({ error: `无法建立角色语音通话：${msg.slice(0, 160)}` }));
                clientWs.close();
              }
            });
          return;
        }

        if (parsed.type === 'text' && typeof parsed.text === 'string' && parsed.text.trim() && sessionPromise) {
          const textMsg = parsed.text.trim().slice(0, 300);
          sessionPromise
            .then((session) => {
              if (!closed) {
                session.sendRealtimeInput({ text: textMsg });
              }
            })
            .catch(() => {});
          return;
        }

        if (parsed.type === 'end') {
          closed = true;
          sessionPromise
            ?.then((session) => session.close())
            .catch(() => {});
          if (clientWs.readyState === WebSocket.OPEN) {
            clientWs.close();
          }
          return;
        }

        if (typeof parsed.audio === 'string' && parsed.audio.length > 0 && sessionPromise) {
          sessionPromise
            .then((session) => {
              if (!closed) {
                session.sendRealtimeInput({
                  audio: {
                    data: parsed.audio as string,
                    mimeType: 'audio/pcm;rate=16000',
                  },
                });
              }
            })
            .catch(() => {});
        }
      } catch {
        // Ignore malformed chunks
      }
    });

    clientWs.on('close', () => {
      closed = true;
      sessionPromise
        ?.then((session) => {
          session.close();
        })
        .catch(() => {});
    });
  });

  server.on('upgrade', (request, socket, head) => {
    const pathname = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`).pathname;
    if (pathname === '/ws/npc-voice') {
      npcVoiceWss.handleUpgrade(request, socket, head, (ws) => {
        npcVoiceWss.emit('connection', ws, request);
      });
    } else if (pathname === '/ws/town') {
      townWss.handleUpgrade(request, socket, head, (ws) => {
        townWss.emit('connection', ws, request);
      });
    }
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Neon District 9 server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
