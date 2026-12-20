import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { provinceOptions, savedProvince, saveProvince } from '../data/provinces';
import { api, type Station } from '../lib/api';
import { calm, plain, price, priceOnly } from '../lib/format';
import { $, html, mount } from '../lib/html';
import { icon } from '../lib/icons';
import { errorText, toast } from '../lib/ui';
import { store } from './store';
import { tr } from '../lib/i18n';

type Fuel = 'gasolina95' | 'gasolina98' | 'gasoleoA';

const FUELS: [Fuel, string][] = [['gasolina95', tr('Petrol 95', 'Gasolina 95')], ['gasolina98', tr('Petrol 98', 'Gasolina 98')], ['gasoleoA', tr('Diesel', 'Diésel')]];
const KEYS = { favorites: 'fuelTracker_favorites', fuel: 'fuelTracker_fuel' };
const PAGE = 20;
const MAX_PINS = 150;

export function mountStations(root: HTMLElement): () => void {
  const savedFuel = localStorage.getItem(KEYS.fuel);
  let fuel: Fuel = FUELS.find(([k]) => k === savedFuel)?.[0] ?? 'gasolina95';
  let favorites = readFavorites();
  let onlyFavorites = false;
  let order: 'price' | 'distance' = 'price';
  let shown = PAGE;
  let position: { lat: number; lon: number } | null = null;
  let stations: Station[] = [];
  let updatedAt = '';
  let request: AbortController | null = null;
  let disposed = false;

  mount(root, html`
    <h1 class="visually-hidden">${tr('Stations', 'Gasolineras')}</h1>
    <div class="stations">
      <div class="stations__map"><div id="map" role="region" aria-label="${tr('Map of petrol stations', 'Mapa de gasolineras')}"></div></div>
      <div class="stations__side" data-glass="14">
        <div class="stations__controls">
          <div class="stations__near">
            <button class="button button--primary" id="locate"><i>${icon('locate')}</i><span>${tr('Near me', 'Cerca de mí')}</span></button>
            <button class="icon-button" id="favorites" aria-pressed="false" aria-label="${tr('Favourites only', 'Solo favoritas')}" title="${tr('Favourites only', 'Solo favoritas')}">${icon('star')}</button>
          </div>
          <label class="field" id="radius-field" hidden><span>${tr('Within', 'A menos de')} <output id="radius-text">15</output> km</span>
            <input id="radius" type="range" min="1" max="50" value="15"></label>
          <div class="field-row field-row--three">
            <label class="field"><span>${tr('Province', 'Provincia')}</span><select id="province"><option value="" hidden>${tr('Nearby', 'Cerca')}</option>${provinceOptions(savedProvince())}</select></label>
            <label class="field"><span>${tr('Fuel', 'Combustible')}</span><select id="fuel">${FUELS.map(([k, l]) => html`<option value="${k}" ${k === fuel && 'selected'}>${l}</option>`)}</select></label>
            <label class="field"><span>${tr('Sort by', 'Orden')}</span><select id="order"><option value="price">${tr('Price', 'Precio')}</option><option value="distance" disabled>${tr('Distance', 'Distancia')}</option></select></label>
          </div>
        </div>
        <div id="list" aria-live="polite"></div>
      </div>
    </div>`);

  const list = $('#list', root);
  const radius = $<HTMLInputElement>('#radius', root);
  const orderSelect = $<HTMLSelectElement>('#order', root);
  const province = $<HTMLSelectElement>('#province', root);
  const locate = $<HTMLButtonElement>('#locate', root);

  // ── Mapa ───────────────────────────────────────────────
  const map = L.map($('#map', root), { zoomControl: false }).setView([40.2, -3.7], 6);
  L.control.zoom({ position: 'bottomright', zoomInTitle: tr('Zoom in', 'Acercar'), zoomOutTitle: tr('Zoom out', 'Alejar') }).addTo(map);
  // Los tonos claro y oscuro los pone el CSS: el mapa es el mismo.
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(map);
  /** Lo que tapa el panel no cuenta como mapa visible. */
  const covered = () => {
    const side = $('.stations__side', root);
    return getComputedStyle(side).position === 'absolute' ? side.offsetLeft + side.offsetWidth : 0;
  };
  const pins = L.layerGroup().addTo(map);
  const area = L.layerGroup().addTo(map);
  const markers = new Map<string, L.Marker>();

  // ── Datos ──────────────────────────────────────────────
  const load = async () => {
    request?.abort();
    const current = request = new AbortController();
    mount(list, html`<ul class="station-list" aria-hidden="true">${[1, 2, 3, 4].map(() => html`<li class="station is-loading"></li>`)}</ul>`);
    try {
      const r = position
        ? await api.stationsNear(position.lat, position.lon, Number(radius.value), current.signal)
        : await api.stationsIn(province.value, current.signal);
      if (current !== request || disposed) return;
      stations = r.data;
      updatedAt = r.updatedAt;
      shown = PAGE;
      draw(true);
    } catch (e) {
      if (current.signal.aborted || disposed) return;
      pins.clearLayers();
      mount(list, html`<div class="empty"><p>${errorText(e)}.</p><button class="button button--quiet" data-retry>${tr('Try again', 'Reintentar')}</button></div>`);
    }
  };

  const draw = (fit = false) => {
    const visible = stations
      .filter((s) => s[fuel] !== null && (!onlyFavorites || favorites.has(s.id)))
      .sort((a, b) => (order === 'distance' ? a.distanceKm! - b.distanceKm! : a[fuel]! - b[fuel]! || (a.distanceKm ?? 0) - (b.distanceKm ?? 0)));
    const label = FUELS.find(([k]) => k === fuel)![1];
    if (!visible.length) {
      mount(list, html`<div class="empty"><p>${onlyFavorites
        ? tr('No favourites around here.', 'Sin favoritas por aquí.')
        : tr(
          `No ${label.toLowerCase()} around here. ${position ? 'Widen the distance.' : 'Try another province.'}`,
          `Sin ${label.toLowerCase()} por aquí. ${position ? 'Amplía la distancia.' : 'Prueba otra provincia.'}`,
        )}</p></div>`);
    } else {
      mount(list, html`
        <p class="stations__count">${visible.length} ${visible.length === 1 ? tr('station', 'gasolinera') : tr('stations', 'gasolineras')}, ${tr('prices from', 'precios del')} ${updatedAt.split(' ')[0]}</p>
        <ul class="station-list">${visible.slice(0, shown).map((s) => html`
          <li class="station">
            <button class="station__main" data-focus="${s.id}">
              <b>${calm(s.name)}</b>
              <span>${calm(s.address)}</span>
              <span>${calm(s.town)}${s.distanceKm !== undefined && `, ${tr('', 'a ')}${plain(Number(s.distanceKm.toFixed(1)))} km${tr(' away', '')}`}</span>
            </button>
            <div><data value="${s[fuel]}">${price(s[fuel]!)}</data>
            <div class="station__actions">
              <button class="icon-button" data-favorite="${s.id}" aria-pressed="${String(favorites.has(s.id))}" aria-label="${tr('Favourite:', 'Favorita:')} ${calm(s.name)}">${icon('star')}</button>
              <button class="icon-button" data-refuel="${s.id}" title="${tr('Log a refuel here', 'Apuntar repostaje aquí')}" aria-label="${tr('Log a refuel at', 'Apuntar repostaje en')} ${calm(s.name)}">${icon('pump')}</button>
            </div></div>
          </li>`)}</ul>
        ${visible.length > shown && html`<button class="button button--quiet history__more" data-more>${tr('Show more', 'Ver más')}</button>`}`);
    }
    drawPins(visible, fit);
  };

  const drawPins = (visible: Station[], fit: boolean) => {
    pins.clearLayers();
    markers.clear();
    const shownPins = visible.slice(0, MAX_PINS);
    const prices = shownPins.map((s) => s[fuel]!).sort((a, b) => a - b);
    const third = (n: number) => prices[Math.floor((prices.length - 1) * n)];
    const [cheap, dear] = [third(0.33), third(0.67)];
    shownPins.forEach((s, i) => {
      const p = s[fuel]!;
      const level = p <= cheap ? 'cheap' : p >= dear && dear > cheap ? 'dear' : 'mid';
      const marker = L.marker([s.lat, s.lon], {
        icon: L.divIcon({ className: `pin pin--${level}`, html: `<span>${priceOnly(p)}</span>`, iconSize: [52, 26], iconAnchor: [26, 32] }),
        title: calm(s.name), alt: `${calm(s.name)}, ${price(p)}`, zIndexOffset: visible.length - i,
      });
      marker.bindPopup(html`<b>${calm(s.name)}</b><br>${calm(s.address)}<br>${s.hours}<br>${FUELS.filter(([k]) => s[k] !== null).map(([k, l]) => html`${l}: ${price(s[k]!)}<br>`)}`.value);
      markers.set(s.id, marker.addTo(pins));
    });
    area.clearLayers();
    queueMicrotask(declutter); // después del encuadre
    if (position) {
      const center: L.LatLngTuple = [position.lat, position.lon];
      const circle = L.circle(center, { radius: Number(radius.value) * 1000, className: 'radius', weight: 1.5, fillOpacity: 0.08, interactive: false }).addTo(area);
      L.marker(center, { icon: L.divIcon({ className: 'me', iconSize: [18, 18] }), title: tr('You are here', 'Estás aquí'), alt: tr('Your location', 'Tu ubicación'), interactive: false }).addTo(area);
      if (fit) map.fitBounds(circle.getBounds(), { paddingTopLeft: [covered() + 10, 10], paddingBottomRight: [10, 10] });
    } else if (fit && visible.length) {
      map.fitBounds(L.latLngBounds(visible.map((s) => [s.lat, s.lon])), { paddingTopLeft: [covered() + 30, 80], paddingBottomRight: [30, 30], maxZoom: 13 });
    }
  };

  /** De más barata a más cara: la etiqueta que no cabe se queda en un punto. Al acercarse, caben más. */
  const declutter = () => {
    const placed: L.Point[] = [];
    markers.forEach((m) => {
      const p = map.latLngToLayerPoint(m.getLatLng());
      const free = placed.every((q) => Math.abs(p.x - q.x) > 54 || Math.abs(p.y - q.y) > 28);
      if (free) placed.push(p);
      m.getElement()?.classList.toggle('pin--dot', !free);
    });
  };
  map.on('zoomend', declutter);

  const setPosition = (next: typeof position) => {
    position = next;
    if (next) province.value = '';
    $('#radius-field', root).hidden = !next;
    $<HTMLOptionElement>('option[value=distance]', orderSelect).disabled = !next;
    if (!next && order === 'distance') orderSelect.value = order = 'price';
    void load();
  };

  const findMe = () => {
    if (!navigator.geolocation) { toast(tr('This browser does not share your location. Choose a province', 'Este navegador no da la ubicación. Elige una provincia'), 'error'); return; }
    locate.setAttribute('aria-busy', 'true');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        locate.removeAttribute('aria-busy');
        if (!disposed) setPosition({ lat: coords.latitude, lon: coords.longitude });
      },
      (e) => {
        locate.removeAttribute('aria-busy');
        if (disposed) return;
        toast(e.code === e.PERMISSION_DENIED
          ? tr('We are not allowed to see your location. Allow it in your browser or choose a province', 'No tenemos permiso para ver tu ubicación. Actívalo en el navegador o elige una provincia')
          : tr('We could not find your location. Choose a province', 'No hemos encontrado tu ubicación. Elige una provincia'), 'error');
      },
      { timeout: 10000, maximumAge: 300000 },
    );
  };

  // ── Eventos ────────────────────────────────────────────
  locate.addEventListener('click', findMe);
  province.addEventListener('change', () => { saveProvince(province.value); setPosition(null); });
  radius.addEventListener('input', () => { $('#radius-text', root).textContent = radius.value; });
  radius.addEventListener('change', () => void load());
  $('#fuel', root).addEventListener('change', (e) => {
    fuel = (e.target as HTMLSelectElement).value as Fuel;
    localStorage.setItem(KEYS.fuel, fuel);
    shown = PAGE;
    draw();
  });
  orderSelect.addEventListener('change', () => { order = orderSelect.value as typeof order; draw(); });
  $('#favorites', root).addEventListener('click', (e) => {
    onlyFavorites = !onlyFavorites;
    (e.currentTarget as HTMLElement).setAttribute('aria-pressed', String(onlyFavorites));
    draw();
  });
  list.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('button');
    if (!b) return;
    const { focus, favorite, refuel } = b.dataset;
    if (b.dataset.retry !== undefined) void load();
    else if (b.dataset.more !== undefined) { shown += PAGE; draw(); }
    else if (focus) {
      const s = stations.find((x) => x.id === focus)!;
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const zoom = Math.max(map.getZoom(), 15);
      // Se centra en el hueco libre, no detrás del panel.
      map.flyTo(map.unproject(map.project([s.lat, s.lon], zoom).subtract([covered() / 2, 0]), zoom), zoom, { animate: !still, duration: 0.9 });
      markers.get(focus)?.openPopup();
      $('#map', root).scrollIntoView({ block: 'nearest' });
    } else if (favorite) {
      favorites = new Set(favorites);
      if (!favorites.delete(favorite)) favorites.add(favorite);
      localStorage.setItem(KEYS.favorites, JSON.stringify([...favorites]));
      if (onlyFavorites) draw();
      else b.setAttribute('aria-pressed', String(favorites.has(favorite)));
    } else if (refuel) {
      const s = stations.find((x) => x.id === refuel)!;
      store.draft = { price: s[fuel], notes: calm(`${s.name}${s.town && `, ${s.town}`}`).slice(0, 200) };
      location.hash = '#/';
    }
  });

  // Si ya dio permiso otras veces, se busca cerca directamente; si no, se espera a que lo pida.
  void (async () => {
    const permission = await navigator.permissions?.query({ name: 'geolocation' }).catch(() => null);
    if (disposed) return;
    if (permission?.state === 'granted') findMe();
    void load();
  })();

  return () => {
    disposed = true;
    request?.abort();
    map.remove();
  };
}

function readFavorites(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(KEYS.favorites) ?? '[]') as string[]);
  } catch {
    return new Set();
  }
}
