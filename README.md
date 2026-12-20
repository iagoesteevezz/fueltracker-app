# FuelTracker

Apunta los repostajes de tu coche, mira cuánto gastas y encuentra la gasolinera más barata.

## Empezar

Necesitas Node 24.

```sh
npm install
npm run dev:local   # API con una base de datos local en .data/, sin configurar nada
npm run dev         # o bien: API con la base de datos de .env
```

Para usar tu propia base de datos, copia `.env.example` a `.env`, rellénalo y ejecuta `npm run db:migrate`.

## Producción

```sh
npm run build
npm start           # la API sirve también la web ya compilada
```

## Estructura

- `src/`: API (Express y PostgreSQL). Las migraciones están en `src/db/migrations/`.
- `fueltracker-frontend/src/landing/`: portada, con el vídeo del garaje de `public/video/`.
- `fueltracker-frontend/film/`: la escena 3D con la que se renderizó ese vídeo. No se publica; para repetirlo, `render.mjs`.
- `fueltracker-frontend/src/app/`: panel, gasolineras y garaje.
- `fueltracker-frontend/src/lib/glass.ts`: cristal líquido. Cualquier elemento con `data-glass="desenfoque"` lo recibe. La refracción solo se ve en Chrome y Edge; los demás muestran cristal esmerilado.

`npm test` prueba la API. Las licencias de los modelos y las tipografías están en [CREDITS.md](CREDITS.md).
