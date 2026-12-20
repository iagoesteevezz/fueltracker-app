import '../styles/account.css';
import { provinceOptions, savedProvince, saveProvince } from '../data/provinces';
import { api, session } from '../lib/api';
import * as f from '../lib/format';
import { $, html, mount } from '../lib/html';
import { icon } from '../lib/icons';
import { languages } from '../lib/footer';
import { savedTheme, saveTheme, type Theme } from '../lib/theme';
import { busy, closeOnBackdrop, toast } from '../lib/ui';
import { download, toCsv, toJson } from './export';
import type { Context } from './shell';
import { carName, defaultCar, store, totals } from './store';
import { tr } from '../lib/i18n';

const SECTIONS = [['perfil', tr('Profile', 'Perfil')], ['seguridad', tr('Security', 'Seguridad')], ['preferencias', tr('Preferences', 'Preferencias')], ['datos', tr('Your data', 'Tus datos')], ['borrar', tr('Delete', 'Borrar')]];
const THEMES: [Theme, string][] = [['dark', tr('Dark', 'Oscuro')], ['light', tr('Light', 'Claro')], ['system', tr('System', 'Sistema')]];
const FUEL = 'fuelTracker_fuel';
const FUELS = [['gasolina95', tr('Petrol 95', 'Gasolina 95')], ['gasolina98', tr('Petrol 98', 'Gasolina 98')], ['gasoleoA', tr('Diesel', 'Diésel')]];

