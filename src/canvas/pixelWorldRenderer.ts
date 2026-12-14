import type { ActiveEvent, NpcState, StreetProp, TownZone } from '../types';
import {
  CENTER_ST_X,
  CLIFF_BOTTOM_Y,
  CLIFF_TOP_Y,
  EAST_ST_X,
  getRiverCenterY,
  HARBOR_AVE_Y,
  HARBOR_WATER_Y,
  HIGHLAND_AVE_Y,
  MID_AVE_Y,
  NORTH_AVE_Y,
  RIVER_HALF_WIDTH,
  SOUTH_AVE_Y,
  WEST_ST_X,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from '../simulation/townData';
import { drawStardewNpc, drawStardewProp, shadeHex } from './stardewSprites';

const OUTLINE = '#2B1810';

// Deterministic zero-flicker pixel hash
function hash2d(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

/**
 * Soft warm additive light pool for lanterns, windows, and lighthouse beams
 */
export function drawNeonGlow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  rgbaInner: string,
) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(x, y, 2, x, y, radius);
  g.addColorStop(0, rgbaInner);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Pre-bakes the lush 2800x1960 Stardew Valley-style 16-bit village terrain once onto an offscreen canvas:
 * - Sunlit meadow grass with dithered grass tufts, clovers & wildflowers
 * - Warm golden-ochre 3D stratified rock cliff with overhanging grass turf, ivy & 3 timber-stone stairs
 * - Sandy cobblestone paths, flagstone walkways & weathered waterfront wooden boardwalk
 * - Cozy tilled farm plots with rows of crops & wooden picket fences
 * - Winding sparkling turquoise creek with sandy shoreline & outer sunlit ocean harbor
 */
export function createBaseTerrainCanvas(): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = WORLD_WIDTH;
  off.height = WORLD_HEIGHT;
  const ctx = off.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  // 1. Lush Sunlit Meadow Grass across all 3 elevations
  // Upper Highland Sunlit Meadow (slightly brighter spring green)
  ctx.fillStyle = '#6FB949';
  ctx.fillRect(0, 0, WORLD_WIDTH, CLIFF_TOP_Y);

  // Midtown Village Meadow
  ctx.fillStyle = '#62AB41';
  ctx.fillRect(0, CLIFF_BOTTOM_Y, WORLD_WIDTH, 1460 - CLIFF_BOTTOM_Y);

  // South Waterfront Meadow & Coastal Grass
  ctx.fillStyle = '#69B048';
  ctx.fillRect(0, 1460, WORLD_WIDTH, HARBOR_WATER_Y - 1460);

  // Outer Coastal Ocean Base
  ctx.fillStyle = '#1E73AD';
  ctx.fillRect(0, HARBOR_WATER_Y, WORLD_WIDTH, WORLD_HEIGHT - HARBOR_WATER_Y);
  // Shallower turquoise coastal water band near seawall
  ctx.fillStyle = '#2B8CC4';
  ctx.fillRect(0, HARBOR_WATER_Y, WORLD_WIDTH, 42);

  // 2. Hand-Pixelled Grass Texture, Clover Patches & Wildflowers (16px grid)
  const flowerColors = ['#FDE047', '#FFFBEB', '#F9A8D4', '#C4B5FD', '#FCA5A5', '#93C5FD'];
  for (let ty = 8; ty < HARBOR_WATER_Y - 18; ty += 16) {
    if (ty >= CLIFF_TOP_Y - 10 && ty <= CLIFF_BOTTOM_Y + 10) continue;
    for (let tx = 8; tx < WORLD_WIDTH - 8; tx += 16) {
      const r = hash2d(tx, ty);
      // Soft sunlit / shaded meadow blotches
      if (r > 0.72) {
        ctx.fillStyle = ty < CLIFF_TOP_Y ? '#7EC756' : '#70B84C';
        ctx.fillRect(tx, ty, 14, 14);
      } else if (r < 0.22) {
        ctx.fillStyle = '#539A36';
        ctx.fillRect(tx, ty, 14, 14);
      }

      // Crisp 16-bit pixel grass blades
      const g = hash2d(tx + 37, ty + 91);
      if (g > 0.62) {
        ctx.fillStyle = '#47892E';
        ctx.fillRect(tx + 2, ty + 8, 2, 4);
        ctx.fillRect(tx + 6, ty + 6, 2, 6);
        ctx.fillRect(tx + 10, ty + 9, 2, 3);
        ctx.fillStyle = '#8CD660';
        ctx.fillRect(tx + 4, ty + 8, 2, 2);
      }

      // Scattered tiny wildflowers
      if (g < 0.065) {
        const fc = flowerColors[Math.floor(hash2d(tx * 3, ty * 7) * flowerColors.length)];
        ctx.fillStyle = '#3F7D27';
        ctx.fillRect(tx + 5, ty + 8, 2, 4);
        ctx.fillStyle = fc;
        ctx.fillRect(tx + 4, ty + 5, 4, 4);
        ctx.fillStyle = '#FEF9C3';
        ctx.fillRect(tx + 5, ty + 6, 2, 2);
      }
    }
  }

  // 3. Cozy Village Building Lots (Tidy Sandy Gravel / Stone Courtyard Pads)
  const drawVillageLot = (x: number, y: number, w: number, h: number, stone = false) => {
    // Soft grass shadow edge
    ctx.fillStyle = '#46842D';
    ctx.fillRect(x - 4, y - 4, w + 8, h + 8);
    // Warm earth / stone base
    ctx.fillStyle = stone ? '#B9B2A2' : '#D9B982';
    ctx.fillRect(x, y, w, h);
    // Subtle hand-pixelled gravel / flagstone tiles
    for (let py = y + 4; py < y + h - 4; py += 16) {
      for (let px = x + 4; px < x + w - 4; px += 16) {
        const n = hash2d(px, py);
        if (stone) {
          ctx.fillStyle = n > 0.5 ? '#C8C1B2' : '#ABA393';
          ctx.fillRect(px, py, 14, 14);
          ctx.fillStyle = 'rgba(255,250,235,0.22)';
          ctx.fillRect(px, py, 14, 2);
        } else {
          if (n > 0.7) {
            ctx.fillStyle = '#E6CA96';
            ctx.fillRect(px + 2, py + 2, 8, 6);
          } else if (n < 0.25) {
            ctx.fillStyle = '#C49F67';
            ctx.fillRect(px + 1, py + 3, 6, 5);
          }
        }
      }
    }
    // Warm top highlight & bottom border
    ctx.fillStyle = stone ? '#DCD6C8' : '#ECD2A2';
    ctx.fillRect(x, y, w, 3);
    ctx.fillStyle = stone ? '#8A8172' : '#A97F4B';
    ctx.fillRect(x, y + h - 3, w, 3);
  };

  // Highland lots
  drawVillageLot(74, 54, 520, 344);
  drawVillageLot(726, 50, 602, 348);
  drawVillageLot(1468, 54, 602, 344);
  drawVillageLot(2208, 54, 520, 344);

  // Midtown lots
  drawVillageLot(114, 658, 492, 250);
  drawVillageLot(114, 960, 492, 234);
  drawVillageLot(724, 662, 1352, 526, true); // Central cobblestone town square!
  drawVillageLot(2196, 658, 514, 250);
  drawVillageLot(2196, 960, 514, 234);

  // South Harbor Waterfront lots
  drawVillageLot(92, 1554, 796, 286);
  drawVillageLot(946, 1554, 908, 286, true);
  drawVillageLot(1914, 1554, 796, 286);

  // 4. Warm Sandy Cobblestone Village Roads (Pelican Town Style!)
  const drawCobbleRoad = (x: number, y: number, w: number, h: number) => {
    // Grass-to-dirt organic edging
    ctx.fillStyle = '#9C7142';
    ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
    ctx.fillStyle = '#D7B075';
    ctx.fillRect(x, y, w, h);

    // Individual pixel cobblestones & sandy stepping stones
    const step = 14;
    for (let py = y + 2; py < y + h - 4; py += step) {
      const rowOffset = ((py / step) | 0) % 2 === 0 ? 0 : 7;
      for (let px = x + 2 + rowOffset; px < x + w - 8; px += step) {
        const n = hash2d(px * 0.7, py * 0.7);
        if (n > 0.24) {
          ctx.fillStyle = n > 0.72 ? '#E7C893' : n > 0.45 ? '#DEC08A' : '#C89F66';
          ctx.fillRect(px, py, 10, 9);
          ctx.fillStyle = '#F2DCAD';
          ctx.fillRect(px + 1, py + 1, 7, 2);
          ctx.fillStyle = '#AE844D';
          ctx.fillRect(px + 1, py + 8, 9, 1);
        }
      }
    }
  };

  // Horizontal village lanes
  drawCobbleRoad(0, HIGHLAND_AVE_Y - 26, WORLD_WIDTH, 52);
  drawCobbleRoad(0, NORTH_AVE_Y - 28, WORLD_WIDTH, 56);
  drawCobbleRoad(0, MID_AVE_Y - 20, WEST_ST_X + 20, 40);
  drawCobbleRoad(EAST_ST_X - 20, MID_AVE_Y - 20, WORLD_WIDTH - EAST_ST_X + 20, 40);
  drawCobbleRoad(0, SOUTH_AVE_Y - 26, WORLD_WIDTH, 52);
  drawCobbleRoad(0, HARBOR_AVE_Y - 26, WORLD_WIDTH, 52);

  // Vertical village boulevards
  drawCobbleRoad(WEST_ST_X - 24, 0, 48, HARBOR_WATER_Y - 12);
  drawCobbleRoad(CENTER_ST_X - 24, 0, 48, 660);
  drawCobbleRoad(CENTER_ST_X - 24, 1190, 48, 366);
  drawCobbleRoad(EAST_ST_X - 24, 0, 48, HARBOR_WATER_Y - 12);

  // Cozy circular cobblestone plaza medallions at key crossroads
  const drawCrossroadStone = (cx: number, cy: number) => {
    ctx.fillStyle = '#C9A26B';
    ctx.beginPath();
    ctx.arc(cx, cy, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#E8CB97';
    ctx.beginPath();
    ctx.arc(cx, cy, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#D1A971';
    ctx.beginPath();
    ctx.arc(cx, cy, 7, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const cy of [HIGHLAND_AVE_Y, NORTH_AVE_Y, SOUTH_AVE_Y, HARBOR_AVE_Y]) {
    for (const cx of [WEST_ST_X, CENTER_ST_X, EAST_ST_X]) {
      drawCrossroadStone(cx, cy);
    }
  }

  // 5. Cozy Tilled Farm Plots with Crops (Stardew signature detail!)
  const drawFarmPatch = (x: number, y: number, cols: number, rows: number, cropType: 'turnip' | 'wheat' | 'strawberry' | 'pumpkin') => {
    const padW = cols * 18 + 12;
    const padH = rows * 18 + 12;
    // Wooden fence border
    ctx.fillStyle = '#784421';
    ctx.fillRect(x - 4, y - 4, padW + 8, padH + 8);
    ctx.fillStyle = '#A66636';
    ctx.fillRect(x - 2, y - 2, padW + 4, padH + 4);
    // Rich dark tilled soil
    ctx.fillStyle = '#6B3E20';
    ctx.fillRect(x + 2, y + 2, padW - 4, padH - 4);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cx = x + 6 + c * 18;
        const cy = y + 6 + r * 18;
        // Tilled furrow tile
        ctx.fillStyle = '#85502C';
        ctx.fillRect(cx, cy, 15, 15);
        ctx.fillStyle = '#593118';
        ctx.fillRect(cx + 2, cy + 4, 11, 2);
        ctx.fillRect(cx + 2, cy + 10, 11, 2);

        // Pixel crop
        if (cropType === 'turnip') {
          ctx.fillStyle = '#2E7D32';
          ctx.fillRect(cx + 5, cy + 2, 5, 5);
          ctx.fillStyle = '#4ADE80';
          ctx.fillRect(cx + 4, cy + 3, 7, 3);
          ctx.fillStyle = '#F5F0E6';
          ctx.fillRect(cx + 5, cy + 7, 5, 5);
          ctx.fillStyle = '#C084FC';
          ctx.fillRect(cx + 5, cy + 7, 5, 2);
        } else if (cropType === 'wheat') {
          ctx.fillStyle = '#CA8A04';
          ctx.fillRect(cx + 3, cy + 4, 2, 9);
          ctx.fillRect(cx + 7, cy + 2, 2, 11);
          ctx.fillRect(cx + 11, cy + 4, 2, 9);
          ctx.fillStyle = '#FDE047';
          ctx.fillRect(cx + 3, cy + 3, 2, 4);
          ctx.fillRect(cx + 7, cy + 1, 2, 5);
          ctx.fillRect(cx + 11, cy + 3, 2, 4);
        } else if (cropType === 'strawberry') {
          ctx.fillStyle = '#15803D';
          ctx.fillRect(cx + 3, cy + 4, 9, 8);
          ctx.fillStyle = '#4ADE80';
          ctx.fillRect(cx + 4, cy + 3, 7, 4);
          ctx.fillStyle = '#EF4444';
          ctx.fillRect(cx + 4, cy + 8, 3, 3);
          ctx.fillRect(cx + 9, cy + 7, 3, 3);
          ctx.fillStyle = '#FEF08A';
          ctx.fillRect(cx + 5, cy + 9, 1, 1);
        } else {
          ctx.fillStyle = '#15803D';
          ctx.fillRect(cx + 2, cy + 4, 11, 8);
          ctx.fillStyle = '#EA580C';
          ctx.fillRect(cx + 4, cy + 6, 7, 7);
          ctx.fillStyle = '#FB923C';
          ctx.fillRect(cx + 5, cy + 7, 5, 4);
          ctx.fillStyle = '#65A30D';
          ctx.fillRect(cx + 7, cy + 4, 2, 3);
        }
      }
    }
  };

  // Scatter charming farm patches in natural meadow clearings
  drawFarmPatch(18, 678, 4, 4, 'turnip');
  drawFarmPatch(18, 990, 4, 4, 'wheat');
  drawFarmPatch(2718, 680, 3, 4, 'strawberry');
  drawFarmPatch(2718, 990, 3, 4, 'pumpkin');
  drawFarmPatch(18, 1584, 3, 4, 'pumpkin');
  drawFarmPatch(2718, 1584, 3, 4, 'wheat');

  // 6. 70px Tall 3D Earthy Stardew Rock Cliff + Grass Overhang + 3 Timber-Stone Stairs
  // Soft shadow cast onto lower meadow
  const cliffShadow = ctx.createLinearGradient(0, CLIFF_BOTTOM_Y, 0, CLIFF_BOTTOM_Y + 28);
  cliffShadow.addColorStop(0, 'rgba(36, 56, 22, 0.48)');
  cliffShadow.addColorStop(1, 'rgba(36, 56, 22, 0)');
  ctx.fillStyle = cliffShadow;
  ctx.fillRect(0, CLIFF_BOTTOM_Y, WORLD_WIDTH, 28);

  const wallH = CLIFF_BOTTOM_Y - CLIFF_TOP_Y;
  // Golden-ochre layered cliff rock wall
  ctx.fillStyle = '#9D6234';
  ctx.fillRect(0, CLIFF_TOP_Y, WORLD_WIDTH, wallH);
  ctx.fillStyle = '#B57845';
  ctx.fillRect(0, CLIFF_TOP_Y + 6, WORLD_WIDTH, 18);
  ctx.fillStyle = '#854F27';
  ctx.fillRect(0, CLIFF_TOP_Y + 34, WORLD_WIDTH, 22);
  ctx.fillStyle = '#683B1C';
  ctx.fillRect(0, CLIFF_BOTTOM_Y - 12, WORLD_WIDTH, 12);

  // Hand-pixelled cliff rock strata blocks & mossy hanging vines
  for (let bx = 0; bx < WORLD_WIDTH; bx += 32) {
    const r = hash2d(bx, CLIFF_TOP_Y);
    ctx.fillStyle = '#6B3D1D';
    ctx.fillRect(bx, CLIFF_TOP_Y + 8, 2, wallH - 10);
    ctx.fillStyle = r > 0.5 ? '#C48A54' : '#AA6E3C';
    ctx.fillRect(bx + 3, CLIFF_TOP_Y + 12, 24, 14);
    ctx.fillStyle = '#7A4723';
    ctx.fillRect(bx + 6, CLIFF_TOP_Y + 34, 22, 16);

    // Lush overhanging meadow turf along cliff lip!
    ctx.fillStyle = '#4B8E31';
    ctx.fillRect(bx, CLIFF_TOP_Y - 4, 32, 10);
    ctx.fillStyle = '#76C250';
    ctx.fillRect(bx, CLIFF_TOP_Y - 6, 32, 6);
    const drop = 4 + Math.floor(r * 9);
    ctx.fillStyle = '#5CA83C';
    ctx.fillRect(bx + 4, CLIFF_TOP_Y + 4, 14, drop);
    ctx.fillStyle = '#3E7A27';
    ctx.fillRect(bx + 4, CLIFF_TOP_Y + 4 + drop, 14, 2);

    // Occasional dangling ivy vines on the cliff face
    if (r > 0.72) {
      ctx.fillStyle = '#3B7A28';
      ctx.fillRect(bx + 18, CLIFF_TOP_Y + 8, 4, 32);
      ctx.fillStyle = '#65B543';
      ctx.fillRect(bx + 16, CLIFF_TOP_Y + 14, 4, 6);
      ctx.fillRect(bx + 20, CLIFF_TOP_Y + 24, 4, 6);
    }
  }
  // Bottom outline of cliff wall
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(0, CLIFF_BOTTOM_Y - 2, WORLD_WIDTH, 2);

  // 3 Cozy Timber-and-Flagstone Mountain Staircases!
  for (const sx of [WEST_ST_X, CENTER_ST_X, EAST_ST_X]) {
    const sw = 80;
    const x0 = sx - sw / 2;
    // Stone retaining cheek walls
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(x0 - 10, CLIFF_TOP_Y - 10, sw + 20, wallH + 18);
    ctx.fillStyle = '#9E9484';
    ctx.fillRect(x0 - 8, CLIFF_TOP_Y - 8, sw + 16, wallH + 14);
    ctx.fillStyle = '#D5B27C';
    ctx.fillRect(x0, CLIFF_TOP_Y - 8, sw, wallH + 14);

    // Flagstone stair treads
    for (let sy = CLIFF_TOP_Y - 6; sy < CLIFF_BOTTOM_Y + 4; sy += 8) {
      ctx.fillStyle = '#E6CA96';
      ctx.fillRect(x0 + 2, sy, sw - 4, 5);
      ctx.fillStyle = '#9D7344';
      ctx.fillRect(x0 + 2, sy + 5, sw - 4, 3);
    }
    // Sturdy oak side handrails & posts
    ctx.fillStyle = '#693B1B';
    ctx.fillRect(x0 - 6, CLIFF_TOP_Y - 10, 6, wallH + 16);
    ctx.fillRect(x0 + sw, CLIFF_TOP_Y - 10, 6, wallH + 16);
    ctx.fillStyle = '#A86736';
    ctx.fillRect(x0 - 5, CLIFF_TOP_Y - 9, 4, wallH + 14);
    ctx.fillRect(x0 + sw + 1, CLIFF_TOP_Y - 9, 4, wallH + 14);
  }

  // 7. Winding Sparkling Turquoise Stardew Creek + Sandy Banks
  ctx.save();
  // Outer sandy-pebble creek bank
  ctx.beginPath();
  for (let x = 0; x <= WORLD_WIDTH; x += 16) {
    const cy = getRiverCenterY(x);
    if (x === 0) ctx.moveTo(x, cy - RIVER_HALF_WIDTH - 14);
    else ctx.lineTo(x, cy - RIVER_HALF_WIDTH - 14);
  }
  for (let x = WORLD_WIDTH; x >= 0; x -= 16) {
    const cy = getRiverCenterY(x);
    ctx.lineTo(x, cy + RIVER_HALF_WIDTH + 14);
  }
  ctx.closePath();
  ctx.fillStyle = '#DFC086';
  ctx.fill();

  // Earthy creek bank wall (north rim gives 2.5D depth)
  ctx.beginPath();
  for (let x = 0; x <= WORLD_WIDTH; x += 16) {
    const cy = getRiverCenterY(x);
    if (x === 0) ctx.moveTo(x, cy - RIVER_HALF_WIDTH - 5);
    else ctx.lineTo(x, cy - RIVER_HALF_WIDTH - 5);
  }
  for (let x = WORLD_WIDTH; x >= 0; x -= 16) {
    const cy = getRiverCenterY(x);
    ctx.lineTo(x, cy + RIVER_HALF_WIDTH + 5);
  }
  ctx.closePath();
  ctx.fillStyle = '#8F5F35';
  ctx.fill();

  // Sparkling Turquoise Creek Water
  ctx.beginPath();
  for (let x = 0; x <= WORLD_WIDTH; x += 16) {
    const cy = getRiverCenterY(x);
    if (x === 0) ctx.moveTo(x, cy - RIVER_HALF_WIDTH + 7);
    else ctx.lineTo(x, cy - RIVER_HALF_WIDTH + 7);
  }
  for (let x = WORLD_WIDTH; x >= 0; x -= 16) {
    const cy = getRiverCenterY(x);
    ctx.lineTo(x, cy + RIVER_HALF_WIDTH - 3);
  }
  ctx.closePath();
  ctx.fillStyle = '#2B8DC7';
  ctx.fill();

  // Deeper river center ribbon
  ctx.beginPath();
  for (let x = 0; x <= WORLD_WIDTH; x += 16) {
    const cy = getRiverCenterY(x);
    if (x === 0) ctx.moveTo(x, cy - RIVER_HALF_WIDTH + 22);
    else ctx.lineTo(x, cy - RIVER_HALF_WIDTH + 22);
  }
  for (let x = WORLD_WIDTH; x >= 0; x -= 16) {
    const cy = getRiverCenterY(x);
    ctx.lineTo(x, cy + RIVER_HALF_WIDTH - 16);
  }
  ctx.closePath();
  ctx.fillStyle = '#2176AF';
  ctx.fill();
  ctx.restore();

  // Cattails & mossy river rocks along the banks
  for (let rx = 28; rx < WORLD_WIDTH - 28; rx += 54) {
    if (Math.abs(rx - WEST_ST_X) < 58 || Math.abs(rx - CENTER_ST_X) < 58 || Math.abs(rx - EAST_ST_X) < 58) {
      continue;
    }
    const cy = getRiverCenterY(rx);
    const r = hash2d(rx, 777);
    const bankY = r > 0.5 ? cy - RIVER_HALF_WIDTH - 10 : cy + RIVER_HALF_WIDTH + 6;
    if (r > 0.35) {
      // Green reed tuft + brown cattail
      ctx.fillStyle = '#2E6B24';
      ctx.fillRect(rx, bankY - 8, 2, 10);
      ctx.fillRect(rx + 4, bankY - 10, 2, 12);
      ctx.fillRect(rx + 8, bankY - 6, 2, 8);
      ctx.fillStyle = '#6F3E1E';
      ctx.fillRect(rx + 3, bankY - 10, 4, 4);
    } else {
      // Smooth river pebble
      ctx.fillStyle = '#7D877E';
      ctx.fillRect(rx, bankY, 10, 6);
      ctx.fillStyle = '#A8B3A9';
      ctx.fillRect(rx + 1, bankY + 1, 6, 2);
    }
  }

  // 8. South Harbor Weathered Timber Boardwalk & Seawall (y = HARBOR_WATER_Y)
  ctx.fillStyle = '#6A3E1E';
  ctx.fillRect(0, HARBOR_WATER_Y - 18, WORLD_WIDTH, 22);
  ctx.fillStyle = '#A97042';
  ctx.fillRect(0, HARBOR_WATER_Y - 16, WORLD_WIDTH, 16);
  // Individual wooden plank seams & timber pilings
  for (let bx = 0; bx < WORLD_WIDTH; bx += 16) {
    ctx.fillStyle = '#7C4B26';
    ctx.fillRect(bx, HARBOR_WATER_Y - 16, 2, 16);
    if (bx % 48 === 0) {
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(bx + 2, HARBOR_WATER_Y - 18, 10, 10);
      ctx.fillStyle = '#C48A55';
      ctx.fillRect(bx + 4, HARBOR_WATER_Y - 16, 6, 6);
    }
  }
  ctx.fillStyle = '#14537F';
  ctx.fillRect(0, HARBOR_WATER_Y + 4, WORLD_WIDTH, 6);

  return off;
}

// =========================================================================
// HAND-PIXELLED STARDEW VALLEY ARCHITECTURAL PRIMITIVES
// =========================================================================

/**
 * Draws a charming Stardew Valley wooden carved signboard with crisp Chinese text
 */
function drawWoodSign(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  text: string,
  accentColor: string,
  width = 114,
) {
  const h = 24;
  const x = Math.round(cx - width / 2);
  const y = Math.round(cy - h / 2);

  // Wooden signposts
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(x + 12, y + h - 2, 6, 10);
  ctx.fillRect(x + width - 18, y + h - 2, 6, 10);
  ctx.fillStyle = '#8C5327';
  ctx.fillRect(x + 13, y + h - 1, 4, 8);
  ctx.fillRect(x + width - 17, y + h - 1, 4, 8);

  // Outer chestnut wood frame
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(x - 2, y - 2, width + 4, h + 4);
  ctx.fillStyle = '#8C5327';
  ctx.fillRect(x, y, width, h);
  // Warm parchment center plank
  ctx.fillStyle = '#FBF0D6';
  ctx.fillRect(x + 3, y + 3, width - 6, h - 6);
  // Top accent ribbon
  ctx.fillStyle = accentColor;
  ctx.fillRect(x + 3, y + 3, width - 6, 2);

  // Crisp dark brown ink text
  ctx.fillStyle = '#3B2010';
  ctx.font = '700 12px "Noto Sans SC", "PingFang SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, cy + 1);
}

/**
 * Draws a fluffy 4-layer 16-bit Stardew Valley pixel tree (oak, pine, sakura, or maple)
 */
function drawStardewTree(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  kind: 'oak' | 'pine' | 'sakura' | 'maple',
  now: number,
  scale = 1,
) {
  const sway = Math.sin(now * 0.0018 + x * 0.02 + y * 0.01) * 1.6;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(scale, scale);

  // Soft elliptical canopy shadow on meadow grass
  ctx.fillStyle = 'rgba(30, 52, 18, 0.30)';
  ctx.beginPath();
  ctx.ellipse(2, 4, 24, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Warm textured bark trunk
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(-7, -18, 14, 22);
  ctx.fillStyle = '#8B5630';
  ctx.fillRect(-5, -16, 10, 19);
  ctx.fillStyle = '#A96D40';
  ctx.fillRect(-3, -16, 4, 18);
  ctx.fillStyle = '#633A1E';
  ctx.fillRect(2, -16, 3, 18);

  ctx.translate(sway, 0);

  if (kind === 'pine') {
    // Tiered Evergreen Pine Tree
    const tiers = [
      { y: -22, w: 46, h: 16 },
      { y: -36, w: 36, h: 16 },
      { y: -50, w: 24, h: 16 },
      { y: -60, w: 12, h: 12 },
    ];
    for (const t of tiers) {
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(-t.w / 2 - 2, t.y - 2, t.w + 4, t.h + 4);
      ctx.fillStyle = '#1E5B3A';
      ctx.fillRect(-t.w / 2, t.y, t.w, t.h);
      ctx.fillStyle = '#2E7D4F';
      ctx.fillRect(-t.w / 2 + 2, t.y + 2, t.w - 4, t.h - 6);
      ctx.fillStyle = '#4CA66B';
      ctx.fillRect(-t.w / 2 + 4, t.y + 2, t.w / 2 - 2, 5);
    }
  } else {
    const palettes = {
      oak: { dark: '#2E6E2B', mid: '#489938', light: '#73C24E', tip: '#9BE068' },
      sakura: { dark: '#BE4B76', mid: '#EB7BA3', light: '#FBB6CE', tip: '#FFF0F5' },
      maple: { dark: '#A8381B', mid: '#DC5B23', light: '#F58A32', tip: '#FBBF24' },
    } as const;
    const p = palettes[kind];

    // Fluffy pixel-cluster canopy silhouette
    const blobs = [
      { bx: -14, by: -30, r: 16 },
      { bx: 14, by: -30, r: 16 },
      { bx: 0, by: -44, r: 19 },
      { bx: -12, by: -42, r: 14 },
      { bx: 12, by: -42, r: 14 },
      { bx: 0, by: -28, r: 17 },
    ];
    // Warm dark outline
    ctx.fillStyle = OUTLINE;
    for (const b of blobs) {
      ctx.beginPath();
      ctx.arc(b.bx, b.by, b.r + 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Deep shade canopy
    ctx.fillStyle = p.dark;
    for (const b of blobs) {
      ctx.beginPath();
      ctx.arc(b.bx, b.by + 1, b.r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Mid-tone foliage
    ctx.fillStyle = p.mid;
    for (const b of blobs) {
      ctx.beginPath();
      ctx.arc(b.bx - 1, b.by - 2, b.r - 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Sunlit top leaf clusters
    ctx.fillStyle = p.light;
    ctx.fillRect(-16, -48, 12, 8);
    ctx.fillRect(-4, -56, 14, 9);
    ctx.fillRect(6, -44, 10, 7);
    ctx.fillStyle = p.tip;
    ctx.fillRect(-10, -52, 8, 4);
    ctx.fillRect(0, -58, 7, 4);
  }

  ctx.restore();
}

/**
 * Draws a charming Stardew wrought-iron lantern post with warm night glow
 */
function drawLanternPost(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  isLit: boolean,
) {
  ctx.fillStyle = 'rgba(30, 42, 18, 0.32)';
  ctx.beginPath();
  ctx.ellipse(x, y + 2, 7, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = OUTLINE;
  ctx.fillRect(x - 3, y - 34, 6, 36);
  ctx.fillStyle = '#475569';
  ctx.fillRect(x - 2, y - 33, 4, 34);
  // Lantern bracket & roof
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(x - 7, y - 44, 14, 12);
  ctx.fillStyle = '#334155';
  ctx.fillRect(x - 8, y - 46, 16, 4);
  ctx.fillStyle = isLit ? '#FEF08A' : '#CBD5E1';
  ctx.fillRect(x - 5, y - 42, 10, 8);
  if (isLit) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x - 3, y - 40, 4, 4);
    drawNeonGlow(ctx, x, y - 38, 64, 'rgba(253, 224, 71, 0.36)');
  }
}

interface CottageOptions {
  x: number;
  y: number;
  w: number;
  h: number;
  wallColor: string;
  trimColor?: string;
  roofColor: string;
  roofHeight?: number;
  isLit: boolean;
  now: number;
  chimneySide?: 'left' | 'right' | 'none';
  awningColor?: string;
  windowCount?: number;
  doorOffset?: number; // 0..1 ratio
  signText?: string;
  signAccent?: string;
  balcony?: boolean;
}

/**
 * Core 16-bit Stardew Valley Pitched-Roof Cottage / Village Shop Renderer:
 * Stone foundation, timber-framed walls, individual shingled roof rows,
 * glowing paned windows with flower boxes, smoking stone chimney & wooden door!
 */
function drawPitchedCottage(ctx: CanvasRenderingContext2D, opts: CottageOptions) {
  const {
    x,
    y,
    w,
    h,
    wallColor,
    trimColor = '#7C4B27',
    roofColor,
    roofHeight = Math.round(h * 0.44),
    isLit,
    now,
    chimneySide = 'right',
    awningColor,
    windowCount = Math.max(2, Math.floor(w / 95)),
    doorOffset = 0.5,
    signText,
    signAccent = '#D97706',
    balcony = false,
  } = opts;

  const wallY = y + roofHeight;
  const wallH = h - roofHeight;
  const roofDark = shadeHex(roofColor, -20);
  const roofLight = shadeHex(roofColor, 16);
  const wallShadow = shadeHex(wallColor, -14);
  const trimLight = shadeHex(trimColor, 14);

  // 1. Soft ground shadow
  ctx.fillStyle = 'rgba(34, 48, 20, 0.32)';
  ctx.fillRect(x + 8, y + h - 4, w + 8, 14);

  // 2. Chimney behind roof + rising cozy white smoke puffs
  if (chimneySide !== 'none') {
    const chX = chimneySide === 'right' ? x + w - 42 : x + 22;
    const chY = y - 16;
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(chX - 2, chY - 2, 24, 34);
    ctx.fillStyle = '#8B8175';
    ctx.fillRect(chX, chY, 20, 30);
    ctx.fillStyle = '#A89E91';
    ctx.fillRect(chX + 2, chY + 2, 7, 6);
    ctx.fillRect(chX + 11, chY + 10, 7, 6);
    ctx.fillStyle = '#6B6258';
    ctx.fillRect(chX - 2, chY, 24, 5);

    // Gentle Stardew chimney smoke puffs
    for (let i = 0; i < 4; i++) {
      const p = (now * 0.00038 + i * 0.25) % 1;
      const sx = chX + 10 + Math.sin(p * 5 + i) * 7 + p * 10;
      const sy = chY - 6 - p * 38;
      ctx.fillStyle = `rgba(255, 250, 240, ${(1 - p) * 0.48})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 5 + p * 9, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 3. Building Walls + Stone Foundation + Timber Framing
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(x - 2, wallY - 2, w + 4, wallH + 4);
  ctx.fillStyle = wallColor;
  ctx.fillRect(x, wallY, w, wallH);

  // Subtle horizontal clapboard siding planks
  ctx.fillStyle = wallShadow;
  for (let sy = wallY + 8; sy < y + h - 18; sy += 10) {
    ctx.fillRect(x, sy, w, 2);
  }
  // Shadow directly under roof eaves
  ctx.fillStyle = 'rgba(43, 24, 16, 0.28)';
  ctx.fillRect(x, wallY, w, 8);

  // Stone masonry base foundation
  ctx.fillStyle = '#7D766B';
  ctx.fillRect(x, y + h - 16, w, 16);
  for (let sx = x + 4; sx < x + w - 12; sx += 18) {
    ctx.fillStyle = '#9E9689';
    ctx.fillRect(sx, y + h - 13, 14, 10);
    ctx.fillStyle = '#B8B0A3';
    ctx.fillRect(sx + 1, y + h - 12, 10, 3);
  }

  // Vertical timber corner & divider beams
  ctx.fillStyle = trimColor;
  ctx.fillRect(x, wallY, 8, wallH);
  ctx.fillRect(x + w - 8, wallY, 8, wallH);
  ctx.fillStyle = trimLight;
  ctx.fillRect(x + 2, wallY, 2, wallH);
  ctx.fillRect(x + w - 6, wallY, 2, wallH);

  // 4. Shingled Pitched Roof with Individual Pixel Tile Rows!
  const overhang = 10;
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(x - overhang - 2, y - 2, w + overhang * 2 + 4, roofHeight + 6);
  ctx.fillStyle = roofColor;
  ctx.fillRect(x - overhang, y, w + overhang * 2, roofHeight + 2);

  // Layered pixel shingle rows
  for (let ry = y + 8; ry < y + roofHeight; ry += 10) {
    const offset = (((ry - y) / 10) | 0) % 2 === 0 ? 0 : 8;
    ctx.fillStyle = roofDark;
    ctx.fillRect(x - overhang, ry, w + overhang * 2, 2);
    for (let rx = x - overhang + offset; rx < x + w + overhang - 10; rx += 16) {
      ctx.fillStyle = roofLight;
      ctx.fillRect(rx + 2, ry - 7, 10, 3);
      ctx.fillStyle = roofDark;
      ctx.fillRect(rx, ry - 8, 2, 8);
    }
  }
  // Roof ridge cap beam + eave trim
  ctx.fillStyle = trimColor;
  ctx.fillRect(x - overhang, y, w + overhang * 2, 7);
  ctx.fillStyle = trimLight;
  ctx.fillRect(x - overhang, y + 1, w + overhang * 2, 2);
  ctx.fillStyle = roofDark;
  ctx.fillRect(x - overhang, y + roofHeight - 2, w + overhang * 2, 5);

  // Optional cozy upper balcony rail
  if (balcony && wallH > 96) {
    const by = wallY + 34;
    ctx.fillStyle = '#5C3419';
    ctx.fillRect(x + 14, by, w - 28, 12);
    ctx.fillStyle = '#9C5E31';
    ctx.fillRect(x + 14, by, w - 28, 3);
    for (let rx = x + 20; rx < x + w - 20; rx += 12) {
      ctx.fillStyle = '#C07C46';
      ctx.fillRect(rx, by + 3, 4, 8);
    }
  }

  // 5. Wooden Front Door + Welcome Mat + Porch Lantern
  const doorW = 32;
  const doorH = 46;
  const doorX = Math.round(x + w * doorOffset - doorW / 2);
  const doorY = y + h - doorH;

  // Stone doorstep + welcome mat
  ctx.fillStyle = '#C7BFB0';
  ctx.fillRect(doorX - 6, y + h - 2, doorW + 12, 8);
  ctx.fillStyle = '#B45309';
  ctx.fillRect(doorX + 2, y + h, doorW - 4, 5);

  // Door frame & wooden plank door
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(doorX - 3, doorY - 3, doorW + 6, doorH + 3);
  ctx.fillStyle = trimColor;
  ctx.fillRect(doorX - 1, doorY - 1, doorW + 2, doorH + 1);
  ctx.fillStyle = '#9A5B2F';
  ctx.fillRect(doorX + 2, doorY + 2, doorW - 4, doorH - 2);
  ctx.fillStyle = '#7C451F';
  ctx.fillRect(doorX + 8, doorY + 2, 2, doorH - 2);
  ctx.fillRect(doorX + 16, doorY + 2, 2, doorH - 2);
  ctx.fillRect(doorX + 24, doorY + 2, 2, doorH - 2);
  // Small glowing door glass pane + brass doorknob
  ctx.fillStyle = isLit ? '#FEF08A' : '#7DD3FC';
  ctx.fillRect(doorX + 8, doorY + 8, 16, 12);
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(doorX + doorW - 8, doorY + 26, 4, 4);

  if (isLit) {
    drawNeonGlow(ctx, doorX + doorW / 2, doorY + 14, 58, 'rgba(253, 224, 71, 0.30)');
  }

  // 6. Multi-Pane Cottage Windows with Flower Boxes!
  const winW = 30;
  const winH = 26;
  const winY = wallY + Math.max(14, Math.min(28, Math.round(wallH * 0.22)));
  const spacing = w / (windowCount + 1);

  for (let i = 1; i <= windowCount; i++) {
    const wx = Math.round(x + spacing * i - winW / 2);
    // Avoid overlapping the front door if on single-story walls
    if (Math.abs(wx + winW / 2 - (doorX + doorW / 2)) < 42 && winY + winH > doorY - 4) {
      continue;
    }

    // Window frame
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(wx - 2, winY - 2, winW + 4, winH + 4);
    ctx.fillStyle = trimColor;
    ctx.fillRect(wx, winY, winW, winH);
    // Glass (bright sky blue by day, warm cozy candle-gold at night!)
    ctx.fillStyle = isLit ? '#FDE047' : '#7DD3FC';
    ctx.fillRect(wx + 3, winY + 3, winW - 6, winH - 6);
    if (isLit) {
      ctx.fillStyle = '#FEF9C3';
      ctx.fillRect(wx + 5, winY + 5, winW - 10, 8);
      drawNeonGlow(ctx, wx + winW / 2, winY + winH / 2, 46, 'rgba(254, 240, 138, 0.26)');
    } else {
      ctx.fillStyle = '#E0F2FE';
      ctx.fillRect(wx + 5, winY + 5, 6, 6);
    }
    // Mullion crossbars
    ctx.fillStyle = trimColor;
    ctx.fillRect(wx + winW / 2 - 1, winY, 2, winH);
    ctx.fillRect(wx, winY + winH / 2 - 1, winW, 2);

    // Charming wooden flower box with colorful blooms beneath each window!
    ctx.fillStyle = '#6B3B1B';
    ctx.fillRect(wx - 2, winY + winH + 1, winW + 4, 7);
    ctx.fillStyle = '#2E7D32';
    ctx.fillRect(wx, winY + winH - 2, winW, 4);
    ctx.fillStyle = i % 2 === 0 ? '#FB7185' : '#FACC15';
    ctx.fillRect(wx + 3, winY + winH - 4, 4, 4);
    ctx.fillRect(wx + 13, winY + winH - 4, 4, 4);
    ctx.fillRect(wx + 23, winY + winH - 4, 4, 4);
  }

  // 7. Optional Striped Cloth Shop Awning
  if (awningColor) {
    const awY = doorY - 12;
    const awW = Math.min(w - 28, 124);
    const awX = Math.round(doorX + doorW / 2 - awW / 2);
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(awX - 2, awY - 2, awW + 4, 18);
    for (let sx = awX; sx < awX + awW; sx += 12) {
      const isStripe = (((sx - awX) / 12) | 0) % 2 === 0;
      ctx.fillStyle = isStripe ? awningColor : '#FFF8E7';
      ctx.fillRect(sx, awY, Math.min(12, awX + awW - sx), 14);
    }
    ctx.fillStyle = 'rgba(43, 24, 16, 0.25)';
    ctx.fillRect(awX, awY + 14, awW, 4);
  }

  // 8. Carved Wooden Shop Signboard
  if (signText) {
    drawWoodSign(ctx, x + w / 2, y + roofHeight - 6, signText, signAccent);
  }
}

/**
 * Draws a charming wooden plank bridge with timber railings crossing the winding creek
 */
function drawWoodenBridge(
  ctx: CanvasRenderingContext2D,
  cx: number,
  isLit: boolean,
) {
  const cy = getRiverCenterY(cx);
  const bw = 64;
  const topY = Math.round(cy - RIVER_HALF_WIDTH - 14);
  const botY = Math.round(cy + RIVER_HALF_WIDTH + 14);
  const bh = botY - topY;
  const x0 = cx - bw / 2;

  // Bridge shadow on turquoise water
  ctx.fillStyle = 'rgba(15, 58, 92, 0.42)';
  ctx.fillRect(x0 + 6, topY + 12, bw, bh - 16);

  // Outer timber outline & weathered wood deck
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(x0 - 2, topY - 2, bw + 4, bh + 4);
  ctx.fillStyle = '#B87E4B';
  ctx.fillRect(x0, topY, bw, bh);

  // Horizontal wooden deck planks
  for (let py = topY + 4; py < botY - 2; py += 8) {
    ctx.fillStyle = '#8C582D';
    ctx.fillRect(x0, py, bw, 2);
    ctx.fillStyle = '#D49E6A';
    ctx.fillRect(x0 + 4, py + 2, bw - 8, 2);
  }

  // Sturdy wooden side railings & corner posts
  ctx.fillStyle = '#6E3E1D';
  ctx.fillRect(x0 - 4, topY - 2, 8, bh + 4);
  ctx.fillRect(x0 + bw - 4, topY - 2, 8, bh + 4);
  ctx.fillStyle = '#9E6133';
  ctx.fillRect(x0 - 2, topY, 4, bh);
  ctx.fillRect(x0 + bw - 2, topY, 4, bh);

  // 4 corner railing posts with cozy warm lanterns
  for (const px of [x0 - 3, x0 + bw - 3]) {
    for (const py of [topY - 2, botY - 8]) {
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(px - 2, py - 2, 10, 12);
      ctx.fillStyle = isLit ? '#FEF08A' : '#E2E8F0';
      ctx.fillRect(px, py, 6, 6);
      if (isLit) {
        drawNeonGlow(ctx, px + 3, py + 3, 36, 'rgba(253, 224, 71, 0.32)');
      }
    }
  }
}

// =========================================================================
// MAIN WORLD LANDMARK RENDERER (ALL 12 STARDEW VALLEY DISTRICTS)
// =========================================================================

export function drawTownLandmarks(
  ctx: CanvasRenderingContext2D,
  zones: TownZone[],
  activeEvent: ActiveEvent | null,
  now: number,
  isBlackout: boolean,
  isNight = false,
) {
  const pulse = (Math.sin(now * 0.004) + 1) * 0.5;
  const isLit = isNight && !isBlackout;

  // 1. Animated Sparkling Turquoise Creek Ripples, Lily Pads & Outer Sea Waves
  ctx.save();
  // Creek animated white foam ripples
  for (let rx = 24; rx < WORLD_WIDTH - 24; rx += 46) {
    const cy = getRiverCenterY(rx);
    const waveX = rx + Math.sin(now * 0.002 + rx * 0.05) * 8;
    const waveY = cy + Math.cos(rx * 0.13) * 20;
    ctx.fillStyle = 'rgba(224, 247, 255, 0.55)';
    ctx.fillRect(Math.round(waveX), Math.round(waveY), 16, 2);
    ctx.fillRect(Math.round(waveX + 4), Math.round(waveY + 3), 8, 2);
  }

  // Charming Stardew Lily Pads & Pink Lotus Flowers floating in the creek!
  const lilySpots = [260, 480, 920, 1140, 1680, 1920, 2420, 2610];
  for (const lx of lilySpots) {
    const ly = getRiverCenterY(lx) + ((lx % 3) - 1) * 18;
    const bob = Math.sin(now * 0.003 + lx) * 1.5;
    ctx.fillStyle = '#2E7D32';
    ctx.beginPath();
    ctx.arc(lx, ly + bob, 9, 0.3, Math.PI * 2 - 0.3);
    ctx.lineTo(lx, ly + bob);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#4ADE80';
    ctx.fillRect(lx - 4, ly + bob - 4, 4, 3);
    if (lx % 2 === 0) {
      ctx.fillStyle = '#F472B6';
      ctx.fillRect(lx - 3, ly + bob - 5, 6, 5);
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(lx - 1, ly + bob - 3, 2, 2);
    }
  }

  // Outer harbor gentle sunlit ocean wave crests
  for (let wy = HARBOR_WATER_Y + 18; wy < WORLD_HEIGHT - 10; wy += 24) {
    for (let wx = 30; wx < WORLD_WIDTH - 30; wx += 95) {
      const shift = Math.sin(now * 0.0018 + wx * 0.02 + wy) * 10;
      ctx.fillStyle = 'rgba(186, 230, 253, 0.42)';
      ctx.fillRect(Math.round(wx + shift), wy, 24, 2);
      ctx.fillRect(Math.round(wx + shift + 6), wy + 3, 12, 2);
    }
  }

  // Sparkling Cliff Waterfall cascading down from the Botanical Greenhouse (x ≈ 1770)
  const wfX = 1770;
  ctx.fillStyle = '#38BDF8';
  ctx.fillRect(wfX - 18, CLIFF_TOP_Y - 2, 36, CLIFF_BOTTOM_Y - CLIFF_TOP_Y + 6);
  ctx.fillStyle = '#7DD3FC';
  ctx.fillRect(wfX - 12, CLIFF_TOP_Y - 2, 24, CLIFF_BOTTOM_Y - CLIFF_TOP_Y + 6);
  for (let i = 0; i < 6; i++) {
    const p = ((now * 0.0016 + i * 0.17) % 1);
    const fy = CLIFF_TOP_Y + p * (CLIFF_BOTTOM_Y - CLIFF_TOP_Y);
    ctx.fillStyle = '#F0F9FF';
    ctx.fillRect(wfX - 10 + (i % 3) * 7, Math.round(fy), 6, 9);
  }
  // Foamy splash pool at cliff foot
  ctx.fillStyle = '#2B8DC7';
  ctx.beginPath();
  ctx.ellipse(wfX, CLIFF_BOTTOM_Y + 8, 30, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(240, 249, 255, 0.78)';
  ctx.beginPath();
  ctx.ellipse(wfX, CLIFF_BOTTOM_Y + 6, 20 + pulse * 4, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 2. Three Cozy Wooden Plank Bridges across the Creek
  drawWoodenBridge(ctx, WEST_ST_X, isLit);
  drawWoodenBridge(ctx, CENTER_ST_X, isLit);
  drawWoodenBridge(ctx, EAST_ST_X, isLit);

  // 3. Draw Each of the 12 Village Districts with Authentic Stardew Valley Charm!
  for (const zone of zones) {
    const { x, y, w, h } = zone.rect;
    const isAffected =
      activeEvent &&
      (activeEvent.affectedZoneId === 'all' || activeEvent.affectedZoneId === zone.id);

    if (isAffected && !isBlackout) {
      ctx.save();
      ctx.strokeStyle = `rgba(245, 158, 11, ${0.45 + pulse * 0.35})`;
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.strokeRect(x - 10, y - 10, w + 20, h + 20);
      ctx.restore();
    }

    switch (zone.id) {
      case 'observatory': {
        // Wizard's Stone Conservatory & Starlight Observatory Tower
        drawPitchedCottage(ctx, {
          x: x + 26,
          y: y + 48,
          w: w - 140,
          h: h - 54,
          wallColor: '#D6D1C7',
          trimColor: '#5B4B6B',
          roofColor: '#4F468C',
          roofHeight: 84,
          isLit,
          now,
          chimneySide: 'left',
          windowCount: 3,
          doorOffset: 0.45,
          signText: zone.signText,
          signAccent: '#818CF8',
        });
        // Tall Stone Astronomy Turret on the right with Brass Dome & Telescope
        const tx = x + w - 122;
        const ty = y + 18;
        ctx.fillStyle = OUTLINE;
        ctx.fillRect(tx - 2, ty + 40, 104, h - 62);
        ctx.fillStyle = '#B8B2A6';
        ctx.fillRect(tx, ty + 42, 100, h - 66);
        for (let sy = ty + 52; sy < y + h - 22; sy += 16) {
          ctx.fillStyle = '#9D968A';
          ctx.fillRect(tx + 4, sy, 92, 2);
        }
        // Conical Starlight Dome Roof
        ctx.fillStyle = OUTLINE;
        ctx.beginPath();
        ctx.arc(tx + 50, ty + 48, 52, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = '#433878';
        ctx.beginPath();
        ctx.arc(tx + 50, ty + 48, 49, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = '#6366F1';
        ctx.beginPath();
        ctx.arc(tx + 44, ty + 42, 34, Math.PI * 1.1, Math.PI * 1.85);
        ctx.fill();
        // Brass Telescope peeking out
        ctx.save();
        ctx.translate(tx + 74, ty + 20);
        ctx.rotate(-0.45 + Math.sin(now * 0.0008) * 0.12);
        ctx.fillStyle = OUTLINE;
        ctx.fillRect(-4, -8, 36, 14);
        ctx.fillStyle = '#D97706';
        ctx.fillRect(-2, -6, 32, 10);
        ctx.fillStyle = '#FEF08A';
        ctx.fillRect(24, -4, 6, 6);
        ctx.restore();
        // Glowing arched turret window
        ctx.fillStyle = isLit ? '#FEF08A' : '#7DD3FC';
        ctx.fillRect(tx + 36, ty + 88, 28, 38);
        ctx.fillStyle = '#5B4B6B';
        ctx.fillRect(tx + 49, ty + 88, 2, 38);
        ctx.fillRect(tx + 36, ty + 106, 28, 2);
        break;
      }

      case 'apartments': {
        // Twin Cozy Pelican Village Inns & Timber Residences
        drawPitchedCottage(ctx, {
          x: x + 12,
          y: y + 26,
          w: 256,
          h: h - 32,
          wallColor: '#F5E7CE',
          trimColor: '#8B4F28',
          roofColor: '#B84A39',
          roofHeight: 92,
          isLit,
          now,
          chimneySide: 'left',
          windowCount: 3,
          doorOffset: 0.5,
          balcony: true,
          signText: zone.signText,
          signAccent: '#38BDF8',
        });
        drawPitchedCottage(ctx, {
          x: x + 282,
          y: y + 48,
          w: 250,
          h: h - 54,
          wallColor: '#EFE0C6',
          trimColor: '#7C4B27',
          roofColor: '#C86D3B',
          roofHeight: 86,
          isLit,
          now,
          chimneySide: 'right',
          windowCount: 3,
          doorOffset: 0.48,
          awningColor: '#2563EB',
        });
        break;
      }

      case 'garden': {
        // Sunlit Stardew Valley Victorian Glass Greenhouse & Botanical Garden!
        const gx = x + 36;
        const gy = y + 28;
        const gw = w - 72;
        const gh = h - 66;
        // Shadow
        ctx.fillStyle = 'rgba(34, 48, 20, 0.28)';
        ctx.fillRect(gx + 8, gy + gh - 2, gw + 6, 12);
        // Brick base wall
        ctx.fillStyle = OUTLINE;
        ctx.fillRect(gx - 2, gy - 2, gw + 4, gh + 4);
        ctx.fillStyle = '#A0523B';
        ctx.fillRect(gx, gy + gh - 34, gw, 34);
        // Glass walls & arched glass roof
        ctx.fillStyle = isLit ? '#FEF3C7' : '#BAE6FD';
        ctx.fillRect(gx + 4, gy + 4, gw - 8, gh - 38);
        // Lush crops visible right through the glass panes!
        for (let cx = gx + 20; cx < gx + gw - 28; cx += 34) {
          ctx.fillStyle = '#22C55E';
          ctx.fillRect(cx, gy + gh - 74, 24, 34);
          ctx.fillStyle = '#4ADE80';
          ctx.fillRect(cx + 4, gy + gh - 84, 16, 18);
          ctx.fillStyle = cx % 2 === 0 ? '#FB7185' : '#FACC15';
          ctx.fillRect(cx + 8, gy + gh - 78, 6, 6);
        }
        // Glass sheen & white Victorian iron panes
        ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
        ctx.fillRect(gx + 10, gy + 10, gw - 20, 36);
        ctx.fillStyle = '#E2E8F0';
        for (let px = gx + 48; px < gx + gw - 20; px += 48) {
          ctx.fillRect(px, gy, 4, gh - 34);
        }
        ctx.fillRect(gx, gy + 64, gw, 5);
        ctx.fillRect(gx, gy + 120, gw, 4);
        // Wooden greenhouse double door
        const dx = Math.round(gx + gw / 2 - 22);
        ctx.fillStyle = '#7C4B27';
        ctx.fillRect(dx, gy + gh - 52, 44, 52);
        ctx.fillStyle = '#E0F2FE';
        ctx.fillRect(dx + 6, gy + gh - 46, 13, 24);
        ctx.fillRect(dx + 25, gy + gh - 46, 13, 24);
        if (isLit) {
          drawNeonGlow(ctx, gx + gw / 2, gy + gh / 2, 120, 'rgba(254, 240, 138, 0.24)');
        }
        drawWoodSign(ctx, x + w / 2, y + 32, zone.signText, '#10B981');
        break;
      }

      case 'arcade': {
        // Stardrop Saloon & Retro Pixel Game Hall
        drawPitchedCottage(ctx, {
          x: x + 20,
          y: y + 26,
          w: w - 40,
          h: h - 32,
          wallColor: '#F3E3CA',
          trimColor: '#6D3B5E',
          roofColor: '#7E3AF2',
          roofHeight: 96,
          isLit,
          now,
          chimneySide: 'right',
          awningColor: '#EC4899',
          windowCount: 4,
          doorOffset: 0.5,
          signText: zone.signText,
          signAccent: '#EC4899',
        });
        // Warm marquee bulbs along the eaves
        for (let lx = x + 30; lx < x + w - 30; lx += 24) {
          const glow = ((Math.floor(now / 380) + Math.floor(lx / 24)) % 2 === 0);
          ctx.fillStyle = isBlackout ? '#475569' : glow ? '#FEF08A' : '#F472B6';
          ctx.fillRect(lx, y + 118, 6, 6);
        }
        break;
      }

      case 'cafe': {
        // Forest Roastery & Cozy Tea Cottage
        drawPitchedCottage(ctx, {
          x: x + 16,
          y: y + 12,
          w: w - 92,
          h: h - 18,
          wallColor: '#F7EBD5',
          trimColor: '#6B4226',
          roofColor: '#2B7A78',
          roofHeight: 74,
          isLit,
          now,
          chimneySide: 'left',
          awningColor: '#0D9488',
          windowCount: 3,
          doorOffset: 0.46,
          signText: zone.signText,
          signAccent: '#06B6D4',
        });
        // Outdoor patio wooden cafe tables with parasols!
        for (const ty of [y + 110, y + 168]) {
          const tx = x + w - 40;
          ctx.fillStyle = 'rgba(34, 48, 20, 0.25)';
          ctx.beginPath();
          ctx.ellipse(tx + 2, ty + 14, 18, 8, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = OUTLINE;
          ctx.beginPath();
          ctx.arc(tx, ty, 19, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = ty < y + 140 ? '#F59E0B' : '#14B8A6';
          ctx.beginPath();
          ctx.arc(tx, ty, 17, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFF8E7';
          ctx.beginPath();
          ctx.arc(tx, ty, 6, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }

      case 'ramen': {
        // Warm Wooden Noodle & Ramen House with Paper Lanterns & Steam!
        drawPitchedCottage(ctx, {
          x: x + 16,
          y: y + 12,
          w: w - 32,
          h: h - 18,
          wallColor: '#EAD4B2',
          trimColor: '#6B3418',
          roofColor: '#9A3412',
          roofHeight: 72,
          isLit,
          now,
          chimneySide: 'right',
          awningColor: '#DC2626',
          windowCount: 3,
          doorOffset: 0.5,
          signText: zone.signText,
          signAccent: '#F59E0B',
        });
        // Hanging swaying warm red/gold paper lanterns along porch
        for (let lx = x + 46; lx <= x + w - 46; lx += 56) {
          const swing = Math.sin(now * 0.003 + lx * 0.05) * 2;
          ctx.fillStyle = OUTLINE;
          ctx.fillRect(Math.round(lx + swing - 6), y + 86, 12, 16);
          ctx.fillStyle = isBlackout ? '#475569' : '#EF4444';
          ctx.fillRect(Math.round(lx + swing - 5), y + 88, 10, 12);
          ctx.fillStyle = '#FEF08A';
          ctx.fillRect(Math.round(lx + swing - 3), y + 90, 6, 8);
          if (isLit) {
            drawNeonGlow(ctx, lx + swing, y + 94, 40, 'rgba(251, 146, 60, 0.34)');
          }
        }
        break;
      }

      case 'plaza': {
        // Pelican Town Central Cobblestone Square with Classic Tiered Stone Fountain & Bulletin Board!
        const cx = x + w / 2;
        const cy = y + h / 2;

        // Decorative circular sandstone mosaic paving
        ctx.fillStyle = '#D5C9B4';
        ctx.beginPath();
        ctx.ellipse(cx, cy, 240, 152, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#9D9280';
        ctx.lineWidth = 4;
        ctx.stroke();

        ctx.fillStyle = '#E5DAC6';
        ctx.beginPath();
        ctx.ellipse(cx, cy, 178, 110, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#B5A894';
        ctx.lineWidth = 2;
        ctx.stroke();

        // 4 Lush Corner Flower Garden Beds framed in stone!
        const beds = [
          [x + 56, y + 48],
          [x + w - 186, y + 48],
          [x + 56, y + h - 122],
          [x + w - 186, y + h - 122],
        ];
        const bloomPalette = ['#FB7185', '#FACC15', '#C084FC', '#38BDF8', '#FB923C'];
        beds.forEach(([bx, by], bi) => {
          ctx.fillStyle = OUTLINE;
          ctx.fillRect(bx - 2, by - 2, 134, 74);
          ctx.fillStyle = '#A8A092';
          ctx.fillRect(bx, by, 130, 70);
          ctx.fillStyle = '#4B8B32';
          ctx.fillRect(bx + 6, by + 6, 118, 58);
          ctx.fillStyle = '#65AD45';
          ctx.fillRect(bx + 10, by + 10, 110, 50);
          for (let fx = bx + 16; fx < bx + 112; fx += 18) {
            for (let fy = by + 16; fy < by + 56; fy += 18) {
              ctx.fillStyle = bloomPalette[(fx + fy + bi) % bloomPalette.length];
              ctx.fillRect(fx, fy, 7, 7);
              ctx.fillStyle = '#FEF9C3';
              ctx.fillRect(fx + 2, fy + 2, 3, 3);
            }
          }
        });

        // Classic Pelican Town Tiered Stone Fountain in the Center!
        ctx.fillStyle = 'rgba(40, 34, 24, 0.30)';
        ctx.beginPath();
        ctx.ellipse(cx + 4, cy + 8, 78, 46, 0, 0, Math.PI * 2);
        ctx.fill();

        // Outer stone rim
        ctx.fillStyle = OUTLINE;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 76, 44, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#C8C0B2';
        ctx.beginPath();
        ctx.ellipse(cx, cy, 73, 41, 0, 0, Math.PI * 2);
        ctx.fill();
        // Sparkling turquoise fountain basin water
        ctx.fillStyle = '#2B8DC7';
        ctx.beginPath();
        ctx.ellipse(cx, cy + 1, 62, 32, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#56B4E9';
        ctx.beginPath();
        ctx.ellipse(cx, cy, 48 + pulse * 4, 23 + pulse * 2, 0, 0, Math.PI * 2);
        ctx.fill();

        // Central stone fountain pedestal & animated water arcs
        ctx.fillStyle = OUTLINE;
        ctx.fillRect(cx - 12, cy - 38, 24, 42);
        ctx.fillStyle = '#D5CEC2';
        ctx.fillRect(cx - 10, cy - 36, 20, 38);
        ctx.fillStyle = '#E8E3D9';
        ctx.beginPath();
        ctx.ellipse(cx, cy - 22, 22, 10, 0, 0, Math.PI * 2);
        ctx.fill();

        // Animated sparkling fountain jets
        for (let i = 0; i < 4; i++) {
          const angle = (i * Math.PI) / 2 + now * 0.001;
          const jetX = cx + Math.cos(angle) * 28;
          const jetY = cy + Math.sin(angle) * 14;
          ctx.strokeStyle = 'rgba(224, 247, 255, 0.85)';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(cx, cy - 34);
          ctx.quadraticCurveTo((cx + jetX) / 2, cy - 52 - pulse * 5, jetX, jetY);
          ctx.stroke();
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(cx, cy - 38 - pulse * 3, 5, 0, Math.PI * 2);
        ctx.fill();

        // Iconic Wooden Community Bulletin Board (north-center of plaza)
        const bbx = cx - 44;
        const bby = y + 36;
        ctx.fillStyle = OUTLINE;
        ctx.fillRect(bbx - 2, bby - 2, 88, 52);
        ctx.fillStyle = '#7C4B27';
        ctx.fillRect(bbx, bby, 84, 48);
        ctx.fillStyle = '#C99660';
        ctx.fillRect(bbx + 5, bby + 5, 74, 38);
        // Pinned colorful parchment notices
        ctx.fillStyle = '#FFFBEB';
        ctx.fillRect(bbx + 10, bby + 10, 18, 22);
        ctx.fillStyle = '#FEF08A';
        ctx.fillRect(bbx + 33, bby + 9, 20, 24);
        ctx.fillStyle = '#BAE6FD';
        ctx.fillRect(bbx + 58, bby + 12, 16, 18);
        // Little wooden roof over bulletin board
        ctx.fillStyle = '#9A3412';
        ctx.fillRect(bbx - 6, bby - 10, 96, 10);

        // Cozy Wooden Park Benches around the plaza
        const benches = [
          [cx - 210, cy - 8],
          [cx + 160, cy - 8],
          [cx - 28, cy + 124],
        ];
        for (const [bx, by] of benches) {
          ctx.fillStyle = OUTLINE;
          ctx.fillRect(bx - 2, by - 2, 54, 20);
          ctx.fillStyle = '#8C5327';
          ctx.fillRect(bx, by, 50, 16);
          ctx.fillStyle = '#C48A55';
          ctx.fillRect(bx + 2, by + 2, 46, 5);
          ctx.fillRect(bx + 2, by + 9, 46, 5);
        }

        drawWoodSign(ctx, cx, y + h - 22, zone.signText, '#0D9488');
        break;
      }

      case 'clinic': {
        // Harvey-Style Village Clinic & Herbal Apothecary
        drawPitchedCottage(ctx, {
          x: x + 18,
          y: y + 12,
          w: w - 36,
          h: h - 18,
          wallColor: '#FAF7F0',
          trimColor: '#3F6B54',
          roofColor: '#2E7D5B',
          roofHeight: 74,
          isLit,
          now,
          chimneySide: 'left',
          windowCount: 3,
          doorOffset: 0.5,
          signText: zone.signText,
          signAccent: '#10B981',
        });
        // Crisp red clinic cross emblem on the gable
        const cx = x + w / 2;
        ctx.fillStyle = '#FFF8E7';
        ctx.fillRect(cx - 12, y + 18, 24, 24);
        ctx.fillStyle = '#DC2626';
        ctx.fillRect(cx - 3, y + 21, 6, 18);
        ctx.fillRect(cx - 9, y + 27, 18, 6);
        break;
      }

      case 'izakaya': {
        // Riverside Stardrop Tavern with Cozy Wooden Deck & Cider Barrels
        drawPitchedCottage(ctx, {
          x: x + 18,
          y: y + 12,
          w: w - 36,
          h: h - 18,
          wallColor: '#E5CAA0',
          trimColor: '#6E3224',
          roofColor: '#9F2B38',
          roofHeight: 74,
          isLit,
          now,
          chimneySide: 'right',
          awningColor: '#B91C1C',
          windowCount: 3,
          doorOffset: 0.45,
          signText: zone.signText,
          signAccent: '#F43F5E',
        });
        // Oak cider barrels beside entrance
        for (const bx of [x + 42, x + 64]) {
          const by = y + h - 26;
          ctx.fillStyle = OUTLINE;
          ctx.fillRect(bx - 1, by - 1, 18, 22);
          ctx.fillStyle = '#9A5B2F';
          ctx.fillRect(bx, by, 16, 20);
          ctx.fillStyle = '#475569';
          ctx.fillRect(bx, by + 4, 16, 2);
          ctx.fillRect(bx, by + 14, 16, 2);
        }
        break;
      }

      case 'scrapyard': {
        // Robin/Clint-Style Carpenter & Blacksmith Timber Workshop!
        drawPitchedCottage(ctx, {
          x: x + 28,
          y: y + 24,
          w: 390,
          h: h - 32,
          wallColor: '#C58F5B',
          trimColor: '#5C3419',
          roofColor: '#784421',
          roofHeight: 82,
          isLit,
          now,
          chimneySide: 'left',
          windowCount: 3,
          doorOffset: 0.55,
          signText: zone.signText,
          signAccent: '#EA580C',
        });
        // Outdoor Blacksmith Forge Hearth + Stacked Timber Logs Yard!
        const fx = x + 448;
        const fy = y + 64;
        // Stone forge awning
        ctx.fillStyle = OUTLINE;
        ctx.fillRect(fx - 2, fy - 2, 248, 160);
        ctx.fillStyle = '#B8AD9E';
        ctx.fillRect(fx, fy, 244, 156);
        // Glowing forge hearth
        ctx.fillStyle = '#57534E';
        ctx.fillRect(fx + 20, fy + 20, 74, 58);
        ctx.fillStyle = '#1C1917';
        ctx.fillRect(fx + 32, fy + 40, 50, 32);
        ctx.fillStyle = isBlackout ? '#44403C' : pulse > 0.5 ? '#FB923C' : '#FACC15';
        ctx.fillRect(fx + 38, fy + 50, 38, 18);
        if (!isBlackout) {
          drawNeonGlow(ctx, fx + 57, fy + 58, 64, 'rgba(251, 146, 60, 0.36)');
        }
        // Iron anvil
        ctx.fillStyle = '#334155';
        ctx.fillRect(fx + 116, fy + 62, 34, 14);
        ctx.fillRect(fx + 124, fy + 76, 18, 10);
        // Stacked fresh timber logs
        for (let row = 0; row < 3; row++) {
          for (let col = 0; col < 3 - row; col++) {
            const lx = fx + 166 + col * 20 + row * 10;
            const ly = fy + 116 - row * 14;
            ctx.fillStyle = OUTLINE;
            ctx.beginPath();
            ctx.arc(lx, ly, 9, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#9A5B2F';
            ctx.beginPath();
            ctx.arc(lx, ly, 7.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#E5C08E';
            ctx.beginPath();
            ctx.arc(lx, ly, 5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        break;
      }

      case 'market': {
        // Harbor Farmers Market & Striped Canvas Craft Stalls!
        const stalls: [number, number, string, string][] = [
          [x + 42, y + 26, '#DC2626', '#FACC15'],
          [x + 286, y + 26, '#0D9488', '#F472B6'],
          [x + 530, y + 26, '#D97706', '#4ADE80'],
          [x + 42, y + 148, '#7C3AED', '#FB923C'],
          [x + 530, y + 148, '#2563EB', '#FDE047'],
        ];
        for (const [sx, sy, stripe, goods] of stalls) {
          const sw = 188;
          const sh = 76;
          // Shadow
          ctx.fillStyle = 'rgba(34, 48, 20, 0.25)';
          ctx.fillRect(sx + 6, sy + sh - 2, sw, 10);
          // Wooden counter & produce boxes
          ctx.fillStyle = OUTLINE;
          ctx.fillRect(sx - 2, sy + 28, sw + 4, sh - 26);
          ctx.fillStyle = '#8C5327';
          ctx.fillRect(sx, sy + 30, sw, sh - 30);
          ctx.fillStyle = '#C48A55';
          ctx.fillRect(sx + 4, sy + 34, sw - 8, 12);
          // Colorful fresh produce crates
          for (let gx = sx + 14; gx < sx + sw - 26; gx += 34) {
            ctx.fillStyle = '#6B3B1B';
            ctx.fillRect(gx, sy + 48, 24, 20);
            ctx.fillStyle = goods;
            ctx.fillRect(gx + 3, sy + 51, 18, 12);
          }
          // Striped cloth canopy roof
          ctx.fillStyle = OUTLINE;
          ctx.fillRect(sx - 4, sy - 2, sw + 8, 34);
          for (let px = sx - 2; px < sx + sw + 2; px += 16) {
            const even = (((px - sx) / 16) | 0) % 2 === 0;
            ctx.fillStyle = even ? stripe : '#FFF8E7';
            ctx.fillRect(px, sy, Math.min(16, sx + sw + 2 - px), 30);
          }
        }
        drawWoodSign(ctx, x + w / 2, y + 178, zone.signText, '#F59E0B', 132);
        break;
      }

      case 'pier': {
        // Willy's Seaside Fisherman Cottage, Timber Pier & Striped Coastal Lighthouse!
        drawPitchedCottage(ctx, {
          x: x + 28,
          y: y + 26,
          w: 286,
          h: h - 54,
          wallColor: '#DCE8EE',
          trimColor: '#3B6E8C',
          roofColor: '#2B5B84',
          roofHeight: 78,
          isLit,
          now,
          chimneySide: 'left',
          windowCount: 3,
          doorOffset: 0.5,
          signText: zone.signText,
          signAccent: '#38BDF8',
        });

        // Weathered wooden fishing pier extending south into the harbor sea!
        const pierX = x + 344;
        const pierW = 148;
        ctx.fillStyle = OUTLINE;
        ctx.fillRect(pierX - 2, y + 90, pierW + 4, 248);
        ctx.fillStyle = '#A97042';
        ctx.fillRect(pierX, y + 92, pierW, 244);
        for (let py = y + 98; py < y + 334; py += 10) {
          ctx.fillStyle = '#7C4B26';
          ctx.fillRect(pierX, py, pierW, 2);
        }
        // Wooden bollards along pier edge
        for (let py = y + 114; py < y + 324; py += 46) {
          ctx.fillStyle = '#5C3419';
          ctx.fillRect(pierX + 6, py, 10, 10);
          ctx.fillRect(pierX + pierW - 16, py, 10, 10);
        }

        // Tall Iconic Red-and-White Striped Stardew Coastal Lighthouse!
        const lx = x + w - 124;
        const ly = y + 150;
        // Stone lighthouse base
        ctx.fillStyle = OUTLINE;
        ctx.beginPath();
        ctx.arc(lx, ly, 52, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#B8B0A3';
        ctx.beginPath();
        ctx.arc(lx, ly, 48, 0, Math.PI * 2);
        ctx.fill();

        // Striped tapered tower rising upward
        const stripes = [
          { y: ly - 18, w: 58, h: 24, c: '#FFF8F0' },
          { y: ly - 42, w: 50, h: 24, c: '#DC2626' },
          { y: ly - 66, w: 42, h: 24, c: '#FFF8F0' },
          { y: ly - 90, w: 34, h: 24, c: '#DC2626' },
          { y: ly - 110, w: 28, h: 20, c: '#FFF8F0' },
        ];
        for (const s of stripes) {
          ctx.fillStyle = OUTLINE;
          ctx.fillRect(lx - s.w / 2 - 2, s.y - 2, s.w + 4, s.h + 4);
          ctx.fillStyle = s.c;
          ctx.fillRect(lx - s.w / 2, s.y, s.w, s.h);
        }
        // Lantern gallery & sweeping warm golden light beam
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(lx - 20, ly - 116, 40, 6);
        ctx.fillStyle = isBlackout ? '#475569' : '#FEF08A';
        ctx.fillRect(lx - 13, ly - 134, 26, 18);
        // Red lantern cupola cap
        ctx.fillStyle = '#B91C1C';
        ctx.beginPath();
        ctx.arc(lx, ly - 134, 16, Math.PI, 0);
        ctx.fill();

        if (!isBlackout) {
          const beamAngle = now * 0.0007;
          ctx.save();
          ctx.translate(lx, ly - 125);
          ctx.rotate(beamAngle);
          ctx.globalCompositeOperation = 'lighter';
          const bGrad = ctx.createLinearGradient(0, 0, 260, 0);
          bGrad.addColorStop(0, isNight ? 'rgba(254, 240, 138, 0.52)' : 'rgba(254, 249, 195, 0.22)');
          bGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
          ctx.fillStyle = bGrad;
          ctx.beginPath();
          ctx.moveTo(0, -6);
          ctx.lineTo(260, -64);
          ctx.lineTo(260, 64);
          ctx.lineTo(0, 6);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
          if (isNight) {
            drawNeonGlow(ctx, lx, ly - 125, 58, 'rgba(254, 240, 138, 0.48)');
          }
        }
        break;
      }
    }
  }

  // 4. Lush Stardew Trees, Lantern Posts & Rustic Village Details Framing Every Lane
  const trees: [number, number, 'oak' | 'pine' | 'sakura' | 'maple', number][] = [
    // Highland grove
    [42, 160, 'pine', 1.05],
    [42, 340, 'oak', 1.0],
    [618, 120, 'sakura', 1.0],
    [618, 355, 'oak', 0.95],
    [704, 360, 'sakura', 1.05],
    [1352, 130, 'maple', 1.0],
    [1352, 356, 'oak', 0.95],
    [1446, 356, 'sakura', 1.0],
    [2096, 130, 'pine', 1.05],
    [2096, 356, 'maple', 1.0],
    [2186, 356, 'oak', 0.95],
    [2756, 160, 'pine', 1.05],
    [2756, 350, 'sakura', 1.0],
    // Midtown boulevards & plaza corners
    [56, 616, 'oak', 0.95],
    [616, 710, 'sakura', 0.95],
    [616, 1140, 'maple', 0.95],
    [708, 704, 'sakura', 1.05],
    [2092, 704, 'sakura', 1.05],
    [708, 1152, 'maple', 1.0],
    [2092, 1152, 'oak', 1.0],
    [2180, 710, 'oak', 0.95],
    [2180, 1140, 'sakura', 0.95],
    [2754, 620, 'pine', 1.0],
    // Riverfront & South Harbor
    [56, 1514, 'maple', 1.0],
    [916, 1574, 'oak', 0.95],
    [916, 1814, 'sakura', 0.95],
    [1884, 1574, 'maple', 0.95],
    [1884, 1814, 'oak', 0.95],
    [2750, 1514, 'pine', 1.0],
  ];
  for (const [tx, ty, kind, scale] of trees) {
    drawStardewTree(ctx, tx, ty, kind, now, scale);
  }

  // Warm Village Wrought-Iron Streetlamps along main walkways
  const lamps: [number, number][] = [
    [330, HIGHLAND_AVE_Y - 30],
    [1026, HIGHLAND_AVE_Y - 30],
    [1770, HIGHLAND_AVE_Y - 30],
    [2470, HIGHLAND_AVE_Y - 30],
    [364, NORTH_AVE_Y - 32],
    [1080, NORTH_AVE_Y - 32],
    [1720, NORTH_AVE_Y - 32],
    [2454, NORTH_AVE_Y - 32],
    [364, SOUTH_AVE_Y - 30],
    [1080, SOUTH_AVE_Y - 30],
    [1720, SOUTH_AVE_Y - 30],
    [2454, SOUTH_AVE_Y - 30],
    [488, HARBOR_AVE_Y - 30],
    [1400, HARBOR_AVE_Y - 30],
    [2312, HARBOR_AVE_Y - 30],
  ];
  for (const [lx, ly] of lamps) {
    drawLanternPost(ctx, lx, ly, isLit);
  }
}

/**
 * FOREGROUND DEPTH-OCCLUSION LAYER (drawn AFTER NPCs so villagers walk UNDER them!):
 * Festive village string-light bunting garlands & flowering wooden trellis arches
 */
export function drawElevatedOverpasses(
  ctx: CanvasRenderingContext2D,
  now: number,
  isBlackout: boolean,
  isNight = false,
) {
  const isLit = isNight && !isBlackout;

  // Festive colorful village bunting flags spanning the Central Plaza & Market streets!
  const garlands: [number, number, number, number][] = [
    [WEST_ST_X - 24, 622, WEST_ST_X + 24, 622],
    [EAST_ST_X - 24, 622, EAST_ST_X + 24, 622],
    [1220, 684, 1580, 684],
    [1220, 1172, 1580, 1172],
    [1180, 1564, 1620, 1564],
  ];
  const flagColors = ['#EF4444', '#FACC15', '#38BDF8', '#4ADE80', '#F472B6', '#FB923C'];

  ctx.save();
  for (const [x1, y1, x2, y2] of garlands) {
    const midX = (x1 + x2) / 2;
    const sag = Math.min(20, (x2 - x1) * 0.08);
    // Rope line
    ctx.strokeStyle = '#5C3A21';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x1, y1 - 36);
    ctx.quadraticCurveTo(midX, y1 - 36 + sag, x2, y2 - 36);
    ctx.stroke();

    // Little fluttering triangular bunting flags & warm fairy bulbs
    const steps = Math.max(4, Math.floor((x2 - x1) / 26));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const fx = x1 + (x2 - x1) * t;
      const fy = y1 - 36 + 4 * sag * t * (1 - t);
      const flutter = Math.sin(now * 0.005 + i) * 2;
      ctx.fillStyle = flagColors[i % flagColors.length];
      ctx.beginPath();
      ctx.moveTo(fx - 6, fy);
      ctx.lineTo(fx + 6, fy);
      ctx.lineTo(fx + flutter, fy + 11);
      ctx.closePath();
      ctx.fill();

      if (isLit) {
        ctx.fillStyle = '#FEF08A';
        ctx.fillRect(fx - 2, fy - 2, 4, 4);
      }
    }
  }
  ctx.restore();
}

// Re-export the upgraded Stardew 16-bit NPC & Prop renderers under the existing API names
export function drawPixelNpc(
  ctx: CanvasRenderingContext2D,
  npc: NpcState,
  isSelected: boolean,
  isHovered: boolean,
  now: number,
  pulse: number,
  isNight: boolean,
) {
  drawStardewNpc(ctx, npc, isSelected, isHovered, now, pulse, isNight);
}

export function drawStreetProp(
  ctx: CanvasRenderingContext2D,
  prop: StreetProp,
  now: number,
  pulse: number,
  isNight: boolean,
) {
  drawStardewProp(ctx, prop, now, pulse, isNight);
}
