import { pwaIcon } from '@/lib/pwa-icon';

export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

/** Значок на домашнем экране iPhone (apple-touch-icon). */
export default function AppleIcon() {
  return pwaIcon(180, 0.14);
}
