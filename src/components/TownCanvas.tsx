import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Map as MapIcon, Minimize2, X } from 'lucide-react';
import type {
  ActiveEvent,
  NpcState,
  StreetProp,
  StreetPropKind,
  WeatherEffect,
  ZoneId,
} from '../types';
import {
  CENTER_ST_X,
  CLIFF_BOTTOM_Y,
  CLIFF_TOP_Y,
  EAST_ST_X,
  getRiverCenterY,
  HARBOR_AVE_Y,
  HARBOR_WATER_Y,
  HIGHLAND_AVE_Y,
  NORTH_AVE_Y,
  RIVER_HALF_WIDTH,
  SOUTH_AVE_Y,
  TOWN_ZONES,
  WEST_ST_X,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  ZONE_MAP,
} from '../simulation/townData';
import {
  createBaseTerrainCanvas,
  drawElevatedOverpasses,
  drawPixelNpc,
  drawStreetProp,
  drawTownLandmarks,
} from '../canvas/pixelWorldRenderer';
import { TownWeatherVfx } from '../canvas/weatherVfx';
import { PROP_MAP } from '../simulation/sandboxOps';

export interface TownCanvasHandle {
  focusPoint: (x: number, y: number, zoom?: number) => void;
  focusZone: (zoneId: ZoneId) => void;
  resetCamera: () => void;
  zoomBy: (factor: number) => void;
}

interface TownCanvasProps {
  npcsRef: React.MutableRefObject<NpcState[]>;
  propsRef: React.MutableRefObject<StreetProp[]>;
  selectedNpcId: string | null;
  totalMinutesRef: React.MutableRefObject<number>;
  activeEventRef: React.MutableRefObject<ActiveEvent | null>;
  ambientWeather?: WeatherEffect;
  placingPropKind?: StreetPropKind | null;
  onDropPropAt?: (x: number, y: number) => void;
  onCancelPlacement?: () => void;
  onSelectNpc: (npcId: string | null) => void;
  onHoverNpc?: (npc: NpcState | null) => void;
}

interface HarborBoat {
  x: number;
  yOffset: number;
  vx: number;
  kind: 'river' | 'sea';
  sailColor: string;
}

interface SongBird {
  x: number;
  y: number;
  vx: number;
  vy: number;
  wingPhase: number;
  color: string;
}

interface AmbientMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  color: string;
  size: number;
}

interface ConfettiPuff {
  x: number;
  y: number;
  vy: number;
  vx: number;
  color: string;
  size: number;
}

const MINIMAP_W = 210;
const MINIMAP_H = 147;

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

const ROAD_YS = [HIGHLAND_AVE_Y, NORTH_AVE_Y, SOUTH_AVE_Y, HARBOR_AVE_Y];

