// 日付の計算。すべて純粋関数。日付は 'YYYY-MM-DD' の文字列で受け渡し、内部は UTC の正午で扱う（時差・夏時間でずれないように）。

const DAY = 86400000;

export function parse(s) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12));
}

export function fmt(date) {
  return date.toISOString().slice(0, 10);
}

export function addDays(s, n) {
  return fmt(new Date(parse(s).getTime() + n * DAY));
}

/** 入居日から退去日の前日までの日数（その家で眠った夜の数と同じ） */
export function daysBetween(from, to) {
  return Math.round((parse(to) - parse(from)) / DAY);
}

/** [from, to) の各日について fn(dateString, Date) を呼ぶ */
export function eachDay(from, to, fn) {
  const end = parse(to).getTime();
  for (let t = parse(from).getTime(); t < end; t += DAY) {
    const d = new Date(t);
    fn(fmt(d), d);
  }
}

/** 期間中の、毎年来る月日（'MM-DD'）の日付一覧 */
export function yearlyOccurrences(from, to, mmdd) {
  const [m, d] = mmdd.split('-').map(Number);
  const out = [];
  const y0 = parse(from).getUTCFullYear();
  const y1 = parse(to).getUTCFullYear();
  for (let y = y0; y <= y1; y++) {
    // 2/29 は平年なら 2/28 に寄せる
    let day = d;
    if (m === 2 && d === 29 && !isLeap(y)) day = 28;
    const s = `${y}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    if (s >= from && s < to) out.push(s);
  }
  return out;
}

export function isLeap(y) {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

/** 季節（気象庁の区分: 春 3-5 月, 夏 6-8, 秋 9-11, 冬 12-2） */
export function seasonOf(month) {
  if (month >= 3 && month <= 5) return '春';
  if (month >= 6 && month <= 8) return '夏';
  if (month >= 9 && month <= 11) return '秋';
  return '冬';
}

/**
 * 暮らしの数字をまとめて出す。
 * input: { moveIn, moveOut, birthdays: [{name, mmdd}], anniversaries: [{date, label}] }
 */
export function summarize({ moveIn, moveOut, birthdays = [], anniversaries = [] }) {
  if (!moveIn || !moveOut || moveIn >= moveOut) throw new Error('入居日は退去日より前にしてください');

  const days = daysBetween(moveIn, moveOut);
  let saturdays = 0, sundays = 0;
  const seasons = []; // 通った季節の並び（例: 春, 夏, 秋, 冬, 春 …）
  const months = new Set();
  eachDay(moveIn, moveOut, (s, d) => {
    const wd = d.getUTCDay();
    if (wd === 6) saturdays++;
    if (wd === 0) sundays++;
    const season = seasonOf(d.getUTCMonth() + 1);
    if (seasons[seasons.length - 1] !== season) seasons.push(season);
    months.add(s.slice(0, 7));
  });

  const newYears = yearlyOccurrences(moveIn, moveOut, '01-01');
  const christmases = yearlyOccurrences(moveIn, moveOut, '12-25');
  const birthdayList = birthdays
    .filter((b) => b.mmdd)
    .map((b) => ({ name: b.name || '誕生日', dates: yearlyOccurrences(moveIn, moveOut, b.mmdd) }));

  const years = days / 365.2425;
  return {
    moveIn,
    moveOut,
    days,
    nights: days,
    weeks: Math.floor(days / 7),
    months: months.size,
    years,
    fullYears: Math.floor(years),
    saturdays,
    sundays,
    weekends: Math.max(saturdays, sundays), // 迎えた週末の数（土曜か日曜のどちらか多い方）
    newYears: newYears.length,
    christmases: christmases.length,
    seasons: seasons.length,
    seasonSequence: seasons,
    meals: days * 3,
    birthdays: birthdayList,
    birthdayCount: birthdayList.reduce((n, b) => n + b.dates.length, 0),
    anniversaries: anniversaries.filter((a) => a.date && a.date >= moveIn && a.date < moveOut),
    newYearDates: newYears,
    christmasDates: christmases,
  };
}

/**
 * 年表の行（月ごと）を作る。marks は {date, kind, label} の配列（記念日・誕生日・出来事・写真など）。
 * 返り値: [{ ym: 'YYYY-MM', year, month, season, marks: [...] }]
 */
export function timelineRows(moveIn, moveOut, marks = []) {
  const rows = [];
  const byYm = new Map();
  let y = parse(moveIn).getUTCFullYear();
  let m = parse(moveIn).getUTCMonth() + 1;
  const endYm = addDays(moveOut, -1).slice(0, 7);
  for (;;) {
    const ym = `${y}-${String(m).padStart(2, '0')}`;
    const row = { ym, year: y, month: m, season: seasonOf(m), marks: [] };
    rows.push(row);
    byYm.set(ym, row);
    if (ym === endYm) break;
    m++;
    if (m === 13) { m = 1; y++; }
  }
  for (const mk of marks) {
    const row = byYm.get(mk.date.slice(0, 7));
    if (row) row.marks.push(mk);
  }
  for (const r of rows) r.marks.sort((a, b) => a.date.localeCompare(b.date));
  return rows;
}
