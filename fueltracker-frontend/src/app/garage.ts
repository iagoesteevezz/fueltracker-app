import { api } from '../lib/api';
import { consumption, euros, km, plural } from '../lib/format';
import { $, html, mount } from '../lib/html';
import { icon } from '../lib/icons';
import { confirmDialog, errorText, toast } from '../lib/ui';
import { openCarDialog } from './car-dialog';
import { carName, store, totals } from './store';
import { tr } from '../lib/i18n';

export function mountGarage(root: HTMLElement): () => void {
  const draw = () => {
    mount(root, html`
      <div class="page-head">
        <h1 tabindex="-1">${tr('Garage', 'Garaje')}</h1>
        <button class="button button--primary" data-add aria-label="${tr('Add car', 'Añadir coche')}"><i>${icon('plus')}</i><span>${tr('Car', 'Coche')}</span></button>
      </div>
      ${store.cars.length ? html`<ul class="cars">${store.cars.map((c) => {
        const t = totals(store.refuels.filter((r) => r.car_id === c.id));
        return html`<li class="car">
          <h2><button class="car__open" data-open="${c.id}">${carName(c)} <span>${c.year}</span></button></h2>
          ${t.count ? html`<dl>
            <div><dt>${tr('Spent', 'Gastado')}</dt><dd>${euros(t.cost)}</dd></div>
            <div><dt>${tr('Consumption', 'Consumo')}</dt><dd>${consumption(t.consumption!)} <small>L/100</small></dd></div>
            <div><dt>${tr('Distance', 'Recorrido')}</dt><dd>${km(t.km)}</dd></div>
          </dl>` : html`<p class="car__empty">${tr('No refuels', 'Sin repostajes')}</p>`}
          <div class="car__actions">
            <button class="icon-button" data-edit="${c.id}" aria-label="${tr('Edit', 'Editar')} ${carName(c)}">${icon('edit')}</button>
            <button class="icon-button" data-remove="${c.id}" aria-label="${tr('Delete', tr('Delete', 'Eliminar'))} ${carName(c)}">${icon('trash')}</button>
          </div>
        </li>`;
      })}</ul>` : html`<div class="empty"><h2>${tr('It is empty', 'Está vacío')}</h2><button class="button button--primary button--large" data-add><i>${icon('plus')}</i><span>${tr('Add car', 'Añadir coche')}</span></button></div>`}`);
  };

  const remove = async (id: number) => {
    const car = store.cars.find((c) => c.id === id)!;
    const count = store.refuels.filter((r) => r.car_id === id).length;
    const ok = await confirmDialog(
      tr(`Delete ${carName(car)}?`, `¿Eliminar ${carName(car)}?`),
      count ? tr(
        `${plural(count, 'refuel stays', 'refuels stay')} on the dashboard, under “No car”.`,
        `${plural(count, 'repostaje se conservará', 'repostajes se conservarán')} en el panel, en «Sin coche».`,
      ) : tr('It has no refuels.', 'No tiene repostajes apuntados.'),
      tr('Delete', 'Eliminar'),
    );
    if (!ok) return;
    try {
      await api.removeCar(id);
      store.cars = store.cars.filter((c) => c.id !== id);
      store.refuels.forEach((r) => { if (r.car_id === id) r.car_id = null; });
      store.setFilter(store.filter);
      toast(`${carName(car)} ${tr('deleted', 'eliminado')}`);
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
    else if (b.dataset.edit) openCarDialog(draw, store.cars.find((c) => c.id === Number(b.dataset.edit)));
    else if (b.dataset.remove) void remove(Number(b.dataset.remove));
    else if (b.dataset.open) { store.setFilter(Number(b.dataset.open)); location.hash = '#/'; }
  });
  draw();
  return () => {};
}
