import { api, session } from '../lib/api';
import { $, html, mount } from '../lib/html';
import { icon } from '../lib/icons';
import { busy, closeOnBackdrop } from '../lib/ui';
import { tr } from '../lib/i18n';

type Mode = 'login' | 'register';

const TEXT = {
  login: { title: tr('Welcome back', 'Hola de nuevo'), submit: tr('Log in', 'Entrar'), other: tr('Create account', 'Crear cuenta') },
  register: { title: tr('Create account', 'Crear cuenta'), submit: tr('Create account', 'Crear cuenta'), other: tr('I have an account', 'Ya tengo cuenta') },
};

export function mountAuth(onSession: () => void) {
  const dialog = document.createElement('dialog');
  dialog.className = 'auth';
  dialog.dataset.glass = '12';
  dialog.setAttribute('aria-labelledby', 'auth-title');
  document.body.append(dialog);
  closeOnBackdrop(dialog);

  const draw = (mode: Mode, email = '') => {
    const t = TEXT[mode];
    const isNew = mode === 'register';
    mount(dialog, html`
      <form novalidate>
        <button class="icon-button auth__close" type="button" aria-label="${tr('Close', 'Cerrar')}">${icon('close')}</button>
        <h2 id="auth-title">${t.title}</h2>
        ${isNew && html`<label class="field"><span>${tr('Name', 'Nombre')}</span>
          <input name="username" autocomplete="nickname" required minlength="2" maxlength="50"></label>`}
        <label class="field"><span>Email</span>
          <input name="email" type="email" autocomplete="email" required maxlength="100" value="${email}"></label>
        <label class="field"><span>${tr('Password', 'Contraseña')}</span>
          <input name="password" type="password" required autocomplete="${isNew ? 'new-password' : 'current-password'}"
            ${isNew && html`minlength="8" aria-describedby="password-hint"`}>
          ${isNew && html`<small id="password-hint">${tr('At least 8 characters', 'Mínimo 8 caracteres')}</small>`}</label>
        <p class="form-error" role="alert" hidden></p>
        <button class="button button--primary button--large" type="submit"><i>${icon('right')}</i><span>${t.submit}</span></button>
        <p class="auth__swap"><button type="button" class="link">${t.other}</button></p>
      </form>`);

    const form = $<HTMLFormElement>('form', dialog);
    const error = $('.form-error', dialog);
    const fail = (message: string) => { error.textContent = message; error.hidden = false; };
    $('.auth__close', dialog).addEventListener('click', () => dialog.close());
    $('.link', dialog).addEventListener('click', () => {
      draw(isNew ? 'login' : 'register', new FormData(form).get('email') as string);
      $<HTMLInputElement>('input', dialog).focus();
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      error.hidden = true;
      const v = Object.fromEntries(new FormData(form)) as Record<string, string>;
      const bad = [...form.querySelectorAll('input')].find((i) => !i.checkValidity());
      if (bad) { fail(explain(bad)); bad.focus(); return; }
      void busy($<HTMLButtonElement>('[type=submit]', form), async () => {
        const s = isNew
          ? await api.register({ username: v.username, email: v.email, password: v.password })
          : await api.login({ email: v.email, password: v.password });
        session.open(s.token);
        dialog.close();
        onSession();
      }, fail);
    });
  };

  return {
    open: (mode: Mode) => {
      draw(mode);
      dialog.showModal();
      $<HTMLInputElement>('input', dialog).focus();
    },
    dispose: () => dialog.remove(),
  };
}

function explain(input: HTMLInputElement): string {
  const label = { username: tr('your name', 'tu nombre'), email: tr('your email', 'tu email'), password: tr('a password', 'una contraseña') }[input.name];
  if (input.validity.valueMissing) return `${tr('Enter', 'Escribe')} ${label}`;
  if (input.name === 'email') return tr('That email looks incomplete. Example: name@mail.com', 'Ese email no parece completo. Ejemplo: nombre@correo.es');
  if (input.name === 'password') return tr('The password needs at least 8 characters', 'La contraseña necesita al menos 8 caracteres');
  return tr('The name needs at least 2 characters', 'El nombre necesita al menos 2 caracteres');
}
