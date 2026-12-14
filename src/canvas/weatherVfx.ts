import type { WeatherEffect } from '../types';
import {
  CLIFF_BOTTOM_Y,
  getRiverCenterY,
  HARBOR_AVE_Y,
  HARBOR_WATER_Y,
  HIGHLAND_AVE_Y,
  NORTH_AVE_Y,
  SOUTH_AVE_Y,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from '../simulation/townData';

interface RainDrop {
  x: number;
  y: number;
  len: number;
  speed: number;
  width: number;
  tint: 'sky' | 'mist' | 'silver';
  alpha: number;
}

interface ForegroundRainStreak {
  rx: number;
  ry: number;
  len: number;
  speed: number;
  tint: 'sky' | 'silver';
  alpha: number;
}

interface RainRipple {
  x: number;
  y: number;
  age: number;
  maxAge: number;
  maxRadius: number;
  bright: boolean;
}

interface SplashSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  maxAge: number;
  color: string;
}

interface RainMistWisp {
  x: number;
  y: number;
  vy: number;
  vx: number;
  radius: number;
  age: number;
  maxAge: number;
  phase: number;
}

interface BlossomPetal {
  x: number;
  y: number;
  size: number;
  vx: number;
  vy: number;
  rot: number;
  rotSpeed: number;
  phase: number;
  color: string;
  alpha: number;
  kind: 'petal' | 'seed';
}

interface WindSwirl {
  x: number;
  y: number;
  age: number;
  maxAge: number;
  maxR: number;
  color: string;
}

interface FogCloud {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  phase: number;
  layer: 0 | 1;
  tint: 'ivory' | 'mist' | 'sky';
}

interface MistPollen {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
  color: string;
  baseAlpha: number;
}

interface ForegroundFogRibbon {
  rx: number;
  ry: number;
  radiusX: number;
  radiusY: number;
  speedX: number;
  alpha: number;
  phase: number;
}

interface LensDroplet {
  rx: number;
  ry: number;
  r: number;
  age: number;
  maxAge: number;
  slideSpeed: number;
}

const ROAD_YS = [HIGHLAND_AVE_Y, NORTH_AVE_Y, SOUTH_AVE_Y, HARBOR_AVE_Y];

