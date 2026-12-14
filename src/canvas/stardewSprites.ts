import type { NpcState, StreetProp } from '../types';

/**
 * Shifts a hex color lighter (>0) or darker (<0) for authentic 3-tone 16-bit pixel shading.
 */
export function shadeHex(hex: string, percent: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const num = parseInt(clean, 16);
  const r = Math.max(0, Math.min(255, ((num >> 16) & 0xff) + Math.round(2.55 * percent)));
  const g = Math.max(0, Math.min(255, ((num >> 8) & 0xff) + Math.round(2.55 * percent)));
  const b = Math.max(0, Math.min(255, (num & 0xff) + Math.round(2.55 * percent)));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

// Signature Stardew warm dark-brown outline (warmer and friendlier than harsh pure black)
const OUTLINE = '#2B1810';

/**
 * Renders an authentic 16-bit Stardew Valley-style 4-directional chibi RPG villager
 * on a crisp 2px pixel grid with 3-tone shading, expressive eyes, layered outfits,
 * 4-frame walk cycle, and warm wooden-parchment nameplate.
 */
export function drawStardewNpc(
  ctx: CanvasRenderingContext2D,
  npc: NpcState,
  isSelected: boolean,
  isHovered: boolean,
  now: number,
  pulse: number,
  isNight: boolean,
) {
  const nx = Math.round(npc.x);
  const ny = Math.round(npc.y);

  // 4-frame rhythmic RPG walk cycle: 0=idle, 1=left-step, 2=idle, 3=right-step
  const stepCycle = npc.isMoving ? Math.sin(npc.walkPhase) : 0;
  const stepIndex = !npc.isMoving
    ? 0
    : stepCycle > 0.35
      ? 1
      : stepCycle < -0.35
        ? -1
        : 0;
  const bob = npc.isMoving
    ? Math.abs(Math.sin(npc.walkPhase)) * 2.5
    : Math.sin(now * 0.0028 + nx * 0.13) * 0.7;

  // Selection / hover golden ground ring
  if (isSelected || isHovered) {
    ctx.save();
    ctx.strokeStyle = isSelected ? '#FACC15' : 'rgba(255, 248, 220, 0.85)';
    ctx.lineWidth = isSelected ? 2.4 : 1.6;
    ctx.beginPath();
    ctx.ellipse(
      nx,
      ny + 2,
      isSelected ? 17 + pulse * 2.5 : 14,
      isSelected ? 8 + pulse * 1.2 : 6.5,
      0,
      0,
      Math.PI * 2,
    );
    ctx.stroke();
    if (isSelected) {
      ctx.fillStyle = 'rgba(250, 204, 21, 0.16)';
      ctx.fill();
    }
    ctx.restore();
  }

  // Soft warm night lantern aura around villagers after dark
  if (isNight) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(nx, ny - 14, 2, nx, ny - 14, 42);
    g.addColorStop(0, 'rgba(255, 218, 128, 0.24)');
    g.addColorStop(1, 'rgba(255, 218, 128, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(nx, ny - 14, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Ground oval shadow
  ctx.fillStyle = 'rgba(38, 28, 18, 0.36)';
  ctx.beginPath();
  ctx.ellipse(nx, ny + 2, 11, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Crisp 2px pixel helper anchored at villager's feet center (nx, by)
  const P = 2;
  const by = Math.round(ny - bob);
  const ox = nx - 8 * P; // 16 logical pixels wide (x: 0..15)
  const oy = by - 22 * P; // 22 logical pixels tall (y: 0..21)

  const px = (gx: number, gy: number, gw: number, gh: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(ox + gx * P, oy + gy * P, gw * P, gh * P);
  };

  const { skin, hair, hairStyle, jacket, pants, accent, accessory } = npc.appearance;
  const skinLight = shadeHex(skin, 10);
  const skinDark = shadeHex(skin, -14);
  const hairLight = shadeHex(hair, 18);
  const hairDark = shadeHex(hair, -18);
  const jacketLight = shadeHex(jacket, 14);
  const jacketDark = shadeHex(jacket, -18);
  const pantsDark = shadeHex(pants, -16);
  const accentLight = shadeHex(accent, 14);

  const facing = npc.facing;
  const isSide = facing === 'left' || facing === 'right';
  const flipX = facing === 'left';

  // Mirror helper for left-facing sprites
  const spx = (gx: number, gy: number, gw: number, gh: number, color: string) => {
    const fx = flipX ? 16 - gx - gw : gx;
    px(fx, gy, gw, gh, color);
  };

  const isBlinking = (Math.floor(now / 150) + (nx % 29)) % 36 === 0;

  if (!isSide) {
    // =========================================================================
    // FRONT ('down') & BACK ('up') STARDEW CHIBI SPRITE (16x22 logical pixels)
    // =========================================================================
    const isBack = facing === 'up';

    // Back hair drape behind shoulders (long / ponytail / hood)
    if (hairStyle === 'long') {
      px(2, 5, 12, 11, OUTLINE);
      px(3, 6, 10, 9, hairDark);
      px(4, 6, 8, 8, hair);
    } else if (hairStyle === 'hood') {
      px(2, 1, 12, 11, OUTLINE);
      px(3, 2, 10, 9, jacketDark);
      px(4, 3, 8, 7, jacket);
    }

    // ---- LEGS & BOOTS (4-frame alternating step) ----
    const leftLegY = stepIndex > 0 ? 17 : 18;
    const rightLegY = stepIndex < 0 ? 17 : 18;
    // Outlines
    px(4, leftLegY - 1, 4, 5, OUTLINE);
    px(8, rightLegY - 1, 4, 5, OUTLINE);
    // Pants
    px(5, leftLegY - 1, 2, 3, pants);
    px(9, rightLegY - 1, 2, 3, pants);
    px(5, leftLegY + 1, 2, 1, pantsDark);
    px(9, rightLegY + 1, 2, 1, pantsDark);
    // Warm leather RPG boots
    px(5, leftLegY + 2, 2, 1, '#5C3A21');
    px(9, rightLegY + 2, 2, 1, '#5C3A21');

    // ---- TORSO, ARMS & LAYERED OUTFIT ----
    const leftArmY = stepIndex < 0 ? 12 : 13;
    const rightArmY = stepIndex > 0 ? 12 : 13;

    // Outer torso + arms outline
    px(2, leftArmY, 3, 5, OUTLINE);
    px(11, rightArmY, 3, 5, OUTLINE);
    px(4, 11, 8, 7, OUTLINE);

    // Arms & little hands
    px(3, leftArmY + 1, 1, 2, jacketDark);
    px(3, leftArmY + 3, 1, 1, skin);
    px(12, rightArmY + 1, 1, 2, jacketDark);
    px(12, rightArmY + 3, 1, 1, skin);

    // Jacket / Tunic base + shading
    px(5, 12, 6, 5, jacket);
    px(5, 12, 6, 1, jacketLight);
    px(5, 16, 6, 1, jacketDark);

    // Inner shirt / vest accent (front view)
    if (!isBack) {
      px(7, 12, 2, 4, accent);
      px(7, 12, 2, 1, accentLight);
      // Warm leather belt + gold buckle
      px(5, 16, 6, 1, '#4A2C18');
      px(7, 16, 2, 1, '#F5C451');

      if (accessory === 'apron') {
        px(5, 13, 6, 4, '#FAF5E8');
        px(5, 16, 6, 1, '#DDD2BA');
        px(6, 12, 1, 1, '#FAF5E8');
        px(9, 12, 1, 1, '#FAF5E8');
      }
      if (accessory === 'badge') {
        px(9, 13, 2, 2, '#FACC15');
        px(9, 13, 1, 1, '#FEF9C3');
      }
    } else if (accessory === 'apron') {
      // Apron tie bow on back
      px(6, 15, 4, 1, '#FAF5E8');
      px(7, 16, 2, 1, '#DDD2BA');
    }

    // Scarf wraps around neck cleanly
    if (accessory === 'scarf') {
      px(4, 11, 8, 2, accent);
      px(5, 11, 6, 1, accentLight);
      if (!isBack) px(9, 13, 2, 2, accent);
    }

    // ---- HEAD & EXPRESSIVE FACE ----
    // Head outline (rounded chibi silhouette)
    px(3, 2, 10, 9, OUTLINE);
    px(4, 1, 8, 1, OUTLINE);
    px(4, 11, 8, 1, OUTLINE);

    if (isBack) {
      // Back of head: full shaded hair
      if (hairStyle === 'bald') {
        px(4, 2, 8, 9, skin);
        px(5, 3, 6, 2, skinLight);
        px(4, 9, 8, 2, skinDark);
      } else if (hairStyle === 'hood') {
        px(4, 2, 8, 9, jacket);
        px(5, 3, 6, 2, jacketLight);
        px(4, 9, 8, 2, jacketDark);
      } else {
        px(4, 2, 8, 9, hair);
        px(5, 3, 6, 2, hairLight);
        px(4, 8, 8, 3, hairDark);
        if (hairStyle === 'ponytail') {
          px(6, 7, 4, 6, OUTLINE);
          px(7, 7, 2, 5, hair);
          px(7, 7, 2, 1, accent); // Hair ribbon!
        } else if (hairStyle === 'mohawk') {
          px(6, 0, 4, 4, OUTLINE);
          px(7, 0, 2, 4, hairLight);
        }
      }
    } else {
      // Front face base with chin shading & ear tips
      px(4, 3, 8, 8, skin);
      px(5, 3, 6, 2, skinLight);
      px(4, 10, 8, 1, skinDark);
      px(3, 7, 1, 2, skinDark);
      px(12, 7, 1, 2, skinDark);

      // Soft rosy Stardew cheeks
      px(4, 8, 2, 1, 'rgba(244, 114, 128, 0.45)');
      px(10, 8, 2, 1, 'rgba(244, 114, 128, 0.45)');

      // Cute expressive eyes (2x3 with bright white catchlight!)
      if (accessory === 'visor') {
        px(4, 6, 8, 2, accent);
        px(5, 6, 3, 1, '#FFFFFF');
      } else if (accessory === 'glasses') {
        px(4, 6, 3, 2, '#BAE6FD');
        px(9, 6, 3, 2, '#BAE6FD');
        px(5, 7, 1, 1, '#1E293B');
        px(10, 7, 1, 1, '#1E293B');
        px(7, 6, 2, 1, '#64748B');
      } else if (!isBlinking) {
        px(5, 6, 2, 2, '#1F140E');
        px(9, 6, 2, 2, '#1F140E');
        px(5, 6, 1, 1, '#FFFFFF');
        px(9, 6, 1, 1, '#FFFFFF');
      } else {
        px(5, 7, 2, 1, '#4A2C18');
        px(9, 7, 2, 1, '#4A2C18');
      }

      // Tiny friendly mouth
      px(7, 9, 2, 1, '#A86250');

      // ---- HAIR BANGS & SILHOUETTE ----
      if (hairStyle === 'short') {
        px(4, 2, 8, 3, hair);
        px(3, 3, 2, 3, hair);
        px(11, 3, 2, 3, hair);
        px(5, 4, 2, 1, hairDark);
        px(9, 4, 2, 1, hairDark);
        px(5, 2, 5, 1, hairLight);
      } else if (hairStyle === 'bob') {
        px(4, 2, 8, 3, hair);
        px(3, 3, 2, 7, hair);
        px(11, 3, 2, 7, hair);
        px(3, 8, 2, 2, hairDark);
        px(11, 8, 2, 2, hairDark);
        px(5, 2, 6, 1, hairLight);
      } else if (hairStyle === 'long') {
        px(4, 2, 8, 3, hair);
        px(3, 3, 2, 9, hair);
        px(11, 3, 2, 9, hair);
        px(5, 2, 6, 1, hairLight);
        px(6, 4, 4, 1, hairDark);
      } else if (hairStyle === 'ponytail') {
        px(4, 2, 8, 3, hair);
        px(3, 3, 2, 3, hair);
        px(11, 3, 2, 3, hair);
        px(12, 4, 3, 6, OUTLINE);
        px(12, 5, 2, 4, hair);
        px(12, 5, 1, 1, accent);
        px(5, 2, 5, 1, hairLight);
      } else if (hairStyle === 'mohawk') {
        px(6, 0, 4, 4, OUTLINE);
        px(7, 0, 2, 4, hair);
        px(7, 0, 2, 1, hairLight);
        px(5, 3, 6, 1, hairDark);
      } else if (hairStyle === 'hood') {
        px(4, 2, 8, 2, jacket);
        px(5, 3, 6, 2, hair);
      }
    }

    // Headphones & Halo
    if (accessory === 'headphones') {
      px(2, 5, 2, 4, OUTLINE);
      px(12, 5, 2, 4, OUTLINE);
      px(2, 6, 2, 2, accent);
      px(12, 6, 2, 2, accent);
    }
    if (accessory === 'halo') {
      px(4, 0, 8, 1, '#FEF08A');
      px(5, 0, 6, 1, accentLight);
    }
  } else {
    // =========================================================================
    // SIDE PROFILE ('left' / 'right') STARDEW CHIBI SPRITE
    // =========================================================================
    const frontLegX = stepIndex > 0 ? 8 : stepIndex < 0 ? 5 : 7;
    const backLegX = stepIndex > 0 ? 5 : stepIndex < 0 ? 8 : 6;

    // Back leg
    spx(backLegX - 1, 17, 4, 5, OUTLINE);
    spx(backLegX, 17, 2, 3, pantsDark);
    spx(backLegX, 20, 2, 1, '#4A2C18');

    // Front leg
    spx(frontLegX - 1, 17, 4, 5, OUTLINE);
    spx(frontLegX, 17, 2, 3, pants);
    spx(frontLegX, 20, 2, 1, '#5C3A21');

    // Torso side profile
    spx(4, 11, 8, 7, OUTLINE);
    spx(5, 12, 6, 5, jacket);
    spx(5, 12, 6, 1, jacketLight);
    spx(8, 12, 2, 4, accent);
    spx(5, 16, 6, 1, '#4A2C18');
    if (accessory === 'apron') {
      spx(7, 13, 4, 4, '#FAF5E8');
    }
    if (accessory === 'scarf') {
      spx(4, 11, 8, 2, accent);
    }

    // Swinging side arm
    const armX = stepIndex > 0 ? 6 : stepIndex < 0 ? 8 : 7;
    spx(armX - 1, 12, 3, 5, OUTLINE);
    spx(armX, 13, 1, 2, jacketLight);
    spx(armX, 15, 1, 1, skin);

    // Side head silhouette
    spx(3, 2, 10, 9, OUTLINE);
    spx(4, 1, 8, 1, OUTLINE);
    spx(4, 3, 8, 8, skin);
    spx(5, 3, 6, 2, skinLight);
    spx(4, 10, 8, 1, skinDark);

    // Side rosy cheek + expressive single profile eye
    spx(9, 8, 2, 1, 'rgba(244, 114, 128, 0.42)');
    if (accessory === 'visor') {
      spx(8, 6, 4, 2, accent);
      spx(9, 6, 2, 1, '#FFFFFF');
    } else if (accessory === 'glasses') {
      spx(8, 6, 4, 2, '#BAE6FD');
      spx(10, 7, 1, 1, '#1E293B');
    } else if (!isBlinking) {
      spx(9, 6, 2, 2, '#1F140E');
      spx(9, 6, 1, 1, '#FFFFFF');
    } else {
      spx(9, 7, 2, 1, '#4A2C18');
    }

    // Side hair sweep
    if (hairStyle === 'hood') {
      spx(3, 2, 7, 9, jacket);
      spx(4, 2, 5, 2, jacketLight);
      spx(9, 3, 2, 2, hair);
    } else if (hairStyle === 'mohawk') {
      spx(5, 0, 5, 4, OUTLINE);
      spx(6, 0, 3, 4, hair);
      spx(6, 0, 3, 1, hairLight);
    } else if (hairStyle !== 'bald') {
      spx(4, 2, 8, 3, hair);
      spx(4, 3, 5, 6, hair);
      spx(5, 2, 5, 1, hairLight);
      if (hairStyle === 'long') {
        spx(3, 5, 4, 9, hair);
        spx(3, 11, 4, 3, hairDark);
      } else if (hairStyle === 'bob') {
        spx(3, 5, 4, 6, hair);
      } else if (hairStyle === 'ponytail') {
        spx(1, 5, 4, 6, OUTLINE);
        spx(2, 6, 2, 4, hair);
        spx(3, 6, 1, 1, accent);
      }
    }

    if (accessory === 'headphones') {
      spx(6, 5, 3, 4, OUTLINE);
      spx(7, 6, 1, 2, accent);
    }
    if (accessory === 'halo') {
      spx(4, 0, 8, 1, '#FEF08A');
    }
  }

  // ---- WARM STARDEW WOODEN-PARCHMENT RPG NAMEPLATE ----
  ctx.font =
    isSelected || isHovered
      ? '700 12px "Noto Sans SC", "PingFang SC", sans-serif'
      : '600 11px "Noto Sans SC", "PingFang SC", sans-serif';
  ctx.textAlign = 'center';
  const nameW = ctx.measureText(npc.name).width + 14;
  const rx = Math.round(nx - nameW / 2);
  const ry = ny + 7;

  // Drop shadow
  ctx.fillStyle = 'rgba(32, 18, 10, 0.42)';
  ctx.beginPath();
  ctx.roundRect(rx + 1, ry + 2, nameW, 18, 4);
  ctx.fill();

  // Warm parchment (selected) or cozy chestnut wood (normal)
  ctx.fillStyle = isSelected ? '#FFF4D2' : 'rgba(56, 33, 20, 0.90)';
  ctx.beginPath();
  ctx.roundRect(rx, ry, nameW, 18, 4);
  ctx.fill();

  ctx.strokeStyle = isSelected ? '#D97706' : isHovered ? '#FBBF24' : '#A66E3E';
  ctx.lineWidth = isSelected ? 1.6 : 1.1;
  ctx.stroke();

  ctx.fillStyle = isSelected ? '#451A03' : '#FFF8E7';
  ctx.fillText(npc.name, nx, ny + 20);
}

/**
 * Renders a cozy 16-bit Stardew-style collectible street prop with warm outline,
 * bobbing animation, and parchment tag.
 */
export function drawStardewProp(
  ctx: CanvasRenderingContext2D,
  prop: StreetProp,
  now: number,
  pulse: number,
  isNight: boolean,
) {
  const px = Math.round(prop.x);
  const py = Math.round(prop.y);
  const bob = Math.sin(now * 0.005 + px * 0.03) * 2.8;

  const accentMap: Record<StreetProp['kind'], string> = {
    chip: '#38BDF8',
    voucher: '#F59E0B',
    cat: '#FB923C',
    tape: '#F472B6',
    mystery_box: '#A78BFA',
  };
  const accent = accentMap[prop.kind];

  ctx.save();

  // Soft warm sparkle ring
  if (isNight) {
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(px, py - 6, 2, px, py - 6, 28);
    g.addColorStop(0, `${accent}48`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py - 6, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }

  ctx.strokeStyle = 'rgba(254, 240, 138, 0.78)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(px, py + 2, 13 + pulse * 4, 6 + pulse * 1.8, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Ground shadow
  ctx.fillStyle = 'rgba(38, 28, 18, 0.38)';
  ctx.beginPath();
  ctx.ellipse(px, py + 2, 9, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  const sy = Math.round(py - 10 + bob);

  if (prop.kind === 'cat') {
    // Adorable Stardew orange tabby cat with animated tail & ear twitch!
    const hop = Math.abs(Math.sin(now * 0.006 + px)) * 2;
    const cy = Math.round(py - 8 - hop);
    const tailWag = Math.round(Math.sin(now * 0.01) * 3);
    // Tail
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(px + 6, cy - 4 + tailWag, 7, 5);
    ctx.fillStyle = '#EA580C';
    ctx.fillRect(px + 7, cy - 3 + tailWag, 5, 3);
    // Body & head outline
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(px - 10, cy - 6, 18, 13);
    ctx.fillRect(px - 9, cy - 10, 4, 5);
    ctx.fillRect(px - 2, cy - 10, 4, 5);
    // Warm orange fur
    ctx.fillStyle = '#FB923C';
    ctx.fillRect(px - 8, cy - 4, 14, 9);
    ctx.fillRect(px - 8, cy - 8, 2, 4);
    ctx.fillRect(px - 1, cy - 8, 2, 4);
    // Cream belly & stripes
    ctx.fillStyle = '#FED7AA';
    ctx.fillRect(px - 6, cy + 2, 8, 3);
    ctx.fillStyle = '#C2410C';
    ctx.fillRect(px + 1, cy - 4, 4, 3);
    // Red collar with gold bell
    ctx.fillStyle = '#E11D48';
    ctx.fillRect(px - 7, cy + 1, 10, 2);
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(px - 4, cy + 2, 2, 2);
    // Sparkling eyes
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(px - 7, cy - 3, 2, 2);
    ctx.fillRect(px - 3, cy - 3, 2, 2);
  } else if (prop.kind === 'voucher') {
    // Golden town festival coupon
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(px - 12, sy - 8, 24, 16);
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(px - 10, sy - 6, 20, 12);
    ctx.fillStyle = '#FEF3C7';
    ctx.fillRect(px - 8, sy - 4, 11, 8);
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(px + 5, sy - 4, 3, 8);
  } else if (prop.kind === 'chip') {
    // Glowing blue starlight crystal / microchip
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(px - 10, sy - 8, 20, 16);
    ctx.fillStyle = '#0284C7';
    ctx.fillRect(px - 8, sy - 6, 16, 12);
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(px - 5, sy - 4, 10, 8);
    ctx.fillStyle = '#E0F2FE';
    ctx.fillRect(px - 3, sy - 2, 4, 3);
    ctx.fillStyle = '#FACC15';
    for (let i = -6; i <= 4; i += 4) {
      ctx.fillRect(px + i, sy - 10, 2, 2);
      ctx.fillRect(px + i, sy + 8, 2, 2);
    }
  } else if (prop.kind === 'tape') {
    // Retro music cassette
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(px - 12, sy - 8, 24, 16);
    ctx.fillStyle = '#DB2777';
    ctx.fillRect(px - 10, sy - 6, 20, 12);
    ctx.fillStyle = '#FFF1F2';
    ctx.fillRect(px - 8, sy - 4, 16, 6);
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(px - 5, sy - 3, 3, 3);
    ctx.fillRect(px + 2, sy - 3, 3, 3);
  } else {
    // Stardew-style mystery treasure gift box with gold ribbon
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(px - 10, sy - 10, 20, 20);
    ctx.fillStyle = '#8B5CF6';
    ctx.fillRect(px - 8, sy - 8, 16, 16);
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(px - 2, sy - 8, 4, 16);
    ctx.fillRect(px - 8, sy - 2, 16, 4);
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(px - 4, sy - 10, 8, 3);
  }

  // Warm Stardew wooden label tag
  ctx.font = '600 10px "Noto Sans SC", "PingFang SC", sans-serif';
  ctx.textAlign = 'center';
  const labelW = ctx.measureText(prop.label).width + 12;
  ctx.fillStyle = 'rgba(56, 33, 20, 0.92)';
  ctx.beginPath();
  ctx.roundRect(px - labelW / 2, py + 7, labelW, 15, 3);
  ctx.fill();
  ctx.strokeStyle = '#D4A36A';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#FFF8E7';
  ctx.fillText(prop.label, px, py + 18);

  ctx.restore();
}
