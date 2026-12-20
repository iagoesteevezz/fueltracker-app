import { MODELS } from '../data/models';
import { AUTHOR, REPO } from '../lib/footer';
import { html, type SafeHtml } from '../lib/html';

const out = (url: string, text: string) => html`<a href="${url}" target="_blank" rel="noopener">${text}</a>`;
const ask = (question: string, answer: SafeHtml) => html`<details><summary>${question}</summary><div>${answer}</div></details>`;
const ISSUES = `${REPO}/issues`;
const LICENSE = 'https://creativecommons.org/licenses/by/4.0/deed.es';
const mail = html`<a href="mailto:${AUTHOR.email}">${AUTHOR.email}</a>`;
const updated = html`<p class="info__date">Última actualización: 20 de diciembre de 2026</p>`;

export const PAGES: Record<string, SafeHtml> = {
  '#/que-es': html`
    <p class="info__lead">FuelTracker es una web para saber cuánto te cuesta mover tu coche.</p>
    <p>Cada vez que repostas apuntas los kilómetros, los litros y el precio. Con eso, la web calcula el resto.</p>
    <h2>Qué puedes hacer</h2>
    <dl class="info__list">
      <div><dt>Panel</dt><dd>Lo que llevas gastado este mes, el consumo real, el coste cada 100 km y todo tu historial.</dd></div>
      <div><dt>Gasolineras</dt><dd>Los precios de hoy en un mapa, cerca de ti o por provincia, con tus favoritas.</dd></div>
      <div><dt>Garaje</dt><dd>Todos tus coches, cada uno con sus cuentas.</dd></div>
    </dl>
    <h2>Cuánto cuesta</h2>
    <p>Nada. No hay pagos ni anuncios.</p>
    <h2>De dónde salen los precios</h2>
    <p>Del listado público de carburantes del Ministerio para la Transición Ecológica. FuelTracker no pertenece al ministerio ni a ninguna gasolinera.</p>`,

  '#/autor': html`
    <p class="info__lead">FuelTracker lo ha hecho ${AUTHOR.name}.</p>
    <p>El código está publicado en GitHub: ahí puedes ver cómo funciona por dentro y qué ha ido cambiando.</p>
    <p class="info__actions"><a class="button button--primary" href="${AUTHOR.url}" target="_blank" rel="noopener">Perfil en GitHub</a>
      <a class="button button--quiet" href="${REPO}" target="_blank" rel="noopener">Ver el código</a></p>
    <p>Los coches 3D, el mapa y las tipografías son de otras personas. Están en <a href="#/creditos">Créditos</a>.</p>`,

  '#/ayuda': html`
    <h2>Repostajes</h2>
    ${ask('¿Cómo se calcula el consumo?', html`<p>Litros repostados entre kilómetros recorridos, por cien. Con 40 litros y 600 km salen 6,67 L/100 km.</p><p>Para que sea fiable, llena siempre el depósito. Si echas solo un poco, ese repostaje marcará un consumo que no es el real.</p>`)}
    ${ask('¿Qué kilómetros apunto?', html`<p>Los que has hecho desde el repostaje anterior, no los totales del coche. Lo más cómodo es poner a cero el parcial cada vez que llenas.</p>`)}
    ${ask('¿Es obligatorio poner el precio?', html`<p>No. Sin precio se calcula el consumo, pero ese repostaje no suma en el gasto.</p>`)}
    ${ask('Me he equivocado al apuntar. ¿Se puede corregir?', html`<p>Sí. En el historial del panel, el lápiz edita el repostaje y la papelera lo elimina.</p>`)}
    ${ask('¿Qué pasa si elimino un coche?', html`<p>Sus repostajes se conservan en el panel, en «Sin coche».</p>`)}
    <h2>Gasolineras</h2>
    ${ask('¿Los precios están al día?', html`<p>Son los que publican las gasolineras a través del ministerio, y se consultan de nuevo cada media hora. Puede haber diferencias con el surtidor: manda el precio de la gasolinera.</p>`)}
    ${ask('No encuentra mi ubicación', html`<p>Da permiso de ubicación a esta web en tu navegador y vuelve a pulsar «Cerca de mí». También puedes elegir una provincia.</p>`)}
    ${ask('¿Por qué no veo mis favoritas en otro dispositivo?', html`<p>Las favoritas se guardan en el navegador donde las marcas, no en tu cuenta.</p>`)}
    <h2>Cuenta</h2>
    ${ask('¿Cómo cambio mi contraseña o mi email?', html`<p>Desde <a href="#/cuenta">Cuenta</a>, con la sesión iniciada. Te pedirá la contraseña actual.</p>`)}
    ${ask('He olvidado la contraseña', html`<p>Todavía no se puede recuperar. Si tienes la sesión abierta en algún dispositivo, descarga tu historial desde <a href="#/cuenta">Cuenta</a>. Para cambiar la contraseña hace falta la actual.</p>`)}
    ${ask('¿Cómo descargo o borro mis datos?', html`<p>En <a href="#/cuenta">Cuenta</a> puedes descargarlos y también eliminar la cuenta con todo lo que contiene.</p>`)}
    <p class="info__after">¿No está tu duda? <a href="#/contacto">Escribe</a>.</p>`,

  '#/contacto': html`
    <p class="info__lead">Escribe a ${mail}.</p>
    <p>Si algo falla, cuenta qué hacías, qué esperabas y qué ha pasado.</p>
    <h2>En GitHub</h2>
    <p>Los fallos y las ideas también se pueden publicar allí, con una cuenta de GitHub.</p>
    <p class="info__actions"><a class="button button--primary" href="${ISSUES}/new" target="_blank" rel="noopener">Publicar un mensaje</a>
      <a class="button button--quiet" href="${ISSUES}" target="_blank" rel="noopener">Ver los abiertos</a></p>
    <p>Esos mensajes son públicos: los puede leer cualquiera. No pongas tu email, tu contraseña ni ningún otro dato personal.</p>
    <p>Para cambiar, descargar o borrar tus datos no hace falta escribir: se hace desde <a href="#/cuenta">Cuenta</a>.</p>`,

  '#/privacidad': html`
    <p class="info__lead">Se guarda lo que apuntas, para enseñártelo a ti. No se vende ni se usa para publicidad.</p>
    ${updated}
    <h2>Quién es el responsable</h2>
    <p>${AUTHOR.name}, autor de FuelTracker. Contacto: ${mail}.</p>
    <h2>Qué se guarda</h2>
    <dl class="info__list">
      <div><dt>Cuenta</dt><dd>Nombre, email, presupuesto mensual, fecha de alta y la del último cambio de contraseña. La contraseña se guarda transformada con bcrypt: nadie puede leerla, tampoco el autor.</dd></div>
      <div><dt>Coches</dt><dd>Marca, modelo y año.</dd></div>
      <div><dt>Repostajes</dt><dd>Fecha, kilómetros, litros, precio, consumo y la nota que escribas.</dd></div>
    </dl>
    <p>Se usan solo para que la web funcione: es lo necesario para darte el servicio que pides al crear la cuenta.</p>
    <h2>Tu ubicación</h2>
    <p>Solo si das permiso. Se envía al servidor de FuelTracker para buscar gasolineras cerca y no se guarda en tu cuenta ni en la base de datos.</p>
    <h2>Quién más interviene</h2>
    <dl class="info__list">
      <div><dt>Supabase</dt><dd>Aloja la base de datos, en Londres (Reino Unido). ${out('https://supabase.com/privacy', 'Su política')}</dd></div>
      <div><dt>Render</dt><dd>Aloja el servidor, en Fráncfort (Alemania). Por él pasa todo lo que envías, y recibe tu dirección IP. ${out('https://render.com/privacy', 'Su política')}</dd></div>
      <div><dt>GitHub</dt><dd>Aloja las páginas de la web y recibe tu dirección IP al abrirlas. ${out('https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement', 'Su política')}</dd></div>
      <div><dt>OpenStreetMap</dt><dd>Sirve el mapa. Al abrir Gasolineras, tu navegador le pide las imágenes y recibe tu dirección IP y la zona que miras. ${out('https://osmfoundation.org/wiki/Privacy_Policy', 'Su política')}</dd></div>
    </dl>
    <p>Para frenar abusos, el servidor cuenta durante un rato los intentos de acceso de cada dirección IP. Esa cuenta no pasa a la base de datos.</p>
    <h2>Cuánto tiempo</h2>
    <p>Mientras tengas la cuenta. Al eliminarla se borran también los coches y los repostajes.</p>
    <h2>Tus derechos</h2>
    <p>Desde <a href="#/cuenta">Cuenta</a> puedes consultar, corregir, descargar y borrar tus datos cuando quieras. Para cualquier otra cosa, escribe a ${mail}. Si crees que no se respetan tus derechos, puedes reclamar ante la ${out('https://www.aepd.es', 'Agencia Española de Protección de Datos')}.</p>`,

  '#/cookies': html`
    <p class="info__lead">FuelTracker no usa cookies, ni propias ni de publicidad. Tampoco mide tus visitas.</p>
    ${updated}
    <p>Por eso no hay ningún aviso que aceptar. Lo que sí hace es guardar unos pocos datos en tu navegador, necesarios para que funcione o para recordar lo que eliges.</p>
    <h2>Qué queda en tu navegador</h2>
    <dl class="info__list">
      <div><dt>Sesión</dt><dd>La clave que te mantiene dentro. Caduca a los 7 días y se borra al cerrar sesión.</dd></div>
      <div><dt>Preferencias</dt><dd>Tema claro u oscuro, coche elegido, provincia y combustible.</dd></div>
      <div><dt>Favoritas</dt><dd>Las gasolineras que marcas.</dd></div>
    </dl>
    <h2>Cómo borrarlo</h2>
    <p>Cierra la sesión y borra los datos de este sitio en los ajustes de tu navegador. Perderás las preferencias y las favoritas, no tus repostajes.</p>`,

  '#/terminos': html`
    <p class="info__lead">Lo justo para usar FuelTracker sin sorpresas.</p>
    ${updated}
    <h2>El servicio</h2>
    <p>FuelTracker es un proyecto personal y gratuito. Puede cambiar, fallar o dejar de estar disponible. Descarga tus datos de vez en cuando desde <a href="#/cuenta">Cuenta</a>.</p>
    <h2>Tu cuenta</h2>
    <p>Elige una contraseña que no uses en otro sitio y no la compartas. Eres responsable de lo que se haga con tu cuenta.</p>
    <h2>Buen uso</h2>
    <p>No intentes entrar en cuentas ajenas, saturar el servicio ni usarlo para algo ilegal.</p>
    <h2>Precios y cálculos</h2>
    <p>Los precios vienen del ministerio y pueden no coincidir con los del surtidor. El gasto y el consumo salen de lo que tú apuntas: sirven para orientarte, no como documento contable.</p>
    <h2>Marcas</h2>
    <p>Los nombres y logotipos de coches y gasolineras son de sus dueños. FuelTracker no tiene relación con ellos.</p>
    <h2>Tus datos</h2>
    <p>Lo que apuntas es tuyo. En <a href="#/privacidad">Privacidad</a> está qué se guarda y cómo borrarlo.</p>`,

  '#/creditos': html`
    <p class="info__lead">FuelTracker usa trabajo de otras personas. Gracias.</p>
    <h2>Coches del vídeo</h2>
    <p>Modelos 3D con licencia ${out(LICENSE, 'CC BY 4.0')}, adaptados: se han cambiado pintura, luces y materiales, y se han aligerado geometría y texturas.</p>
    <dl class="info__list">${MODELS.map(([name, author, url]) => html`<div><dt>${out(url, name)}</dt><dd>${author}</dd></div>`)}</dl>
    <p>La licencia cubre los modelos, no las marcas. BMW y Porsche son marcas de sus dueños y no tienen relación con esta web.</p>
    <h2>Datos y mapa</h2>
    <dl class="info__list">
      <div><dt>Precios</dt><dd>${out('https://geoportalgasolineras.es', 'Geoportal de Hidrocarburos')}, Ministerio para la Transición Ecológica.</dd></div>
      <div><dt>Mapa</dt><dd>© colaboradores de ${out('https://www.openstreetmap.org/copyright', 'OpenStreetMap')}, mostrado con ${out('https://leafletjs.com', 'Leaflet')}.</dd></div>
    </dl>
    <h2>Tipografías</h2>
    <p>${out('https://github.com/googlefonts/AntonFont', 'Anton')} y ${out('https://github.com/Element-Type/HostGrotesk', 'Host Grotesk')}, con licencia SIL Open Font 1.1.</p>`,
};
