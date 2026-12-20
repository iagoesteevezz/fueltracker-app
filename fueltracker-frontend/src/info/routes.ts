import { tr } from '../lib/i18n';
/** Páginas informativas. Van aparte del contenido para que main.ts las reconozca sin descargarlo. */
export const INFO: Record<string, string> = {
  '#/que-es': tr('What it is', 'Qué es'),
  '#/autor': tr('Who made it', 'Quién lo ha hecho'),
  '#/ayuda': tr('Help', 'Ayuda'),
  '#/contacto': tr('Contact', 'Contacto'),
  '#/privacidad': tr('Privacy', 'Privacidad'),
  '#/cookies': 'Cookies',
  '#/terminos': tr('Terms', 'Términos'),
  '#/creditos': tr('Credits', 'Créditos'),
};
