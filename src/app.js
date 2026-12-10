// Renders the whole dashboard from data/itinerary.json — edit the JSON, not this file, to change the trip.

const DATA_URL = 'data/itinerary.json';
const KM_TO_MILES = 0.621371;

const CATEGORY_ICONS = {
  sight: '🏛️', viewpoint: '🌅', shopping: '🛍️', restaurant: '🍝', food: '☕',
  hotel: '🏨', transport: '🚐', town: '🏘️', tour: '⛵',
};

// Hand-placed schematic positions (not to scale) so the Amalfi Coast cluster stays readable on a phone.
const MAP_POINTS = [
  { name: 'FCO', x: 38, y: 62, label: [0, 18, 'middle'] },
  { name: 'Rome', x: 92, y: 44, label: [0, -12, 'middle'] },
  { name: 'Sorrento', x: 196, y: 205, label: [-10, -8, 'end'], major: true },
  { name: 'Positano', x: 238, y: 236, label: [2, 20, 'end'] },
  { name: 'Amalfi', x: 280, y: 234, label: [-2, 20, 'start'] },
  { name: 'Ravello', x: 298, y: 204, label: [0, -11, 'middle'] },
  { name: 'Capri', x: 150, y: 258, label: [-12, 5, 'end'] },
];

const state = { data: null, dayOptions: {} };

