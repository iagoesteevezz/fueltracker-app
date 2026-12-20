// Listas desplegables propias. El <select> sigue siendo el nativo, con su valor, su etiqueta y sus
// eventos; aquí solo se cambia la lista que abre, que cada navegador pinta a su manera.
import '../styles/select.css';
import { html, mount } from './html';
import { icon } from './icons';
import { tr } from './i18n';

interface Item { label: string; index: number; disabled?: boolean; selected?: boolean }

const SEARCH_FROM = 12;
const GAP = 6;
const supported = 'popover' in HTMLElement.prototype;
let serial = 0;
/** Solo hay una lista abierta a la vez. */
let closeOpen: ((refocus: boolean) => void) | null = null;

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

/** Primero lo que empieza por lo escrito; después, lo que lo contiene. */
function match<T>(all: T[], text: (x: T) => string, typed: string): T[] {
  const q = fold(typed);
  if (!q) return all;
  const hits = all.filter((x) => fold(text(x)).includes(q));
  const starts = (x: T) => fold(text(x)).startsWith(q);
  return [...hits.filter(starts), ...hits.filter((x) => !starts(x))];
}

const nameOf = (el: HTMLSelectElement | HTMLInputElement) =>
  el.getAttribute('aria-label') ?? el.labels?.[0]?.querySelector('span')?.textContent ?? tr('Options', 'Opciones');

/** La pieza común: la caja, dónde se coloca y qué opción está señalada. */
function openList(anchor: HTMLElement, name: string, onPick: (item: Item) => void, onClose: () => void) {
  closeOpen?.(false);
  const id = `lista-${++serial}`;
  const box = document.createElement('div');
  box.className = 'options';
  box.popover = 'manual';
  const list = document.createElement('ul');
  list.id = id;
  list.className = 'options__list';
  list.tabIndex = -1;
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', name);
  box.append(list);
  // Dentro del diálogo: fuera de él, todo queda inerte.
  (anchor.closest('dialog') ?? document.body).append(box);

  let items: Item[] = [];
  let active = -1;
  /** Quien tiene el foco anuncia la opción señalada. */
  let speaker: HTMLElement = list;

  const place = () => {
    const r = anchor.getBoundingClientRect();
    const view = window.visualViewport;
    const [top, height] = [view?.offsetTop ?? 0, view?.height ?? innerHeight];
    if (!anchor.isConnected || r.bottom < top || r.top > top + height) { close(false); return; }
    const width = Math.min(Math.max(r.width, 208), innerWidth - 16);
    const below = top + height - r.bottom - GAP - 8;
    const above = r.top - top - GAP - 8;
    box.style.width = `${width}px`;
    box.style.left = `${Math.max(8, Math.min(r.left, innerWidth - width - 8))}px`;
    const up = below < Math.min(240, box.scrollHeight) && above > below;
    box.classList.toggle('options--up', up);
    box.style.maxHeight = `${Math.max(96, Math.min(352, up ? above : below))}px`;
    box.style.top = up ? 'auto' : `${r.bottom + GAP}px`;
    box.style.bottom = up ? `${document.documentElement.clientHeight - r.top + GAP}px` : 'auto';
  };

  const point = (i: number, scroll = true) => {
    list.children[active]?.classList.remove('is-active');
    active = i;
    const el = list.children[i] as HTMLElement | undefined;
    el?.classList.add('is-active');
    if (el?.id) speaker.setAttribute('aria-activedescendant', el.id); else speaker.removeAttribute('aria-activedescendant');
    if (scroll) el?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  };
  /** Avanza saltándose las opciones que no se pueden elegir. */
  const step = (from: number, dir: 1 | -1) => {
    for (let i = from; i >= 0 && i < items.length; i += dir) if (!items[i].disabled) { point(i); return; }
  };

  const onScroll = (e: Event) => { if (!box.contains(e.target as Node)) place(); };
  const onOutside = (e: Event) => { if (!box.contains(e.target as Node) && e.target !== anchor) close(false); };
  const gone = new MutationObserver(() => { if (!anchor.isConnected) close(false); });

  const close = (refocus: boolean) => {
    if (closeOpen !== close) return;
    closeOpen = null;
    gone.disconnect();
    removeEventListener('scroll', onScroll, true);
    removeEventListener('resize', place);
    window.visualViewport?.removeEventListener('resize', place);
    document.removeEventListener('pointerdown', onOutside, true);
    onClose();
    if (refocus) anchor.focus({ preventScroll: true });
    box.remove();
  };

  // El foco no se va al pulsar una opción; al buscador sí tiene que llegar.
  box.addEventListener('mousedown', (e) => { if (!(e.target instanceof HTMLInputElement)) e.preventDefault(); });
  list.addEventListener('click', (e) => {
    const li = (e.target as Element).closest('[role=option]');
    const item = li && items[[...list.children].indexOf(li)];
    if (item && !item.disabled) onPick(item);
  });
  list.addEventListener('pointermove', (e) => {
    const li = (e.target as Element).closest('[role=option]');
    const i = li ? [...list.children].indexOf(li) : -1;
    if (i >= 0 && i !== active && !items[i].disabled) point(i, false);
  });
  addEventListener('scroll', onScroll, true);
  addEventListener('resize', place);
  window.visualViewport?.addEventListener('resize', place);
  document.addEventListener('pointerdown', onOutside, true);
  gone.observe(document.body, { childList: true, subtree: true });
  closeOpen = close;
  box.showPopover();

  return {
    box, list, close, step, point,
    get items() { return items; },
    get active() { return active; },
    speakFrom(el: HTMLElement) {
      speaker.removeAttribute('aria-activedescendant');
      speaker = el;
      point(active, false);
    },
    show(next: Item[], start: number, empty = '') {
      items = next;
      active = -1;
      mount(list, next.length
        ? html`${next.map((o, i) => html`<li role="option" id="${id}-${i}" aria-selected="${String(!!o.selected)}" ${o.disabled && html`aria-disabled="true"`}>
            <span>${o.label}</span>${o.selected && icon('check')}</li>`)}`
        : html`<li class="options__empty" role="presentation">${empty}</li>`);
      place();
      point(start);
    },
    /** Teclas comunes. Devuelve true si la tecla ya está atendida. */
    key(e: KeyboardEvent, edges: boolean): boolean {
      const last = items.length - 1;
      if (e.key === 'ArrowDown' && !e.altKey) step(active + 1, 1);
      else if (e.key === 'ArrowUp' && !e.altKey) step(active < 0 ? last : active - 1, -1);
      else if (e.key === 'PageDown') step(Math.min(last, active + 8), active + 8 >= last ? -1 : 1);
      else if (e.key === 'PageUp') step(Math.max(0, active - 8), active - 8 <= 0 ? 1 : -1);
      else if (edges && e.key === 'Home') step(0, 1);
      else if (edges && e.key === 'End') step(last, -1);
      else if (e.key === 'Escape') close(true);
      else return false;
      e.preventDefault(); // con Escape, además, evita que se cierre el diálogo de debajo
      e.stopPropagation();
      return true;
    },
  };
}

