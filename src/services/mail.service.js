const nodemailer = require('nodemailer');
const { smtp, appUrl, databaseUrl } = require('../config');

// En modo local (base embebida) y sin correo configurado, el enlace sale por la consola.
const local = databaseUrl.startsWith('pglite://');
const transporte = smtp && nodemailer.createTransport({
  host: smtp.host,
  port: smtp.port,
  secure: smtp.port === 465,
  requireTLS: smtp.port !== 465,
  auth: { user: smtp.user, pass: smtp.pass },
  connectionTimeout: 10000,
  greetingTimeout: 10000,
  socketTimeout: 20000,
});

const disponible = () => Boolean(transporte) || local;

const enviar = (mensaje) => {
  if (transporte) return transporte.sendMail({ from: { name: 'FuelTracker', address: smtp.from }, ...mensaje });
  console.log(`[correo] ${mensaje.subject}\n${mensaje.text}`);
  return Promise.resolve();
};

// El token va detrás de la almohadilla: el navegador no lo manda a ningún servidor al abrir el enlace.
const enviarRecuperacion = (email, token) => {
  const enlace = `${appUrl}/#/restablecer?token=${token}`;
  return module.exports.enviar({
    to: email,
    subject: 'Cambia tu contraseña de FuelTracker',
    text: `Abre este enlace para elegir una contraseña nueva:\n\n${enlace}\n\nSirve una sola vez y caduca en 30 minutos. Si no lo has pedido tú, ignora este correo: tu contraseña no cambia.`,
    html: `<div style="max-width:30rem;margin:0 auto;padding:2rem 1rem;font:16px/1.6 Arial,sans-serif;color:#001514">
<p style="font-size:22px;font-weight:bold;text-transform:uppercase">FuelTracker</p>
<p>Pulsa el botón para elegir una contraseña nueva.</p>
<p style="margin:28px 0"><a href="${enlace}" style="display:inline-block;padding:14px 24px;border-radius:4px;background:#001514;color:#f2f200;font-weight:bold;text-decoration:none">Cambiar contraseña</a></p>
<p style="color:#4f605d;font-size:14px">Sirve una sola vez y caduca en 30 minutos. Si no lo has pedido tú, ignora este correo: tu contraseña no cambia.</p></div>`,
  });
};

module.exports = { disponible, enviar, enviarRecuperacion };
