// 歩きおさめ: 写真の撮影場所をまとめて、撮った順にたどる散歩道をつくる。純粋関数。

const R = 6371000;
const rad = (d) => d * Math.PI / 180;

/** 2 点間の距離（m） */
export function distance(a, b) {
  const dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

const DIRS = ['北', '北東', '東', '南東', '南', '南西', '西', '北西'];
/** a から見た b の方角（8 方位） */
export function direction(a, b) {
  const y = Math.sin(rad(b.lon - a.lon)) * Math.cos(rad(b.lat));
  const x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) - Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lon - a.lon));
  const deg = (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
  return DIRS[Math.round(deg / 45) % 8];
}

/** 「約 320m」「約 1.4km」 */
export function meters(m) {
  if (m < 1000) return `約 ${Math.max(10, Math.round(m / 10) * 10)}m`;
  return `約 ${(m / 1000).toFixed(1)}km`;
}

/**
 * 写真 [{lat, lon, time, ...}] から散歩道をつくる。
 * - radius m 以内に撮った写真は、同じ場所としてまとめる
 * - いちばん写真の多い場所から town m より遠い場所（旅先など）は外す
 * - 写真の多い場所から max か所を選ぶ
 * - order: 'time' は初めて撮った順、'near' はそこから近い順につなぐ
 * 戻り値 { stops:[{lat, lon, first, last, count, items, leg?, dir?}], total, noPlace, away }
 */
export function walkRoute(photos, { radius = 150, town = 5000, max = 8, order = 'time' } = {}) {
  const placed = photos.filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lon));
  const sorted = [...placed].sort((a, b) => (a.time || '').localeCompare(b.time || ''));
  const spots = [];
  for (const p of sorted) {
    let spot = spots.find((s) => distance(s, p) <= radius);
    if (!spot) {
      spot = { lat: p.lat, lon: p.lon, first: p.time, last: p.time, count: 0, items: [] };
      spots.push(spot);
    }
    spot.items.push(p);
    spot.count++;
    spot.last = p.time;
    spot.lat += (p.lat - spot.lat) / spot.count;
    spot.lon += (p.lon - spot.lon) / spot.count;
  }
  const home = spots.reduce((best, s) => (!best || s.count > best.count ? s : best), null);
  const near = home ? spots.filter((s) => distance(home, s) <= town) : [];
  const away = spots.filter((s) => !near.includes(s)).reduce((n, s) => n + s.count, 0);
  const chosen = [...near].sort((a, b) => b.count - a.count || (a.first || '').localeCompare(b.first || '')).slice(0, max);

  let stops = [...chosen].sort((a, b) => (a.first || '').localeCompare(b.first || ''));
  if (order === 'near' && stops.length > 2) {
    const rest = stops.slice(1);
    const path = [stops[0]];
    while (rest.length) {
      const here = path[path.length - 1];
      rest.sort((a, b) => distance(here, a) - distance(here, b));
      path.push(rest.shift());
    }
    stops = path;
  }
  let total = 0;
  stops = stops.map((s, i) => {
    if (!i) return { ...s };
    const leg = distance(stops[i - 1], s);
    total += leg;
    return { ...s, leg, dir: direction(stops[i - 1], s) };
  });
  return { stops, total, noPlace: photos.length - placed.length, away };
}

/** 場所の無い写真だけのとき: 撮った順に、期間全体から均等に max 枚を選ぶ */
export function pickMoments(photos, max = 8) {
  const sorted = [...photos].filter((p) => p.time).sort((a, b) => a.time.localeCompare(b.time));
  if (sorted.length <= max) return sorted;
  return Array.from({ length: max }, (_, i) => sorted[Math.round(i * (sorted.length - 1) / (max - 1))]);
}

/**
 * 道すじを QR の URL に入れる形にする: 'lat,lon,YYYYMMDD;...'（緯度経度は小数 4 桁 ≒ 10m）。
 * URL の # 以降に入れるので、ページを開いてもサーバーには送られない。
 */
export function encodeStops(stops) {
  return stops.map((s) => [s.lat.toFixed(4), s.lon.toFixed(4), (s.first || s.time || '').slice(0, 10).replace(/-/g, '')].join(',')).join(';');
}

export function decodeStops(text, max = 10) {
  if (!text) return [];
  const out = [];
  for (const part of String(text).split(';').slice(0, max)) {
    const [lat, lon, ymd = ''] = part.split(',');
    const la = Number(lat), lo = Number(lon);
    if (!Number.isFinite(la) || !Number.isFinite(lo) || Math.abs(la) > 90 || Math.abs(lo) > 180) continue;
    const time = /^\d{8}$/.test(ymd) ? `${ymd.slice(0, 4)}-${ymd.slice(4, 6)}-${ymd.slice(6)}T00:00:00` : null;
    out.push({ lat: la, lon: lo, time });
  }
  return out;
}
