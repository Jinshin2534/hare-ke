// 写真の撮影日を読む。写真はブラウザの中だけで扱い、どこにも送らない。
// JPEG は EXIF の DateTimeOriginal（無ければ DateTime）。HEIC などはファイルの更新日で代用する。

export async function photoDates(files) {
  const out = [];
  for (const f of files) {
    let date = null;
    if (/jpe?g$/i.test(f.name) || f.type === 'image/jpeg') {
      try { date = exifDate(await f.slice(0, 256 * 1024).arrayBuffer()); } catch { /* 読めなければ更新日 */ }
    }
    if (!date && f.lastModified) date = new Date(f.lastModified).toISOString().slice(0, 10);
    if (date) out.push(date);
  }
  return out;
}

/** 月ごとの枚数 {'YYYY-MM': n} と、一番多い月 */
export function photosByMonth(dates, from, to) {
  const counts = {};
  for (const d of dates) if (d >= from && d < to) counts[d.slice(0, 7)] = (counts[d.slice(0, 7)] || 0) + 1;
  let top = null;
  for (const [ym, n] of Object.entries(counts)) if (!top || n > top.n) top = { ym, n };
  return { counts, top, total: Object.values(counts).reduce((a, b) => a + b, 0) };
}

/**
 * 歩きおさめ用: 写真ごとの撮影日時と撮影場所（EXIF の GPS）。
 * 場所の無い写真も、撮った順に並べられるように残す。写真はブラウザの外に出さない。
 */
export async function photoSpots(files) {
  const out = [];
  for (const file of files) {
    let info = null;
    if (/jpe?g$/i.test(file.name) || file.type === 'image/jpeg') {
      try { info = exifInfo(await file.slice(0, 256 * 1024).arrayBuffer()); } catch { /* 読めなければ更新日 */ }
    }
    const time = info?.time || (file.lastModified ? new Date(file.lastModified).toISOString().slice(0, 19) : null);
    out.push({ file, time, lat: info?.lat ?? null, lon: info?.lon ?? null });
  }
  return out;
}

/** JPEG の先頭から EXIF の日付を探す。'YYYY:MM:DD HH:MM:SS' → 'YYYY-MM-DD' */
export function exifDate(buf) {
  return exifInfo(buf)?.date || null;
}

/** JPEG の EXIF から { date:'YYYY-MM-DD', time:'YYYY-MM-DDTHH:MM:SS', lat, lon } */
export function exifInfo(buf) {
  const v = new DataView(buf);
  if (v.getUint16(0) !== 0xffd8) return null;
  let off = 2;
  while (off + 4 < v.byteLength) {
    const marker = v.getUint16(off);
    const size = v.getUint16(off + 2);
    if (marker === 0xffe1 && v.getUint32(off + 4) === 0x45786966) return readTiff(v, off + 10);
    if ((marker & 0xff00) !== 0xff00) break;
    off += 2 + size;
  }
  return null;
}

function readTiff(v, start) {
  const le = v.getUint16(start) === 0x4949;
  const u16 = (o) => v.getUint16(start + o, le);
  const u32 = (o) => v.getUint32(start + o, le);
  const str = (o, n) => {
    let s = '';
    for (let i = 0; i < n; i++) s += String.fromCharCode(v.getUint8(start + o + i));
    return s;
  };
  const scan = (ifd) => {
    const found = {};
    const n = u16(ifd);
    for (let i = 0; i < n; i++) {
      const e = ifd + 2 + i * 12;
      const tag = u16(e);
      if (tag === 0x9003 || tag === 0x0132) found[tag] = str(u32(e + 8), 19);
      if (tag === 0x8769) found.exif = u32(e + 8);
      if (tag === 0x8825) found.gps = u32(e + 8);
    }
    return found;
  };
  const ifd0 = scan(u32(4));
  const sub = ifd0.exif ? scan(ifd0.exif) : {};
  const raw = sub[0x9003] || ifd0[0x0132];
  const ok = raw && /^\d{4}:\d{2}:\d{2}/.test(raw);
  const date = ok ? raw.slice(0, 10).replace(/:/g, '-') : null;
  const time = ok && /^\d{4}:\d{2}:\d{2} \d{2}:\d{2}:\d{2}/.test(raw) ? `${date}T${raw.slice(11, 19)}` : date && `${date}T00:00:00`;
  const gps = ifd0.gps ? readGps(ifd0.gps) : null;
  if (!date && !gps) return null;
  return { date, time, lat: gps?.lat ?? null, lon: gps?.lon ?? null };

  // GPS IFD: 1 緯度の N/S, 2 緯度（度分秒の有理数 3 つ）, 3 経度の E/W, 4 経度
  function readGps(ifd) {
    const n = u16(ifd);
    const tags = {};
    for (let i = 0; i < n; i++) {
      const e = ifd + 2 + i * 12;
      const tag = u16(e);
      if (tag === 1 || tag === 3) tags[tag] = String.fromCharCode(v.getUint8(start + e + 8));
      if (tag === 2 || tag === 4) {
        const at = u32(e + 8);
        const r = (k) => { const d = u32(at + k * 8 + 4); return d ? u32(at + k * 8) / d : 0; };
        tags[tag] = r(0) + r(1) / 60 + r(2) / 3600;
      }
    }
    if (tags[2] == null || tags[4] == null) return null;
    const lat = tags[1] === 'S' ? -tags[2] : tags[2];
    const lon = tags[3] === 'W' ? -tags[4] : tags[4];
    if (!lat && !lon) return null; // 0,0 は位置なしとみなす
    return { lat, lon };
  }
}
