// UNT campus map UI (Leaflet). ES-module port of _incoming/campus-map/campus-map.js.
//
//   const cm = createCampusMap(rootEl, buildings);
//   cm.update(entries);   // entries from fromAppSections() / fromVsbSection()
//   cm.destroy();
//
// Tiles come from tile.openstreetmap.org (attribution required by the OSM tile policy).
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import './campusMap.css';
import { plan, fmtTime, DAY_ORDER, DAY_NAME } from './core.js';

export * from './core.js';

const DENTON = [33.2108, -97.1505];

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function createCampusMap(root, buildings) {
  root.classList.add('cm');
  root.innerHTML = `<div class="cm-days" role="group" aria-label="Day"></div>
    <div class="cm-map" role="region" aria-label="Campus map"></div>
    <ol class="cm-route" aria-live="polite"></ol><div class="cm-notes"></div>`;
  const daysEl = root.querySelector('.cm-days');
  const routeEl = root.querySelector('.cm-route');
  const notesEl = root.querySelector('.cm-notes');
  const mapEl = root.querySelector('.cm-map');

  const map = L.map(mapEl, { scrollWheelZoom: false }).setView(DENTON, 16);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
  }).addTo(map);
  const layer = L.layerGroup().addTo(map);

  let current = { days: {}, unplaced: [] }, day = null;

  function drawDay() {
    layer.clearLayers();
    routeEl.innerHTML = '';
    daysEl.querySelectorAll('button').forEach((b) =>
      b.setAttribute('aria-pressed', String(b.dataset.day === day)));
    const info = current.days[day];
    if (!info) {
      routeEl.innerHTML = '<li class="cm-empty">Add classes with a room to see them on the map.</li>';
      map.setView(DENTON, 16);
      return;
    }

    // One pin per building; a building visited twice gets "1,3".
    const pins = new Map();
    info.stops.forEach((s, i) => {
      const p = pins.get(s.code) || { s, nums: [], lines: [] };
      p.nums.push(i + 1);
      p.lines.push(`<b>${i + 1}. ${esc(s.course)}</b><br>${esc(s.location)}${s.startMin != null ? `, ${fmtTime(s.startMin)}` : ''}`);
      pins.set(s.code, p);
    });
    const pts = [];
    for (const { s, nums, lines } of pins.values()) {
      const ll = [s.building.lat, s.building.lng];
      pts.push(ll);
      const label = nums.join(',');
      L.marker(ll, {
        icon: L.divIcon({
          className: `cm-pin${label.length > 2 ? ' cm-pin-wide' : ''}`,
          html: esc(label), iconSize: [Math.max(24, 8 + label.length * 7), 24],
        }),
        title: s.building.name, keyboard: true,
      })
        .bindPopup(`${esc(s.building.name)}<br>${lines.join('<br>')}`)
        .addTo(layer);
    }
    info.legs.forEach((leg) => {
      if (leg.same) return;
      L.polyline([[leg.from.building.lat, leg.from.building.lng], [leg.to.building.lat, leg.to.building.lng]], {
        color: leg.tight ? '#c2410c' : '#00853E', weight: 4, opacity: 0.8,
        dashArray: leg.shuttle ? '8 8' : null,
      }).addTo(layer);
    });

    info.stops.forEach((s, i) => {
      if (i > 0) {
        const leg = info.legs[i - 1];
        const gapTxt = leg.gap != null ? `, ${leg.gap} min between classes` : '';
        const how = leg.same ? 'Same building'
          : leg.shuttle ? `Shuttle or drive, about ${leg.travel} min` : `${leg.travel} min walk`;
        const warn = leg.tight ? '. Tight.' : '';
        routeEl.insertAdjacentHTML('beforeend',
          `<li class="cm-leg${leg.tight ? ' tight' : ''}">${how}${gapTxt}${warn}</li>`);
      }
      const when = s.startMin != null ? fmtTime(s.startMin) : '';
      routeEl.insertAdjacentHTML('beforeend',
        `<li class="cm-stop"><span class="cm-n">${i + 1}</span>
         <div><b>${esc(s.course)}</b> <span>${esc(s.location)}${when ? ', ' + when : ''}</span></div></li>`);
    });

    if (pts.length === 1) map.setView(pts[0], 17);
    else map.fitBounds(pts, { padding: [40, 40], maxZoom: 17 });
  }

  daysEl.addEventListener('click', (e) => {
    const b = e.target.closest('button.cm-day');
    if (!b || b.disabled) return;
    day = b.dataset.day;
    drawDay();
  });

  function update(entries) {
    current = plan(entries || [], buildings);
    const shown = DAY_ORDER.filter((d) => current.days[d] || 'MTWRF'.includes(d));
    daysEl.innerHTML = shown.map((d) =>
      `<button type="button" class="cm-day" data-day="${d}" ${current.days[d] ? '' : 'disabled'}>${DAY_NAME[d]}</button>`).join('');
    if (!current.days[day]) day = DAY_ORDER.find((d) => current.days[d]) || null;

    const seen = new Set();
    const notes = current.unplaced.filter((u) => {
      const k = `${u.course}|${u.reason}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
    notesEl.innerHTML = notes.length
      ? `<div class="cm-note">Not on the map: ${notes.map((u) =>
        `${esc(u.course)} (${esc(u.reason)})`).join('; ')}</div>` : '';
    map.invalidateSize();
    drawDay();
  }

  // Keep tiles correct when the container is resized or revealed (toggle, phone rotation).
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => map.invalidateSize()) : null;
  ro?.observe(mapEl);

  function destroy() {
    ro?.disconnect();
    map.remove();
    root.innerHTML = '';
    root.classList.remove('cm');
  }

  return { update, destroy, map };
}
