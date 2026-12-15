// Open-Meteo（無料・API キー不要）。送るのは地名の検索語と、緯度経度・期間だけ。
// 過去の天気（archive）は数日遅れで入るので、終わりは今日の 6 日前までに切る。

import { addDays, fmt } from './calc.js';

const GEO = 'https://geocoding-api.open-meteo.com/v1/search';
const ARCHIVE = 'https://archive-api.open-meteo.com/v1/archive';

/** 地名の候補を返す（同名の地名が多いので、都道府県つきで選ばせる） */
export async function searchPlace(name) {
  const url = `${GEO}?name=${encodeURIComponent(name)}&count=10&language=ja&countryCode=JP`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('地域の検索に失敗しました');
  const json = await res.json();
  return (json.results || []).map((r) => ({
    label: [r.admin1, r.admin2, r.name].filter(Boolean).join(' '),
    name: r.name,
    latitude: r.latitude,
    longitude: r.longitude,
  }));
}

/** 期間中の雨の日（降水 1mm 以上）・雪の日（降雪あり）の数 */
export async function rainSnowDays({ latitude, longitude }, from, to) {
  const lastAvailable = addDays(fmt(new Date()), -6);
  const end = addDays(to, -1) < lastAvailable ? addDays(to, -1) : lastAvailable;
  if (end < from) return null;
  const url = `${ARCHIVE}?latitude=${latitude}&longitude=${longitude}&start_date=${from}&end_date=${end}` +
    '&daily=precipitation_sum,snowfall_sum&timezone=Asia%2FTokyo';
  const res = await fetch(url);
  if (!res.ok) throw new Error('天気データの取得に失敗しました');
  const { daily } = await res.json();
  let rain = 0, snow = 0, totalMm = 0, wettest = null;
  daily.time.forEach((t, i) => {
    const p = daily.precipitation_sum[i] ?? 0;
    const s = daily.snowfall_sum[i] ?? 0;
    totalMm += p;
    if (p >= 1) rain++;
    if (s > 0) snow++;
    if (!wettest || p > wettest.mm) wettest = { date: t, mm: p };
  });
  return { rainDays: rain, snowDays: snow, totalMm: Math.round(totalMm), wettest, until: end };
}
