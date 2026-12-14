import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Mic, MicOff, PhoneCall, PhoneOff, Volume2 } from 'lucide-react';
import type { ActiveEvent, NpcState } from '../types';
import { ZONE_MAP } from '../simulation/townData';

export interface NpcVoiceCallHandle {
  isLive: () => boolean;
  sendTextToVoiceCall: (text: string) => boolean;
}

interface NpcVoiceCallPanelProps {
  npc: NpcState;
  activeEvent: ActiveEvent | null;
  townTime: string;
  onVoiceTurnComplete: (npcId: string, userText: string, npcReply: string) => void;
  onLiveStateChange?: (isLive: boolean) => void;
}

const VOICE_OPTIONS = [
  { id: 'Kore', label: 'Kore · 清亮女声' },
  { id: 'Fola', label: 'Fola · 温柔女声' },
  { id: 'Zephyr', label: 'Zephyr · 清澈中性' },
  { id: 'Puck', label: 'Puck · 轻快青年' },
  { id: 'Charon', label: 'Charon · 低沉稳重' },
  { id: 'Fenrir', label: 'Fenrir · 磁性粗犷' },
] as const;

const VOICE_BY_NPC_ID: Record<string, string> = {
  laochen: 'Charon',
  linwei: 'Kore',
  zero: 'Puck',
  emma: 'Fola',
  akai: 'Fenrir',
  xiaodou: 'Kore',
  suqing: 'Fola',
  yuejian: 'Kore',
  azhou: 'Puck',
};

function pickDefaultVoiceForNpc(npc: NpcState): string {
  if (VOICE_BY_NPC_ID[npc.id]) {
    // Respect user's manual gender change if they flipped a seed character's gender
    const seedVoice = VOICE_BY_NPC_ID[npc.id];
    const isSeedFemaleVoice = seedVoice === 'Kore' || seedVoice === 'Fola';
    if ((npc.gender === 'female') === isSeedFemaleVoice) {
      return seedVoice;
    }
  }
  const hint = `${npc.name}${npc.role}${npc.bio}`;
  let hash = 0;
  for (let i = 0; i < npc.id.length; i++) {
    hash = (hash * 31 + npc.id.charCodeAt(i)) >>> 0;
  }
  if (npc.gender === 'female') {
    if (/温柔|医|花|画|诗|安静|烘焙|茶/.test(hint)) return 'Fola';
    return hash % 2 === 0 ? 'Kore' : 'Fola';
  }
  if (/叔|大爷|铁匠|木匠|稳重|老板|大厨|保安|巡逻/.test(hint)) {
    return hash % 2 === 0 ? 'Charon' : 'Fenrir';
  }
  const malePool = ['Puck', 'Charon', 'Fenrir'];
  return malePool[hash % malePool.length];
}

function resampleTo16k(input: Float32Array, sourceRate: number): Float32Array {
  if (sourceRate === 16000) return input;
  const ratio = sourceRate / 16000;
  const outLength = Math.max(1, Math.floor(input.length / ratio));
  const out = new Float32Array(outLength);
  for (let i = 0; i < outLength; i++) {
    const pos = i * ratio;
    const idx = Math.floor(pos);
    const frac = pos - idx;
    const s0 = input[idx] ?? 0;
    const s1 = input[Math.min(idx + 1, input.length - 1)] ?? s0;
    out[i] = s0 + (s1 - s0) * frac;
  }
  return out;
}