// Every string from the JSON goes through this before entering innerHTML.
const esc = (value) => String(value ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const mapsSearchUrl = (query) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
const mapsDirectionsUrl = ({ from, to }) =>
  `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(from)}&destination=${encodeURIComponent(to)}`;

const formatDate = (iso, opts = { weekday: 'short', day: 'numeric', month: 'short' }) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('en-GB', opts);

// Distances can be numbers or ranges like "2.5–2.8" / "≈3"; convert each number found.
function kmToMilesText(km) {
  if (km === null || km === undefined || km === '') return '';
  const text = String(km);
  const converted = text.replace(/\d+(\.\d+)?/g, (num) => {
    const miles = Number(num) * KM_TO_MILES;
    return miles < 10 ? miles.toFixed(1) : Math.round(miles).toString();
  });
  return converted;
}

const tag = (label, kind = 'neutral') => `<span class="tag tag-${kind}">${esc(label)}</span>`;

// ---------- Overview ----------

function renderCountdown(trip) {
  const target = new Date(trip.departure.dateTime);
  const now = new Date();
  const msLeft = target - now;
  if (msLeft > 0) {
    const days = Math.floor(msLeft / 86400000);
    const hours = Math.floor((msLeft % 86400000) / 3600000);
    return `<div class="countdown" aria-live="polite">
      <div><strong>${days}</strong><span>days</span></div>
      <div><strong>${hours}</strong><span>hours</span></div>
      <p>to go · ${esc(trip.departure.label)}</p></div>`;
  }
  const end = new Date(`${trip.endDate}T23:59:59`);
  if (now <= end) {
    const dayIndex = Math.floor((now - new Date(`${trip.startDate}T00:00:00`)) / 86400000) + 1;
    return `<div class="countdown"><div><strong>Day ${dayIndex}</strong><span>of 7</span></div><p>Buon viaggio! <a href="#day${dayIndex}">Open today →</a></p></div>`;
  }
  return '<div class="countdown"><p>Trip complete — grazie, Italia!</p></div>';
}

function renderRouteMap() {
  const width = 340, height = 300;
  const point = Object.fromEntries(MAP_POINTS.map((p) => [p.name, p]));
  const toPath = (names) => names.map((name, i) => `${i ? 'L' : 'M'}${point[name].x},${point[name].y}`).join(' ');
  const mainRoute = toPath(['FCO', 'Rome', 'Sorrento', 'Positano', 'Amalfi', 'Ravello', 'Sorrento', 'Capri', 'Sorrento', 'Rome', 'FCO']);
  const dots = MAP_POINTS.map((p) => {
    const [dx, dy, anchor] = p.label;
    return `<g><circle cx="${p.x}" cy="${p.y}" r="${p.name === 'Rome' || p.major ? 6.5 : 4.5}" class="map-dot ${p.optional ? 'map-dot-opt' : ''}"/>
      <text x="${p.x + dx}" y="${p.y + dy}" text-anchor="${anchor}" class="map-label">${esc(p.name)}</text></g>`;
  }).join('');
  return `<figure class="route-map">
    <svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Schematic route map: Rome to Sorrento, Amalfi Coast, Capri and back to Rome">
      <rect x="0" y="0" width="${width}" height="${height}" rx="16" class="map-sea"/>
      <path d="M0,92 C55,88 100,95 140,125 C175,150 200,170 205,188 L188,212 C215,216 250,224 300,222 L340,214 L340,0 L0,0 Z" class="map-land"/>
      <ellipse cx="150" cy="258" rx="14" ry="7" class="map-land"/>
      <path d="${mainRoute}" class="map-route"/>
      ${dots}
      <text x="18" y="${height - 16}" class="map-sea-label">Tyrrhenian Sea</text>
    </svg>
    <figcaption>Schematic, not to scale.</figcaption>
  </figure>`;
}

function renderOverview() {
  const { trip, bookings, costs, days } = state.data;
  const statusKind = (status) => (/^booked/i.test(status) ? 'ok' : /not booked|needed/i.test(status) ? 'warn' : 'info');
  return `
  <section class="hero">
    <div class="hero-text">
      <p class="eyebrow">${esc(formatDate(trip.startDate, { day: 'numeric', month: 'long' }))} – ${esc(formatDate(trip.endDate, { day: 'numeric', month: 'long', year: 'numeric' }))}</p>
      <h1>${esc(trip.title)}</h1>
      <p class="lede">${esc(trip.travelers)} · Rome, Sorrento, the Amalfi Coast and Capri</p>
    </div>
    ${renderCountdown(trip)}
  </section>

  <section class="panel">
    <h2>Route at a glance</h2>
    <div class="overview-grid">
      ${renderRouteMap()}
      <ol class="timeline">
        ${days.map((day) => `
          <li>
            <a href="#${day.id}" class="timeline-item">
              <span class="timeline-date">${esc(formatDate(day.date))}</span>
              <span class="timeline-title">Day ${day.dayNumber} · ${esc(day.title)}</span>
              <span class="timeline-plan">${esc(trip.overviewPlan.find((p) => p.date === day.date)?.plan ?? '')}</span>
            </a>
          </li>`).join('')}
      </ol>
    </div>
  </section>

  <section class="panel">
    <h2>Hotels</h2>
    <div class="card-grid">
      ${trip.hotels.map((hotel) => `
        <article class="mini-card">
          <p class="eyebrow">${esc(hotel.city)} · ${hotel.nights.map((n) => esc(formatDate(n, { day: 'numeric', month: 'short' }))).join(', ')}</p>
          <h3>${esc(hotel.name)} ${hotel.name === 'TBD' ? tag('to book', 'warn') : ''}</h3>
          <p>${esc(hotel.note)}</p>
          ${hotel.mapsQuery ? `<a class="btn-link" href="${mapsSearchUrl(hotel.mapsQuery)}" target="_blank" rel="noopener">Open in Google Maps</a>` : ''}
        </article>`).join('')}
    </div>
  </section>

  <section class="panel">
    <h2>Bookings & confirmations</h2>
    <ul class="booking-list">
      ${bookings.map((booking) => `
        <li>
          <div>
            <strong>${esc(booking.item)}</strong>
            <span class="muted">${esc(formatDate(booking.date))} · ${esc(booking.time)}</span>
          </div>
          ${tag(booking.status, statusKind(booking.status))}
        </li>`).join('')}
    </ul>
  </section>

  <section class="panel">
    <h2>Costs from your sheet</h2>
    <p class="muted">${esc(costs.note)}</p>
    <ul class="plain-list">
      ${costs.items.map((cost) => `<li><strong>${esc(cost.item)}:</strong> ${esc(cost.amount)}</li>`).join('')}
    </ul>
  </section>`;
}

// ---------- Day views ----------

function renderTransport(transport) {
  if (!transport) return '';
  const distance = transport.distanceKm
    ? `${esc(transport.distanceKm)} km / ${esc(kmToMilesText(transport.distanceKm))} mi · `
    : '';
  return `<div class="fact fact-transport">
    <span class="fact-label">Getting here</span>
    <span>From <strong>${esc(transport.from)}</strong>: ${esc(transport.mode)} — ${distance}${esc(transport.time ?? '')}
    ${transport.estimated ? tag('estimated', 'est') : ''}</span>
  </div>`;
}

function renderPhotos(place) {
  if (!place.photos?.length) {
    return `<div class="photo-placeholder" role="img" aria-label="No photo available">
      <span>${CATEGORY_ICONS[place.category] ?? '📍'}</span><small>Photo placeholder — no free photo found</small></div>`;
  }
  const many = place.photos.length > 1;
  return `<div class="photos ${many ? 'photos-many' : ''}">
    ${place.photos.map((photo) => `
      <figure>
        <img src="${esc(photo.src)}" alt="${esc(photo.alt)}" loading="lazy" decoding="async" width="1000" height="667">
        <figcaption>${photo.caption ? `${esc(photo.caption)} · ` : ''}© ${esc(photo.author)}, <a href="${esc(photo.sourceUrl)}" target="_blank" rel="noopener">${esc(photo.license)}</a></figcaption>
      </figure>`).join('')}
  </div>`;
}

function renderPlace(place, index) {
  const facts = [
    ['Time', place.timeSlot + (place.sheetTimeSlot && place.sheetTimeSlot !== place.timeSlot ? ` (sheet: ${place.sheetTimeSlot})` : '')],
    ['How long', place.duration],
    ['Opening hours', place.openingHours],
    ['Tickets', place.tickets],
    ['Booking', place.booking],
    ['Address', place.address],
    ['Rating', place.rating],
    ['Cost', place.cost],
  ].filter(([, value]) => value);

  const sub = place.subPlaces?.length ? `
    <h4>Must-see here</h4>
    <ul class="sub-places">
      ${place.subPlaces.map((s) => `<li>
        <strong>${esc(s.name)}</strong> ${s.priority ? tag(s.priority === 'top' ? 'must-see' : s.priority, 'lemon') : ''}
        <span>${esc(s.note)}</span>
        ${s.openingHours ? `<span class="muted">Hours: ${esc(s.openingHours)}</span>` : ''}
        ${s.tickets ? `<span class="muted">Tickets: ${esc(s.tickets)}</span>` : ''}
        <a class="inline-map" href="${mapsSearchUrl(`${s.name} ${place.name}`)}" target="_blank" rel="noopener">Map</a>
      </li>`).join('')}
    </ul>` : '';

  const list = (title, items) => (items?.length ? `<h4>${title}</h4><ul class="plain-list">${items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>` : '');

  return `
  <article class="place-card" id="${esc(place.id)}">
    ${renderPhotos(place)}
    <div class="place-body">
      <div class="place-head">
        <span class="place-num">${index + 1}</span>
        <div>
          <p class="eyebrow">${CATEGORY_ICONS[place.category] ?? '📍'} ${esc(place.category)} ${place.badge ? tag(place.badge, 'terra') : ''} ${place.priority ? tag(place.priority === 'must-see' ? 'Must-see' : 'Optional', place.priority === 'must-see' ? 'terra' : 'neutral') : ''} ${place.isSuggestion ? tag('suggestion', 'est') : ''}</p>
          <h3>${esc(place.name)}</h3>
        </div>
      </div>
      <p class="place-desc">${esc(place.description)}</p>
      ${place.highlights ? `<p class="chips">${place.highlights.map((h) => `<span class="chip">${esc(h)}</span>`).join('')}</p>` : ''}
      <div class="facts">
        ${facts.map(([label, value]) => `<div class="fact"><span class="fact-label">${label}</span><span>${esc(value)}</span></div>`).join('')}
        ${renderTransport(place.transportFromPrevious)}
      </div>
      ${place.food ? `<p class="callout">🍋 ${esc(place.food)}</p>` : ''}
      ${sub}
      ${list('What to try', place.whatToTry)}
      ${list('Tips', place.tips)}
      ${place.links?.length ? `<p class="muted small">Sources: ${place.links.map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a>`).join(' · ')}</p>` : ''}
      <div class="place-actions">
        <a class="btn" href="${mapsSearchUrl(place.mapsQuery ?? place.name)}" target="_blank" rel="noopener">📍 Open in Google Maps</a>
        ${place.mapsDirections ? `<a class="btn btn-ghost" href="${mapsDirectionsUrl(place.mapsDirections)}" target="_blank" rel="noopener">Directions</a>` : ''}
      </div>
    </div>
  </article>`;
}

function renderSchedule(rows) {
  return `<ol class="schedule">
    ${rows.map((row) => `
      <li>
        <span class="schedule-time">${esc(row.time)}</span>
        <span class="schedule-activity">${esc(row.activity)}
          ${row.sheetTime && row.sheetTime !== row.time ? `<small class="muted">sheet: ${esc(row.sheetTime)}</small>` : ''}
          ${row.estimated ? tag('estimated', 'est') : ''}
        </span>
      </li>`).join('')}
  </ol>`;
}

// Checklist ticks are saved per device so the group can mark progress during the day.
function renderChecklist(day) {
  if (!day.checklist?.length) return '';
  const saved = JSON.parse(localStorage.getItem(`checklist-${day.id}`) ?? '[]');
  return `<section class="panel">
    <h2>Day checklist</h2>
    <ul class="checklist" data-day="${esc(day.id)}">
      ${day.checklist.map((item, i) => `<li><label><input type="checkbox" data-index="${i}" ${saved.includes(i) ? 'checked' : ''}> ${esc(item)}</label></li>`).join('')}
    </ul>
  </section>`;
}

function renderShops(day) {
  const shops = day.shops;
  if (!shops?.items?.length) return '';
  return `<section class="panel shops">
    <h2>👜 ${esc(shops.title)}</h2>
    ${shops.intro ? `<p class="muted small">${esc(shops.intro)}</p>` : ''}
    <ul class="shop-list">
      ${shops.items.map((shop) => `
        <li class="shop">
          <div class="shop-head">
            <strong>${esc(shop.name)}</strong>
            ${tag(shop.onRoute ? 'On the route' : 'Off the route', shop.onRoute ? 'ok' : 'neutral')}
            ${shop.rating ? `<span class="muted small">★ ${esc(shop.rating)}</span>` : ''}
          </div>
          <p class="small">${esc(shop.kind)} · ${esc(shop.address)}</p>
          <p class="small"><strong>Where:</strong> ${esc(shop.where)} · <strong>Hours:</strong> ${esc(shop.hours)}</p>
          ${shop.note ? `<p class="small">${esc(shop.note)}</p>` : ''}
          <a class="btn-link" href="${mapsSearchUrl(shop.mapsQuery ?? shop.name)}" target="_blank" rel="noopener">📍 Open in Google Maps</a>
          ${shop.url ? `<a class="btn-link" href="${esc(shop.url)}" target="_blank" rel="noopener">Store page</a>` : ''}
        </li>`).join('')}
    </ul>
  </section>`;
}

// A place shared by several plans can carry plan-specific times or directions in `byOption`.
function withPlanOverrides(place, plan) {
  return place.byOption?.[plan.id] ? { ...place, ...place.byOption[plan.id] } : place;
}

function renderDay(day) {
  // A day with options (e.g. a bad-weather plan) shows one plan at a time; other days read straight from the day.
  const plan = day.options ? (day.options.find((o) => o.id === state.dayOptions[day.id]) ?? day.options[0]) : day;
  // Plans list their places in visiting order, which can differ from the day's master list.
  const places = day.options ? plan.placeIds.map((id) => day.places.find((p) => p.id === id)).filter(Boolean) : day.places;
  const switcher = day.options ? `
    <div class="segmented" role="tablist" aria-label="Plans for this day">
      ${day.options.map((o) => `<button role="tab" aria-selected="${o.id === plan.id}" data-day="${esc(day.id)}" data-option="${esc(o.id)}">${esc(o.shortLabel)}</button>`).join('')}
    </div>
    <section class="panel"><h2>${esc(plan.label)}</h2><p>${esc(plan.summary)}</p></section>` : '';
  const blocks = plan.blocks ? `
    <div class="blocks">
      ${['morning', 'afternoon', 'evening'].filter((k) => plan.blocks[k]).map((k) => `
        <div class="block block-${k}"><span class="block-label">${k}</span><p>${esc(plan.blocks[k])}</p></div>`).join('')}
    </div>` : '';
  const body = `
    ${plan.schedule?.length ? `<section class="panel"><h2>Schedule</h2>${renderSchedule(plan.schedule)}${plan.scheduleNote ? `<p class="muted small">${esc(plan.scheduleNote)}</p>` : ''}</section>` : ''}
    <h2 class="section-title">Places (${places.length})</h2>
    <div class="places">${places.map((place, index) => renderPlace(withPlanOverrides(place, plan), index)).join('')}</div>`;

  return `
  <section class="day-hero">
    <p class="eyebrow">Day ${day.dayNumber} · ${esc(formatDate(day.date, { weekday: 'long', day: 'numeric', month: 'long' }))}</p>
    <h1>${esc(day.title)}</h1>
    <p class="lede">${esc(day.city)}${day.hotel ? ` · 🏨 ${esc(day.hotel)}` : ''}</p>
    <button class="btn btn-ghost print-btn" type="button" data-print>🖨️ Print this day</button>
  </section>
  ${day.intro?.length ? `<section class="intro">${day.intro.map((p) => `<p>${esc(p)}</p>`).join('')}</section>` : ''}
  ${switcher}
  ${blocks}
  ${body}
  ${plan.tips?.length ? `<section class="panel"><h2>Tips for the day</h2><ul class="plain-list">${plan.tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></section>` : ''}
  ${renderShops(day)}
  ${renderChecklist(day)}`;
}

// ---------- Distances & travel ----------

function renderTravel() {
  const { legs, days } = state.data;
  const groups = days.map((day) => ({ day, legs: legs.filter((leg) => leg.day === day.dayNumber) }));
  const isEst = (leg, field) => leg.estimated.some((f) => f.startsWith(field));
  return `
  <section class="day-hero">
    <p class="eyebrow">Every leg, in trip order</p>
    <h1>Distances & travel</h1>
    <p class="lede">Values from your spreadsheet unless marked ${tag('estimated', 'est')}.</p>
  </section>
  ${groups.map(({ day, legs: dayLegs }) => `
    <section class="panel">
      <h2><a href="#${day.id}">Day ${day.dayNumber} · ${esc(formatDate(day.date))}</a> <span class="muted">${esc(day.title)}</span></h2>
      <div class="table-wrap">
        <table class="legs">
          <thead><tr><th>From → To</th><th>Distance</th><th>Mode</th><th>Time</th><th>Notes</th></tr></thead>
          <tbody>
          ${dayLegs.map((leg) => `
            <tr>
              <td data-label="Route"><div><strong>${esc(leg.from)}</strong> → <strong>${esc(leg.to)}</strong> ${leg.option ? tag(leg.optionTag ?? day.options?.find((o) => o.id === leg.option)?.shortLabel ?? leg.option, 'info') : ''}</div></td>
              <td data-label="Distance"><div>${leg.km === null ? '—' : `${esc(leg.km)} km <span class="muted">· ${esc(kmToMilesText(leg.km))} mi</span>`} ${isEst(leg, 'km') ? tag('estimated', 'est') : ''}</div></td>
              <td data-label="Mode"><div>${esc(leg.mode)}</div></td>
              <td data-label="Time"><div>${esc(leg.time)} ${isEst(leg, 'time') ? tag('estimated', 'est') : ''}</div></td>
              <td data-label="Notes"><div>${esc(leg.notes)}</div></td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>
    </section>`).join('')}`;
}

// ---------- Credits ----------

function renderCredits() {
  const places = state.data.days.flatMap((d) => d.places);
  const photos = places.flatMap((p) => (p.photos ?? []).map((photo) => ({ ...photo, place: p.name })));
  const missing = places.filter((p) => !p.photos?.length);
  return `
  <section class="day-hero"><h1>Photo credits</h1>
    <p class="lede">All photos are from Wikimedia Commons under free licences, stored locally in <code>public/images</code>.</p></section>
  ${missing.length ? `<section class="panel"><h2>Placeholders</h2><ul class="plain-list">${missing.map((p) => `<li>${esc(p.name)}</li>`).join('')}</ul></section>` : ''}
  <section class="panel">
    <ul class="credits">
      ${photos.map((p) => `<li><img src="${esc(p.src)}" alt="" loading="lazy" decoding="async" width="80" height="60">
        <span><strong>${esc(p.place)}</strong>${p.caption ? ` <span class="muted">(area photo)</span>` : ''}<br>
        ${esc(p.author)} · <a href="${esc(p.sourceUrl)}" target="_blank" rel="noopener">${esc(p.license)}</a></span></li>`).join('')}
    </ul>
  </section>`;
}

// ---------- Routing ----------

function renderTabs(activeId) {
  const items = [
    { id: 'overview', label: 'Overview' },
    ...state.data.days.map((d) => ({ id: d.id, label: `D${d.dayNumber}`, sub: d.tabLabel ?? d.city })),
    { id: 'travel', label: 'Travel' },
  ];
  document.getElementById('tabs').innerHTML = items.map((item) => `
    <a href="#${item.id}" class="tab ${item.id === activeId ? 'is-active' : ''}" ${item.id === activeId ? 'aria-current="page"' : ''}>
      <span>${esc(item.label)}</span>${item.sub ? `<small>${esc(item.sub)}</small>` : ''}
    </a>`).join('');
  document.querySelector('.tab.is-active')?.scrollIntoView({ inline: 'center', block: 'nearest' });
}

function route({ keepScroll = false } = {}) {
  const hash = location.hash.slice(1) || 'overview';
  const [viewId, anchor] = hash.split('/');
  const day = state.data.days.find((d) => d.id === viewId);
  const app = document.getElementById('app');
  let html;
  if (day) html = renderDay(day);
  else if (viewId === 'travel') html = renderTravel();
  else if (viewId === 'credits') html = renderCredits();
  else html = renderOverview();
  app.innerHTML = html;
  renderTabs(day || viewId === 'travel' ? viewId : viewId === 'credits' ? 'credits' : 'overview');
  document.title = `${day ? `Day ${day.dayNumber} · ${day.title}` : viewId === 'travel' ? 'Distances & travel' : 'Overview'} — ${state.data.trip.title}`;
  if (keepScroll) return;
  if (anchor) document.getElementById(anchor)?.scrollIntoView();
  else window.scrollTo({ top: 0 });
}

function bindEvents() {
  const app = document.getElementById('app');
  app.addEventListener('click', (event) => {
    const optionButton = event.target.closest('[data-option]');
    if (optionButton) {
      state.dayOptions[optionButton.dataset.day] = optionButton.dataset.option;
      route({ keepScroll: true });
    }
    if (event.target.closest('[data-print]')) window.print();
  });
  app.addEventListener('change', (event) => {
    const box = event.target.closest('.checklist input');
    if (!box) return;
    const list = box.closest('.checklist');
    const ticked = [...list.querySelectorAll('input:checked')].map((input) => Number(input.dataset.index));
    localStorage.setItem(`checklist-${list.dataset.day}`, JSON.stringify(ticked));
  });
  window.addEventListener('hashchange', () => route());
}

async function init() {
  try {
    const response = await fetch(DATA_URL, { cache: 'no-cache' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    state.data = await response.json();
  } catch (error) {
    document.getElementById('app').innerHTML = `<p class="loading">Couldn't load <code>${DATA_URL}</code> (${esc(error.message)}). If you opened index.html directly, run a local server — see README.</p>`;
    return;
  }
  bindEvents();
  route();
}

init();
