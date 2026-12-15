// 歩きおさめの画面: 写真を選ぶ → 撮った場所を撮った順につないだ道すじ → 一か所ずつ歩く。
// 写真も位置もブラウザの中だけで扱う。地図の画像は読み込まない（場所が外に伝わらないように）。
import { photoSpots } from './photos.js';
import { walkRoute, pickMoments, distance, direction, meters } from './walk.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const day = (t) => t ? `${+t.slice(0, 4)}年${+t.slice(5, 7)}月${+t.slice(8, 10)}日` : '';
const MARK = '①②③④⑤⑥⑦⑧⑨⑩';

export function mountWalk(root, preset = []) {
  const ready = preset.length >= 2;
  root.insertAdjacentHTML('beforeend', `<div class="walk">
    <h2>歩きおさめの道すじ</h2>
    <p>${ready
      ? '年表をつくったときの写真から、撮った場所を撮った順につないだ道すじです。①から歩きはじめましょう。'
      : 'この街で撮った写真を選ぶと、撮った場所を、撮った順につなぎます。'}写真と場所は、この端末の外に出しません。</p>
    <label class="pick${ready ? ' again' : ''}">${ready ? '写真を選んで、つくり直す' : '写真を選ぶ'}<input type="file" accept="image/jpeg,image/*" multiple></label>
    <div class="walk-out" aria-live="polite"></div>
  </div>`);
  const out = root.querySelector('.walk-out');
  let photos = ready ? preset : [];
  let urls = [];
  let order = 'time';

  root.querySelector('.walk input').onchange = async (e) => {
    if (!e.target.files.length) return;
    out.innerHTML = '<p>写真を読んでいます…</p>';
    photos = await photoSpots([...e.target.files]);
    draw();
  };

  function draw() {
    urls.forEach(URL.revokeObjectURL);
    urls = [];
    const thumb = (p) => {
      if (!p?.file) return '';
      const url = URL.createObjectURL(p.file);
      urls.push(url);
      return `<img src="${url}" alt="" loading="lazy" onerror="this.remove()">`;
    };
    const route = walkRoute(photos, { order });
    if (route.stops.length >= 2) {
      out.innerHTML = `
        <div class="orders" role="group" aria-label="つなぐ順番">
          <button type="button" data-order="time" aria-pressed="${order === 'time'}">撮った順</button>
          <button type="button" data-order="near" aria-pressed="${order === 'near'}">歩きやすい順</button>
        </div>
        ${sketch(route.stops)}
        <p class="sum">${route.stops.length} か所、ぜんぶで${meters(route.total)}。${note(route)}</p>
        <ol class="stops">${route.stops.map((s, i) => `<li>
          <label><input type="checkbox"><span class="no">${MARK[i]}</span>
          <span><b>${day(s.first)}</b><br>
          <small>${i ? `${MARK[i - 1]}から ${s.dir}へ ${meters(s.leg)}` : 'ここから歩きはじめる'}${s.count > 1 ? `・写真 ${s.count} 枚` : ''}</small></span></label>
          ${thumb(s.items[0])}
        </li>`).join('')}</ol>
        <button type="button" class="link here">いまの場所から、次の場所までの向き</button>
        <p class="here-out" aria-live="polite"></p>`;
      out.querySelectorAll('[data-order]').forEach((b) => b.onclick = () => { order = b.dataset.order; draw(); });
      out.querySelector('.here').onclick = () => here(route.stops);
    } else {
      // 場所の情報が無い写真は、撮った順に並べて、写真を手がかりに歩く。
      const moments = pickMoments(photos);
      out.innerHTML = moments.length ? `
        <p class="sum">写真に場所の記録がなかったので、撮った順に並べました。写真を手がかりに、その場所を順に歩きます。</p>
        <ol class="stops">${moments.map((p, i) => `<li>
          <label><input type="checkbox"><span class="no">${MARK[i]}</span><span><b>${day(p.time)}</b></span></label>
          ${thumb(p)}
        </li>`).join('')}</ol>
        <p class="hint">スマホによっては、写真を選ぶときに場所の記録が外されます。写真の場所をつなぎたいときは、パソコンから選んでください。</p>`
        : '<p>読める写真がありませんでした。JPEG の写真を選んでください。</p>';
    }
  }

  if (ready) draw();

  function here(stops) {
    const msg = out.querySelector('.here-out');
    const boxes = [...out.querySelectorAll('.stops input')];
    const next = boxes.findIndex((b) => !b.checked);
    if (next < 0) { msg.textContent = 'ぜんぶ歩きました。おつかれさまでした。'; return; }
    if (!navigator.geolocation) { msg.textContent = 'この端末では、いまの場所がわかりません。'; return; }
    msg.textContent = 'いまの場所を調べています…';
    navigator.geolocation.getCurrentPosition((pos) => {
      const me = { lat: pos.coords.latitude, lon: pos.coords.longitude };
      const d = distance(me, stops[next]);
      msg.textContent = d < 40 ? `${MARK[next]}に着きました。` : `${MARK[next]}まで、${direction(me, stops[next])}へ ${meters(d)}。`;
    }, () => { msg.textContent = 'いまの場所を使えませんでした。'; }, { enableHighAccuracy: true, timeout: 15000 });
  }
}

function note(route) {
  const parts = [];
  if (route.away) parts.push(`遠くで撮った ${route.away} 枚`);
  if (route.noPlace) parts.push(`場所の記録がない ${route.noPlace} 枚`);
  return parts.length ? `${parts.join('と、')}は外しました。` : '';
}

// 地図の代わりに、点と線だけの道すじを描く（上が北）。
function sketch(stops) {
  const W = 320, H = 220, pad = 28;
  const k = Math.cos(stops[0].lat * Math.PI / 180);
  const xs = stops.map((s) => s.lon * k), ys = stops.map((s) => -s.lat);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const scale = Math.min((W - pad * 2) / (x1 - x0 || 1e-9), (H - pad * 2) / (y1 - y0 || 1e-9));
  const pt = stops.map((_, i) => [
    W / 2 + (xs[i] - (x0 + x1) / 2) * scale,
    H / 2 + (ys[i] - (y0 + y1) / 2) * scale,
  ].map((n) => +n.toFixed(1)));
  return `<svg class="sketch" viewBox="0 0 ${W} ${H}" role="img" aria-label="${stops.length} か所をつないだ道すじ（上が北）">
    <path d="M${pt.map((p) => p.join(' ')).join(' L')}" fill="none" stroke-dasharray="2 7"/>
    ${pt.map(([x, y], i) => `<g><circle cx="${x}" cy="${y}" r="11"/><text x="${x}" y="${y + 4.5}">${i + 1}</text></g>`).join('')}
    <g class="n" transform="translate(${W - 18} 20)"><path d="M0 9V-9M-4-4 0-9 4-4"/><text y="22">北</text></g>
  </svg>`;
}
