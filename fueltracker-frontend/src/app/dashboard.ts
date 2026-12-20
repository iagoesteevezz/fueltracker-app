import { api, type Refuel } from '../lib/api';
import * as f from '../lib/format';
import { $, html, mount } from '../lib/html';
import { icon } from '../lib/icons';
import { busy, confirmDialog, errorText, toast } from '../lib/ui';
import { openCarDialog } from './car-dialog';
import { Chart } from './chart';
import { byMonth, carName, type CarFilter, cost, store, totals } from './store';

type SortKey = 'refuel_date' | 'km_since_last' | 'liters_filled' | 'price_per_liter' | 'cost' | 'avg_consumption';

const COLUMNS: [SortKey, string][] = [
  ['refuel_date', 'Fecha'], ['km_since_last', 'Recorrido'], ['liters_filled', 'Litros'],
  ['price_per_liter', 'Precio/L'], ['cost', 'Total'], ['avg_consumption', 'L/100 km'],
];
const PAGE = 15;

export function mountDashboard(root: HTMLElement): () => void {
  let editing: number | null = null;
  let sort: { key: SortKey; dir: 1 | -1 } = { key: 'refuel_date', dir: -1 };
  let search = '';
  let shown = PAGE;
  let view: 'spend' | 'consumption' = 'spend';

  mount(root, html`
    <h1 class="visually-hidden">Panel</h1>
    <section class="empty" hidden>
      <h2>Añade<br>tu coche</h2>
      <button class="button button--primary button--large" data-act="car"><i>${icon('plus')}</i><span>Añadir coche</span></button>
    </section>
    <div class="page-head">
      <label class="car-picker"><span class="visually-hidden">Coche que se muestra</span><select id="car"></select></label>
      <button class="button button--primary" data-act="car" aria-label="Añadir coche"><i>${icon('plus')}</i><span>Coche</span></button>
    </div>
    <section class="month" aria-label="Resumen"></section>
    <div class="dash">
      <section class="log" aria-labelledby="log-title">
        <h2 class="heading" id="log-title">Repostaje</h2>
        <form novalidate>
          <label class="field log__car"><span>Coche</span><select name="car_id"></select></label>
          <label class="field field--unit"><span>Kilómetros desde el anterior</span>
            <span class="field__box"><input name="km_since_last" inputmode="decimal" autocomplete="off"><i>km</i></span></label>
          <div class="field-row">
            <label class="field field--unit"><span>Litros</span>
              <span class="field__box"><input name="liters_filled" inputmode="decimal" autocomplete="off"><i>L</i></span></label>
            <label class="field field--unit"><span>Precio/L</span>
              <span class="field__box"><input name="price_per_liter" inputmode="decimal" autocomplete="off"><i>€</i></span></label>
          </div>
          <label class="field"><span>Fecha</span><input name="refuel_date" type="date"></label>
          <label class="field"><span>Nota</span><input name="notes" maxlength="200" autocomplete="off"></label>
          <p class="log__readout" aria-live="polite"></p>
          <p class="form-error" role="alert" hidden></p>
          <div class="log__actions">
            <button class="button button--primary button--large" type="submit"><i>${icon('pump')}</i><span>Guardar</span></button>
            <button class="button button--quiet button--large" type="button" data-act="cancel" hidden>Cancelar</button>
          </div>
        </form>
      </section>
      <section class="trend" aria-labelledby="trend-title">
        <h2 class="visually-hidden" id="trend-title"></h2>
          <div class="segmented" role="group" aria-label="Qué mostrar">
            <button data-view="spend">Gasto</button>
            <button data-view="consumption">Consumo</button>
          </div>
        <div id="chart"></div>
        <p class="trend__empty" hidden></p>
      </section>
    </div>
    <section class="history" aria-labelledby="history-title">
      <div class="section-head">
        <h2 class="heading" id="history-title" tabindex="-1">Historial</h2>
        <label class="search">${icon('search')}<span class="visually-hidden">Buscar en las notas</span><input type="search" placeholder="Buscar"></label>
      </div>
      <div id="rows"></div>
    </section>`);

  const form = $<HTMLFormElement>('.log form', root);
  const input = (n: string) => form.elements.namedItem(n) as HTMLInputElement;
  const error = $('.form-error', form);
  const submit = $<HTMLButtonElement>('[type=submit]', form);
  const picker = $<HTMLSelectElement>('#car', root);
  const chart = new Chart($('#chart', root));

  // ── Pintado ────────────────────────────────────────────

  const drawPicker = () => {
    const option = (value: CarFilter, label: string) => html`<option value="${value}">${label}\u00a0</option>`; // el espacio evita que se recorte la última letra
    const several = store.cars.length !== 1 || store.hasOrphans;
    mount(picker, html`${several && option('all', store.cars.length ? 'Todos los coches' : 'Sin coches todavía')}
      ${store.cars.map((c) => option(c.id, carName(c)))}
      ${store.hasOrphans && option('none', 'Sin coche')}`);
    if (!several) store.setFilter(store.cars[0].id);
    picker.value = String(store.filter);
    picker.style.setProperty('--chars', String(picker.selectedOptions[0]?.text.length ?? 12));
  };

  const drawSummary = () => {
    const list = store.selected;
    const months = byMonth(list, f.today());
    const [before, now] = [months[10], months[11]];
    const t = totals(list);
    const diff = now.cost - before.cost;
    let note = '';
    if (!list.length) note = 'Apunta tu primer repostaje.';
    else if (!now.count) note = before.cost ? `${f.euros(before.cost)} el mes pasado` : 'Sin repostajes este mes';
    else if (!before.cost) note = `${f.plural(now.count, 'repostaje', 'repostajes')}`;
    else if (Math.abs(diff) < 0.5) note = 'Igual que el mes pasado';
    else note = `${f.euros(Math.abs(diff))} ${diff > 0 ? 'más' : 'menos'} que el mes pasado`;

    // El presupuesto es de toda la cuenta: cuenta todos los coches aunque se mire solo uno.
    const budget = store.user!.monthly_budget;
    const spent = totals(store.refuels.filter((r) => r.refuel_date.startsWith(now.month))).cost;
    const left = (budget ?? 0) - spent;
    const whole = list.length === store.refuels.length ? '' : ', con todos los coches';

    mount($('.month', root), html`
      <img class="month__photo" src="${import.meta.env.BASE_URL}video/m3.webp" alt="">
      <div class="month__now">
        <p class="month__figure">${f.euros(now.cost)}</p>
        <h2>Gasto de ${f.month(now.month)}</h2>
        <p>${note}</p>
        ${budget !== null && html`<p class="budget ${left < 0 && 'is-over'}" style="--spent: ${Math.min(1, spent / budget)}">
          ${left < 0 ? `${f.euros(-left)} por encima de ${f.euros(budget)}${whole}` : `Quedan ${f.euros(left)} de ${f.euros(budget)}${whole}`}</p>`}
      </div>
      <dl data-glass="7">
        <div><dt>Consumo</dt><dd>${t.consumption === null ? '–' : html`${f.consumption(t.consumption)} <small>L/100</small>`}</dd></div>
        <div><dt>Cada 100 km</dt><dd>${t.per100 === null ? '–' : f.euros(t.per100)}</dd></div>
        <div><dt>Total</dt><dd>${f.euros(t.cost)}</dd></div>
        <div><dt>Recorrido</dt><dd>${f.km(t.km)}</dd></div>
        <div><dt>Repostado</dt><dd>${f.liters(t.liters)}</dd></div>
      </dl>`);
  };

  const drawChart = () => {
    const spend = view === 'spend';
    const list = store.selected;
    const months = byMonth(list, f.today());
    const entries = list.slice(0, 24).reverse();
    $('#trend-title', root).textContent = spend ? 'Gasto por mes' : 'Consumo por repostaje';
    root.querySelectorAll<HTMLElement>('[data-view]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === view)));

    let message = '';
    if (spend && months.every((m) => !m.cost)) message = 'Aún no hay gasto que mostrar.';
    if (!spend && entries.length < 2) message = 'Hacen falta dos repostajes.';
    const empty = $('.trend__empty', root);
    empty.textContent = message;
    empty.hidden = !message;
    $('#chart', root).hidden = message !== '';
    if (message) return;

    if (spend) {
      chart.set('bars', months.map((m) => ({
        label: f.month(m.month), tick: f.monthTick(m.month), value: m.cost, text: f.euros(m.cost),
      })), f.eurosRound, 'Gasto de los últimos doce meses');
    } else {
      chart.set('line', entries.map((r) => ({
        label: f.date(r.refuel_date), tick: f.monthTick(r.refuel_date), value: r.avg_consumption, text: `${f.consumption(r.avg_consumption)} L/100 km`,
      })), (v) => f.plain(Number(v.toFixed(2))), 'Consumo de los últimos repostajes');
    }
  };

  const drawHistory = () => {
    const term = search.trim().toLowerCase();
    const value = (r: Refuel) => (sort.key === 'cost' ? cost(r) : r[sort.key]);
    const rows = store.selected.filter((r) => !term || (r.notes ?? '').toLowerCase().includes(term)).sort((a, b) => {
      const [x, y] = [value(a), value(b)];
      if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1; // sin dato, siempre al final
      return (x < y ? -1 : x > y ? 1 : a.id - b.id) * sort.dir;
    });
    const box = $('#rows', root);
    if (!rows.length) {
      mount(box, html`<p class="history__empty">${term ? `Ninguna nota contiene «${search.trim()}».` : 'Todavía vacío.'}</p>`);
      return;
    }
    const showCar = store.filter === 'all' && (store.cars.length > 1 || store.hasOrphans);
    const nameOf = (id: number | null) => {
      const car = store.cars.find((x) => x.id === id);
      return car ? carName(car) : 'Sin coche';
    };
    mount(box, html`
      <table>
        <thead><tr>
          ${COLUMNS.map(([key, label]) => html`<th scope="col" ${sort.key === key && html`aria-sort="${sort.dir === 1 ? 'ascending' : 'descending'}"`}>
            <button data-sort="${key}">${label}</button></th>`)}
          <th scope="col">Nota</th><th scope="col"><span class="visually-hidden">Acciones</span></th>
        </tr></thead>
        <tbody>${rows.slice(0, shown).map((r) => {
          const c = cost(r);
          return html`<tr class="${r.id === editing && 'is-editing'}">
            <td data-label="Fecha">${f.date(r.refuel_date)}</td>
            <td data-label="Recorrido">${f.km(r.km_since_last)}</td>
            <td data-label="Litros">${f.liters(r.liters_filled)}</td>
            <td data-label="Precio/L">${r.price_per_liter === null ? '–' : f.price(r.price_per_liter)}</td>
            <td data-label="Total"><b>${c === null ? '–' : f.euros(c)}</b></td>
            <td data-label="L/100 km">${f.consumption(r.avg_consumption)}</td>
            <td class="history__note">${showCar && html`<b>${nameOf(r.car_id)}</b>`}${r.notes}</td>
            <td class="history__actions">
              <button class="icon-button" data-edit="${r.id}" aria-label="Editar repostaje del ${f.date(r.refuel_date)}">${icon('edit')}</button>
              <button class="icon-button" data-delete="${r.id}" aria-label="Eliminar repostaje del ${f.date(r.refuel_date)}">${icon('trash')}</button>
            </td></tr>`;
        })}</tbody>
      </table>
      ${rows.length > shown && html`<button class="button button--quiet history__more" data-act="more">Ver más</button>`}`);
  };

  const drawReadout = () => {
    const [km, l, p] = ['km_since_last', 'liters_filled', 'price_per_liter'].map((n) => f.parseDecimal(input(n).value));
    const total = l && p ? html`<span><b>${f.euros(l * p)}</b></span>` : null;
    const rate = km && l ? html`<span><b>${f.consumption((l / km) * 100)}</b> L/100 km</span>` : null;
    mount($('.log__readout', root), total || rate ? html`${total}${rate}` : html``);
    $('.log__readout', root).hidden = !total && !rate;
  };

  const draw = () => {
    // Sin coches ni repostajes solo hay una cosa que hacer.
    const isNew = !store.cars.length && !store.refuels.length;
    $('.empty', root).hidden = !isNew;
    ['.page-head', '.month', '.dash', '.history'].forEach((s) => { $(s, root).hidden = isNew; });
    drawPicker(); drawSummary(); drawChart(); drawHistory();
  };

  // ── Formulario ─────────────────────────────────────────

  const defaultCar = () => (typeof store.filter === 'number' ? store.filter : store.cars.length === 1 ? store.cars[0].id : null);

  /** Deja el formulario listo: vacío, o con el repostaje que se va a editar. */
  const fill = (r: Refuel | null) => {
    editing = r?.id ?? null;
    form.reset();
    error.hidden = true;
    const num = (v: number | null | undefined) => (v === null || v === undefined ? '' : f.plain(v));
    mount(input('car_id'), html`<option value="">Elige un coche</option>${store.cars.map((c) => html`<option value="${c.id}">${carName(c)}</option>`)}`);
    input('car_id').value = String((r ? r.car_id : defaultCar()) ?? '');
    // Con un solo coche no hay nada que elegir, salvo al editar uno que se quedó sin él.
    $('.log__car', root).hidden = store.cars.length < 2 && !(r && r.car_id === null);
    input('refuel_date').max = f.today();
    input('refuel_date').value = r?.refuel_date ?? f.today();
    input('km_since_last').value = num(r?.km_since_last);
    input('liters_filled').value = num(r?.liters_filled);
    input('price_per_liter').value = num(r?.price_per_liter);
    input('notes').value = r?.notes ?? '';
    $('#log-title', root).textContent = r ? 'Editar' : 'Repostaje';
    $('[data-act=cancel]', form).hidden = !r;
    drawReadout();
  };

  const focusForm = () => {
    $('.log', root).scrollIntoView({ block: 'center' });
    input('km_since_last').focus({ preventScroll: true });
  };

  const fail = (message: string, field?: string) => {
    error.textContent = message;
    error.hidden = false;
    if (field) input(field).focus();
  };

  const save = () => {
    error.hidden = true;
    if (!store.cars.length && editing === null) {
      fail('Antes de guardar, añade el coche que has repostado');
      openCarDialog(added);
      return;
    }
    const [km, liters, perLiter] = ['km_since_last', 'liters_filled', 'price_per_liter'].map((n) => f.parseDecimal(input(n).value));
    const carId = Number(input('car_id').value) || null;
    const day = input('refuel_date').value;
    if (!carId && editing === null) { fail('Elige qué coche has repostado', 'car_id'); return; }
    if (!km) { fail('Escribe los kilómetros recorridos. Ejemplo: 540', 'km_since_last'); return; }
    if (!liters) { fail('Escribe los litros del tique. Ejemplo: 38,5', 'liters_filled'); return; }
    if (input('price_per_liter').value.trim() && !perLiter) { fail('Revisa el precio por litro. Ejemplo: 1,479', 'price_per_liter'); return; }
    if (!day) { fail('Elige la fecha del repostaje', 'refuel_date'); return; }

    void busy(submit, async () => {
      const payload = {
        car_id: carId, refuel_date: day, km_since_last: km, liters_filled: liters,
        price_per_liter: perLiter, notes: input('notes').value.trim() || null,
      };
      const isNew = editing === null;
      const saved = isNew ? await api.addRefuel(payload) : await api.updateRefuel(editing!, payload);
      store.refuels = [...store.refuels.filter((r) => r.id !== saved.id), saved];
      store.sort();
      // Que el resultado se vea aunque el panel mostrara otro coche.
      if (store.filter !== 'all') store.setFilter(saved.car_id ?? 'none');
      fill(null);
      draw();
      toast(isNew ? 'Repostaje guardado' : 'Cambios guardados');
    }, fail);
  };

  const remove = async (r: Refuel) => {
    const c = cost(r);
    const detail = `${f.date(r.refuel_date)}, ${f.liters(r.liters_filled)}${c === null ? '' : ` por ${f.euros(c)}`}. No se puede deshacer.`;
    if (!(await confirmDialog('¿Eliminar este repostaje?', detail, 'Eliminar'))) return;
    try {
      await api.removeRefuel(r.id);
      store.refuels = store.refuels.filter((x) => x.id !== r.id);
      store.setFilter(store.filter);
      if (editing === r.id) fill(null);
      draw();
      $('#history-title', root).focus({ preventScroll: true }); // la fila que tenía el foco ya no existe
      toast('Repostaje eliminado');
    } catch (e) {
      toast(errorText(e), 'error');
    }
  };

  /** Coche recién creado: se selecciona sin perder lo que ya hubiera escrito en el formulario. */
  const added = (car: { id: number }) => {
    const typed = ['km_since_last', 'liters_filled', 'price_per_liter', 'refuel_date', 'notes'].map((n) => [n, input(n).value]);
    store.setFilter(car.id);
    draw();
    fill(null);
    typed.forEach(([n, v]) => { input(n).value = v; });
    drawReadout();
    focusForm();
  };

  // ── Eventos ────────────────────────────────────────────

  form.addEventListener('submit', (e) => { e.preventDefault(); save(); });
  form.addEventListener('input', drawReadout);
  $('.search input', root).addEventListener('input', (e) => {
    search = (e.target as HTMLInputElement).value;
    shown = PAGE;
    drawHistory();
  });
  picker.addEventListener('change', () => {
    const v = picker.value;
    store.setFilter(v === 'all' || v === 'none' ? v : Number(v));
    shown = PAGE;
    picker.style.setProperty('--chars', String(picker.selectedOptions[0].text.length));
    if (editing === null) input('car_id').value = String(defaultCar() ?? '');
    drawSummary();
    drawChart();
    drawHistory();
  });
  root.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('button');
    if (!b) return;
    const { act, edit, sort: key, view: next } = b.dataset;
    const find = (id: string) => store.refuels.find((r) => r.id === Number(id))!;
    if (act === 'car') openCarDialog(added);
    else if (act === 'cancel') { fill(null); drawHistory(); }
    else if (act === 'more') { shown += PAGE; drawHistory(); }
    else if (next) { view = next as typeof view; drawChart(); }
    else if (key) {
      sort = { key: key as SortKey, dir: sort.key === key && sort.dir === -1 ? 1 : -1 };
      drawHistory();
      root.querySelector<HTMLElement>(`[data-sort=${key}]`)?.focus();
    } else if (edit) { fill(find(edit)); drawHistory(); focusForm(); }
    else if (b.dataset.delete) void remove(find(b.dataset.delete));
  });

  draw();
  fill(null);
  if (store.draft) {
    input('price_per_liter').value = store.draft.price === null ? '' : f.plain(store.draft.price);
    input('notes').value = store.draft.notes;
    store.draft = null;
    drawReadout();
    focusForm();
  }
  return () => chart.dispose();
}
