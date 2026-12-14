import { useEffect, useRef, useState } from 'react';
import {
  ChevronUp,
  Disc3,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { SYNTH_TRACKS, synthwavePlayer } from '../utils/synthwavePlayer';

const VOL_STORAGE_KEY = 'village_bgm_vol_v1';
const TRACK_STORAGE_KEY = 'village_bgm_track_v1';

const TRACK_ACCENT_BORDERS = [
  'border-l-emerald-400',
  'border-l-amber-400',
  'border-l-pink-400',
  'border-l-sky-400',
] as const;

const TRACK_ACCENT_TEXT = [
  'text-emerald-300',
  'text-amber-300',
  'text-pink-300',
  'text-sky-300',
] as const;

export function SynthwavePlayer() {
  const [playing, setPlaying] = useState(false);
  const [trackIndex, setTrackIndex] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem(TRACK_STORAGE_KEY));
      if (!Number.isNaN(saved) && saved >= 0 && saved < SYNTH_TRACKS.length) return saved;
    } catch {
      // ignore storage errors
    }
    return 0;
  });
  const [volume, setVolume] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem(VOL_STORAGE_KEY));
      if (!Number.isNaN(saved) && saved >= 0 && saved <= 1) return saved;
    } catch {
      // ignore storage errors
    }
    return 0.45;
  });
  const [muted, setMuted] = useState(false);
  const [deckOpen, setDeckOpen] = useState(false);

  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const eqCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const track = SYNTH_TRACKS[trackIndex] ?? SYNTH_TRACKS[0];

  useEffect(() => {
    synthwavePlayer.setVolume(volume);
    synthwavePlayer.selectTrack(trackIndex, false);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    return () => {
      synthwavePlayer.pause();
    };
  }, []);

  useEffect(() => {
    if (!deckOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setDeckOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDeckOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [deckOpen]);

  useEffect(() => {
    if (!deckOpen) return;
    const canvas = eqCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const freqData = new Uint8Array(new ArrayBuffer(32));
    let rafId = 0;

    const draw = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const active = synthwavePlayer.getFrequencyData(freqData);
      const bars = 16;
      const gap = 3;
      const barW = (w - gap * (bars - 1)) / bars;

      for (let i = 0; i < bars; i++) {
        const raw = active ? freqData[i] / 255 : 0.06;
        const barH = Math.max(3, Math.round(raw * (h - 4)));
        const x = i * (barW + gap);
        const y = h - barH;

        ctx.fillStyle = active ? track.accent : 'rgba(100, 116, 139, 0.35)';
        ctx.fillRect(x, y, barW, barH);
        if (active && barH > 6) {
          ctx.fillStyle = '#F8FAFC';
          ctx.fillRect(x, y, barW, 2);
        }
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [deckOpen, track.accent]);

  const handleTogglePlay = () => {
    const next = synthwavePlayer.toggle();
    setPlaying(next);
  };

  const handlePickTrack = (nextIdx: number) => {
    const wrapped = ((nextIdx % SYNTH_TRACKS.length) + SYNTH_TRACKS.length) % SYNTH_TRACKS.length;
    setTrackIndex(wrapped);
    try {
      localStorage.setItem(TRACK_STORAGE_KEY, String(wrapped));
    } catch {
      // ignore
    }
    synthwavePlayer.selectTrack(wrapped, true);
    setPlaying(true);
  };

  const handleVolumeChange = (nextVol: number) => {
    setVolume(nextVol);
    setMuted(nextVol === 0);
    synthwavePlayer.setVolume(nextVol);
    try {
      localStorage.setItem(VOL_STORAGE_KEY, String(nextVol));
    } catch {
      // ignore
    }
  };

  const handleToggleMute = () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    synthwavePlayer.setMuted(nextMuted);
  };

  const volumePct = muted ? 0 : Math.round(volume * 100);

  return (
    <div ref={wrapperRef} className="relative flex items-center gap-1 pr-2 border-r border-slate-800">
      <button
        type="button"
        onClick={handleTogglePlay}
        className={`p-1.5 rounded-md transition-colors shrink-0 ${
          playing
            ? 'bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30'
            : 'text-slate-300 hover:text-emerald-300 hover:bg-slate-800'
        }`}
        aria-label={playing ? '暂停小镇背景音乐' : '播放小镇背景音乐'}
        title={playing ? `暂停：${track.title}` : `播放小镇音乐盒：${track.title}`}
      >
        {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
      </button>

      <button
        type="button"
        onClick={() => setDeckOpen((v) => !v)}
        className={`inline-flex items-center gap-1.5 px-2 py-1 text-xs rounded-md transition-colors whitespace-nowrap ${
          deckOpen
            ? 'bg-slate-800 text-emerald-300'
            : 'text-slate-300 hover:text-slate-100 hover:bg-slate-800/80'
        }`}
        aria-label="展开小镇音乐盒与音量控制"
        title="展开小镇音乐盒与音量面板"
      >
        <Disc3
          className={`w-3.5 h-3.5 shrink-0 ${playing ? 'text-emerald-300 animate-[spin_4s_linear_infinite]' : 'text-slate-400'}`}
        />
        <span className="hidden lg:inline max-w-[74px] truncate font-medium">{track.title}</span>
        <ChevronUp
          className={`w-3 h-3 text-slate-500 transition-transform ${deckOpen ? 'rotate-180' : ''}`}
        />
      </button>

      <div className="hidden xl:flex items-center gap-1.5 pl-1">
        <button
          type="button"
          onClick={handleToggleMute}
          className="p-1 text-slate-400 hover:text-slate-100 transition-colors"
          aria-label={muted ? '取消音乐静音' : '音乐静音'}
          title={muted ? '取消音乐静音' : '音乐静音'}
        >
          {muted || volume === 0 ? (
            <VolumeX className="w-3.5 h-3.5 text-slate-500" />
          ) : (
            <Volume2 className="w-3.5 h-3.5 text-emerald-300" />
          )}
        </button>
        <input
          type="range"
          min={0}
          max={1}
          step={0.02}
          value={muted ? 0 : volume}
          onChange={(e) => handleVolumeChange(Number(e.target.value))}
          className="w-16 h-1 accent-emerald-400 bg-slate-700 rounded-lg cursor-pointer"
          aria-label="背景音乐音量"
        />
      </div>

      {deckOpen && (
        <div
          className="absolute bottom-12 left-0 w-[308px] bg-[#0F1729]/96 backdrop-blur-md border border-slate-700/80 rounded-xl shadow-2xl p-3.5 space-y-3 z-40"
          role="region"
          aria-label="小镇音乐盒播放器"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[10px] font-mono tracking-widest text-slate-400 uppercase">
                VILLAGE RADIO · 小镇音乐盒
              </div>
              <div className="text-sm font-semibold text-slate-100 truncate mt-0.5">
                {track.title}
                <span className="ml-1.5 text-[11px] font-normal text-slate-400">
                  {track.vibe}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 truncate">{track.subtitle}</div>
            </div>
            <span
              className={`text-[11px] font-mono tabular-nums px-1.5 py-0.5 rounded bg-slate-800/90 text-slate-300 shrink-0 border-l-2 ${TRACK_ACCENT_BORDERS[trackIndex % TRACK_ACCENT_BORDERS.length]}`}
            >
              {track.bpm} BPM
            </span>
          </div>

          {/* Real-time Web Audio Spectrum Visualizer */}
          <div className="bg-[#080D18] border border-slate-800 rounded-lg px-2.5 py-2">
            <canvas
              ref={eqCanvasRef}
              width={260}
              height={36}
              className="w-full h-9 block"
              aria-hidden="true"
            />
          </div>

          {/* Transport + Volume Row */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => handlePickTrack(trackIndex - 1)}
                className="p-1.5 text-slate-300 hover:text-slate-100 hover:bg-slate-800 rounded-md transition-colors"
                aria-label="上一首"
                title="上一首"
              >
                <SkipBack className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleTogglePlay}
                className="px-3 py-1.5 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-md transition-colors inline-flex items-center gap-1 whitespace-nowrap"
              >
                {playing ? (
                  <>
                    <Pause className="w-3.5 h-3.5" />
                    暂停
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    播放
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => handlePickTrack(trackIndex + 1)}
                className="p-1.5 text-slate-300 hover:text-slate-100 hover:bg-slate-800 rounded-md transition-colors"
                aria-label="下一首"
                title="下一首"
              >
                <SkipForward className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Volume Control */}
            <div className="flex items-center gap-1.5 flex-1 justify-end min-w-0">
              <button
                type="button"
                onClick={handleToggleMute}
                className="p-1 text-slate-400 hover:text-slate-100 transition-colors shrink-0"
                aria-label={muted ? '取消静音' : '静音'}
              >
                {muted || volume === 0 ? (
                  <VolumeX className="w-3.5 h-3.5 text-rose-400" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-emerald-300" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={muted ? 0 : volume}
                onChange={(e) => handleVolumeChange(Number(e.target.value))}
                className="w-20 h-1.5 accent-emerald-400 bg-slate-700 rounded-lg cursor-pointer"
                aria-label="小镇背景音乐音量"
              />
              <span className="text-[11px] font-mono tabular-nums text-slate-400 w-7 text-right shrink-0">
                {volumePct}%
              </span>
            </div>
          </div>

          {/* 4-Track Selector List */}
          <div className="pt-2 border-t border-slate-800/90 space-y-1">
            {SYNTH_TRACKS.map((t, idx) => {
              const active = idx === trackIndex;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handlePickTrack(idx)}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-left text-xs transition-colors ${
                    active
                      ? 'bg-slate-800/90 text-slate-50 font-medium'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/45'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className={`text-[10px] font-mono tabular-nums shrink-0 ${
                        active
                          ? TRACK_ACCENT_TEXT[idx % TRACK_ACCENT_TEXT.length]
                          : 'text-slate-600'
                      }`}
                    >
                      0{idx + 1}
                    </span>
                    <span className="truncate">{t.title}</span>
                    <span className="text-[11px] text-slate-500 truncate">{t.vibe}</span>
                  </span>
                  <span className="text-[10px] font-mono text-slate-500 tabular-nums shrink-0">
                    {t.bpm}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
