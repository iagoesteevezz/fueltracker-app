# FuelTracker

Apunta los repostajes de tu coche, mira cuánto gastas y encuentra la gasolinera más barata.

## Empezar

Necesitas Node 24.

```sh
npm install
npm run dev:local   # API con una base de datos local en .data/, sin configurar nada
npm run dev         # o bien: API con la base de datos de .env
```

Para usar tu propia base de datos, copia `.env.example` a `.env`, rellénalo y ejecuta `npm run db:migrate`. Repítelo cuando una actualización traiga migraciones nuevas: si falta alguna, la API no arranca y avisa.

## Producción

```sh
npm run build
npm start           # la API sirve también la web ya compilada
```

Al subir a `main`, GitHub compila la web y la publica en https://iagoestevez.com/fueltracker-app/. GitHub Pages no ejecuta la API, que necesita su propio servidor:

- En GitHub, crea la variable de Actions `API_URL` con la dirección de la API y vuelve a lanzar la publicación.
- En el servidor de la API, además de lo de `.env`: `APP_URL=https://iagoestevez.com/fueltracker-app`, `CORS_ORIGIN=https://iagoestevez.com` y `TRUST_PROXY=1`.

## API de cuenta

Todo cuelga de `/api/v1` y pide `Authorization: Bearer <token>`. Si la contraseña actual no es correcta, responde 403.

| Ruta | Cuerpo | Qué hace |
| --- | --- | --- |
| `POST /auth/forgot` | `email` | Envía un enlace para cambiar la contraseña. Responde igual exista o no la cuenta |
| `POST /auth/reset` | `token`, `new_password` | Cambia la contraseña con ese enlace (un solo uso, 30 minutos), cierra las sesiones y devuelve un token |
| `GET /auth/me` | | Datos de la cuenta |
| `PATCH /auth/me` | `username`, `monthly_budget` | Cambia el nombre o el presupuesto mensual (`null` lo quita) |
| `PUT /auth/email` | `email`, `password` | Cambia el email |
| `PUT /auth/password` | `password`, `new_password` | Cambia la contraseña, cierra las demás sesiones y devuelve un token nuevo |
| `POST /auth/sessions/close` | | Cierra las demás sesiones y devuelve un token nuevo |
| `DELETE /auth/me` | `password` | Borra la cuenta con sus coches y repostajes |
| `DELETE /refuels` | `password` | Vacía el historial y conserva los coches |
| `PUT /cars/:id` | `brand`, `model`, `year` | Edita un coche |

## Estructura

- `src/`: API (Express y PostgreSQL). Las migraciones están en `src/db/migrations/`.
- `fueltracker-frontend/src/landing/`: portada, con el vídeo del garaje de `public/video/`.
- `fueltracker-frontend/film/`: la escena 3D con la que se renderizó ese vídeo. No se publica; para repetirlo, `render.mjs`.
- `fueltracker-frontend/src/app/`: panel, gasolineras y garaje.
- `fueltracker-frontend/src/lib/glass.ts`: cristal líquido. Cualquier elemento con `data-glass="desenfoque"` lo recibe. La refracción solo se ve en Chrome y Edge; los demás muestran cristal esmerilado.

`npm test` prueba la API. Las licencias de los modelos y las tipografías están en [CREDITS.md](CREDITS.md).
