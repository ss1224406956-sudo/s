import { useEffect, useRef } from 'react';
import type { NpcAppearance } from '../types';
import { shadeHex } from '../canvas/stardewSprites';

interface NpcPixelAvatarProps {
  appearance: NpcAppearance;
  size?: number;
  className?: string;
}

const OUTLINE = '#2B1810';

/**
 * Renders a crisp 32x32 Stardew Valley-style RPG dialogue portrait
 * with warm pastoral sky backdrop, wooden portrait frame, 3-tone shaded hair,
 * sparkling eyes, rosy cheeks, and layered outfits matching the in-world sprite.
 */
export function NpcPixelAvatar({
  appearance,
  size = 44,
  className = '',
}: NpcPixelAvatarProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, 32, 32);

    const px = (x: number, y: number, w: number, h: number, color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
    };

    const { skin, hair, hairStyle, jacket, accent, accessory } = appearance;
    const skinLight = shadeHex(skin, 10);
    const skinDark = shadeHex(skin, -14);
    const hairLight = shadeHex(hair, 20);
    const hairDark = shadeHex(hair, -18);
    const jacketLight = shadeHex(jacket, 14);
    const jacketDark = shadeHex(jacket, -18);
    const accentLight = shadeHex(accent, 14);

    // 1. Warm Stardew Valley Portrait Backdrop (sunlit meadow sky + subtle horizon)
    px(0, 0, 32, 32, '#D8EDFF');
    px(0, 0, 32, 10, '#B9DDFB');
    px(0, 21, 32, 11, '#A7D78C');
    px(0, 25, 32, 7, '#7EB863');
    // Tiny soft pixel cloud
    px(4, 5, 6, 2, '#F4FAFF');
    px(5, 4, 4, 1, '#FFFFFF');
    px(23, 7, 5, 2, '#F4FAFF');

    // 2. Back hair / Hood silhouette
    if (hairStyle === 'long') {
      px(6, 7, 20, 22, OUTLINE);
      px(7, 8, 18, 21, hairDark);
      px(8, 8, 16, 20, hair);
    } else if (hairStyle === 'ponytail') {
      px(21, 10, 6, 12, OUTLINE);
      px(22, 11, 4, 10, hair);
      px(23, 12, 2, 8, hairDark);
      px(21, 11, 2, 2, accent);
    } else if (hairStyle === 'hood') {
      px(5, 4, 22, 20, OUTLINE);
      px(6, 5, 20, 19, jacketDark);
      px(7, 6, 18, 17, jacket);
    }

    // 3. Shoulders, Neck & Layered Outfit
    px(4, 23, 24, 9, OUTLINE);
    px(5, 24, 22, 8, jacket);
    px(6, 24, 20, 2, jacketLight);
    px(5, 29, 22, 3, jacketDark);
    // Shirt V-neck / Accent collar
    px(12, 24, 8, 8, accent);
    px(13, 24, 6, 2, accentLight);

    if (accessory === 'apron') {
      px(10, 26, 12, 6, '#FAF5E8');
      px(10, 24, 2, 3, '#FAF5E8');
      px(20, 24, 2, 3, '#FAF5E8');
    }
    if (accessory === 'scarf') {
      px(9, 22, 14, 4, OUTLINE);
      px(10, 23, 12, 2, accent);
      px(11, 23, 10, 1, accentLight);
      px(18, 25, 3, 5, accent);
    }
    if (accessory === 'badge') {
      px(20, 26, 3, 3, '#FACC15');
      px(20, 26, 1, 1, '#FEF9C3');
    }

    // Neck
    px(13, 20, 6, 4, skinDark);
    px(14, 20, 4, 3, skin);

    // 4. Head & Expressive Face
    px(8, 6, 16, 16, OUTLINE);
    px(9, 5, 14, 1, OUTLINE);
    px(10, 22, 12, 1, OUTLINE);
    // Ears
    px(7, 13, 2, 4, OUTLINE);
    px(23, 13, 2, 4, OUTLINE);
    px(8, 14, 1, 2, skinDark);
    px(23, 14, 1, 2, skinDark);
    // Skin base + soft lighting
    px(9, 7, 14, 14, skin);
    px(10, 8, 12, 4, skinLight);
    px(10, 20, 12, 1, skinDark);

    // Rosy cheeks
    px(10, 16, 3, 2, 'rgba(244, 114, 128, 0.45)');
    px(19, 16, 3, 2, 'rgba(244, 114, 128, 0.45)');

    // 5. Eyes / Glasses / Visor + Friendly Smile
    if (accessory === 'visor') {
      px(9, 13, 14, 4, OUTLINE);
      px(10, 14, 12, 2, accent);
      px(11, 14, 4, 1, '#FFFFFF');
    } else if (accessory === 'glasses') {
      px(10, 13, 5, 4, '#334155');
      px(17, 13, 5, 4, '#334155');
      px(11, 14, 3, 2, '#BAE6FD');
      px(18, 14, 3, 2, '#BAE6FD');
      px(12, 14, 1, 2, '#1E293B');
      px(19, 14, 1, 2, '#1E293B');
      px(15, 14, 2, 1, '#475569');
    } else {
      // Big expressive Stardew RPG eyes
      px(11, 13, 3, 4, '#1F140E');
      px(18, 13, 3, 4, '#1F140E');
      px(11, 15, 3, 1, '#4A3022');
      px(18, 15, 3, 1, '#4A3022');
      // Crisp white catchlights
      px(11, 13, 1, 2, '#FFFFFF');
      px(18, 13, 1, 2, '#FFFFFF');
      // Subtle eyebrows
      px(11, 11, 3, 1, hairDark);
      px(18, 11, 3, 1, hairDark);
    }

    // Friendly little smile
    px(14, 19, 4, 1, '#A86250');
    px(13, 18, 1, 1, '#C47B68');
    px(18, 18, 1, 1, '#C47B68');

    // 6. Layered Hair Front Bangs & Highlights
    if (hairStyle === 'short') {
      px(8, 5, 16, 6, hair);
      px(8, 7, 2, 6, hair);
      px(22, 7, 2, 6, hair);
      px(10, 10, 3, 2, hair);
      px(15, 10, 3, 1, hairDark);
      px(19, 10, 3, 2, hair);
      px(10, 6, 10, 2, hairLight);
    } else if (hairStyle === 'bob') {
      px(8, 5, 16, 6, hair);
      px(7, 7, 3, 13, hair);
      px(22, 7, 3, 13, hair);
      px(7, 17, 3, 3, hairDark);
      px(22, 17, 3, 3, hairDark);
      px(10, 6, 12, 2, hairLight);
      px(11, 10, 10, 1, hairDark);
    } else if (hairStyle === 'long') {
      px(8, 5, 16, 6, hair);
      px(7, 7, 3, 16, hair);
      px(22, 7, 3, 16, hair);
      px(10, 6, 12, 2, hairLight);
      px(11, 10, 4, 1, hairDark);
      px(17, 10, 4, 1, hairDark);
    } else if (hairStyle === 'ponytail') {
      px(8, 5, 16, 6, hair);
      px(8, 7, 2, 5, hair);
      px(22, 7, 2, 5, hair);
      px(10, 6, 10, 2, hairLight);
    } else if (hairStyle === 'mohawk') {
      px(13, 1, 6, 9, OUTLINE);
      px(14, 2, 4, 7, hair);
      px(15, 2, 2, 3, hairLight);
      px(11, 7, 10, 2, hairDark);
    } else if (hairStyle === 'hood') {
      px(9, 6, 14, 3, jacket);
      px(10, 8, 12, 3, hair);
      px(11, 8, 8, 1, hairLight);
    }

    // 7. Headphones & Halo
    if (accessory === 'headphones') {
      px(6, 11, 3, 6, OUTLINE);
      px(23, 11, 3, 6, OUTLINE);
      px(7, 12, 1, 4, accent);
      px(24, 12, 1, 4, accent);
    }
    if (accessory === 'halo') {
      px(10, 2, 12, 2, '#FEF08A');
      px(11, 2, 10, 1, '#FFFFFF');
    }

    // 8. Classic Stardew Valley Warm Oak Portrait Border
    ctx.strokeStyle = '#8C5327';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, 30, 30);
    ctx.strokeStyle = '#E8C58E';
    ctx.lineWidth = 1;
    ctx.strokeRect(2.5, 2.5, 27, 27);
  }, [appearance]);

  return (
    <canvas
      ref={canvasRef}
      width={32}
      height={32}
      style={{ width: size, height: size }}
      className={`pixel-canvas rounded-md shrink-0 ${className}`}
      aria-hidden="true"
    />
  );
}
