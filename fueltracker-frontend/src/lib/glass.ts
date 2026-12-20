// Cristal líquido: el borde de cada pieza [data-glass] curva lo que hay detrás,
// como una lente. Solo Chromium admite filtros SVG en backdrop-filter; en los
// demás queda el cristal esmerilado que define el CSS.
const NS = 'http://www.w3.org/2000/svg';
const BEZEL = 18; // ancho del canto curvo, en px
const MAX_HEIGHT = 1400; // más alto que eso ya no es una pieza, es la página

interface Piece { stop: () => void }

const pieces = new Map<HTMLElement, Piece>();
let defs: SVGSVGElement;
let serial = 0;

export function startGlass(): void {
  if (!('userAgentData' in navigator) || matchMedia('(prefers-reduced-transparency: reduce)').matches) return;
  defs = document.createElementNS(NS, 'svg');
  defs.setAttribute('aria-hidden', 'true');
  defs.style.cssText = 'position:absolute;width:0;height:0;pointer-events:none';
  document.body.append(defs);
  new MutationObserver(scan).observe(document.body, { childList: true, subtree: true });
  scan();
}

function scan(): void {
  for (const [el, piece] of pieces) {
    if (el.isConnected) continue;
    piece.stop();
    pieces.delete(el);
  }
  document.querySelectorAll<HTMLElement>('[data-glass]').forEach((el) => { if (!pieces.has(el)) add(el); });
}

function add(el: HTMLElement): void {
  const filter = document.createElementNS(NS, 'filter');
  const id = `glass-${++serial}`;
  filter.id = id;
  filter.setAttribute('filterUnits', 'userSpaceOnUse');
  filter.setAttribute('color-interpolation-filters', 'sRGB');
  defs.append(filter);
  let size = '';
  let timer = 0;
  const draw = () => {
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    if (!w || !h || size === `${w}x${h}`) return;
    size = `${w}x${h}`;
    if (h > MAX_HEIGHT) { el.style.backdropFilter = 'none'; return; }
    const radius = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, w / 2, h / 2);
    for (const [k, v] of Object.entries({ x: 0, y: 0, width: w, height: h })) filter.setAttribute(k, String(v));
    // data-glass es el desenfoque: poco en piezas pequeñas, más donde hay que leer.
    filter.innerHTML = `
      <feGaussianBlur in="SourceGraphic" stdDeviation="${Number(el.dataset.glass) || 3}" result="soft"/>
      <feImage href="${lens(w, h, radius)}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="lens"/>
      <feDisplacementMap in="soft" in2="lens" scale="90" xChannelSelector="R" yChannelSelector="G"/>`;
    el.style.backdropFilter = `url(#${id}) saturate(1.5)`;
  };
  // La primera vez, al momento; al redimensionar, cuando la ventana se queda quieta.
  const observer = new ResizeObserver(() => {
    clearTimeout(timer);
    if (size) timer = window.setTimeout(draw, 120); else draw();
  });
  observer.observe(el);
  pieces.set(el, { stop: () => { clearTimeout(timer); observer.disconnect(); filter.remove(); } });
}

/** Mapa de desplazamiento: gris neutro en el centro; en el canto apunta hacia dentro, más cuanto más cerca del filo. */
function lens(w: number, h: number, radius: number): string {
  const s = w * h > 250_000 ? 0.5 : 1;
  const [cw, ch] = [Math.ceil(w * s), Math.ceil(h * s)];
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const g = canvas.getContext('2d')!;
  const image = g.createImageData(cw, ch);
  const data = image.data;
  for (let py = 0, i = 0; py < ch; py++) {
    for (let px = 0; px < cw; px++, i += 4) {
      const x = (px + 0.5) / s - w / 2;
      const y = (py + 0.5) / s - h / 2;
      const qx = Math.abs(x) - w / 2 + radius;
      const qy = Math.abs(y) - h / 2 + radius;
      const corner = qx > 0 && qy > 0;
      const reach = corner ? Math.hypot(qx, qy) : Math.max(qx, qy);
      const t = Math.max(0, Math.min(1, 1 - (radius - reach) / BEZEL)) ** 2;
      const nx = corner ? qx / reach : qx > qy ? 1 : 0;
      const ny = corner ? qy / reach : qx > qy ? 0 : 1;
      data[i] = 128 - Math.sign(x) * nx * t * 127;
      data[i + 1] = 128 - Math.sign(y) * ny * t * 127;
      data[i + 2] = 128;
      data[i + 3] = 255;
    }
  }
  g.putImageData(image, 0, 0);
  return canvas.toDataURL();
}
