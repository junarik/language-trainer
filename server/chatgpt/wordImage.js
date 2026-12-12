import { ConnectionError } from './protocol.js';
import { buildWordImagePrompt } from '../../src/services/wordImagePrompt.js';

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_IMAGE_REQUEST_BYTES = 8 * 1024 * 1024;

// Only local image data, never a remote URL or an arbitrary file attachment.
export function validateWordImage(dataUrl) {
  const match = typeof dataUrl === 'string' && /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUrl);
  if (!match || match[2].length % 4) throw new ConnectionError('invalid_word_image');
  const bytes = Buffer.from(match[2], 'base64');
  if (bytes.length > MAX_IMAGE_BYTES) throw new ConnectionError('word_image_too_large', 413);
  const png = bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  const jpeg = bytes.length >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  const webp = bytes.length >= 12 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
  if (!( { png, jpeg, webp }[match[1]] )) throw new ConnectionError('invalid_word_image');
  return dataUrl;
}

export function wordImageInput(dataUrl, language) {
  if (!['de', 'en'].includes(language)) throw new ConnectionError('invalid_request');
  return [{ role:'user', content:[
    { type:'input_text', text:buildWordImagePrompt(language) },
    { type:'input_image', image_url:validateWordImage(dataUrl), detail:'high' }
  ] }];
}
