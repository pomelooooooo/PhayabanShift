import type { AvatarAdjustState, AvatarConfig, MediaGalleryItem } from '../types';

export interface KawaiiAvatarPreset {
  id: string;
  name: string;
  img: string;
}

export const KAWAII_AVATARS: KawaiiAvatarPreset[] = [
  { id: 'kitty', name: 'Ribbon Kitty', img: './icons/avatars/kitty.jpg' },
  { id: 'melody', name: 'Pink Bunny', img: './icons/avatars/melody.jpg' },
  { id: 'cinnamo', name: 'Fluffy Pup', img: './icons/avatars/cinnamo.jpg' },
  { id: 'kuromi', name: 'Lilac Bunny', img: './icons/avatars/kuromi.jpg' },
  { id: 'purin', name: 'Pudding Pup', img: './icons/avatars/purin.jpg' },
  { id: 'keroppi', name: 'Mint Froggy', img: './icons/avatars/keroppi.jpg' },
];

export function getAvatarPresetById(id?: string): KawaiiAvatarPreset {
  return KAWAII_AVATARS.find((a) => a.id === id) || KAWAII_AVATARS[0];
}

export function resolveAvatarSrc(
  avatar: AvatarConfig | undefined,
  galleryItems: MediaGalleryItem[] = []
): string {
  if (avatar?.type === 'custom' && avatar.value) {
    return avatar.value;
  }
  if (avatar?.type === 'gallery' && avatar.value) {
    const found = galleryItems.find((item) => item.id === avatar.value);
    if (found?.dataUrl) return found.dataUrl;
  }
  return getAvatarPresetById(avatar?.value || 'kitty').img;
}

export function cropAvatarFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file || !file.type || !file.type.startsWith('image/')) {
      reject(new Error('กรุณาเลือกไฟล์รูปภาพ (JPG, PNG, WebP)'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์รูปได้'));
    reader.onload = (e) => {
      const img = new Image();
      img.onerror = () => reject(new Error('ไฟล์รูปภาพไม่รองรับ'));
      img.onload = () => {
        const size = 256;
        const minSide = Math.min(img.width, img.height);
        const sx = Math.floor((img.width - minSide) / 2);
        const sy = Math.floor((img.height - minSide) / 2);
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('เบราว์เซอร์ไม่รองรับการครอปรูปภาพ'));
          return;
        }
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      };
      img.src = String(e.target?.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export function renderAdjustedAvatar(
  imgSrc: string,
  adjust: AvatarAdjustState,
  bgColor = '#fce8ec'
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onerror = () => reject(new Error('ไฟล์รูปภาพไม่รองรับ'));
    img.onload = () => {
      const size = 512;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('เบราว์เซอร์ไม่รองรับการครอปรูปภาพ'));
        return;
      }

      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, size, size);

      const normRot = ((Math.round((adjust.rotation || 0) / 90) * 90) % 360 + 360) % 360;
      const swap = normRot === 90 || normRot === 270;
      const effW = swap ? img.height : img.width;
      const effH = swap ? img.width : img.height;
      const baseScale = Math.max(size / Math.max(effW, 1), size / Math.max(effH, 1));
      const userScale = Math.max(0.5, Math.min(3, adjust.scale || 1));
      const totalScale = baseScale * userScale;

      ctx.save();
      ctx.translate(
        size / 2 + (adjust.offsetX || 0) * size,
        size / 2 + (adjust.offsetY || 0) * size
      );
      ctx.rotate((normRot * Math.PI) / 180);
      ctx.scale(totalScale, totalScale);
      ctx.drawImage(img, -img.width / 2, -img.height / 2);
      ctx.restore();

      resolve(canvas.toDataURL('image/jpeg', 0.88));
    };
    img.src = imgSrc;
  });
}
