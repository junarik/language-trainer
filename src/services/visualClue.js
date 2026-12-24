// Visual Clue is a dedicated mode, not a random addition to text-only practice.
// Existing WebP assets stay readable. New illustrations use a bounded static SVG.
import { validSvgIllustrationPhoto } from './svgIllustration.js';
export const VISUAL_CLUE_TYPE = 'illustration';
export const VISUAL_CLUE_IMAGE_LIMIT = 160 * 1024;
export const isVisualClueQueue = queue => Array.isArray(queue) && queue.length > 0 && queue.every(word => word.q?.type === 'photo');

// Accept validated static SVGs and older bounded WebP illustrations, not external URLs.
export function validIllustrationPhoto(value) {
  if (validSvgIllustrationPhoto(value)) return true;
  const prefix = 'data:image/webp;base64,';
  if (typeof value !== 'string' || !value.startsWith(prefix) || value.length > prefix.length + 4 * Math.ceil(VISUAL_CLUE_IMAGE_LIMIT / 3)) return false;
  const encoded = value.slice(prefix.length);
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded) || encoded.length % 4) return false;
  try {
    const bytes = atob(encoded);
    if (bytes.length < 20 || bytes.length > VISUAL_CLUE_IMAGE_LIMIT || bytes.slice(0, 4) !== 'RIFF' || bytes.slice(8, 12) !== 'WEBP') return false;
    const size = offset => (bytes.charCodeAt(offset) + bytes.charCodeAt(offset+1)*256 + bytes.charCodeAt(offset+2)*65536 + bytes.charCodeAt(offset+3)*16777216);
    if (size(4) + 8 !== bytes.length) return false;
    let hasImage = false;
    for (let offset = 12; offset + 8 <= bytes.length;) {
      const kind = bytes.slice(offset, offset+4), length = size(offset+4);
      if (kind === 'ANIM' || kind === 'ANMF' || offset+8+length > bytes.length) return false;
      if (kind === 'VP8 ' || kind === 'VP8L') hasImage = true;
      offset += 8 + length + (length % 2);
      if (offset > bytes.length || (offset !== bytes.length && offset+8 > bytes.length)) return false;
    }
    return hasImage;
  } catch { return false; }
}