// ── <select> ─────────────────────────────────────────────

function openSelect(select: HTMLSelectElement, touch: boolean): void {
  const all: Item[] = [...select.options]
    .map((o, index) => ({ label: o.text.trim(), index, disabled: o.disabled, selected: o.selected, hidden: o.hidden }))
    .filter((o) => !o.hidden);
  if (!all.length) return;

  const pick = (item: Item | undefined) => {
    l.close(true);
    if (!item || item.disabled || item.index === select.selectedIndex) return;
    select.selectedIndex = item.index;
    select.dispatchEvent(new Event('input', { bubbles: true }));
    select.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const name = nameOf(select);
  const l = openList(select, name, pick, () => select.removeAttribute('aria-expanded'));
  select.setAttribute('aria-expanded', 'true');
  const current = (items: Item[]) => items.findIndex((o) => o.selected);

  let search: HTMLInputElement | null = null;
  if (all.length > SEARCH_FROM) {
    const head = document.createElement('label');
    head.className = 'options__search';
    mount(head, html`${icon('search')}<input type="text" role="combobox" aria-expanded="true" aria-autocomplete="list" aria-controls="${l.list.id}"
      aria-label="${tr('Search', 'Buscar en')} ${name.toLowerCase()}" placeholder="${tr('Search', 'Buscar')}" autocomplete="off" spellcheck="false">`);
    l.box.prepend(head);
    search = head.querySelector('input')!;
    search.addEventListener('focus', () => l.speakFrom(search!));
    for (const type of ['input', 'change']) search.addEventListener(type, (e) => e.stopPropagation());
    search.addEventListener('input', () => {
      const found = match(all, (o) => o.label, search!.value);
      l.show(found, search!.value.trim() ? found.findIndex((o) => !o.disabled) : current(found), tr('No results', 'Sin resultados'));
    });
  }
  l.show(all, current(all));
  // Con el dedo no se enfoca el buscador: saldría el teclado tapando la lista.
  (search && !touch ? search : l.list).focus({ preventScroll: true });

  let typed = '';
  let timer = 0;
  l.box.addEventListener('keydown', (e) => {
    const inSearch = e.target === search;
    if (l.key(e, !inSearch)) return;
    if (e.key === 'Enter' || (e.key === ' ' && !inSearch && !typed) || (e.altKey && e.key === 'ArrowUp')) {
      e.preventDefault();
      pick(l.items[l.active]);
    } else if (e.key === 'Tab') {
      pick(l.items[l.active]); // el foco vuelve al campo y el tabulador sigue desde él
    } else if (!inSearch && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      clearTimeout(timer);
      timer = window.setTimeout(() => { typed = ''; }, 600);
      typed += e.key;
      // La misma letra repetida recorre las que empiezan por ella.
      const same = [...typed].every((c) => c === typed[0]);
      const q = fold(same ? typed[0] : typed);
      const from = same ? l.active + 1 : Math.max(0, l.active);
      const order = l.items.map((_, i) => (from + i) % l.items.length);
      const hit = order.find((i) => !l.items[i].disabled && fold(l.items[i].label).startsWith(q));
      if (hit !== undefined) l.point(hit);
    }
  });
  l.box.addEventListener('focusout', (e) => { if (!l.box.contains(e.relatedTarget as Node | null)) l.close(false); });
}

/** Vale para todos los <select> de la página, los de ahora y los que vengan: escucha en el documento. */
export function startSelects(): void {
  if (!supported) return;
  const target = (e: Event) => {
    const s = (e.target as Element).closest?.('select');
    return s && !s.multiple && s.size < 2 && !s.disabled ? s : null;
  };
  const toggle = (s: HTMLSelectElement, touch: boolean) => {
    if (s.getAttribute('aria-expanded') === 'true') closeOpen?.(true); else openSelect(s, touch);
  };
  document.addEventListener('mousedown', (e) => {
    const s = e.button === 0 ? target(e) : null;
    if (!s) return;
    e.preventDefault();
    toggle(s, false);
  }, true);
  // En táctil se decide al levantar el dedo, y solo si no estaba desplazando la página.
  let start: Touch | null = null;
  document.addEventListener('touchstart', (e) => { start = e.touches.length === 1 && target(e) ? e.touches[0] : null; }, { capture: true, passive: true });
  document.addEventListener('touchend', (e) => {
    const s = start && target(e);
    const end = e.changedTouches[0];
    if (!s || Math.hypot(end.clientX - start!.clientX, end.clientY - start!.clientY) > 10) return;
    e.preventDefault();
    toggle(s, true);
  }, { capture: true, passive: false });
  document.addEventListener('keydown', (e) => {
    const s = target(e);
    if (!s || e.ctrlKey || e.metaKey || !['Enter', ' ', 'ArrowDown', 'ArrowUp', 'F4'].includes(e.key)) return;
    e.preventDefault();
    openSelect(s, false);
  }, true);
}

// ── Texto libre con sugerencias ──────────────────────────

/** Sugiere mientras se escribe, pero vale cualquier texto. Las opciones se piden cada vez que se abre. */
export function combobox(input: HTMLInputElement, options: () => string[]): void {
  if (!supported) return;
  let l: ReturnType<typeof openList> | null = null;
  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-autocomplete', 'list');
  input.setAttribute('aria-expanded', 'false');
  input.autocomplete = 'off';

  const pick = (item: Item) => {
    input.value = item.label;
    l?.close(true);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const open = (everything: boolean) => {
    const all = options();
    const found = everything ? all : match(all, (o) => o, input.value);
    const same = (o: string) => fold(o) === fold(input.value);
    // Nada que sugerir, o ya está escrito entero.
    if (!found.length || (!everything && found.length === 1 && same(found[0]))) { l?.close(false); return; }
    if (!l) {
      l = openList(input, nameOf(input), pick, () => {
        l = null;
        input.setAttribute('aria-expanded', 'false');
        input.removeAttribute('aria-controls');
        input.removeAttribute('aria-activedescendant');
      });
      l.speakFrom(input);
      input.setAttribute('aria-expanded', 'true');
      input.setAttribute('aria-controls', l.list.id);
    }
    const items = found.map((label, index) => ({ label, index, selected: same(label) }));
    l.show(items, everything ? items.findIndex((o) => o.selected) : -1);
  };

  input.addEventListener('input', (e) => { if (e.isTrusted) open(false); });
  input.addEventListener('click', () => { if (l) l.close(false); else open(!input.value.trim() || options().some((o) => fold(o) === fold(input.value))); });
  input.addEventListener('blur', () => l?.close(false));
  input.addEventListener('keydown', (e) => {
    if (!l) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); open(!input.value.trim() || options().some((o) => fold(o) === fold(input.value))); }
      return;
    }
    if (l.key(e, false)) return;
    if (e.key === 'Enter' && l.active >= 0) { e.preventDefault(); pick(l.items[l.active]); }
    else if (e.key === 'Enter') l.close(false);
  });
}
