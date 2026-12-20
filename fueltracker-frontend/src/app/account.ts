import '../styles/account.css';
import { provinceOptions, savedProvince, saveProvince } from '../data/provinces';
import { api, session } from '../lib/api';
import * as f from '../lib/format';
import { $, html, mount } from '../lib/html';
import { icon } from '../lib/icons';
import { savedTheme, saveTheme, type Theme } from '../lib/theme';
import { busy, closeOnBackdrop, toast } from '../lib/ui';
import { download, toCsv, toJson } from './export';
import type { Context } from './shell';
import { carName, defaultCar, store, totals } from './store';

const SECTIONS = [['perfil', 'Perfil'], ['seguridad', 'Seguridad'], ['preferencias', 'Preferencias'], ['datos', 'Tus datos'], ['borrar', 'Borrar']];
const THEMES: [Theme, string][] = [['dark', 'Oscuro'], ['light', 'Claro'], ['system', 'Sistema']];
const FUEL = 'fuelTracker_fuel';
const FUELS = [['gasolina95', 'Gasolina 95'], ['gasolina98', 'Gasolina 98'], ['gasoleoA', 'Diésel']];

export function mountAccount(root: HTMLElement, ctx: Context): () => void {
  const user = store.user!;
  const t = totals(store.refuels);
  const choice = defaultCar.get();
  const fuel = localStorage.getItem(FUEL);

  mount(root, html`
    <div class="page-head"><h1 tabindex="-1">Cuenta</h1></div>
    <div class="account">
      <nav class="account__index" aria-label="Apartados de la cuenta">
        ${SECTIONS.map(([id, label]) => html`<button data-go="${id}">${label}</button>`)}
      </nav>
      <div class="account__body">
        <section id="perfil" aria-labelledby="perfil-title">
          <h2 class="heading" id="perfil-title" tabindex="-1">Perfil</h2>
          <dl class="account__facts">
            ${user.created_at && html`<div><dt>Desde</dt><dd>${f.month(user.created_at.slice(0, 7))}</dd></div>`}
            <div><dt>Coches</dt><dd>${store.cars.length}</dd></div>
            <div><dt>Repostajes</dt><dd id="fact-count">${t.count}</dd></div>
            <div><dt>Gastado</dt><dd id="fact-cost">${f.euros(t.cost)}</dd></div>
          </dl>
          <form class="setting" id="name-form" novalidate>
            <h3>Nombre</h3>
            <div class="setting__control">
              <label class="field"><span class="visually-hidden">Nombre</span><input name="username" value="${user.username}" maxlength="50" autocomplete="nickname"></label>
              <button class="button button--quiet" type="submit">Guardar</button>
              <p class="form-error" role="alert" hidden></p>
            </div>
          </form>
          <form class="setting" id="email-form" novalidate>
            <h3>Email</h3>
            <div class="setting__control">
              <label class="field"><span class="visually-hidden">Email</span><input name="email" type="email" value="${user.email}" maxlength="100" autocomplete="email"></label>
              <button class="button button--quiet" type="submit">Guardar</button>
              <label class="field setting__extra" hidden><span>Tu contraseña, para confirmarlo</span><input name="password" type="password" autocomplete="current-password"></label>
              <p class="form-error" role="alert" hidden></p>
            </div>
          </form>
        </section>

        <section id="seguridad" aria-labelledby="seguridad-title">
          <h2 class="heading" id="seguridad-title" tabindex="-1">Seguridad</h2>
          <form class="setting" id="password-form" novalidate>
            <div><h3>Contraseña</h3><p id="password-date"></p></div>
            <div class="setting__control setting__control--stack">
              <input type="email" autocomplete="username" value="${user.email}" hidden>
              <label class="field"><span>Actual</span><input name="password" type="password" autocomplete="current-password"></label>
              <label class="field"><span>Nueva</span><input name="next" type="password" autocomplete="new-password" aria-describedby="password-rules"></label>
              <label class="field"><span>Repite la nueva</span><input name="again" type="password" autocomplete="new-password"></label>
              <ul class="rules" id="password-rules">
                <li data-rule="length">${icon('check')}8 caracteres o más</li>
                <li data-rule="other">${icon('check')}Distinta de la actual</li>
                <li data-rule="same">${icon('check')}Las dos coinciden</li>
              </ul>
              <p class="form-error" role="alert" hidden></p>
              <div class="setting__buttons">
                <button class="button button--primary" type="submit">Cambiar contraseña</button>
                <button class="button button--quiet" type="button" id="peek">Ver</button>
              </div>
            </div>
          </form>
          <div class="setting">
            <div><h3>Otras sesiones</h3><p>Cierra tu cuenta en los demás dispositivos.</p></div>
            <div class="setting__control"><button class="button button--quiet" id="close-others">Cerrar las demás</button></div>
          </div>
          <div class="setting">
            <h3>Esta sesión</h3>
            <div class="setting__control"><button class="button button--quiet" id="leave">Cerrar sesión</button></div>
          </div>
        </section>

        <section id="preferencias" aria-labelledby="preferencias-title">
          <h2 class="heading" id="preferencias-title" tabindex="-1">Preferencias</h2>
          <form class="setting" id="budget-form" novalidate>
            <div><h3>Presupuesto al mes</h3><p>Verás en el panel lo que te queda.</p></div>
            <div class="setting__control">
              <label class="field field--unit"><span class="visually-hidden">Presupuesto al mes</span>
                <span class="field__box"><input name="budget" inputmode="decimal" autocomplete="off" placeholder="Sin límite" value="${user.monthly_budget === null ? '' : f.plain(user.monthly_budget)}"><i>€</i></span></label>
              <button class="button button--quiet" type="submit">Guardar</button>
              <p class="form-error" role="alert" hidden></p>
            </div>
          </form>
          <div class="setting">
            <h3>Tema</h3>
            <div class="setting__control"><div class="segmented" role="group" aria-label="Tema">
              ${THEMES.map(([k, l]) => html`<button type="button" data-theme-choice="${k}">${l}</button>`)}
            </div></div>
          </div>
          <div class="setting">
            <h3>Coche al abrir</h3>
            <div class="setting__control"><label class="field"><span class="visually-hidden">Coche al abrir el panel</span><select id="pref-car">
              <option value="">El último que miré</option>
              <option value="all" ${choice === 'all' && 'selected'}>Todos los coches</option>
              ${store.cars.map((c) => html`<option value="${c.id}" ${choice === c.id && 'selected'}>${carName(c)}</option>`)}
            </select></label></div>
          </div>
          <div class="setting">
            <h3>Combustible</h3>
            <div class="setting__control"><label class="field"><span class="visually-hidden">Combustible</span><select id="pref-fuel">
              ${FUELS.map(([k, l]) => html`<option value="${k}" ${k === fuel && 'selected'}>${l}</option>`)}
            </select></label></div>
          </div>
          <div class="setting">
            <h3>Provincia</h3>
            <div class="setting__control"><label class="field"><span class="visually-hidden">Provincia</span><select id="pref-province">${provinceOptions(savedProvince())}</select></label></div>
          </div>
        </section>

        <section id="datos" aria-labelledby="datos-title">
          <h2 class="heading" id="datos-title" tabindex="-1">Tus datos</h2>
          <div class="setting">
            <div><h3>Repostajes</h3><p>Para Excel o Google Sheets.</p></div>
            <div class="setting__control"><button class="button button--quiet" id="csv">Descargar CSV</button></div>
          </div>
          <div class="setting">
            <div><h3>Copia completa</h3><p>Perfil, coches y repostajes.</p></div>
            <div class="setting__control"><button class="button button--quiet" id="json">Descargar JSON</button></div>
          </div>
        </section>

        <section id="borrar" aria-labelledby="borrar-title">
          <h2 class="heading" id="borrar-title" tabindex="-1">Borrar</h2>
          <div class="setting">
            <div><h3>Vaciar historial</h3><p>Borra todos los repostajes. Los coches se quedan.</p></div>
            <div class="setting__control"><button class="button button--danger" id="wipe">Vaciar</button></div>
          </div>
          <div class="setting">
            <div><h3>Eliminar cuenta</h3><p>Borra la cuenta y todo lo que contiene.</p></div>
            <div class="setting__control"><button class="button button--danger" id="remove">Eliminar</button></div>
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
    if (username.length < 2) return ['El nombre necesita al menos 2 caracteres', 'username'];
    return (async () => {
      store.user = (await api.updateProfile({ username })).user;
      ctx.refresh();
      toast('Nombre guardado');
    })();
  });

  const isSameEmail = () => input(emailForm, 'email').value.trim().toLowerCase() === store.user!.email.toLowerCase();
  const drawEmail = () => { $('.setting__extra', emailForm).hidden = isSameEmail(); };
  const emailForm = onSubmit('#email-form', (form) => {
    const email = input(form, 'email').value.trim();
    const password = input(form, 'password').value;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return ['Revisa el email', 'email'];
    if (isSameEmail()) return ['Ese ya es tu email', 'email'];
    if (!password) return ['Escribe tu contraseña', 'password'];
    return (async () => {
      store.user = (await api.changeEmail(email, password)).user;
      input(form, 'email').value = store.user.email;
      input(form, 'password').value = '';
      $<HTMLInputElement>('#password-form [autocomplete=username]', root).value = store.user.email;
      drawEmail();
      toast('Email cambiado');
    })();
  });
  input(emailForm, 'email').addEventListener('input', drawEmail);

  // ── Seguridad ──────────────────────────────────────────
  const drawDate = () => {
    const at = store.user!.password_changed_at;
    $('#password-date', root).textContent = at ? `Cambiada el ${f.date(at.slice(0, 10))}.` : '';
  };
  const passwords = (form: HTMLFormElement) => ['password', 'next', 'again'].map((n) => input(form, n));
  const passwordForm = onSubmit('#password-form', (form) => {
    const [password, next, again] = passwords(form).map((i) => i.value);
    if (!password) return ['Escribe tu contraseña actual', 'password'];
    if (next.length < 8) return ['La nueva necesita al menos 8 caracteres', 'next'];
    if (next === password) return ['La nueva tiene que ser distinta', 'next'];
    if (next !== again) return ['Las dos contraseñas no coinciden', 'again'];
    return (async () => {
      const r = await api.changePassword(password, next);
      session.open(r.token);
      store.user = r.user;
      form.reset();
      drawRules();
      drawDate();
      toast('Contraseña cambiada. Las demás sesiones se han cerrado');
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
    peek.textContent = show ? 'Ocultar' : 'Ver';
    passwords(passwordForm).forEach((i) => { i.type = show ? 'text' : 'password'; });
  });
  const closeOthers = $<HTMLButtonElement>('#close-others', root);
  closeOthers.addEventListener('click', () => void busy(closeOthers, async () => {
    session.open((await api.closeSessions()).token);
    toast('Las demás sesiones se han cerrado');
  }));
  $('#leave', root).addEventListener('click', ctx.leave);

  // ── Preferencias ───────────────────────────────────────
  onSubmit('#budget-form', (form) => {
    const text = input(form, 'budget').value.trim();
    const budget = text ? f.parseDecimal(text) : null;
    if (text && !budget) return ['Escribe una cantidad mayor que 0, o déjalo vacío', 'budget'];
    return (async () => {
      store.user = (await api.updateProfile({ monthly_budget: budget })).user;
      const saved = store.user.monthly_budget;
      input(form, 'budget').value = saved === null ? '' : f.plain(saved);
      toast(saved === null ? 'Presupuesto quitado' : 'Presupuesto guardado');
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
    select.addEventListener('change', () => { save(select.value); toast('Preferencia guardada'); });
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
    askPassword('¿Vaciar el historial?', `Se ${n === 1 ? 'borrará' : 'borrarán'} ${f.plural(n, 'repostaje', 'repostajes')}. No se puede deshacer.`, 'Vaciar', async (password) => {
      await api.clearRefuels(password);
      store.refuels = [];
      store.setFilter(store.filter);
      drawCounts();
      toast('Historial vacío');
    });
  });
  $('#remove', root).addEventListener('click', () => {
    askPassword('¿Eliminar tu cuenta?', 'Se borran la cuenta, los coches y los repostajes. No se puede deshacer.', 'Eliminar', async (password) => {
      await api.removeAccount(password);
      ctx.leave();
      toast('Tu cuenta se ha eliminado');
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
      <label class="field"><span>Tu contraseña</span><input name="password" type="password" autocomplete="current-password" autofocus></label>
      <p class="form-error" role="alert" hidden></p>
      <div class="dialog__actions">
        <button class="button button--quiet" type="button">Cancelar</button>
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
    if (!field.value) { fail('Escribe tu contraseña'); return; }
    void busy($<HTMLButtonElement>('[type=submit]', dialog), async () => {
      await work(field.value);
      dialog.close();
    }, fail);
  });
  dialog.showModal();
  closeOnBackdrop(dialog);
}
