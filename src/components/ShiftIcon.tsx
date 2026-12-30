import React from 'react';
import {
  Briefcase,
  Clock,
  CloudSun,
  Coffee,
  Flower2,
  Heart,
  Moon,
  PhoneCall,
  Shield,
  Sparkles,
  Star,
  Stethoscope,
  Sun,
  Zap,
} from 'lucide-react';
import type { ShiftIconName } from '../types';

export interface ShiftIconOption {
  name: ShiftIconName;
  label: string;
}

export const SHIFT_ICON_OPTIONS: ShiftIconOption[] = [
  { name: 'sun', label: 'เช้า' },
  { name: 'cloudSun', label: 'บ่าย' },
  { name: 'moon', label: 'ดึก' },
  { name: 'sparkle', label: 'OT' },
  { name: 'cup', label: 'พัก' },
  { name: 'flower', label: 'ลา' },
  { name: 'star', label: 'พิเศษ' },
  { name: 'heart', label: 'ดูแล' },
  { name: 'stethoscope', label: 'ตรวจ' },
  { name: 'clock', label: 'กะสั้น' },
  { name: 'briefcase', label: 'อบรม' },
  { name: 'phone', label: 'On-call' },
  { name: 'shield', label: 'ICU' },
  { name: 'zap', label: 'ฉุกเฉิน' },
];

export function isCustomShiftIcon(name?: string): boolean {
  if (!name) return false;
  return name.startsWith('data:image/') || name.startsWith('emoji:') || name.startsWith('http');
}

export function extractCustomEmoji(name?: string): string {
  if (!name || !name.startsWith('emoji:')) return '';
  return name.slice(6);
}

/** Compress an uploaded icon file into a crisp lightweight 72x72 square PNG data URL */
export function compressCustomShiftIconFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const size = 72;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          reject(new Error('Canvas not supported'));
          return;
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        const minSide = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
        const sx = ((img.naturalWidth || img.width) - minSide) / 2;
        const sy = ((img.naturalHeight || img.height) - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        URL.revokeObjectURL(objectUrl);
        resolve(canvas.toDataURL('image/png'));
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Failed to load image'));
    };
    img.src = objectUrl;
  });
}

export interface ShiftIconProps {
  name?: ShiftIconName;
  size?: number;
  className?: string;
}

export const ShiftIcon: React.FC<ShiftIconProps> = ({
  name = 'sparkle',
  size = 14,
  className,
}) => {
  if (typeof name === 'string' && (name.startsWith('data:image/') || name.startsWith('http'))) {
    return (
      <img
        src={name}
        alt=""
        aria-hidden="true"
        draggable={false}
        className={`shift-custom-icon-img${className ? ` ${className}` : ''}`}
        style={{ width: size, height: size }}
      />
    );
  }

  if (typeof name === 'string' && name.startsWith('emoji:')) {
    const glyph = name.slice(6).trim();
    if (glyph) {
      return (
        <span
          aria-hidden="true"
          className={`shift-custom-icon-emoji${className ? ` ${className}` : ''}`}
          style={{ fontSize: Math.max(11, Math.round(size * 0.95)), lineHeight: 1 }}
        >
          {glyph}
        </span>
      );
    }
  }

  const props = { size, strokeWidth: 2.1, className, 'aria-hidden': true as const };

  switch (name) {
    case 'sun':
      return <Sun {...props} />;
    case 'cloudSun':
      return <CloudSun {...props} />;
    case 'moon':
      return <Moon {...props} />;
    case 'sparkle':
      return <Sparkles {...props} />;
    case 'cup':
      return <Coffee {...props} />;
    case 'flower':
      return <Flower2 {...props} />;
    case 'heart':
      return <Heart {...props} />;
    case 'stethoscope':
      return <Stethoscope {...props} />;
    case 'clock':
      return <Clock {...props} />;
    case 'briefcase':
      return <Briefcase {...props} />;
    case 'phone':
      return <PhoneCall {...props} />;
    case 'shield':
      return <Shield {...props} />;
    case 'zap':
      return <Zap {...props} />;
    case 'star':
    default:
      return <Star {...props} />;
  }
};
