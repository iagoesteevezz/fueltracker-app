import { html, mount, type SafeHtml } from '../lib/html';

export interface Point { label: string; tick: string; value: number | null; text: string }

const PAD = { top: 18, right: 8, bottom: 28, left: 46 };

/** Gráfica SVG de barras o de línea. Se redibuja al ancho real, así el texto nunca se deforma. */
export class Chart {
  private points: Point[] = [];
  private kind: 'bars' | 'line' = 'bars';
  private tick = (v: number): string => String(v);
  private readonly tip = document.createElement('div');
  private readonly canvas = document.createElement('div');
  private readonly observer = new ResizeObserver(() => this.draw());
  private width = 0;

  constructor(private readonly root: HTMLElement) {
    root.classList.add('chart');
    root.setAttribute('role', 'img');
    this.tip.className = 'chart__tip';
    this.tip.hidden = true;
    root.append(this.canvas, this.tip);
    this.observer.observe(root);
    root.addEventListener('pointermove', (e) => this.hover(e.clientX));
    root.addEventListener('pointerdown', (e) => this.hover(e.clientX));
    root.addEventListener('pointerleave', () => this.select(-1));
  }

  set(kind: 'bars' | 'line', points: Point[], tick: (v: number) => string, label: string): void {
    this.kind = kind;
    this.points = points;
    this.tick = tick;
    this.width = 0;
    const read = points.filter((p) => p.value !== null).map((p) => `${p.label}: ${p.text}`).join('; ');
    this.root.setAttribute('aria-label', `${label}. ${read}`);
    this.draw();
  }

  dispose(): void { this.observer.disconnect(); }

  private x(i: number): number {
    return PAD.left + ((i + 0.5) / this.points.length) * (this.width - PAD.left - PAD.right);
  }

  private draw(): void {
    const width = Math.round(this.root.clientWidth);
    if (!width || width === this.width || !this.points.length) return;
    this.width = width;
    const height = width > 560 ? 460 : 320;
    this.select(-1);

    const bars = this.kind === 'bars';
    const values = this.points.flatMap((p) => (p.value === null ? [] : [p.value]));
    const high = Math.max(...values, bars ? 1 : 0);
    const low = bars ? 0 : Math.min(...values);
    const step = niceStep((high - low || high * 0.2 || 1) / 4);
    const min = bars ? 0 : Math.max(0, Math.floor(low / step - 0.25) * step);
    const max = Math.ceil(high / step + 0.05) * step;
    const base = height - PAD.bottom;
    const y = (v: number) => base - ((v - min) / (max - min)) * (base - PAD.top);
    const ticks = Array.from({ length: Math.round((max - min) / step) + 1 }, (_, i) => min + i * step);
    const slot = (width - PAD.left - PAD.right) / this.points.length;
    const every = Math.ceil(40 / slot);
    const last = this.points.length - 1;

    let marks: SafeHtml;
    if (bars) {
      const w = Math.min(slot * 0.62, 56);
      marks = html`${this.points.map((p, i) => {
        if (!p.value) return null;
        const top = y(p.value);
        return html`<path class="chart__bar ${i === last && 'is-now'}" data-i="${i}" d="M${this.x(i) - w / 2} ${base}V${top}h${w}V${base}Z"/>`;
      })}`;
    } else {
      const line = this.points.map((p, i) => `${i ? 'L' : 'M'}${this.x(i).toFixed(1)} ${y(p.value!).toFixed(1)}`).join('');
      marks = html`<path class="chart__line" d="${line}"/>
        ${this.points.map((p, i) => html`<circle class="chart__dot" data-i="${i}" cx="${this.x(i)}" cy="${y(p.value!)}" r="${slot > 14 ? 4 : 2.5}"/>`)}`;
    }

    mount(this.canvas, html`<svg width="${width}" height="${height}" aria-hidden="true">
      ${ticks.map((t) => html`<line class="chart__grid" x1="${PAD.left}" x2="${width - PAD.right}" y1="${y(t)}" y2="${y(t)}"/>
        <text x="${PAD.left - 8}" y="${y(t) + 4}" text-anchor="end">${this.tick(t)}</text>`)}
      ${marks}
      ${this.points.map((p, i) => (last - i) % every === 0 && html`<text x="${this.x(i)}" y="${height - 8}" text-anchor="middle">${p.tick}</text>`)}
    </svg>`);
  }

  private hover(clientX: number): void {
    if (!this.width) return;
    const x = clientX - this.root.getBoundingClientRect().left;
    const i = Math.floor(((x - PAD.left) / (this.width - PAD.left - PAD.right)) * this.points.length);
    this.select(i >= 0 && i < this.points.length ? i : -1);
  }

  private select(i: number): void {
    this.canvas.querySelectorAll<SVGElement>('[data-i]').forEach((m) => m.classList.toggle('is-active', Number(m.dataset.i) === i));
    this.tip.hidden = i < 0;
    if (i < 0) return;
    const p = this.points[i];
    mount(this.tip, html`<b>${p.text}</b>${p.label}`);
    const half = this.tip.offsetWidth / 2;
    this.tip.style.left = `${Math.min(Math.max(this.x(i), half), this.width - half)}px`;
  }
}

function niceStep(raw: number): number {
  const power = 10 ** Math.floor(Math.log10(raw));
  return ([1, 2, 2.5, 5].find((m) => m * power >= raw) ?? 10) * power;
}
