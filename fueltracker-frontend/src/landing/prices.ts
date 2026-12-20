import { provinceOptions, savedProvince, saveProvince } from '../data/provinces';
import { api, type Station } from '../lib/api';
import { calm, euros, price } from '../lib/format';
import { $, html, mount } from '../lib/html';
import { errorText } from '../lib/ui';
import { tr } from '../lib/i18n';

type Fuel = 'gasolina95' | 'gasoleoA';

/** Como lo escribe el ministerio: 20/12/2026. */
const todayInSpain = (): string =>
  new Date().toLocaleDateString('es-ES', { timeZone: 'Europe/Madrid', day: '2-digit', month: '2-digit', year: 'numeric' });

export function mountPrices(root: HTMLElement): () => void {
  mount(root, html`
    <div class="prices__head">
      <h2 class="title" id="prices-title" data-reveal>${tr(html`Cheapest<br>today`, html`Lo más<br>barato hoy`)}</h2>
      <div class="prices__filters">
        <label><span class="visually-hidden">${tr('Province', 'Provincia')}</span><select>${provinceOptions(savedProvince())}</select></label>
        <div class="segmented" role="group" aria-label="${tr('Fuel', 'Combustible')}">
          <button aria-pressed="true" data-fuel="gasolina95">95</button>
          <button aria-pressed="false" data-fuel="gasoleoA">${tr('Diesel', 'Diésel')}</button>
        </div>
      </div>
    </div>
    <div class="prices__board" aria-live="polite"></div>`);

  const board = $('.prices__board', root);
  const select = $<HTMLSelectElement>('select', root);
  const buttons = [...root.querySelectorAll<HTMLButtonElement>('[data-fuel]')];
  let fuel: Fuel = 'gasolina95';
  let stations: Station[] | null = null;
  let day = '';
  let request: AbortController | null = null;

  const draw = () => {
    if (!stations) return;
    const priced = stations.filter((s) => s[fuel] !== null).sort((a, b) => a[fuel]! - b[fuel]!);
    if (!priced.length) { mount(board, html`<p class="prices__note">${tr('No prices published for this province.', 'Sin precios publicados en esta provincia.')}</p>`); return; }
    const average = priced.reduce((s, x) => s + x[fuel]!, 0) / priced.length;
    const saving = (average - priced[0][fuel]!) * 50;
    mount(board, html`
      <ol>${priced.slice(0, 5).map((s) => html`<li>
        <div><b>${calm(s.name)}</b><span>${calm(s.address)}, ${calm(s.town)}</span></div><data value="${s[fuel]}">${price(s[fuel]!)}</data></li>`)}</ol>
      <p class="prices__note">${tr(`Filling 50 litres here costs ${euros(saving)} less than average.`, `Llenar 50 litros aquí cuesta ${euros(saving)} menos que la media.`)}${day !== todayInSpain() && ` ${tr('Prices from', 'Precios del')} ${day}.`}</p>`);
  };

  const load = async () => {
    request?.abort();
    const current = request = new AbortController();
    stations = null;
    mount(board, html`<ol aria-hidden="true">${[1, 2, 3, 4, 5].map(() => html`<li class="is-loading"><div><b>&nbsp;</b><span>&nbsp;</span></div><data>&nbsp;</data></li>`)}</ol><p class="visually-hidden">${tr('Loading prices', 'Consultando precios')}</p>`);
    try {
      const r = await api.stationsIn(select.value, current.signal);
      if (current !== request) return;
      stations = r.data;
      day = r.updatedAt.split(' ')[0];
      draw();
    } catch (e) {
      if (current.signal.aborted) return;
      mount(board, html`<p class="prices__note">${errorText(e)}.</p><button class="button button--quiet">${tr('Try again', 'Reintentar')}</button>`);
      $('button', board).addEventListener('click', () => void load());
    }
  };

  select.addEventListener('change', () => { saveProvince(select.value); void load(); });
  buttons.forEach((b) => b.addEventListener('click', () => {
    fuel = b.dataset.fuel as Fuel;
    buttons.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    draw();
  }));

  // No se piden precios hasta que la sección está cerca de verse.
  const observer = new IntersectionObserver(([e]) => {
    if (e.isIntersecting) { observer.disconnect(); void load(); }
  }, { rootMargin: '400px' });
  observer.observe(root);
  return () => { observer.disconnect(); request?.abort(); };
}
