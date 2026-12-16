// Generated SVG is displayed only as an image (never inserted as live DOM).
// Allow ordinary SVG artwork without imposing a drawing dialect or size limit.
// Retain basic XML integrity checks and reject active content and external links.
const namespace = 'http://www.w3.org/2000/svg';
const prefix = 'data:image/svg+xml;base64,';
const name = '[A-Za-z_][\\w.:-]*';
const attribute = new RegExp(`\\s+(${name})\\s*=\\s*(?:"([^"<]*)"|'([^'<]*)')`, 'gy');
const entity = /&(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-f]+);/gi;
const validEntities = value => !value.replace(entity, '').includes('&');
const localUrls = value => !/@import|\\/i.test(value) && [...value.matchAll(/url\s*\(([^)]*)\)/gi)].every(m => /^['"]?#[\w.:-]+['"]?$/.test(m[1].trim()));
function inspectSvg(value) {
  if (typeof value !== 'string' || /<!\s*(?:DOCTYPE|ENTITY)/i.test(value)) return null;
  const tokens = /<!--[^]*?-->|<\?xml\s+[^?]*\?>|<!\[CDATA\[[^]*?\]\]>|<\/?[A-Za-z_](?:[^<>"']|"[^"<]*"|'[^'<]*')*>/g;
  const stack = [];
  let cursor = 0, root = null, match;
  while ((match = tokens.exec(value))) {
    const text = value.slice(cursor, match.index);
    if (text.includes('<') || !validEntities(text) || (!stack.length && text.trim()) || (stack.at(-1) === 'style' && !localUrls(text))) return null;
    cursor = tokens.lastIndex;
    const token = match[0];
    if (token.startsWith('<!--')) continue;
    if (token.startsWith('<?')) { if (root || match.index !== 0) return null; continue; }
    if (token.startsWith('<![')) { if (!stack.length || (stack.at(-1) === 'style' && !localUrls(token.slice(9,-3)))) return null; continue; }
    const closing = new RegExp(`^</(${name})\\s*>$`).exec(token);
    if (closing) { if (stack.pop() !== closing[1]) return null; continue; }
    const start = new RegExp(`^<(${name})([\\s\\S]*?)(/?)>$`).exec(token);
    if (!start) return null;
    const [,tag,source,self] = start;
    const local = tag.split(':').at(-1).toLowerCase();
    if (['script','foreignobject','iframe','object','embed','a','animate','animatetransform','animatemotion','set','discard'].includes(local)) return null;
    const attrs = new Map();
    attribute.lastIndex = 0;
    let end = 0, a;
    while ((a = attribute.exec(source))) {
      const key = a[1], val = a[2] ?? a[3];
      const attrLocal = key.split(':').at(-1).toLowerCase();
      if (attrs.has(key) || !validEntities(val) || /^on/i.test(attrLocal) || key === 'xml:base') return null;
      if (['href','src'].includes(attrLocal) && !/^#[\w.:-]+$/.test(val)) return null;
      if (!key.startsWith('xmlns') && (!localUrls(val) || /(?:url\s*\(|@import)/i.test(val.replace(entity, '')) && val.includes('&'))) return null;
      attrs.set(key,val);
      end = attribute.lastIndex;
    }
    if (source.slice(end).trim()) return null;
    if (!stack.length) {
      if (root || tag !== 'svg' || self || (attrs.has('xmlns') && attrs.get('xmlns') !== namespace)) return null;
      root = { index: match.index + 4, missingNamespace: !attrs.has('xmlns') };
    }
    if (!self) stack.push(tag);
  }
  return root && !stack.length && !value.slice(cursor).trim() ? root : null;
}
export function validIllustrationSvg(value) { return Boolean(inspectSvg(value)); }
function encode(svg) {
  const bytes = new TextEncoder().encode(svg);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(binary);
}
export function svgIllustrationPhoto(svg) {
  const root = inspectSvg(svg);
  if (!root) return null;
  if (root.missingNamespace) svg = svg.slice(0,root.index) + ` xmlns="${namespace}"` + svg.slice(root.index);
  return prefix + encode(svg);
}
export function validSvgIllustrationPhoto(value) {
  if (typeof value !== 'string' || !value.startsWith(prefix)) return false;
  const data = value.slice(prefix.length);
  if (data.length % 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) return false;
  try {
    const binary = atob(data);
    const svg = new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(binary, c => c.charCodeAt(0)));
    return btoa(binary) === data && validIllustrationSvg(svg);
  } catch { return false; }
}
