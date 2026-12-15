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

/** JPEG の先頭から EXIF の日付を探す。'YYYY:MM:DD HH:MM:SS' → 'YYYY-MM-DD' */
export function exifDate(buf) {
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
    }
    return found;
  };
  const ifd0 = scan(u32(4));
  const sub = ifd0.exif ? scan(ifd0.exif) : {};
  const raw = sub[0x9003] || ifd0[0x0132];
  if (!raw || !/^\d{4}:\d{2}:\d{2}/.test(raw)) return null;
  return raw.slice(0, 10).replace(/:/g, '-');
}
