/** HTML ya escapado. Solo lo crean html`` y raw(), así que nada del usuario se cuela como marcado. */
export class SafeHtml {
  constructor(readonly value: string) {}
  toString(): string { return this.value; }
}

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escape = (v: unknown): string => String(v).replace(/[&<>"']/g, (c) => ENTITIES[c]);

const render = (v: unknown): string => {
  if (v === null || v === undefined || v === false) return '';
  if (v instanceof SafeHtml) return v.value;
  if (Array.isArray(v)) return v.map(render).join('');
  return escape(v);
};

export const html = (parts: TemplateStringsArray, ...values: unknown[]): SafeHtml =>
  new SafeHtml(parts.reduce((out, part, i) => out + render(values[i - 1]) + part));

export const mount = (el: Element, content: SafeHtml): void => { el.innerHTML = content.value; };

export function $<T extends Element = HTMLElement>(selector: string, root: ParentNode = document): T {
  const el = root.querySelector<T>(selector);
  if (!el) throw new Error(`Falta ${selector}`);
  return el;
}