export const TownCanvas = forwardRef<TownCanvasHandle, TownCanvasProps>(
  function TownCanvas(
    {
      npcsRef,
      propsRef,
      selectedNpcId,
      totalMinutesRef,
      activeEventRef,
      ambientWeather = 'normal',
      placingPropKind = null,
      onDropPropAt,
      onCancelPlacement,
      onSelectNpc,
      onHoverNpc,
    },
    ref,
  ) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const miniMapRef = useRef<HTMLCanvasElement | null>(null);
    const [miniMapOpen, setMiniMapOpen] = useState(true);
    const miniMapOpenRef = useRef(miniMapOpen);
    miniMapOpenRef.current = miniMapOpen;

    const selectedIdRef = useRef<string | null>(selectedNpcId);
    selectedIdRef.current = selectedNpcId;

    const ambientWeatherRef = useRef<WeatherEffect>(ambientWeather);
    ambientWeatherRef.current = ambientWeather;

    // Start focused on Midtown Quantum Plaza at comfortable exploring zoom
    const cameraRef = useRef({
      x: WORLD_WIDTH / 2,
      y: 960,
      zoom: 0.84,
      targetX: WORLD_WIDTH / 2,
      targetY: 960,
      targetZoom: 0.84,
      followSelected: false,
    });

    const dragRef = useRef({
      dragging: false,
      moved: false,
      startX: 0,
      startY: 0,
      camStartX: 0,
      camStartY: 0,
    });

    const miniMapDragRef = useRef(false);
    const hoverNpcIdRef = useRef<string | null>(null);

    // Gentle wooden creek rowboats & coastal sailboats
    const boatsRef = useRef<HarborBoat[]>([
      { x: 420, yOffset: -8, vx: 22, kind: 'river', sailColor: '#FFF8E7' },
      { x: 1860, yOffset: 10, vx: -18, kind: 'river', sailColor: '#FDE68A' },
      { x: 640, yOffset: HARBOR_WATER_Y + 46, vx: 26, kind: 'sea', sailColor: '#FFF8E7' },
      { x: 2180, yOffset: HARBOR_WATER_Y + 62, vx: -22, kind: 'sea', sailColor: '#FCA5A5' },
    ]);

    // Gliding village songbirds & coastal seagulls
    const birdsRef = useRef<SongBird[]>([
      { x: 320, y: 260, vx: 42, vy: 5, wingPhase: 0.2, color: '#FFFBEB' },
      { x: 1180, y: 840, vx: 36, vy: -4, wingPhase: 1.5, color: '#FDE68A' },
      { x: 2040, y: 620, vx: -40, vy: 6, wingPhase: 2.8, color: '#FFFBEB' },
      { x: 860, y: 1620, vx: 48, vy: -3, wingPhase: 4.1, color: '#F8FAFC' },
      { x: 2340, y: 1740, vx: -44, vy: -5, wingPhase: 5.2, color: '#F8FAFC' },
    ]);

    // Fluttering daytime butterflies & glowing nighttime fireflies
    const motesRef = useRef<AmbientMote[]>(
      Array.from({ length: 64 }, (_, i) => ({
        x: Math.random() * WORLD_WIDTH,
        y: Math.random() * HARBOR_WATER_Y,
        vx: (Math.random() - 0.5) * 18,
        vy: (Math.random() - 0.5) * 12,
        phase: Math.random() * Math.PI * 2,
        color: i % 4 === 0 ? '#FEF08A' : i % 4 === 1 ? '#F9A8D4' : i % 4 === 2 ? '#93C5FD' : '#FDBA74',
        size: i % 3 === 0 ? 3 : 2.2,
      })),
    );

    const confettiRef = useRef<ConfettiPuff[]>(
      Array.from({ length: 120 }, (_, i) => ({
        x: Math.random() * WORLD_WIDTH,
        y: Math.random() * WORLD_HEIGHT,
        vy: -24 - Math.random() * 30,
        vx: (Math.random() - 0.5) * 22,
        color: ['#F59E0B', '#06B6D4', '#F43F5E', '#34D399', '#A78BFA'][i % 5],
        size: 3 + (i % 3),
      })),
    );

    useImperativeHandle(ref, () => ({
      focusPoint(x: number, y: number, zoom?: number) {
        cameraRef.current.targetX = x;
        cameraRef.current.targetY = y;
        if (zoom !== undefined) {
          cameraRef.current.targetZoom = Math.max(0.4, Math.min(2.2, zoom));
        }
        cameraRef.current.followSelected = false;
      },
      focusZone(zoneId: ZoneId) {
        const z = ZONE_MAP[zoneId];
        if (!z) return;
        cameraRef.current.targetX = z.rect.x + z.rect.w / 2;
        cameraRef.current.targetY = z.rect.y + z.rect.h / 2 + 20;
        cameraRef.current.targetZoom = 1.08;
        cameraRef.current.followSelected = false;
      },
      resetCamera() {
        const canvas = canvasRef.current;
        const fitZoom = canvas
          ? Math.min(canvas.clientWidth / WORLD_WIDTH, canvas.clientHeight / WORLD_HEIGHT) * 0.96
          : 0.52;
        cameraRef.current.targetX = WORLD_WIDTH / 2;
        cameraRef.current.targetY = WORLD_HEIGHT / 2;
        cameraRef.current.targetZoom = Math.max(0.4, Math.min(0.86, fitZoom));
        cameraRef.current.followSelected = false;
      },
      zoomBy(factor: number) {
        cameraRef.current.targetZoom = Math.max(
          0.4,
          Math.min(2.25, cameraRef.current.targetZoom * factor),
        );
      },
    }));

    // Track selected resident smoothly
    useEffect(() => {
      if (!selectedNpcId) {
        cameraRef.current.followSelected = false;
        return;
      }
      const npc = npcsRef.current.find((n) => n.id === selectedNpcId);
      if (npc) {
        cameraRef.current.targetX = npc.x + 80;
        cameraRef.current.targetY = npc.y;
        cameraRef.current.targetZoom = Math.max(cameraRef.current.targetZoom, 1.24);
        cameraRef.current.followSelected = true;
      }
    }, [selectedNpcId, npcsRef]);

    const screenToWorld = (clientX: number, clientY: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return { x: 0, y: 0 };
      const rect = canvas.getBoundingClientRect();
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      const cam = cameraRef.current;
      return {
        x: (sx - rect.width / 2) / cam.zoom + cam.x,
        y: (sy - rect.height / 2) / cam.zoom + cam.y,
      };
    };

    const pickNpcAt = (worldX: number, worldY: number): NpcState | null => {
      const list = npcsRef.current;
      let closest: NpcState | null = null;
      let bestDist = 32;
      for (const npc of list) {
        const d = Math.hypot(npc.x - worldX, npc.y - 14 - worldY);
        if (d < bestDist) {
          bestDist = d;
          closest = npc;
        }
      }
      return closest;
    };

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Pre-bake 2800x1960 multi-elevation terrain once for 60fps performance
      const terrainCanvas = createBaseTerrainCanvas();
      const weatherVfx = new TownWeatherVfx();

      // Comfortable initial exploring zoom centered over Midtown Plaza
      const startZoom = 0.84;
      cameraRef.current.x = WORLD_WIDTH / 2;
      cameraRef.current.y = 960;
      cameraRef.current.targetX = WORLD_WIDTH / 2;
      cameraRef.current.targetY = 960;
      cameraRef.current.zoom = startZoom;
      cameraRef.current.targetZoom = startZoom;

      let animId = 0;
      let lastTime = performance.now();
      let miniMapAcc = 0;

      const resize = () => {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = canvas.clientWidth;
        const h = canvas.clientHeight;
        if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
          canvas.width = Math.floor(w * dpr);
          canvas.height = Math.floor(h * dpr);
        }
      };

      const renderMiniMap = (viewW: number, viewH: number) => {
        const mm = miniMapRef.current;
        if (!mm || !miniMapOpenRef.current) return;
        const mctx = mm.getContext('2d');
        if (!mctx) return;

        const sx = MINIMAP_W / WORLD_WIDTH;
        const sy = MINIMAP_H / WORLD_HEIGHT;

        mctx.clearRect(0, 0, MINIMAP_W, MINIMAP_H);
        // Lush Stardew meadow & harbor bands
        mctx.fillStyle = '#6FB949';
        mctx.fillRect(0, 0, MINIMAP_W, CLIFF_TOP_Y * sy);
        mctx.fillStyle = '#9D6234';
        mctx.fillRect(0, CLIFF_TOP_Y * sy, MINIMAP_W, (CLIFF_BOTTOM_Y - CLIFF_TOP_Y) * sy);
        mctx.fillStyle = '#62AB41';
        mctx.fillRect(0, CLIFF_BOTTOM_Y * sy, MINIMAP_W, (HARBOR_WATER_Y - CLIFF_BOTTOM_Y) * sy);
        mctx.fillStyle = '#1E73AD';
        mctx.fillRect(0, HARBOR_WATER_Y * sy, MINIMAP_W, (WORLD_HEIGHT - HARBOR_WATER_Y) * sy);

        // Winding turquoise creek ribbon
        mctx.fillStyle = '#2B8DC7';
        mctx.beginPath();
        for (let wx = 0; wx <= WORLD_WIDTH; wx += 80) {
          const ry = (getRiverCenterY(wx) - RIVER_HALF_WIDTH) * sy;
          if (wx === 0) mctx.moveTo(wx * sx, ry);
          else mctx.lineTo(wx * sx, ry);
        }
        for (let wx = WORLD_WIDTH; wx >= 0; wx -= 80) {
          const ry = (getRiverCenterY(wx) + RIVER_HALF_WIDTH) * sy;
          mctx.lineTo(wx * sx, ry);
        }
        mctx.closePath();
        mctx.fill();

        // Warm sandy village paths
        mctx.fillStyle = '#DFBA7E';
        for (const ry of ROAD_YS) {
          mctx.fillRect(0, ry * sy - 1.2, MINIMAP_W, 2.4);
        }
        for (const rx of [WEST_ST_X, CENTER_ST_X, EAST_ST_X]) {
          mctx.fillRect(rx * sx - 1.2, 0, 2.4, HARBOR_WATER_Y * sy);
        }

        // All 12 village districts
        for (const z of TOWN_ZONES) {
          mctx.fillStyle = z.isOutdoor ? 'rgba(229, 218, 198, 0.78)' : 'rgba(184, 74, 57, 0.72)';
          mctx.fillRect(z.rect.x * sx, z.rect.y * sy, z.rect.w * sx, z.rect.h * sy);
          mctx.strokeStyle = '#5C3419';
          mctx.lineWidth = 0.8;
          mctx.strokeRect(z.rect.x * sx, z.rect.y * sy, z.rect.w * sx, z.rect.h * sy);
        }

        // Live villager pins
        for (const npc of npcsRef.current) {
          const isSel = npc.id === selectedIdRef.current;
          mctx.fillStyle = isSel ? '#FACC15' : '#FFF8E7';
          mctx.beginPath();
          mctx.arc(npc.x * sx, npc.y * sy, isSel ? 3.2 : 2.1, 0, Math.PI * 2);
          mctx.fill();
          mctx.strokeStyle = '#3B2010';
          mctx.lineWidth = 0.7;
          mctx.stroke();
        }

        // Dropped Street Prop pins on mini-map
        for (const prop of propsRef.current) {
          mctx.fillStyle = '#FB923C';
          mctx.fillRect(prop.x * sx - 2, prop.y * sy - 2, 4, 4);
        }

        // Current Camera Viewport Frame
        const cam = cameraRef.current;
        const halfWorldW = viewW / (2 * cam.zoom);
        const halfWorldH = viewH / (2 * cam.zoom);
        const vx = (cam.x - halfWorldW) * sx;
        const vy = (cam.y - halfWorldH) * sy;
        const vw = halfWorldW * 2 * sx;
        const vh = halfWorldH * 2 * sy;

        mctx.strokeStyle = '#FFFBEB';
        mctx.lineWidth = 1.4;
        mctx.strokeRect(vx, vy, vw, vh);
        mctx.fillStyle = 'rgba(255, 251, 235, 0.12)';
        mctx.fillRect(vx, vy, vw, vh);
      };

      const renderFrame = (now: number) => {
        resize();
        const dt = Math.min(0.05, (now - lastTime) / 1000);
        lastTime = now;

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const viewW = canvas.clientWidth;
        const viewH = canvas.clientHeight;

        const cam = cameraRef.current;
        if (cam.followSelected && selectedIdRef.current) {
          const tracked = npcsRef.current.find((n) => n.id === selectedIdRef.current);
          if (tracked) {
            cam.targetX = tracked.x + 80 / cam.zoom;
            cam.targetY = tracked.y;
          }
        }

        const lerp = 1 - Math.exp(-dt * 8);
        cam.x += (cam.targetX - cam.x) * lerp;
        cam.y += (cam.targetY - cam.y) * lerp;
        cam.zoom += (cam.targetZoom - cam.zoom) * lerp;

        cam.x = Math.max(120, Math.min(WORLD_WIDTH - 120, cam.x));
        cam.y = Math.max(100, Math.min(WORLD_HEIGHT - 100, cam.y));

        const weather: WeatherEffect =
          activeEventRef.current?.weatherEffect ?? ambientWeatherRef.current;
        const isBlackout = weather === 'blackout';
        const minsOfDay = totalMinutesRef.current % 1440;
        const hour = minsOfDay / 60;
        const isNight = hour >= 19.5 || hour < 5.5;
        const pulse = Math.sin(now * 0.004) * 0.5 + 0.5;
        const fastPulse = Math.sin(now * 0.012) * 0.5 + 0.5;

        const { jitterX, jitterY } = weatherVfx.update(dt, weather);

        ctx.save();
        ctx.scale(dpr, dpr);
        ctx.imageSmoothingEnabled = false;

        // Lush forest canopy / sea border surround
        ctx.fillStyle = isNight ? '#13241B' : '#3E7A2D';
        ctx.fillRect(0, 0, viewW, viewH);

        // Camera transform
        ctx.translate(viewW / 2 + jitterX, viewH / 2 + jitterY);
        ctx.scale(cam.zoom, cam.zoom);
        ctx.translate(-cam.x, -cam.y);

        // 1. Pre-baked Stardew Valley 16-bit village terrain
        ctx.drawImage(terrainCanvas, 0, 0);

        // 2. Dynamic ground-level raindrop & puddle ripples
        weatherVfx.drawWorldGroundLayer(ctx, dt, weather, isBlackout);

        // 3. All 12 hand-pixelled Stardew cottages, creek, waterfall, wooden bridges, trees & lamps
        drawTownLandmarks(ctx, TOWN_ZONES, activeEventRef.current, now, isBlackout, isNight);

        // 4. Gently Drifting Wooden River Rowboats & Harbor Sailboats
        for (const boat of boatsRef.current) {
          boat.x += boat.vx * dt;
          if (boat.vx > 0 && boat.x > WORLD_WIDTH + 60) boat.x = -60;
          if (boat.vx < 0 && boat.x < -60) boat.x = WORLD_WIDTH + 60;

          const by =
            boat.kind === 'river'
              ? getRiverCenterY(boat.x) + boat.yOffset
              : boat.yOffset;
          const bob = Math.sin(now * 0.003 + boat.x * 0.03) * 1.8;
          const dir = boat.vx >= 0 ? 1 : -1;

          ctx.save();
          ctx.translate(Math.round(boat.x), Math.round(by + bob));
          // Water wake ripple
          ctx.fillStyle = 'rgba(224, 247, 255, 0.55)';
          ctx.fillRect(-dir * 24, 4, 14, 2);
          ctx.fillRect(-dir * 32, 7, 10, 2);
          // Wooden hull
          ctx.fillStyle = '#2B1810';
          ctx.fillRect(-18, -5, 36, 13);
          ctx.fillStyle = '#9A5B2F';
          ctx.fillRect(-16, -3, 32, 9);
          ctx.fillStyle = '#C48A55';
          ctx.fillRect(-12, -2, 24, 5);
          // Mast & billowing pixel sail for coastal sailboats
          if (boat.kind === 'sea') {
            ctx.fillStyle = '#5C3419';
            ctx.fillRect(-1, -26, 3, 24);
            ctx.fillStyle = boat.sailColor;
            ctx.beginPath();
            ctx.moveTo(2, -24);
            ctx.lineTo(18 * dir, -10);
            ctx.lineTo(2, -6);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#2B1810';
            ctx.lineWidth = 1.4;
            ctx.stroke();
          }
          ctx.restore();
        }

        // 5. Depth-sorted Collectible Props & 4-Directional Stardew Villagers
        for (const prop of propsRef.current) {
          drawStreetProp(ctx, prop, now, pulse, isNight);
        }

        const sortedNpcs = [...npcsRef.current].sort((a, b) => a.y - b.y);
        for (const npc of sortedNpcs) {
          const isSelected = npc.id === selectedIdRef.current;
          const isHovered = npc.id === hoverNpcIdRef.current;
          drawPixelNpc(ctx, npc, isSelected, isHovered, now, pulse, isNight);
        }

        // 6. FOREGROUND DEPTH-OCCLUSION LAYER: Festive Village Bunting Garlands
        drawElevatedOverpasses(ctx, now, isBlackout, isNight);

        // 7. Cozy Stardew Parchment Speech Bubbles
        for (const npc of sortedNpcs) {
          if (!npc.bubble) continue;
          const remaining = npc.bubble.expiresAt - now;
          if (remaining <= 0) continue;
          const alpha = remaining < 650 ? remaining / 650 : 1;

          const text = npc.bubble.text;
          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
          ctx.font = '600 12px "Noto Sans SC", "PingFang SC", sans-serif';
          const textW = Math.min(220, ctx.measureText(text).width);
          const boxW = textW + 22;
          const boxH = 28;
          const bx = Math.round(npc.x - boxW / 2);
          const by = Math.round(npc.y - 78);

          const accentBorder =
            npc.bubble.tone === 'event'
              ? '#D97706'
              : npc.bubble.tone === 'chat'
                ? '#0D9488'
                : '#8C5327';

          // Warm drop shadow
          ctx.fillStyle = 'rgba(43, 24, 16, 0.34)';
          drawRoundedRect(ctx, bx + 2, by + 3, boxW, boxH, 6);
          ctx.fill();

          // Warm Stardew parchment background
          ctx.fillStyle = '#FFF8E7';
          drawRoundedRect(ctx, bx, by, boxW, boxH, 6);
          ctx.fill();

          ctx.strokeStyle = accentBorder;
          ctx.lineWidth = 2;
          drawRoundedRect(ctx, bx, by, boxW, boxH, 6);
          ctx.stroke();

          // Speech pointer tail
          ctx.fillStyle = '#FFF8E7';
          ctx.beginPath();
          ctx.moveTo(npc.x - 5, by + boxH - 1);
          ctx.lineTo(npc.x + 5, by + boxH - 1);
          ctx.lineTo(npc.x, by + boxH + 6);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = accentBorder;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(npc.x - 5, by + boxH);
          ctx.lineTo(npc.x, by + boxH + 6);
          ctx.lineTo(npc.x + 5, by + boxH);
          ctx.stroke();

          ctx.fillStyle = '#3B2010';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(text, npc.x, by + boxH / 2 + 0.5, 204);
          ctx.restore();
        }

        // 8. Gliding Village Songbirds & Coastal Seagulls
        for (const bird of birdsRef.current) {
          bird.x += bird.vx * dt;
          bird.y += bird.vy * dt;
          bird.wingPhase += dt * 9;
          if (bird.x > WORLD_WIDTH + 80) bird.x = -80;
          if (bird.x < -80) bird.x = WORLD_WIDTH + 80;
          if (bird.y < 60 || bird.y > WORLD_HEIGHT - 80) bird.vy *= -1;

          const flap = Math.sin(bird.wingPhase) * 4;
          // Soft shadow on grass below
          ctx.fillStyle = 'rgba(30, 52, 18, 0.22)';
          ctx.beginPath();
          ctx.ellipse(bird.x, bird.y + 42, 6, 3, 0, 0, Math.PI * 2);
          ctx.fill();
          // Crisp pixel bird silhouette
          ctx.strokeStyle = '#2B1810';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(bird.x - 7, bird.y - flap);
          ctx.lineTo(bird.x, bird.y + 2);
          ctx.lineTo(bird.x + 7, bird.y - flap);
          ctx.stroke();
          ctx.strokeStyle = bird.color;
          ctx.lineWidth = 1.8;
          ctx.stroke();
        }

        // 9. Fluttering Daytime Butterflies & Warm Nighttime Fireflies!
        if (!isBlackout) {
          ctx.save();
          if (isNight) ctx.globalCompositeOperation = 'lighter';
          for (const m of motesRef.current) {
            m.x += m.vx * dt + Math.sin(now * 0.002 + m.phase) * 14 * dt;
            m.y += m.vy * dt + Math.cos(now * 0.0024 + m.phase) * 10 * dt;
            if (m.y < 20) m.y = HARBOR_WATER_Y - 30;
            if (m.y > HARBOR_WATER_Y - 20) m.y = 30;
            if (m.x < 20) m.x = WORLD_WIDTH - 30;
            if (m.x > WORLD_WIDTH - 20) m.x = 30;

            if (isNight) {
              // Warm twinkling fireflies
              const twinkle = 0.25 + (Math.sin(now * 0.005 + m.phase) * 0.5 + 0.5) * 0.75;
              ctx.globalAlpha = twinkle;
              ctx.fillStyle = '#FEF08A';
              ctx.fillRect(Math.round(m.x), Math.round(m.y), 3, 3);
            } else {
              // Fluttering 2-wing pixel butterflies
              const wingOpen = Math.sin(now * 0.018 + m.phase) > 0 ? 3 : 1;
              ctx.globalAlpha = 0.9;
              ctx.fillStyle = m.color;
              ctx.fillRect(Math.round(m.x - wingOpen), Math.round(m.y), wingOpen, 3);
              ctx.fillRect(Math.round(m.x + 1), Math.round(m.y), wingOpen, 3);
            }
          }
          ctx.restore();
        }

        // 10. World-space Dynamic Weather Particle Layers (Rain, Glitch, Fog)
        weatherVfx.drawWorldAtmosphereLayer(ctx, dt, now, weather, isBlackout);

        if (weather === 'celebration') {
          for (const c of confettiRef.current) {
            c.y += c.vy * dt;
            c.x += Math.sin(now * 0.002 + c.size) * 16 * dt + c.vx * dt;
            if (c.y < -20) {
              c.y = WORLD_HEIGHT + 10;
              c.x = Math.random() * WORLD_WIDTH;
            }
            ctx.fillStyle = c.color;
            ctx.fillRect(c.x, c.y, c.size * 2, c.size * 2);
          }
        }

        if (weather === 'neon_surge') {
          const g = ctx.createLinearGradient(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
          g.addColorStop(0, `rgba(250, 204, 21, ${0.07 + pulse * 0.07})`);
          g.addColorStop(0.5, `rgba(56, 189, 248, ${0.05 + (1 - pulse) * 0.07})`);
          g.addColorStop(1, `rgba(244, 114, 182, ${0.07 + pulse * 0.07})`);
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
        }

        ctx.restore();

        // 11. Stardew Valley Sunlit-to-Golden-Hour-to-Cozy-Night Grading & Foreground Weather VFX
        ctx.save();
        ctx.scale(dpr, dpr);
        let overlayColor = 'rgba(255, 250, 224, 0.03)';
        if (hour >= 7 && hour < 16.5) {
          // Bright sunny Pelican Town afternoon
          overlayColor = 'rgba(255, 250, 224, 0.03)';
        } else if (hour >= 16.5 && hour < 19.5) {
          // Warm Stardew golden-hour peach sunset
          overlayColor = 'rgba(245, 130, 52, 0.14)';
        } else if (hour >= 19.5 || hour < 5.5) {
          // Cozy starlit lantern night
          overlayColor = 'rgba(15, 23, 56, 0.34)';
        } else {
          // Soft rosy morning dawn
          overlayColor = 'rgba(253, 186, 116, 0.09)';
        }
        ctx.fillStyle = overlayColor;
        ctx.fillRect(0, 0, viewW, viewH);

        const vignette = ctx.createRadialGradient(
          viewW / 2,
          viewH / 2,
          Math.min(viewW, viewH) * 0.42,
          viewW / 2,
          viewH / 2,
          Math.max(viewW, viewH) * 0.78,
        );
        vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
        vignette.addColorStop(1, isNight ? 'rgba(10, 14, 32, 0.32)' : 'rgba(28, 38, 16, 0.16)');
        ctx.fillStyle = vignette;
        ctx.fillRect(0, 0, viewW, viewH);

        // Foreground parallax weather particles
        weatherVfx.drawScreenOverlayLayer(ctx, dt, now, viewW, viewH);

        if (isBlackout) {
          ctx.fillStyle = `rgba(10, 14, 30, ${0.42 + fastPulse * 0.08})`;
          ctx.fillRect(0, 0, viewW, viewH);
          ctx.strokeStyle = `rgba(244, 63, 94, ${0.22 + fastPulse * 0.35})`;
          ctx.lineWidth = 4;
          ctx.strokeRect(2, 2, viewW - 4, viewH - 4);
        }
        ctx.restore();

        // Update interactive mini-map at ~20fps
        miniMapAcc += dt;
        if (miniMapAcc >= 0.05) {
          miniMapAcc = 0;
          renderMiniMap(viewW, viewH);
        }

        animId = requestAnimationFrame(renderFrame);
      };

      animId = requestAnimationFrame(renderFrame);
      return () => cancelAnimationFrame(animId);
    }, [npcsRef, propsRef, totalMinutesRef, activeEventRef]);

    const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
      dragRef.current = {
        dragging: true,
        moved: false,
        startX: e.clientX,
        startY: e.clientY,
        camStartX: cameraRef.current.targetX,
        camStartY: cameraRef.current.targetY,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (dragRef.current.dragging) {
        const dx = e.clientX - dragRef.current.startX;
        const dy = e.clientY - dragRef.current.startY;
        if (Math.hypot(dx, dy) > 5) {
          dragRef.current.moved = true;
          cameraRef.current.followSelected = false;
        }
        if (dragRef.current.moved) {
          cameraRef.current.targetX = dragRef.current.camStartX - dx / cameraRef.current.zoom;
          cameraRef.current.targetY = dragRef.current.camStartY - dy / cameraRef.current.zoom;
        }
        return;
      }

      const world = screenToWorld(e.clientX, e.clientY);
      const hit = pickNpcAt(world.x, world.y);
      const newHoverId = hit?.id ?? null;
      if (newHoverId !== hoverNpcIdRef.current) {
        hoverNpcIdRef.current = newHoverId;
        onHoverNpc?.(hit);
      }
    };

    const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
      const wasMoved = dragRef.current.moved;
      dragRef.current.dragging = false;
      e.currentTarget.releasePointerCapture(e.pointerId);

      if (!wasMoved) {
        const world = screenToWorld(e.clientX, e.clientY);
        if (placingPropKind && onDropPropAt) {
          const clampedX = Math.max(80, Math.min(WORLD_WIDTH - 80, world.x));
          const clampedY = Math.max(100, Math.min(HARBOR_WATER_Y - 30, world.y));
          onDropPropAt(clampedX, clampedY);
          return;
        }
        const hit = pickNpcAt(world.x, world.y);
        if (hit) {
          onSelectNpc(hit.id);
        }
      }
    };

    const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      cameraRef.current.targetZoom = Math.max(
        0.4,
        Math.min(2.25, cameraRef.current.targetZoom * factor),
      );
    };

    const jumpCameraFromMiniMap = (e: React.PointerEvent<HTMLCanvasElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const rx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const ry = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
      cameraRef.current.targetX = rx * WORLD_WIDTH;
      cameraRef.current.targetY = ry * WORLD_HEIGHT;
      cameraRef.current.followSelected = false;
    };

    return (
      <div className="relative w-full h-full">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onWheel={handleWheel}
          onContextMenu={(e) => {
            if (placingPropKind && onCancelPlacement) {
              e.preventDefault();
              onCancelPlacement();
            }
          }}
          className={`w-full h-full block select-none touch-none ${
            placingPropKind ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'
          }`}
          aria-label="小镇沙盘模拟器像素田园互动地图"
        />

        {/* Active Click-to-Drop Prop Banner */}
        {placingPropKind && (
          <div className="fixed top-14 left-1/2 -translate-x-1/2 z-30 flex items-center gap-3 px-4 py-2 bg-[#121C30]/95 backdrop-blur-md border border-amber-400/60 rounded-xl shadow-2xl text-xs text-slate-100">
            <span>
              点击地图任意街区投放「
              <strong className="text-amber-300">{PROP_MAP[placingPropKind].label}</strong>
              」· 附近居民会自动赶来拾取
            </span>
            <button
              type="button"
              onClick={onCancelPlacement}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-md transition-colors whitespace-nowrap"
            >
              <X className="w-3 h-3" />
              取消
            </button>
          </div>
        )}

        {/* Interactive Town Mini-Map Radar (shifts cleanly left when NPC drawer is open) */}
        <div
          className={`fixed bottom-3 z-20 transition-all duration-200 hidden sm:block ${
            selectedNpcId ? 'right-[412px]' : 'right-3'
          }`}
        >
          {miniMapOpen ? (
            <div className="bg-[#0B111E]/92 backdrop-blur-md border border-slate-700/70 rounded-xl p-2 shadow-2xl">
              <div className="flex items-center justify-between gap-2 pb-1.5 px-0.5 text-[11px] text-slate-400">
                <span>高台 · 中城 · 河港小地图</span>
                <button
                  type="button"
                  onClick={() => setMiniMapOpen(false)}
                  className="p-0.5 text-slate-400 hover:text-slate-100 rounded transition-colors"
                  aria-label="收起小地图"
                  title="收起小地图"
                >
                  <Minimize2 className="w-3 h-3" />
                </button>
              </div>
              <canvas
                ref={miniMapRef}
                width={MINIMAP_W}
                height={MINIMAP_H}
                onPointerDown={(e) => {
                  miniMapDragRef.current = true;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  jumpCameraFromMiniMap(e);
                }}
                onPointerMove={(e) => {
                  if (miniMapDragRef.current) jumpCameraFromMiniMap(e);
                }}
                onPointerUp={(e) => {
                  miniMapDragRef.current = false;
                  e.currentTarget.releasePointerCapture(e.pointerId);
                }}
                className="block rounded-lg border border-slate-800 cursor-crosshair"
                aria-label="点击或拖拽快速定位全镇视野"
              />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setMiniMapOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 bg-[#121A2A]/92 hover:bg-slate-800 backdrop-blur-md border border-slate-700/70 rounded-xl shadow-xl transition-colors whitespace-nowrap"
            >
              <MapIcon className="w-3.5 h-3.5 text-cyan-300" />
              小地图
            </button>
          )}
        </div>
      </div>
    );
  },
);