function createSoftFogSprite(innerRgba: string, midRgba: string): HTMLCanvasElement {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  if (!g) return c;
  const half = size / 2;
  const grad = g.createRadialGradient(half, half, 4, half, half, half);
  grad.addColorStop(0, innerRgba);
  grad.addColorStop(0.45, midRgba);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

function makeRainRipple(bright: boolean): RainRipple {
  const onRiver = Math.random() < 0.3;
  const x = 60 + Math.random() * (WORLD_WIDTH - 120);
  const y = onRiver
    ? getRiverCenterY(x) + (Math.random() - 0.5) * 86
    : ROAD_YS[Math.floor(Math.random() * ROAD_YS.length)] + (Math.random() - 0.5) * 56;
  return {
    x,
    y,
    age: Math.random() * 0.7,
    maxAge: 0.55 + Math.random() * 0.55,
    maxRadius: bright ? 10 + Math.random() * 12 : 7 + Math.random() * 8,
    bright,
  };
}

function makeRainMist(): RainMistWisp {
  const x = 80 + Math.random() * (WORLD_WIDTH - 160);
  const baseY =
    Math.random() < 0.5
      ? getRiverCenterY(x) + (Math.random() - 0.5) * 90
      : ROAD_YS[Math.floor(Math.random() * ROAD_YS.length)] + (Math.random() - 0.5) * 80;
  return {
    x,
    y: baseY,
    vx: -8 - Math.random() * 12,
    vy: -10 - Math.random() * 14,
    radius: 26 + Math.random() * 42,
    age: Math.random() * 3,
    maxAge: 2.8 + Math.random() * 2.4,
    phase: Math.random() * Math.PI * 2,
  };
}

function makeBlossomPetal(): BlossomPetal {
  const isSeed = Math.random() < 0.3;
  const petalColors = ['#F9A8D4', '#FBCFE8', '#FDE68A', '#FED7AA', '#FFFBEB'];
  return {
    x: Math.random() * WORLD_WIDTH,
    y: Math.random() * WORLD_HEIGHT,
    size: isSeed ? 3 + Math.random() * 2 : 4 + Math.random() * 3.5,
    vx: 36 + Math.random() * 46,
    vy: 16 + Math.random() * 28,
    rot: Math.random() * Math.PI * 2,
    rotSpeed: (Math.random() - 0.5) * 3.5,
    phase: Math.random() * Math.PI * 2,
    color: isSeed ? '#FFFBEB' : petalColors[Math.floor(Math.random() * petalColors.length)],
    alpha: 0.65 + Math.random() * 0.32,
    kind: isSeed ? 'seed' : 'petal',
  };
}

export class TownWeatherVfx {
  private rainWeight = 0;
  private petalWeight = 0;
  private fogWeight = 0;

  private lightningCooldown = 7;
  private lightningFlash = 0;

  private readonly fogSpriteIvory: HTMLCanvasElement;
  private readonly fogSpriteMist: HTMLCanvasElement;
  private readonly fogSpriteSky: HTMLCanvasElement;
  private readonly rainMistSprite: HTMLCanvasElement;

  private readonly rainDrops: RainDrop[];
  private readonly fgRainStreaks: ForegroundRainStreak[];
  private readonly ripples: RainRipple[];
  private readonly splashes: SplashSpark[];
  private readonly rainMist: RainMistWisp[];
  private readonly lensDroplets: LensDroplet[];

  private readonly petals: BlossomPetal[];
  private readonly windSwirls: WindSwirl[];

  private readonly fogClouds: FogCloud[];
  private readonly mistPollen: MistPollen[];
  private readonly fgFogRibbons: ForegroundFogRibbon[];

  constructor() {
    this.fogSpriteIvory = createSoftFogSprite('rgba(255, 250, 235, 0.32)', 'rgba(241, 245, 249, 0.12)');
    this.fogSpriteMist = createSoftFogSprite('rgba(226, 238, 248, 0.28)', 'rgba(203, 213, 225, 0.10)');
    this.fogSpriteSky = createSoftFogSprite('rgba(186, 230, 253, 0.24)', 'rgba(148, 163, 184, 0.08)');
    this.rainMistSprite = createSoftFogSprite('rgba(224, 242, 254, 0.20)', 'rgba(186, 230, 253, 0.07)');

    this.rainDrops = Array.from({ length: 380 }, (_, i) => ({
      x: Math.random() * WORLD_WIDTH,
      y: Math.random() * WORLD_HEIGHT,
      len: 12 + Math.random() * 18,
      speed: 440 + Math.random() * 280,
      width: i % 5 === 0 ? 1.6 : 1.1,
      tint: i % 3 === 0 ? 'silver' : i % 3 === 1 ? 'sky' : 'mist',
      alpha: 0.32 + Math.random() * 0.38,
    }));

    this.fgRainStreaks = Array.from({ length: 64 }, (_, i) => ({
      rx: Math.random(),
      ry: Math.random(),
      len: 24 + Math.random() * 38,
      speed: 1.05 + Math.random() * 0.75,
      tint: i % 3 === 0 ? 'silver' : 'sky',
      alpha: 0.15 + Math.random() * 0.2,
    }));

    this.ripples = Array.from({ length: 76 }, (_, i) => makeRainRipple(i % 2 === 0));

    this.splashes = Array.from({ length: 64 }, () => ({
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      age: 99,
      maxAge: 0.3,
      color: '#E0F2FE',
    }));

    this.rainMist = Array.from({ length: 38 }, makeRainMist);

    this.lensDroplets = Array.from({ length: 20 }, () => ({
      rx: Math.random(),
      ry: Math.random(),
      r: 2 + Math.random() * 3.4,
      age: Math.random() * 4,
      maxAge: 3.5 + Math.random() * 4.5,
      slideSpeed: 0.014 + Math.random() * 0.026,
    }));

    this.petals = Array.from({ length: 185 }, makeBlossomPetal);

    this.windSwirls = Array.from({ length: 8 }, (_, i) => ({
      x: 160 + Math.random() * (WORLD_WIDTH - 320),
      y: 160 + Math.random() * (WORLD_HEIGHT - 320),
      age: i * 0.4,
      maxAge: 1.8 + Math.random() * 1.2,
      maxR: 60 + Math.random() * 100,
      color: i % 2 === 0 ? '#FDE68A' : '#FBCFE8',
    }));

    this.fogClouds = Array.from({ length: 52 }, (_, i) => {
      const riverBand = i < 22;
      const x = Math.random() * WORLD_WIDTH;
      const y = riverBand
        ? getRiverCenterY(x) + (Math.random() - 0.5) * 260
        : i < 36
          ? HARBOR_WATER_Y - 120 + (Math.random() - 0.5) * 320
          : Math.random() * WORLD_HEIGHT;
      const layer: 0 | 1 = i % 3 === 0 ? 1 : 0;
      return {
        x,
        y,
        vx: (layer === 1 ? 22 : 12) + Math.random() * 16,
        vy: (Math.random() - 0.5) * 4,
        radius: (layer === 1 ? 240 : 175) + Math.random() * 160,
        alpha: layer === 1 ? 0.4 + Math.random() * 0.22 : 0.34 + Math.random() * 0.2,
        phase: Math.random() * Math.PI * 2,
        layer,
        tint: i % 3 === 0 ? 'ivory' : i % 3 === 1 ? 'mist' : 'sky',
      };
    });

    this.mistPollen = Array.from({ length: 140 }, (_, i) => ({
      x: Math.random() * WORLD_WIDTH,
      y: Math.random() * WORLD_HEIGHT,
      vx: 8 + Math.random() * 14,
      vy: (Math.random() - 0.5) * 9,
      size: i % 4 === 0 ? 3 : 2,
      phase: Math.random() * Math.PI * 2,
      color: i % 3 === 0 ? '#FEF08A' : i % 3 === 1 ? '#FFFBEB' : '#BAE6FD',
      baseAlpha: 0.3 + Math.random() * 0.45,
    }));

    this.fgFogRibbons = Array.from({ length: 10 }, (_, i) => ({
      rx: Math.random(),
      ry: i < 5 ? 0.74 + Math.random() * 0.3 : -0.06 + Math.random() * 0.26,
      radiusX: 0.26 + Math.random() * 0.22,
      radiusY: 0.14 + Math.random() * 0.14,
      speedX: (0.015 + Math.random() * 0.02) * (i % 2 === 0 ? 1 : -0.75),
      alpha: 0.22 + Math.random() * 0.18,
      phase: Math.random() * Math.PI * 2,
    }));
  }

  public update(dt: number, weather: WeatherEffect): { jitterX: number; jitterY: number } {
    const fade = 1 - Math.exp(-dt * 2.8);
    this.rainWeight += ((weather === 'rain' ? 1 : 0) - this.rainWeight) * fade;
    this.petalWeight += ((weather === 'glitch' ? 1 : 0) - this.petalWeight) * fade;
    this.fogWeight += ((weather === 'fog' ? 1 : 0) - this.fogWeight) * fade;

    if (this.rainWeight > 0.35) {
      this.lightningCooldown -= dt;
      if (this.lightningCooldown <= 0) {
        this.lightningFlash = 0.55 + Math.random() * 0.25;
        this.lightningCooldown = 10 + Math.random() * 12;
      }
    }
    if (this.lightningFlash > 0) {
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.2);
    }

    return { jitterX: 0, jitterY: 0 };
  }

  public drawWorldGroundLayer(
    ctx: CanvasRenderingContext2D,
    dt: number,
    _weather: WeatherEffect,
    isBlackout: boolean,
  ) {
    const rainPower = this.rainWeight;
    if (rainPower < 0.02) return;

    const activeCount = Math.round(rainPower * this.ripples.length);

    ctx.save();
    for (let i = 0; i < activeCount; i++) {
      const rp = this.ripples[i];
      rp.age += dt * (0.75 + rainPower * 1.1);
      if (rp.age >= rp.maxAge) {
        const next = makeRainRipple(Math.random() < 0.55);
        rp.x = next.x;
        rp.y = next.y;
        rp.age = 0;
        rp.maxAge = next.maxAge;
        rp.maxRadius = next.maxRadius;
        rp.bright = next.bright;

        if (rainPower > 0.25) {
          this.spawnSplashPair(rp.x, rp.y);
        }
      }

      const t = rp.age / rp.maxAge;
      const radius = 2 + t * rp.maxRadius;
      const fadeAlpha = (1 - t) * 0.42 * rainPower;

      ctx.lineWidth = rp.bright ? 1.4 : 1;
      ctx.strokeStyle = isBlackout
        ? `rgba(186, 212, 238, ${fadeAlpha * 0.5})`
        : `rgba(224, 242, 254, ${fadeAlpha})`;
      ctx.beginPath();
      ctx.ellipse(rp.x, rp.y, radius, radius * 0.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (rainPower > 0.08 && !isBlackout) {
      for (const sp of this.splashes) {
        if (sp.age >= sp.maxAge) continue;
        sp.age += dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vy += 190 * dt;
        const life = 1 - sp.age / sp.maxAge;
        if (life <= 0) continue;
        ctx.globalAlpha = life * rainPower * 0.75;
        ctx.fillStyle = sp.color;
        ctx.fillRect(Math.round(sp.x), Math.round(sp.y), 2, 2);
      }
    }
    ctx.restore();
  }

  private spawnSplashPair(x: number, y: number) {
    let spawned = 0;
    for (let i = 0; i < this.splashes.length && spawned < 2; i++) {
      const sp = this.splashes[i];
      if (sp.age < sp.maxAge) continue;
      const dir = spawned === 0 ? -1 : 1;
      sp.x = x;
      sp.y = y;
      sp.vx = dir * (12 + Math.random() * 20);
      sp.vy = -30 - Math.random() * 22;
      sp.age = 0;
      sp.maxAge = 0.2 + Math.random() * 0.16;
      sp.color = '#E0F2FE';
      spawned += 1;
    }
  }

  public drawWorldAtmosphereLayer(
    ctx: CanvasRenderingContext2D,
    dt: number,
    now: number,
    _weather: WeatherEffect,
    isBlackout: boolean,
  ) {
    // 1. GENTLE VILLAGE RAIN (细雨绵绵)
    if (this.rainWeight > 0.02) {
      const rw = this.rainWeight;
      const windShear = 0.18 + Math.sin(now * 0.0008) * 0.05 * rw;
      const activeDrops = Math.round(rw * this.rainDrops.length);

      if (rw > 0.08 && !isBlackout) {
        ctx.save();
        for (const st of this.rainMist) {
          st.age += dt;
          st.x += (st.vx + Math.sin(now * 0.001 + st.phase) * 8) * dt;
          st.y += st.vy * dt;
          if (st.age >= st.maxAge) {
            Object.assign(st, makeRainMist());
            st.age = 0;
          }
          const t = st.age / st.maxAge;
          const env = Math.sin(t * Math.PI);
          const r = st.radius * (0.7 + t * 0.65);
          ctx.globalAlpha = env * rw * 0.28;
          ctx.drawImage(this.rainMistSprite, st.x - r, st.y - r, r * 2, r * 2);
        }
        ctx.restore();
      }

      ctx.save();
      const speedMul = 0.72 + rw * 0.65;
      const tints: Record<RainDrop['tint'], RainDrop[]> = { sky: [], mist: [], silver: [] };

      for (let i = 0; i < activeDrops; i++) {
        const drop = this.rainDrops[i];
        drop.y += drop.speed * dt * speedMul;
        drop.x -= drop.speed * windShear * dt * speedMul;
        if (drop.y > WORLD_HEIGHT + 24) {
          drop.y = -24;
          drop.x = Math.random() * (WORLD_WIDTH + 220);
        }
        if (drop.x < -40) drop.x = WORLD_WIDTH + 40;
        tints[drop.tint].push(drop);
      }

      const drawBatch = (batch: RainDrop[], stroke: string, width: number) => {
        if (batch.length === 0) return;
        ctx.strokeStyle = stroke;
        ctx.lineWidth = width;
        ctx.beginPath();
        for (const d of batch) {
          const len = d.len * (0.75 + rw * 0.45);
          ctx.moveTo(d.x, d.y);
          ctx.lineTo(d.x - len * windShear, d.y + len);
        }
        ctx.stroke();
      };

      drawBatch(tints.sky, `rgba(186, 230, 253, ${0.18 + rw * 0.36})`, 1.25);
      drawBatch(tints.silver, `rgba(241, 245, 249, ${0.14 + rw * 0.34})`, 1.45);
      drawBatch(tints.mist, `rgba(147, 197, 253, ${0.14 + rw * 0.28})`, 1.05);
      ctx.restore();
    }

    // 2. BLOSSOM PETAL BREEZE (飞花旋风 — sakura petals & golden dandelion wisps)
    if (this.petalWeight > 0.02) {
      const pw = this.petalWeight;
      ctx.save();

      for (const swirl of this.windSwirls) {
        swirl.age += dt;
        if (swirl.age >= swirl.maxAge) {
          swirl.x = 140 + Math.random() * (WORLD_WIDTH - 280);
          swirl.y = 140 + Math.random() * (WORLD_HEIGHT - 280);
          swirl.age = 0;
          swirl.maxAge = 1.8 + Math.random() * 1.2;
          swirl.maxR = 55 + Math.random() * 100;
        }
        const t = swirl.age / swirl.maxAge;
        const r = 10 + t * swirl.maxR;
        ctx.globalAlpha = Math.sin(t * Math.PI) * pw * 0.35;
        ctx.strokeStyle = swirl.color;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(swirl.x, swirl.y, r, t * 4, t * 4 + Math.PI * 1.15);
        ctx.stroke();
      }

      for (const p of this.petals) {
        const gust = Math.sin(now * 0.002 + p.phase) * 26;
        p.x += (p.vx + gust) * dt;
        p.y += (p.vy + Math.cos(now * 0.0025 + p.phase) * 14) * dt;
        p.rot += p.rotSpeed * dt;
        if (p.x > WORLD_WIDTH + 30) p.x = -20;
        if (p.y > WORLD_HEIGHT + 30) {
          p.y = -20;
          p.x = Math.random() * WORLD_WIDTH;
        }

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = p.alpha * pw;
        ctx.fillStyle = p.color;
        if (p.kind === 'seed') {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.55, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      ctx.restore();
    }

    // 3. VALLEY MORNING FOG (溪谷晨雾)
    if (this.fogWeight > 0.02) {
      const fw = this.fogWeight;

      ctx.save();
      for (const cl of this.fogClouds) {
        cl.x += cl.vx * dt;
        cl.y += (cl.vy + Math.sin(now * 0.0005 + cl.phase) * 5) * dt;
        if (cl.x - cl.radius > WORLD_WIDTH + 120) {
          cl.x = -cl.radius - 60;
        }
        if (cl.y < CLIFF_BOTTOM_Y - 380) cl.y = CLIFF_BOTTOM_Y - 380;
        if (cl.y > WORLD_HEIGHT + 120) cl.y = -120;

        const breathe = 0.86 + Math.sin(now * 0.0009 + cl.phase) * 0.14;
        const sprite =
          cl.tint === 'ivory'
            ? this.fogSpriteIvory
            : cl.tint === 'mist'
              ? this.fogSpriteMist
              : this.fogSpriteSky;
        ctx.globalAlpha = cl.alpha * fw * breathe * (isBlackout ? 0.5 : 1);
        const rx = cl.radius * 1.45;
        const ry = cl.radius * 0.82;
        ctx.drawImage(sprite, cl.x - rx, cl.y - ry, rx * 2, ry * 2);
      }
      ctx.restore();

      if (!isBlackout) {
        ctx.save();
        for (const sp of this.mistPollen) {
          const curlX = Math.cos(now * 0.0008 + sp.y * 0.006 + sp.phase) * 12;
          const curlY = Math.sin(now * 0.0009 + sp.x * 0.005 + sp.phase) * 9;
          sp.x += (sp.vx + curlX) * dt;
          sp.y += (sp.vy + curlY) * dt;
          if (sp.x > WORLD_WIDTH + 20) sp.x = -20;
          if (sp.x < -20) sp.x = WORLD_WIDTH + 20;
          if (sp.y > WORLD_HEIGHT + 20) sp.y = -20;
          if (sp.y < -20) sp.y = WORLD_HEIGHT + 20;

          const shimmer = 0.35 + (Math.sin(now * 0.003 + sp.phase) * 0.5 + 0.5) * 0.65;
          ctx.globalAlpha = sp.baseAlpha * fw * shimmer;
          ctx.fillStyle = sp.color;
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }
  }

  public drawScreenOverlayLayer(
    ctx: CanvasRenderingContext2D,
    dt: number,
    now: number,
    viewW: number,
    viewH: number,
  ) {
    // 1. GENTLE RAIN OVERLAY
    if (this.rainWeight > 0.02) {
      const rw = this.rainWeight;
      ctx.save();
      ctx.fillStyle = `rgba(30, 58, 86, ${0.12 * rw})`;
      ctx.fillRect(0, 0, viewW, viewH);

      const windX = -0.22 - Math.sin(now * 0.001) * 0.05;
      ctx.lineCap = 'round';
      for (const fg of this.fgRainStreaks) {
        fg.ry += fg.speed * dt;
        fg.rx += windX * fg.speed * dt * (viewH / Math.max(1, viewW));
        if (fg.ry > 1.08) {
          fg.ry = -0.08;
          fg.rx = Math.random() * 1.2;
        }
        if (fg.rx < -0.1) fg.rx = 1.1;

        const sx = fg.rx * viewW;
        const sy = fg.ry * viewH;
        ctx.strokeStyle =
          fg.tint === 'silver'
            ? `rgba(241, 245, 249, ${fg.alpha * rw})`
            : `rgba(186, 230, 253, ${fg.alpha * rw})`;
        ctx.lineWidth = fg.tint === 'silver' ? 1.5 : 1.15;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + fg.len * windX, sy + fg.len);
        ctx.stroke();
      }

      for (const dr of this.lensDroplets) {
        dr.age += dt;
        dr.ry += dr.slideSpeed * dt * (0.4 + rw);
        if (dr.age >= dr.maxAge || dr.ry > 1.05) {
          dr.rx = Math.random();
          dr.ry = Math.random() * 0.65;
          dr.r = 2 + Math.random() * 3.2;
          dr.age = 0;
          dr.maxAge = 3 + Math.random() * 4;
        }
        const env = Math.sin((dr.age / dr.maxAge) * Math.PI);
        const sx = dr.rx * viewW;
        const sy = dr.ry * viewH;
        ctx.fillStyle = `rgba(224, 242, 254, ${env * rw * 0.24})`;
        ctx.beginPath();
        ctx.arc(sx, sy, dr.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(255, 255, 255, ${env * rw * 0.42})`;
        ctx.beginPath();
        ctx.arc(sx - dr.r * 0.3, sy - dr.r * 0.3, dr.r * 0.3, 0, Math.PI * 2);
        ctx.fill();
      }

      if (this.lightningFlash > 0.01) {
        const lAlpha = this.lightningFlash * rw * 0.18;
        const lg = ctx.createLinearGradient(0, 0, 0, viewH * 0.75);
        lg.addColorStop(0, `rgba(241, 245, 249, ${lAlpha})`);
        lg.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = lg;
        ctx.fillRect(0, 0, viewW, viewH);
      }
      ctx.restore();
    }

    // 2. BLOSSOM BREEZE WARM SUNBEAM OVERLAY
    if (this.petalWeight > 0.02) {
      const pw = this.petalWeight;
      ctx.save();
      const warmGrad = ctx.createLinearGradient(0, 0, viewW, viewH);
      warmGrad.addColorStop(0, `rgba(253, 230, 138, ${0.11 * pw})`);
      warmGrad.addColorStop(0.5, `rgba(251, 207, 232, ${0.07 * pw})`);
      warmGrad.addColorStop(1, `rgba(254, 215, 170, ${0.09 * pw})`);
      ctx.fillStyle = warmGrad;
      ctx.fillRect(0, 0, viewW, viewH);
      ctx.restore();
    }

    // 3. VALLEY MORNING FOG OVERLAY
    if (this.fogWeight > 0.02) {
      const fw = this.fogWeight;
      ctx.save();
      const hazeGrad = ctx.createLinearGradient(0, 0, 0, viewH);
      hazeGrad.addColorStop(0, `rgba(248, 250, 252, ${0.18 * fw})`);
      hazeGrad.addColorStop(0.5, `rgba(226, 232, 240, ${0.1 * fw})`);
      hazeGrad.addColorStop(1, `rgba(203, 213, 225, ${0.2 * fw})`);
      ctx.fillStyle = hazeGrad;
      ctx.fillRect(0, 0, viewW, viewH);

      for (const rib of this.fgFogRibbons) {
        rib.rx += rib.speedX * dt;
        if (rib.rx > 1.35) rib.rx = -0.35;
        if (rib.rx < -0.35) rib.rx = 1.35;

        const cx = rib.rx * viewW;
        const cy = (rib.ry + Math.sin(now * 0.0006 + rib.phase) * 0.025) * viewH;
        const rx = rib.radiusX * viewW;
        const ry = rib.radiusY * viewH;

        ctx.globalAlpha = rib.alpha * fw;
        ctx.drawImage(this.fogSpriteIvory, cx - rx, cy - ry, rx * 2, ry * 2);
      }
      ctx.restore();
    }
  }
}