export function mountAccount(root: HTMLElement, ctx: Context): () => void {
  const user = store.user!;
  const t = totals(store.refuels);
  const choice = defaultCar.get();
  const fuel = localStorage.getItem(FUEL);

  mount(root, html`
    <div class="page-head"><h1 tabindex="-1">${tr('Account', 'Cuenta')}</h1></div>
    <div class="account">
      <nav class="account__index" aria-label="${tr('Account sections', 'Apartados de la cuenta')}">
        ${SECTIONS.map(([id, label]) => html`<button data-go="${id}">${label}</button>`)}
      </nav>
      <div class="account__body">
        <section id="perfil" aria-labelledby="perfil-title">
          <h2 class="heading" id="perfil-title" tabindex="-1">${tr('Profile', 'Perfil')}</h2>
          <dl class="account__facts">
            ${user.created_at && html`<div><dt>${tr('Since', 'Desde')}</dt><dd>${f.month(user.created_at.slice(0, 7))}</dd></div>`}
            <div><dt>${tr('Cars', 'Coches')}</dt><dd>${store.cars.length}</dd></div>
            <div><dt>${tr('Refuels', 'Repostajes')}</dt><dd id="fact-count">${t.count}</dd></div>
            <div><dt>${tr('Spent', 'Gastado')}</dt><dd id="fact-cost">${f.euros(t.cost)}</dd></div>
          </dl>
          <form class="setting" id="name-form" novalidate>
            <h3>${tr('Name', 'Nombre')}</h3>
            <div class="setting__control">
              <label class="field"><span class="visually-hidden">${tr('Name', 'Nombre')}</span><input name="username" value="${user.username}" maxlength="50" autocomplete="nickname"></label>
              <button class="button button--quiet" type="submit">${tr('Save', 'Guardar')}</button>
              <p class="form-error" role="alert" hidden></p>
            </div>
          </form>
          <form class="setting" id="email-form" novalidate>
            <h3>Email</h3>
            <div class="setting__control">
              <label class="field"><span class="visually-hidden">Email</span><input name="email" type="email" value="${user.email}" maxlength="100" autocomplete="email"></label>
              <button class="button button--quiet" type="submit">${tr('Save', 'Guardar')}</button>
              <label class="field setting__extra" hidden><span>${tr('Your password, to confirm', 'Tu contraseña, para confirmarlo')}</span><input name="password" type="password" autocomplete="current-password"></label>
              <p class="form-error" role="alert" hidden></p>
            </div>
          </form>
        </section>

        <section id="seguridad" aria-labelledby="seguridad-title">
          <h2 class="heading" id="seguridad-title" tabindex="-1">${tr('Security', 'Seguridad')}</h2>
          <form class="setting" id="password-form" novalidate>
            <div><h3>${tr('Password', 'Contraseña')}</h3><p id="password-date"></p></div>
            <div class="setting__control setting__control--stack">
              <input type="email" autocomplete="username" value="${user.email}" hidden>
              <label class="field"><span>${tr('Current', 'Actual')}</span><input name="password" type="password" autocomplete="current-password"></label>
              <label class="field"><span>${tr('New', 'Nueva')}</span><input name="next" type="password" autocomplete="new-password" aria-describedby="password-rules"></label>
              <label class="field"><span>${tr('Repeat the new one', 'Repite la nueva')}</span><input name="again" type="password" autocomplete="new-password"></label>
              <ul class="rules" id="password-rules">
                <li data-rule="length">${icon('check')}${tr('8 characters or more', '8 caracteres o más')}</li>
                <li data-rule="other">${icon('check')}${tr('Different from the current one', 'Distinta de la actual')}</li>
                <li data-rule="same">${icon('check')}${tr('Both match', 'Las dos coinciden')}</li>
              </ul>
              <p class="form-error" role="alert" hidden></p>
              <div class="setting__buttons">
                <button class="button button--primary" type="submit">${tr('Change password', 'Cambiar contraseña')}</button>
                <button class="button button--quiet" type="button" id="peek">${tr('Show', 'Ver')}</button>
              </div>
            </div>
          </form>
          <div class="setting">
            <div><h3>${tr('Other sessions', 'Otras sesiones')}</h3><p>${tr('Log out on your other devices.', 'Cierra tu cuenta en los demás dispositivos.')}</p></div>
            <div class="setting__control"><button class="button button--quiet" id="close-others">${tr('Close the others', 'Cerrar las demás')}</button></div>
          </div>
          <div class="setting">
            <h3>${tr('This session', 'Esta sesión')}</h3>
            <div class="setting__control"><button class="button button--quiet" id="leave">${tr('Log out', 'Cerrar sesión')}</button></div>
          </div>
        </section>

        <section id="preferencias" aria-labelledby="preferencias-title">
          <h2 class="heading" id="preferencias-title" tabindex="-1">${tr('Preferences', 'Preferencias')}</h2>
          <form class="setting" id="budget-form" novalidate>
            <div><h3>${tr('Monthly budget', 'Presupuesto al mes')}</h3><p>${tr('The dashboard shows what you have left.', 'Verás en el panel lo que te queda.')}</p></div>
            <div class="setting__control">
              <label class="field field--unit"><span class="visually-hidden">${tr('Monthly budget', 'Presupuesto al mes')}</span>
                <span class="field__box"><input name="budget" inputmode="decimal" autocomplete="off" placeholder="${tr('No limit', 'Sin límite')}" value="${user.monthly_budget === null ? '' : f.plain(user.monthly_budget)}"><i>€</i></span></label>
              <button class="button button--quiet" type="submit">${tr('Save', 'Guardar')}</button>
              <p class="form-error" role="alert" hidden></p>
            </div>
          </form>
          <div class="setting">
            <h3>${tr('Language', 'Idioma')}</h3>
            <div class="setting__control">${languages('segmented')}</div>
          </div>
          <div class="setting">
            <h3>${tr('Theme', 'Tema')}</h3>
            <div class="setting__control"><div class="segmented" role="group" aria-label="${tr('Theme', 'Tema')}">
              ${THEMES.map(([k, l]) => html`<button type="button" data-theme-choice="${k}">${l}</button>`)}
            </div></div>
          </div>
          <div class="setting">
            <h3>${tr('Car on opening', 'Coche al abrir')}</h3>
            <div class="setting__control"><label class="field"><span class="visually-hidden">${tr('Car shown when the dashboard opens', 'Coche al abrir el panel')}</span><select id="pref-car">
              <option value="">${tr('The last one I viewed', 'El último que miré')}</option>
              <option value="all" ${choice === 'all' && 'selected'}>${tr('All cars', 'Todos los coches')}</option>
              ${store.cars.map((c) => html`<option value="${c.id}" ${choice === c.id && 'selected'}>${carName(c)}</option>`)}
            </select></label></div>
          </div>
          <div class="setting">
            <h3>${tr('Fuel', 'Combustible')}</h3>
            <div class="setting__control"><label class="field"><span class="visually-hidden">${tr('Fuel', 'Combustible')}</span><select id="pref-fuel">
              ${FUELS.map(([k, l]) => html`<option value="${k}" ${k === fuel && 'selected'}>${l}</option>`)}
            </select></label></div>
          </div>
          <div class="setting">
            <h3>${tr('Province', 'Provincia')}</h3>
            <div class="setting__control"><label class="field"><span class="visually-hidden">${tr('Province', 'Provincia')}</span><select id="pref-province">${provinceOptions(savedProvince())}</select></label></div>
          </div>
        </section>

        <section id="datos" aria-labelledby="datos-title">
          <h2 class="heading" id="datos-title" tabindex="-1">${tr('Your data', 'Tus datos')}</h2>
          <div class="setting">
            <div><h3>${tr('Refuels', 'Repostajes')}</h3><p>${tr('For Excel or Google Sheets.', 'Para Excel o Google Sheets.')}</p></div>
            <div class="setting__control"><button class="button button--quiet" id="csv">${tr('Download CSV', 'Descargar CSV')}</button></div>
          </div>
          <div class="setting">
            <div><h3>${tr('Full copy', 'Copia completa')}</h3><p>${tr('Profile, cars and refuels.', 'Perfil, coches y repostajes.')}</p></div>
            <div class="setting__control"><button class="button button--quiet" id="json">${tr('Download JSON', 'Descargar JSON')}</button></div>
          </div>
        </section>

        <section id="borrar" aria-labelledby="borrar-title">
          <h2 class="heading" id="borrar-title" tabindex="-1">${tr('Delete', 'Borrar')}</h2>
          <div class="setting">
            <div><h3>${tr('Clear history', 'Vaciar historial')}</h3><p>${tr('Deletes every refuel. Your cars stay.', 'Borra todos los repostajes. Los coches se quedan.')}</p></div>
            <div class="setting__control"><button class="button button--danger" id="wipe">${tr('Clear', 'Vaciar')}</button></div>
          </div>
          <div class="setting">
            <div><h3>${tr('Delete account', 'Eliminar cuenta')}</h3><p>${tr('Deletes your account and everything in it.', 'Borra la cuenta y todo lo que contiene.')}</p></div>
            <div class="setting__control"><button class="button button--danger" id="remove">${tr('Delete', 'Eliminar')}</button></div>
          </div>
        </section>
      </div>
    </div>`);

  const input = (form: HTMLFormElement, name: string) => form.elements.namedItem(name) as HTMLInputElement;
  /** Envío de un apartado. Si el dato no vale, devuelve el aviso y el campo; si vale, la promesa de guardarlo. */
  const onSubmit = (id: string, work: (form: HTMLFormElement) => Promise<void> | [message: string, field: string]) => {
    const form = $<HTMLFormElement>(id, root);
    const error = $('.form-error', form);
    const button = $<HTMLButtonElement>('[type=submit]', form);
    const fail = (message: string) => { error.textContent = message; error.hidden = false; };
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (button.getAttribute('aria-busy') === 'true') return;
      error.hidden = true;
      const result = work(form);
      if (Array.isArray(result)) { fail(result[0]); input(form, result[1]).focus(); } else void busy(button, () => result, fail);
    });
    return form;
  };

  // ── Perfil ─────────────────────────────────────────────
  onSubmit('#name-form', (form) => {
    const username = input(form, 'username').value.trim();
    if (username.length < 2) return [tr('The name needs at least 2 characters', 'El nombre necesita al menos 2 caracteres'), 'username'];
    return (async () => {
      store.user = (await api.updateProfile({ username })).user;
      ctx.refresh();
      toast(tr('Name saved', 'Nombre guardado'));
    })();
  });

  const isSameEmail = () => input(emailForm, 'email').value.trim().toLowerCase() === store.user!.email.toLowerCase();
  const drawEmail = () => { $('.setting__extra', emailForm).hidden = isSameEmail(); };
  const emailForm = onSubmit('#email-form', (form) => {
    const email = input(form, 'email').value.trim();
    const password = input(form, 'password').value;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return [tr('Check the email', 'Revisa el email'), 'email'];
    if (isSameEmail()) return [tr('That is already your email', 'Ese ya es tu email'), 'email'];
    if (!password) return [tr('Enter your password', 'Escribe tu contraseña'), 'password'];
    return (async () => {
      store.user = (await api.changeEmail(email, password)).user;
      input(form, 'email').value = store.user.email;
      input(form, 'password').value = '';
      $<HTMLInputElement>('#password-form [autocomplete=username]', root).value = store.user.email;
      drawEmail();
      toast(tr('Email changed', 'Email cambiado'));
    })();
  });
  input(emailForm, 'email').addEventListener('input', drawEmail);

  // ── Seguridad ──────────────────────────────────────────
  const drawDate = () => {
    const at = store.user!.password_changed_at;
    $('#password-date', root).textContent = at ? `${tr('Changed on', 'Cambiada el')} ${f.date(at.slice(0, 10))}.` : '';
  };
  const passwords = (form: HTMLFormElement) => ['password', 'next', 'again'].map((n) => input(form, n));
  const passwordForm = onSubmit('#password-form', (form) => {
    const [password, next, again] = passwords(form).map((i) => i.value);
    if (!password) return [tr('Enter your current password', 'Escribe tu contraseña actual'), 'password'];
    if (next.length < 8) return [tr('The new one needs at least 8 characters', 'La nueva necesita al menos 8 caracteres'), 'next'];
    if (next === password) return [tr('The new one has to be different', 'La nueva tiene que ser distinta'), 'next'];
    if (next !== again) return [tr('The two passwords do not match', 'Las dos contraseñas no coinciden'), 'again'];
    return (async () => {
      const r = await api.changePassword(password, next);
      session.open(r.token);
      store.user = r.user;
      form.reset();
      drawRules();
      drawDate();
      toast(tr('Password changed. Your other sessions have been closed', 'Contraseña cambiada. Las demás sesiones se han cerrado'));
    })();
  });
  const drawRules = () => {
    const [password, next, again] = passwords(passwordForm).map((i) => i.value);
    const ok: Record<string, boolean> = { length: next.length >= 8, other: !!next && !!password && next !== password, same: !!next && next === again };
    passwordForm.querySelectorAll<HTMLElement>('[data-rule]').forEach((li) => li.classList.toggle('is-ok', ok[li.dataset.rule!]));
  };
  passwordForm.addEventListener('input', drawRules);
  const peek = $('#peek', root);
  peek.addEventListener('click', () => {
    const show = input(passwordForm, 'next').type === 'password';
    peek.textContent = show ? tr('Hide', 'Ocultar') : tr('Show', 'Ver');
    passwords(passwordForm).forEach((i) => { i.type = show ? 'text' : 'password'; });
  });
  const closeOthers = $<HTMLButtonElement>('#close-others', root);
  closeOthers.addEventListener('click', () => void busy(closeOthers, async () => {
    session.open((await api.closeSessions()).token);
    toast(tr('Your other sessions have been closed', 'Las demás sesiones se han cerrado'));
  }));
  $('#leave', root).addEventListener('click', ctx.leave);

  // ── Preferencias ───────────────────────────────────────
  onSubmit('#budget-form', (form) => {
    const text = input(form, 'budget').value.trim();
    const budget = text ? f.parseDecimal(text) : null;
    if (text && !budget) return [tr('Enter an amount above 0, or leave it empty', 'Escribe una cantidad mayor que 0, o déjalo vacío'), 'budget'];
    return (async () => {
      store.user = (await api.updateProfile({ monthly_budget: budget })).user;
      const saved = store.user.monthly_budget;
      input(form, 'budget').value = saved === null ? '' : f.plain(saved);
      toast(saved === null ? tr('Budget removed', 'Presupuesto quitado') : tr('Budget saved', 'Presupuesto guardado'));
    })();
  });
  const themes = [...root.querySelectorAll<HTMLElement>('[data-theme-choice]')];
  const drawTheme = () => themes.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.themeChoice === savedTheme())));
  themes.forEach((b) => b.addEventListener('click', () => {
    saveTheme(b.dataset.themeChoice as Theme);
    ctx.refresh();
    drawTheme();
  }));
  // El botón de la barra también cambia el tema.
  const themeObserver = new MutationObserver(drawTheme);
  themeObserver.observe(document.documentElement, { attributeFilter: ['data-theme'] });
  const onSelect = (id: string, save: (value: string) => void) => {
    const select = $<HTMLSelectElement>(id, root);
    select.addEventListener('change', () => { save(select.value); toast(tr('Preference saved', 'Preferencia guardada')); });
  };
  onSelect('#pref-car', (v) => {
    const car = v === '' ? null : v === 'all' ? v : Number(v);
    defaultCar.set(car);
    if (car) store.setFilter(car);
  });
  onSelect('#pref-fuel', (v) => localStorage.setItem(FUEL, v));
  onSelect('#pref-province', saveProvince);

  // ── Datos ──────────────────────────────────────────────
  const csv = $<HTMLButtonElement>('#csv', root);
  csv.addEventListener('click', () => download(toCsv(store.cars, store.refuels), 'text/csv;charset=utf-8', 'csv'));
  $('#json', root).addEventListener('click', () => download(toJson(), 'application/json', 'json'));

  const wipe = $<HTMLButtonElement>('#wipe', root);
  const drawCounts = () => {
    const now = totals(store.refuels);
    $('#fact-count', root).textContent = String(now.count);
    $('#fact-cost', root).textContent = f.euros(now.cost);
    wipe.disabled = csv.disabled = !now.count;
  };
  wipe.addEventListener('click', () => {
    const n = store.refuels.length;
    askPassword(tr('Clear your history?', '¿Vaciar el historial?'), tr(
      `${f.plural(n, 'refuel', 'refuels')} will be deleted. This cannot be undone.`,
      `Se ${n === 1 ? 'borrará' : 'borrarán'} ${f.plural(n, 'repostaje', 'repostajes')}. No se puede deshacer.`,
    ), tr('Clear', 'Vaciar'), async (password) => {
      await api.clearRefuels(password);
      store.refuels = [];
      store.setFilter(store.filter);
      drawCounts();
      toast(tr('History cleared', 'Historial vacío'));
    });
  });
  $('#remove', root).addEventListener('click', () => {
    askPassword(tr('Delete your account?', '¿Eliminar tu cuenta?'), tr('Your account, cars and refuels will be deleted. This cannot be undone.', 'Se borran la cuenta, los coches y los repostajes. No se puede deshacer.'), tr('Delete', 'Eliminar'), async (password) => {
      await api.removeAccount(password);
      ctx.leave();
      toast(tr('Your account has been deleted', 'Tu cuenta se ha eliminado'));
    });
  });

  // ── Índice ─────────────────────────────────────────────
  const index = [...root.querySelectorAll<HTMLElement>('[data-go]')];
  const sections = SECTIONS.map(([id]) => $(`#${id}`, root));
  const mark = () => {
    const passed = sections.filter((s) => s.getBoundingClientRect().top < innerHeight * 0.4);
    const now = passed.at(-1) ?? sections[0];
    index.forEach((b) => { if (b.dataset.go === now.id) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
  };
  index.forEach((b) => b.addEventListener('click', () => {
    const section = $(`#${b.dataset.go}`, root);
    section.scrollIntoView();
    $('h2', section).focus({ preventScroll: true });
  }));
  addEventListener('scroll', mark, { passive: true });

  drawDate();
  drawTheme();
  drawCounts();
  mark();
  return () => { removeEventListener('scroll', mark); themeObserver.disconnect(); };
}

/** Lo que no tiene vuelta atrás pide la contraseña. */
function askPassword(title: string, text: string, action: string, work: (password: string) => Promise<void>): void {
  const dialog = document.createElement('dialog');
  dialog.className = 'dialog';
  dialog.dataset.glass = '14';
  dialog.setAttribute('aria-labelledby', 'ask-title');
  mount(dialog, html`
    <form novalidate>
      <h2 id="ask-title">${title}</h2>
      <p>${text}</p>
      <label class="field"><span>${tr('Your password', 'Tu contraseña')}</span><input name="password" type="password" autocomplete="current-password" autofocus></label>
      <p class="form-error" role="alert" hidden></p>
      <div class="dialog__actions">
        <button class="button button--quiet" type="button">${tr('Cancel', 'Cancelar')}</button>
        <button class="button button--danger" type="submit">${action}</button>
      </div>
    </form>`);
  document.body.append(dialog);
  const field = $<HTMLInputElement>('input', dialog);
  const error = $('.form-error', dialog);
  const fail = (message: string) => { error.textContent = message; error.hidden = false; field.focus(); };
  $('.button--quiet', dialog).addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => dialog.remove());
  $('form', dialog).addEventListener('submit', (e) => {
    e.preventDefault();
    error.hidden = true;
    if (!field.value) { fail(tr('Enter your password', 'Escribe tu contraseña')); return; }
    void busy($<HTMLButtonElement>('[type=submit]', dialog), async () => {
      await work(field.value);
      dialog.close();
    }, fail);
  });
  dialog.showModal();
  closeOnBackdrop(dialog);
}