function float32ToBase64Pcm16(floatData: Float32Array): string {
  const buffer = new ArrayBuffer(floatData.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < floatData.length; i++) {
    const clamped = Math.max(-1, Math.min(1, floatData[i]));
    view.setInt16(i * 2, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
  }
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64Pcm16ToFloat32(base64: string): Float32Array<ArrayBuffer> {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer);
  const sampleCount = Math.floor(bytes.byteLength / 2);
  const floats = new Float32Array(new ArrayBuffer(sampleCount * 4));
  for (let i = 0; i < sampleCount; i++) {
    floats[i] = view.getInt16(i * 2, true) / 32768;
  }
  return floats;
}

const SILENCE_16K_BASE64 = float32ToBase64Pcm16(new Float32Array(1600));

export const NpcVoiceCallPanel = forwardRef<NpcVoiceCallHandle, NpcVoiceCallPanelProps>(
  function NpcVoiceCallPanel({ npc, activeEvent, townTime, onVoiceTurnComplete, onLiveStateChange }, ref) {
    const [status, setStatus] = useState<'idle' | 'connecting' | 'live'>('idle');
    const [voiceName, setVoiceName] = useState<string>(() => pickDefaultVoiceForNpc(npc));
    const [micMuted, setMicMuted] = useState(false);
    const [npcSpeaking, setNpcSpeaking] = useState(false);
    const [noMicHint, setNoMicHint] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [liveUserText, setLiveUserText] = useState('');
    const [liveNpcText, setLiveNpcText] = useState('');

    // Authoritative refs to prevent stale closures & Chrome GC of live audio nodes
    const wsRef = useRef<WebSocket | null>(null);
    const activeRef = useRef(false);
    const micMutedRef = useRef(false);
    const streamRef = useRef<MediaStream | null>(null);
    const inputCtxRef = useRef<AudioContext | null>(null);
    const outputCtxRef = useRef<AudioContext | null>(null);
    const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
    const processorRef = useRef<ScriptProcessorNode | null>(null);
    const silentGainRef = useRef<GainNode | null>(null);
    const nextStartTimeRef = useRef(0);
    const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
    const liveUserRef = useRef('');
    const liveNpcRef = useRef('');
    const meterCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const micLevelRef = useRef(0);
    const detectedMicSignalRef = useRef(false);
    const activeNpcIdRef = useRef(npc.id);
    const onTurnCompleteRef = useRef(onVoiceTurnComplete);
    onTurnCompleteRef.current = onVoiceTurnComplete;
    const onLiveStateChangeRef = useRef(onLiveStateChange);
    onLiveStateChangeRef.current = onLiveStateChange;

    useEffect(() => {
      onLiveStateChangeRef.current?.(status === 'live');
    }, [status]);

    const stopOutputPlayback = useCallback(() => {
      for (const src of activeSourcesRef.current) {
        try {
          src.stop();
        } catch {
          // Ignore already stopped sources
        }
      }
      activeSourcesRef.current.clear();
      setNpcSpeaking(false);
      if (outputCtxRef.current) {
        nextStartTimeRef.current = outputCtxRef.current.currentTime;
      }
    }, []);

    const flushTranscriptTurn = useCallback(() => {
      const finUser = liveUserRef.current.trim();
      const finNpc = liveNpcRef.current.trim();
      if (finUser || finNpc) {
        onTurnCompleteRef.current(activeNpcIdRef.current, finUser, finNpc);
        liveUserRef.current = '';
        liveNpcRef.current = '';
        setLiveUserText('');
        setLiveNpcText('');
      }
    }, []);

    const stopCall = useCallback(() => {
      activeRef.current = false;
      setStatus('idle');
      setMicMuted(false);
      setNoMicHint(false);
      micMutedRef.current = false;
      micLevelRef.current = 0;
      detectedMicSignalRef.current = false;

      if (processorRef.current) {
        processorRef.current.onaudioprocess = null;
        try {
          processorRef.current.disconnect();
        } catch {
          // Ignore
        }
        processorRef.current = null;
      }

      if (sourceNodeRef.current) {
        try {
          sourceNodeRef.current.disconnect();
        } catch {
          // Ignore
        }
        sourceNodeRef.current = null;
      }

      if (silentGainRef.current) {
        try {
          silentGainRef.current.disconnect();
        } catch {
          // Ignore
        }
        silentGainRef.current = null;
      }

      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }

      if (inputCtxRef.current) {
        inputCtxRef.current.close().catch(() => {});
        inputCtxRef.current = null;
      }

      stopOutputPlayback();

      if (outputCtxRef.current) {
        outputCtxRef.current.close().catch(() => {});
        outputCtxRef.current = null;
      }

      if (wsRef.current) {
        try {
          if (wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ type: 'end' }));
          }
          wsRef.current.close();
        } catch {
          // Ignore
        }
        wsRef.current = null;
      }

      flushTranscriptTurn();
    }, [flushTranscriptTurn, stopOutputPlayback]);

    useImperativeHandle(
      ref,
      () => ({
        isLive: () => activeRef.current,
        sendTextToVoiceCall: (text: string) => {
          const trimmed = text.trim();
          if (!trimmed || !activeRef.current || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
            return false;
          }
          // Record typed line as current user turn caption and send to Live API
          liveUserRef.current = trimmed;
          setLiveUserText(trimmed);
          wsRef.current.send(JSON.stringify({ type: 'text', text: trimmed }));
          return true;
        },
      }),
      [],
    );

    // Hang up & reset default voice whenever selected NPC changes
    useEffect(() => {
      stopCall();
      activeNpcIdRef.current = npc.id;
      setVoiceName(pickDefaultVoiceForNpc(npc));
      setError(null);
    }, [npc.id, stopCall]); // eslint-disable-line react-hooks/exhaustive-deps

    // Sync default voice when user toggles gender while call is idle
    useEffect(() => {
      if (!activeRef.current) {
        setVoiceName(pickDefaultVoiceForNpc(npc));
      }
    }, [npc.gender]); // eslint-disable-line react-hooks/exhaustive-deps

    // Cleanup on unmount
    useEffect(() => {
      return () => {
        stopCall();
      };
    }, [stopCall]);

    // Check if mic has captured any real signal after 4.5s of live call
    useEffect(() => {
      if (status !== 'live') {
        setNoMicHint(false);
        return;
      }
      const timer = window.setTimeout(() => {
        if (activeRef.current && !micMutedRef.current && !detectedMicSignalRef.current) {
          setNoMicHint(true);
        }
      }, 4500);
      return () => window.clearTimeout(timer);
    }, [status]);

    // Subtle live audio level bar canvas while call is active
    useEffect(() => {
      if (status !== 'live') return;
      const canvas = meterCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      let rafId = 0;
      const draw = () => {
        const w = canvas.width;
        const h = canvas.height;
        ctx.clearRect(0, 0, w, h);

        const bars = 12;
        const gap = 3;
        const barW = (w - gap * (bars - 1)) / bars;
        const lvl = micMutedRef.current ? 0.04 : micLevelRef.current;
        const t = performance.now() * 0.008;

        for (let i = 0; i < bars; i++) {
          const wave = 0.5 + 0.5 * Math.sin(t + i * 0.7);
          const amp = npcSpeaking
            ? 0.25 + wave * 0.7
            : Math.min(1, lvl * (0.65 + wave * 0.65) + 0.08);
          const barH = Math.max(3, Math.round(amp * (h - 2)));
          const x = i * (barW + gap);
          const y = Math.floor((h - barH) / 2);
          ctx.fillStyle = npcSpeaking ? '#F59E0B' : micMutedRef.current ? '#475569' : '#22D3EE';
          ctx.fillRect(x, y, barW, barH);
        }

        rafId = requestAnimationFrame(draw);
      };
      rafId = requestAnimationFrame(draw);
      return () => cancelAnimationFrame(rafId);
    }, [status, npcSpeaking]);

    const play24kPcmChunk = useCallback((base64Audio: string) => {
      const outCtx = outputCtxRef.current;
      if (!outCtx) return;
      if (outCtx.state === 'suspended') {
        outCtx.resume().catch(() => {});
      }

      const pcm = base64Pcm16ToFloat32(base64Audio);
      if (pcm.length === 0) return;

      // Native Web Audio resamples 24kHz buffer cleanly to any hardware output rate
      const audioBuffer = outCtx.createBuffer(1, pcm.length, 24000);
      audioBuffer.copyToChannel(pcm, 0);

      const source = outCtx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(outCtx.destination);

      const now = outCtx.currentTime;
      if (nextStartTimeRef.current < now) {
        nextStartTimeRef.current = now + 0.025;
      }
      source.start(nextStartTimeRef.current);
      nextStartTimeRef.current += audioBuffer.duration;

      activeSourcesRef.current.add(source);
      setNpcSpeaking(true);
      source.onended = () => {
        activeSourcesRef.current.delete(source);
        if (activeSourcesRef.current.size === 0) {
          setNpcSpeaking(false);
        }
      };
    }, []);

    const startCall = async () => {
      setError(null);
      setNoMicHint(false);
      setStatus('connecting');
      detectedMicSignalRef.current = false;
      activeNpcIdRef.current = npc.id;

      // Create & unlock native-rate AudioContexts synchronously inside the user gesture
      let inputCtx: AudioContext;
      let outputCtx: AudioContext;
      try {
        inputCtx = new AudioContext();
        outputCtx = new AudioContext();
        inputCtx.resume().catch(() => {});
        outputCtx.resume().catch(() => {});
        inputCtxRef.current = inputCtx;
        outputCtxRef.current = outputCtx;
        nextStartTimeRef.current = outputCtx.currentTime;
      } catch {
        setError('当前浏览器不支持实时音频会话。');
        setStatus('idle');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            channelCount: 1,
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        streamRef.current = stream;

        // Ensure both contexts are actively running after the permission prompt resolves
        if (inputCtx.state === 'suspended') {
          await inputCtx.resume().catch(() => {});
        }
        if (outputCtx.state === 'suspended') {
          await outputCtx.resume().catch(() => {});
        }

        const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const ws = new WebSocket(`${wsProto}//${window.location.host}/ws/npc-voice`);
        wsRef.current = ws;

        ws.onopen = () => {
          const zone = ZONE_MAP[npc.currentZoneId];
          ws.send(
            JSON.stringify({
              type: 'init',
              voiceName,
              greet: true,
              npc: {
                id: npc.id,
                name: npc.name,
                gender: npc.gender,
                role: npc.role,
                personality: npc.personality,
                bio: npc.bio,
                speechStyle: npc.speechStyle,
                zoneName: zone?.name ?? '中心喷泉广场',
                activity: npc.currentActivity,
                moodLabel: npc.moodLabel,
                moodScore: npc.moodScore,
                townTime,
                relationships: npc.relationships
                  .slice(0, 6)
                  .map((r) => `${r.targetName}（${r.relation}，好感${r.affinity}）`),
                memories: npc.memories.slice(-5).map((m) => `${m.time} ${m.text}`),
                activeEventTitle: activeEvent?.title ?? '',
                activeEventDescription: activeEvent?.description ?? '',
              },
            }),
          );
        };

        ws.onmessage = (event) => {
          try {
            const msg = JSON.parse(event.data);
            if (msg.error) {
              setError(msg.error);
              stopCall();
              return;
            }
            if (msg.ready) {
              activeRef.current = true;
              setStatus('live');
              if (inputCtx.state === 'suspended') {
                inputCtx.resume().catch(() => {});
              }
              if (outputCtx.state === 'suspended') {
                outputCtx.resume().catch(() => {});
              }

              // Retain every node in refs so Chromium never GCs the capture pipeline
              const source = inputCtx.createMediaStreamSource(stream);
              const processor = inputCtx.createScriptProcessor(2048, 1, 1);
              const silentGain = inputCtx.createGain();
              silentGain.gain.value = 0;

              sourceNodeRef.current = source;
              processorRef.current = processor;
              silentGainRef.current = silentGain;

              processor.onaudioprocess = (audioEvent) => {
                if (!activeRef.current || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
                  return;
                }
                if (micMutedRef.current) {
                  micLevelRef.current = 0;
                  return;
                }
                const rawChannel = audioEvent.inputBuffer.getChannelData(0);
                let sum = 0;
                for (let i = 0; i < rawChannel.length; i += 4) {
                  sum += rawChannel[i] * rawChannel[i];
                }
                const rms = Math.sqrt(sum / (rawChannel.length / 4));
                micLevelRef.current = Math.min(1, rms * 5.2);

                if (rms > 0.0025 && !detectedMicSignalRef.current) {
                  detectedMicSignalRef.current = true;
                  setNoMicHint(false);
                }

                const pcm16k = resampleTo16k(rawChannel, inputCtx.sampleRate);
                const base64 = float32ToBase64Pcm16(pcm16k);
                wsRef.current.send(JSON.stringify({ audio: base64 }));
              };

              source.connect(processor);
              processor.connect(silentGain);
              silentGain.connect(inputCtx.destination);
            }

            if (typeof msg.inputTranscript === 'string') {
              liveUserRef.current += msg.inputTranscript;
              setLiveUserText(liveUserRef.current);
            }
            if (typeof msg.outputTranscript === 'string') {
              liveNpcRef.current += msg.outputTranscript;
              setLiveNpcText(liveNpcRef.current);
            }
            if (typeof msg.audio === 'string') {
              play24kPcmChunk(msg.audio);
            }
            if (msg.interrupted) {
              stopOutputPlayback();
            }
            if (msg.turnComplete) {
              flushTranscriptTurn();
            }
          } catch {
            // Ignore malformed message
          }
        };

        ws.onerror = () => {
          setError('语音通道连接失败，请确认网络与服务在线后重试。');
          stopCall();
        };

        ws.onclose = () => {
          if (activeRef.current) {
            stopCall();
          } else {
            setStatus('idle');
          }
        };
      } catch (err) {
        const msg =
          err instanceof Error && err.name === 'NotAllowedError'
            ? '未获得麦克风权限，请在浏览器地址栏允许访问麦克风。'
            : err instanceof Error
              ? `无法启动麦克风：${err.message}`
              : '启动语音对话失败。';
        setError(msg);
        stopCall();
      }
    };

    const toggleMicMute = () => {
      const next = !micMuted;
      setMicMuted(next);
      micMutedRef.current = next;
      // When muting after speaking, send a short silence tail so server VAD finalizes the turn promptly
      if (next && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        for (let i = 0; i < 5; i++) {
          wsRef.current.send(JSON.stringify({ audio: SILENCE_16K_BASE64 }));
        }
      }
    };

    return (
      <div className="px-4 py-2.5 border-b border-slate-800/80 bg-[#0D1525] space-y-2">
        <div className="flex items-center justify-between gap-2">
          {status === 'live' ? (
            <>
              <div className="flex items-center gap-2 min-w-0">
                <canvas
                  ref={meterCanvasRef}
                  width={68}
                  height={18}
                  className="w-[68px] h-[18px] shrink-0 block"
                  aria-hidden="true"
                />
                <span className="text-xs font-medium text-cyan-300 truncate">
                  {npcSpeaking ? `${npc.name} 正在说话…` : micMuted ? '麦克风已静音' : '通话中 · 请开口'}
                </span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={toggleMicMute}
                  className={`p-1.5 rounded-md transition-colors ${
                    micMuted
                      ? 'bg-amber-500/20 text-amber-300'
                      : 'text-slate-300 hover:text-slate-100 hover:bg-slate-800'
                  }`}
                  aria-label={micMuted ? '取消麦克风静音' : '静音麦克风'}
                  title={micMuted ? '取消静音' : '静音麦克风'}
                >
                  {micMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={stopCall}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 rounded-md transition-colors whitespace-nowrap"
                >
                  <PhoneOff className="w-3.5 h-3.5" />
                  挂断
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-1.5 min-w-0 flex-1">
                <Volume2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <select
                  value={voiceName}
                  disabled={status === 'connecting'}
                  onChange={(e) => setVoiceName(e.target.value)}
                  aria-label="选择角色声线"
                  className="min-w-0 flex-1 max-w-[160px] bg-[#090F1B] text-xs text-slate-200 px-2 py-1 rounded-md border border-slate-700/75 focus:outline-none focus:border-cyan-500 disabled:opacity-60"
                >
                  {VOICE_OPTIONS.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={startCall}
                disabled={status === 'connecting'}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 disabled:bg-slate-700 disabled:text-slate-400 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                <PhoneCall className="w-3.5 h-3.5" />
                {status === 'connecting' ? '接通中…' : '语音对话'}
              </button>
            </>
          )}
        </div>

        {/* Live Streaming Captions while Speaking */}
        {status === 'live' && (liveUserText || liveNpcText) && (
          <div className="px-2.5 py-2 bg-[#090E1A] border border-cyan-500/30 rounded-lg space-y-1 text-xs">
            {liveUserText && (
              <div className="text-slate-400 leading-relaxed">
                <span className="text-slate-500 mr-1.5">你</span>
                {liveUserText}
              </div>
            )}
            {liveNpcText && (
              <div className="text-cyan-200 leading-relaxed">
                <span className="text-cyan-400 mr-1.5">{npc.name}</span>
                {liveNpcText}
              </div>
            )}
          </div>
        )}

        {/* Gentle mic-level hint if browser mic appears silent */}
        {status === 'live' && noMicHint && !micMuted && (
          <div className="px-2.5 py-1.5 bg-amber-950/40 border border-amber-500/35 rounded-md text-[11px] text-amber-200 leading-relaxed">
            暂未检测到麦克风声音：请确认系统输入设备未静音，或直接在下方输入框发文字让 {npc.name} 语音回复。
          </div>
        )}

        {error && (
          <div className="px-2.5 py-1.5 bg-rose-950/50 border border-rose-500/40 rounded-md text-xs text-rose-200">
            {error}
          </div>
        )}
      </div>
    );
  },
);
