// A deliberately small, static SVG dialect for untrusted model output.
// Validate the entire XML grammar we accept, in both Node and the browser.
// Never insert the markup into the DOM; only use the validated image data URL.
export const MAX_SVG_CHARS = 6000;
const namespace = 'http://www.w3.org/2000/svg';
const prefix = 'data:image/svg+xml;base64,';
const shapes = new Set(['path','rect','circle','ellipse','line','polyline','polygon']);
const numeric = '[+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)(?:[eE][+-]?\\d+)?';
const numberPattern = new RegExp(`^${numeric}$`);
const number = v => numberPattern.test(v) && Number.isFinite(+v) && Math.abs(+v) <= 100000;
const numbers = v => v.trim().split(/[ ,\t\r\n]+/).filter(Boolean);
const numericList = v => numbers(v).length > 0 && numbers(v).every(number);
const paint = v => /^(?:none|#[0-9a-fA-F]{3}(?:[0-9a-fA-F]{3})?|[a-zA-Z]{1,24})$/.test(v);
const unit = v => number(v) && +v >= 0 && +v <= 1;
const geometry = {
  path: ['d'], rect: ['x','y','width','height','rx','ry'], circle: ['cx','cy','r'],
  ellipse: ['cx','cy','rx','ry'], line: ['x1','y1','x2','y2'], polyline: ['points'], polygon: ['points']
};
function transform(v) {
  const re = /\s*(translate|scale|rotate|matrix|skewX|skewY)\s*\(([^()]*)\)\s*,?/gy;
  let end = 0, m;
  while ((m = re.exec(v))) {
    const n = numbers(m[2]);
    const lengths = {translate:[1,2],scale:[1,2],rotate:[1,3],matrix:[6],skewX:[1],skewY:[1]};
    if (!lengths[m[1]].includes(n.length) || !n.every(number)) return false;
    end = re.lastIndex;
  }
  return end > 0 && end === v.length;
}
function validAttribute(tag, name, value) {
  if (name === 'xmlns') return tag === 'svg' && value === namespace;
  if (name === 'viewBox') {
    const n = numbers(value);
    return tag === 'svg' && n.length === 4 && n.every(number) && +n[2] > 0 && +n[3] > 0;
  }
  if (tag === 'svg' && ['width','height'].includes(name)) return number(value) && +value > 0 && +value <= 2048;
  if (['fill','stroke'].includes(name)) return paint(value);
  if (['opacity','fill-opacity','stroke-opacity'].includes(name)) return unit(value);
  if (['stroke-width','stroke-miterlimit'].includes(name)) return number(value) && +value >= 0;
  if (name === 'stroke-linecap') return ['butt','round','square'].includes(value);
  if (name === 'stroke-linejoin') return ['miter','round','bevel'].includes(value);
  if (name === 'fill-rule') return ['nonzero','evenodd'].includes(value);
  if (name === 'transform') return tag !== 'svg' && transform(value);
  if (name === 'stroke-dasharray') return value === 'none' || (numericList(value) && numbers(value).every(n => +n >= 0));
  if (!geometry[tag]?.includes(name)) return false;
  if (name === 'd') return /^[Mm][\d\s.,+\-eEaAcChHlLmMqQsStTvVzZ]+$/.test(value) && [...value.matchAll(new RegExp(numeric,'g'))].every(m => number(m[0]));
  if (name === 'points') return numericList(value) && numbers(value).length >= 4 && numbers(value).length % 2 === 0;
  return number(value) && (!['width','height','r','rx','ry'].includes(name) || +value >= 0);
}
function drawable(tag, attrs) {
  const positive = k => +attrs[k] > 0;
  if (tag === 'rect') return positive('width') && positive('height');
  if (tag === 'circle') return positive('r');
  if (tag === 'ellipse') return positive('rx') && positive('ry');
  if (tag === 'line') return ['x1','y1','x2','y2'].every(k => Object.hasOwn(attrs,k));
  if (tag === 'path') return typeof attrs.d === 'string';
  return typeof attrs.points === 'string';
}
export function validIllustrationSvg(value) {
  if (typeof value !== 'string' || value.length > MAX_SVG_CHARS || !/^[\x09\x0a\x0d\x20-\x7e]+$/.test(value) || /[&]/.test(value)) return false;
  // No declarations, entities, comments, namespaces other than the root SVG,
  // text, event handlers, style, links, CSS, filters, animation or foreign content.
  const token = /<\/?[A-Za-z][A-Za-z0-9-]*(?:\s+[^<>]*?)?\s*\/?>/g;
  const stack = [];
  let cursor = 0, root = false, drawing = 0, count = 0, m;
  while ((m = token.exec(value))) {
    if (value.slice(cursor,m.index).trim() || ++count > 300) return false;
    cursor = token.lastIndex;
    const closing = /^<\/([A-Za-z]+)\s*>$/.exec(m[0]);
    if (closing) { if (stack.pop() !== closing[1]) return false; continue; }
    const start = /^<([A-Za-z]+)([\s\S]*?)(\/?)>$/.exec(m[0]);
    if (!start) return false;
    const [,tag,source,self] = start;
    if (!stack.length) { if (root || tag !== 'svg' || self) return false; root = true; }
    else if (tag === 'svg' || (stack.at(-1) !== 'svg' && stack.at(-1) !== 'g') || (tag !== 'g' && !shapes.has(tag))) return false;
    const attrs = Object.create(null);
    const attr = /\s+([A-Za-z][A-Za-z0-9-]*)\s*=\s*(?:"([^"<>]*)"|'([^'<>]*)')/gy;
    let end = 0, a;
    while ((a = attr.exec(source))) {
      const val = a[2] ?? a[3];
      if (Object.hasOwn(attrs,a[1]) || !validAttribute(tag,a[1],val)) return false;
      attrs[a[1]] = val;
      end = attr.lastIndex;
    }
    if (source.slice(end).trim()) return false;
    if (tag === 'svg' && (attrs.xmlns !== namespace || !attrs.viewBox)) return false;
    if (shapes.has(tag)) { if (!drawable(tag,attrs)) return false; drawing++; }
    if (!self) stack.push(tag);
    if (stack.length > 12) return false;
  }
  return root && stack.length === 0 && drawing > 0 && !value.slice(cursor).trim();
}
export function svgIllustrationPhoto(svg) {
  return validIllustrationSvg(svg) ? prefix + btoa(svg) : null;
}
export function validSvgIllustrationPhoto(value) {
  if (typeof value !== 'string' || !value.startsWith(prefix)) return false;
  const data = value.slice(prefix.length);
  if (data.length > 4 * Math.ceil(MAX_SVG_CHARS/3) || data.length % 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) return false;
  try { const svg = atob(data); return btoa(svg) === data && validIllustrationSvg(svg); } catch { return false; }
}
