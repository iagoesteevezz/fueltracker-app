import { api } from '../lib/api';
import { consumption, euros, km, plural } from '../lib/format';
import { $, html, mount } from '../lib/html';
import { icon } from '../lib/icons';
import { busy, confirmDialog, errorText, toast } from '../lib/ui';
import { openCarDialog } from './car-dialog';
import { carName, store, totals } from './store';

export function mountGarage(root: HTMLElement): () => void {
  const draw = () => {
    mount(root, html`
      <div class="page-head">
        <h1 tabindex="-1">Garaje</h1>
        <button class="button button--primary" data-add aria-label="Añadir coche"><i>${icon('plus')}</i><span>Coche</span></button>
      </div>
      ${store.cars.length ? html`<ul class="cars">${store.cars.map((c) => {
        const t = totals(store.refuels.filter((r) => r.car_id === c.id));
        return html`<li class="car">
          <h2><button class="car__open" data-open="${c.id}">${carName(c)} <span>${c.year}</span></button></h2>
          ${t.count ? html`<dl>
            <div><dt>Gastado</dt><dd>${euros(t.cost)}</dd></div>
            <div><dt>Consumo</dt><dd>${consumption(t.consumption!)} <small>L/100</small></dd></div>
            <div><dt>Recorrido</dt><dd>${km(t.km)}</dd></div>
          </dl>` : html`<p class="car__empty">Sin repostajes</p>`}
          <button class="icon-button" data-remove="${c.id}" aria-label="Eliminar ${carName(c)}">${icon('trash')}</button>
        </li>`;
      })}</ul>` : html`<div class="empty"><h2>Está vacío</h2><button class="button button--primary button--large" data-add><i>${icon('plus')}</i><span>Añadir coche</span></button></div>`}
      <section class="account" aria-labelledby="account-title">
        <div><h2 class="heading" id="account-title">Cuenta</h2><p>${store.user!.email}</p></div>
        <form novalidate>
          <label class="field"><span>Nombre</span><input name="username" value="${store.user!.username}" maxlength="50" autocomplete="nickname"></label>
          <button class="button button--quiet" type="submit">Guardar</button>
        </form>
      </section>`);
  };

  const remove = async (id: number) => {
    const car = store.cars.find((c) => c.id === id)!;
    const count = store.refuels.filter((r) => r.car_id === id).length;
    const ok = await confirmDialog(
      `¿Eliminar ${carName(car)}?`,
      count ? `${plural(count, 'repostaje se conservará', 'repostajes se conservarán')} en el panel, en «Sin coche».` : 'No tiene repostajes apuntados.',
      'Eliminar',
    );
    if (!ok) return;
    try {
      await api.removeCar(id);
      store.cars = store.cars.filter((c) => c.id !== id);
      store.refuels.forEach((r) => { if (r.car_id === id) r.car_id = null; });
      store.setFilter(store.filter);
      toast(`${carName(car)} eliminado`);
      draw();
      $('h1', root).focus({ preventScroll: true });
    } catch (e) {
      toast(errorText(e), 'error');
    }
  };

  root.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('button');
    if (!b) return;
    if (b.dataset.add !== undefined) openCarDialog((car) => { store.setFilter(car.id); draw(); });
    else if (b.dataset.remove) void remove(Number(b.dataset.remove));
    else if (b.dataset.open) { store.setFilter(Number(b.dataset.open)); location.hash = '#/'; }
  });
  root.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = $<HTMLInputElement>('[name=username]', root).value.trim();
    if (name.length < 2) { toast('El nombre necesita al menos 2 caracteres', 'error'); return; }
    void busy($<HTMLButtonElement>('.account [type=submit]', root), async () => {
      store.user = (await api.rename(name)).user;
      toast('Nombre guardado');
    });
  });
  draw();
  return () => {};
}
