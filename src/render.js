import { sunsets } from './kamiyama-sunsets.js';
// HTML の組み立て。デザイン担当はここのクラス名・装飾の要素を変えてよい（計算はしない）。

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const n = (x) => Number(x).toLocaleString('ja-JP');

/** 年表の合間に置く全期間の集計 */
export function moments(sum, extra) {
  const s = [
    { label: 'この寮で暮らした日数', value: n(sum.days), unit: '日' },
    { label: '迎えた週末', detail: `土曜日 ${n(sum.saturdays)}回　日曜日 ${n(sum.sundays)}回`, note: sum.weekends ? '休みの朝、まず何をしていましたか。' : '', value: n(sum.weekends), unit: '回' },
    { label: 'めぐってきた季節', value: n(sum.seasons), unit: 'つ', sequence: sum.seasonSequence, note: '入居から順に。春は花、夏は太陽、秋は葉、冬は雪。' },
    { anchor: 'newyear', label: '迎えたお正月', note: sum.newYears ? '年の初めに、何を食べましたか。' : '', value: n(sum.newYears), unit: '回' },
    { anchor: 'christmas', label: 'クリスマス', note: sum.christmases ? '冬の帰り道、どんな灯りが見えた？' : '', value: n(sum.christmases), unit: '回' },
    { label: 'ごはんの回数', note: '寮でまた食べたい一品は？', estimate: '1日3食として', value: n(sum.meals), unit: '回' },
  ];
  if (sum.birthdayCount) s.push({ sketch: 6, anchor: 'birthday', label: '祝った誕生日', value: n(sum.birthdayCount), unit: '回', note: sum.birthdays.map((b) => `${b.name} ${b.dates.length} 回`).join('・') });
  if (extra.photos?.total) s.push({ sketch: 8, ym: extra.photos.top?.ym, label: 'この期間の写真', value: n(extra.photos.total), unit: '枚', note: extra.photos.top ? `いちばん多かったのは ${extra.photos.top.ym}（${extra.photos.top.n} 枚）` : '' });

  return s;
}

function period(sum) {
  return `<div class="period"><time>${esc(sum.moveIn)}</time><time>${esc(sum.moveOut)}</time></div>`;
}

function drawing(i) {
  const motif = ['house', 'mug', 'leaf', 'clock', 'parcel', 'bowl', 'cake', 'rain', 'camera'][i];
  return `<svg class="scene" viewBox="-145 -74 290 148" aria-hidden="true"
    fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
    <circle r="65" class="sun" stroke="none"/>
    <use href="styles/cloth.svg#${motif}"/>
    <use href="styles/cloth.svg#bird" transform="translate(-76 34) scale(.63)"/>
    <use href="styles/cloth.svg#star" transform="translate(91 -25) scale(.8)"/>
    <use href="styles/cloth.svg#star" transform="translate(110 -3) scale(.4)"/>
    <path d="M-106 65h55m10 0h108m10 0h10" stroke-width="2"/>
  </svg>`;
}

export function eventRow(birthday) {
  return `<label>${birthday ? '名前' : '記念日'}<input maxlength="48" placeholder="${birthday ? 'わたし' : 'できごと'}"></label>
    <label>${birthday ? '誕生日' : '日付'}<input type="date" required max="9999-12-31"></label>
    <button type="button" aria-label="この行を削除">×</button>`;
}

// 一粒が一日。28粒ごとに改行し、七日ごとに間を空ける。
function daysPattern(days) {
  const row = Array.from({ length: 28 }, (_, i) => 4 + i * 8 + Math.floor(i/7) * 4);
  const dots = Array.from({ length: days }, (_, i) =>
    `M${row[i % 28]} ${4 + Math.floor(i/28)*6}h.2`).join('');
  const height = Math.ceil(days/28)*6 + 2;
  return `<div class="days-graphic"><svg role="img" aria-label="一粒が一日、${days}日分の点" viewBox="0 0 236 ${height}">
    <path d="${dots}" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/>
  </svg><span>一粒が一日　／　一列に四週間</span></div>`;
}

// 同じ四季でも、入居した季節と巡った回数で並びが変わる。
function seasonBand(sequence) {
  const motifs = {
    春: '<path d="M0-2C-13-17 13-17 0-2M2 0C17-13 17 13 2 0M0 2C13 17-13 17 0 2M-2 0C-17 13-17-13-2 0"/>',
    夏: '<circle r="6" fill="currentColor"/><path d="M0-12v3M0 12V9M-12 0h3M12 0H9M-9-9l2 2M9 9L7 7M9-9 7-7M-9 9l2-2"/>',
    秋: '<path d="M-7 7Q-13-6 9-10Q13 9-7 7L-10 11 4-4"/>',
    冬: '<path d="M0-12V12M-10-6 10 6M-10 6 10-6M-4-10l4 4 4-4M-4 10l4-4 4 4"/>',
  };
  if (!sequence.length) return '';
  const icons = sequence.map((season, i) =>
    `<g transform="translate(${16 + i%8*32} ${16 + Math.floor(i/8)*32})">${motifs[season] || ''}</g>`).join('');
  return `<svg class="seasons" viewBox="0 0 256 ${Math.ceil(sequence.length/8)*32}"
    fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-label="入居から順に、${esc(sequence.join('、'))}" role="img">${icons}</svg>`;
}

// 期間内の合計を一日一記号に展開する。日ごとの天気を推定しない。
function skyPattern(count, snow) {
  if (!count) return '';
  const marks = Array.from({length: count}, (_, i) => {
    const x = 5 + (i % 32)*8 + Math.floor(i/32)%2*2;
    const y = 4 + Math.floor(i/32)*8;
    return snow ? `M${x-2} ${y}a2 2 0 1 0 4 0a2 2 0 1 0-4 0` : `M${x} ${y-2}l-2 4`;
  }).join('');
  return `<svg viewBox="0 0 260 ${Math.ceil(count/32)*8}" aria-hidden="true">
    <path fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" d="${marks}"/>
  </svg>`;
}

function townSky(region, weather, sample) {
  if (!region) return '';
  if (!weather) return `<p class="region">${esc(region)}<br>天気の記録を取得できませんでした</p>`;
  return `<aside class="town-sky">
    <b>${esc(region)}の空</b>
    <div class="sky-count"><span>雨 <strong>${n(weather.rainDays)}</strong> 日</span>
      <span>雪 <strong>${n(weather.snowDays)}</strong> 日</span></div>
    <p>斜線は雨、輪は雪。一つが一日分です。</p>
    ${skyPattern(weather.rainDays, false)}
    ${skyPattern(weather.snowDays, true)}
    <svg viewBox="0 0 260 80" stroke="currentColor" fill="none" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
      <path d="M2 33Q38 1 57 20Q78 2 99 21L121 33M102 42Q131 19 155 33Q194-6 209 14L257 39"/>
      <path d="M6 53l10-29 9 29m-4 0 12-39 12 39M45 52V32h64v20m-67-20h70m-65 10h61M55 36v2m10-2v2m11-2v2m11-2v2m11-2v2M55 47v2m10-2v2m11-2v2m11-2v2m11-2v2"/>
      <path d="M3 53h108m4 0q24-9 46 0h94M118 58v-9m38 9v-9m-37 10q19-9 36 0M177 54V39l16-12 17 12v14M171 43l22-17 22 17m-26 9v-9h8v9m16 0 11-29 10 29m-2 0 9-22 10 22"/>
      <path d="M12 61q36-3 80-1t16 9q-15 6 40 6h69M55 66h23m96-6h42m-69 6h16m8 0h7"/>
      <use href="styles/cloth.svg#bird" transform="translate(137 39) scale(.18)" stroke-width="6"/>
    </svg>
    <p>鮎喰川のある町で</p>
    <p>降水量の合計　${n(weather.totalMm)} mm</p>
    <small>Open-Meteo${weather.until ? '　' + esc(weather.until) + ' まで' : ''}${sample ? '（見本）' : ''}</small>
  </aside>`;
}

function photoTicks(count) {
  const marks = Array.from({length: count}, (_, i) =>
    `M${3+i%36*6} ${1+Math.floor(i/36)*8}v5`).join('');
  return `<svg class="ticks" viewBox="0 0 216 ${Math.ceil(count/36)*8}" aria-hidden="true"><path d="${marks}" stroke="currentColor" stroke-width="3"/></svg>`;
}

function vignette(item, index) {
  const note = [item.estimate, item.detail, item.note].filter(Boolean).map(esc).join('<br>');
  return `<aside class="vignette" data-scene="${item.sketch ?? index}">
    <div><span>入寮から退寮まで</span>
      <b>${esc(item.label)}</b>
      <strong>${item.value}</strong> ${esc(item.unit)}
    </div>
    ${drawing(item.sketch ?? index)}
    ${item.sequence ? seasonBand(item.sequence) : ''}
    ${note ? `<p>${note}</p>` : ''}
  </aside>`;
}

// 神山町「神山花ごよみ」を参考にした季節の挿絵。開花観測日とは別に扱う。
function plant(month) {
  const plants = {
    2: ['神領の梅', '#aa3350', 'plum'],
    3: ['明王寺のしだれ桜', '#c55070', 'cherry'],
    4: ['神光寺ののぼり藤', '#73529e', 'wisteria'],
    9: ['神山のすだち', '#417440', 'citrus'],
  };
  if (!plants[month]) return '';
  const [label, color, kind] = plants[month];
  const flower = (x, y, size) => `<g transform="translate(${x} ${y}) scale(${size})">
    ${Array.from({length:5},(_,i)=>`<ellipse transform="rotate(${i*72})" cy="-5" rx="3.4" ry="4.7"/>`).join('')}
    <circle r="2" fill="currentColor"/></g>`;
  const drawings = {
    plum: `<path d="M1 46Q28 25 53 27L88 8M31 30 24 6M66 18l20 11"/>${flower(26,15,1.1)}${flower(54,26,1.4)}${flower(85,11,.75)}`,
    cherry: `<path d="M1 3Q51 2 94 14M19 5q11 18 3 37M47 6q9 12 5 27M73 11l12 28"/>${flower(21,24,1)}${flower(21,44,.8)}${flower(48,15,.8)}${flower(54,34,1.1)}${flower(78,22,.8)}${flower(86,41,.95)}`,
    wisteria: `<path d="M1 6Q55 15 96 2M20 8q-5 9-14 14M64 9q19 4 28 16"/>${[22,47,69].map((x,i)=>Array.from({length:i===1?6:4},(_,j)=>`<ellipse cx="${x+(j%2?3:-3)}" cy="${14+j*6}" rx="${7-j*.7}" ry="5"/>`).join('')).join('')}`,
    citrus: '<path d="M2 28Q49 2 95 17M50 10Q29 30 18 14Q37 0 50 10M64 16Q77 42 96 33Q87 10 64 16"/><circle cx="53" cy="30" r="16"/><circle cx="27" cy="36" r="16"/><circle cx="27" cy="36" r="12"/><path d="M27 24v24M15 36h24M19 27l16 18M18 45l17-18M52 17l4 4 5-3"/>',
  };
  return `<div class="flora" style="--blossom:${color}"><svg aria-hidden="true" viewBox="0 0 100 56" stroke="currentColor" fill="var(--paper)" stroke-width="1.7" stroke-linecap="round">${drawings[kind]}</svg>${label}</div>`;
}

function homeward(ym, time, sum) {
  if (!time || !sunsets[ym]) return '';
  const [hour, minute] = time.split(':').map(Number);
  const lights = sunsets[ym].map((sunset,i) => {
    const date = ym + '-' + String(i+1).padStart(2, '0');
    if (date < sum.moveIn || date >= sum.moveOut) return '';
    const before = sunset > hour * 60 + minute;
    return `<circle cx="${4+i*7}" cy="5" r="2.2" stroke="currentColor" fill="${before?'currentColor':'none'}"/>`;
  }).join('');
  return lights ? `<svg class="lights" viewBox="0 0 218 10" role="img" aria-label="${ym}の日没と帰寮時刻">${lights}</svg>` : '';
}

export function timeline(sum, rows, extra, items) {
  const { photos } = extra;
  // 総数は月別の記録と混ざらないよう、月と月の間の挿絵にする。
  const inserts = Array(rows.length).fill('');
  items.slice(1).forEach((item, i) => {
    const target = Math.ceil((i + 1) * rows.length / (items.length - 1)) - 1;
    const candidates = rows.flatMap((row, j) =>
      row.ym === item.ym || (item.anchor && row.marks.some(m => m.kind === item.anchor)) ? [j] : []);
    const slot = candidates.length ? candidates.reduce((a,b) =>
      Math.abs(a-target) <= Math.abs(b-target) ? a : b) : target;
    inserts[slot] += vignette(item, i + 1);
  });
  let year;
  const months = rows.map((r, index) => {
    const heading = r.year === year ? '' : `<h3 id="year-${r.year}">${r.year}</h3>`;
    year = r.year;
    const marks = r.marks.map(m => `<p><b>${Number(m.date.slice(8))}日</b>${esc(m.label)}</p>`).join('');
    const pictures = photos?.images[r.ym] || [];
    const film = pictures.map(p => `<figure>
      <img src="${esc(p.src)}" alt="${esc(p.date)}の写真">
      <div class="palette" aria-label="写真の左から右へ、五つの平均色">${p.palette.map(color=>`<span style="background:${color}"></span>`).join('')}</div>
      <figcaption>${esc(p.date.replaceAll('-', '.'))}</figcaption>
    </figure>`).join('');
    return `${heading}<div class="month">
      <button type="button" data-month="${r.ym}" aria-label="${r.year}年${r.month}月に丸をつける" aria-pressed="false">
        ${r.month}月
        <svg viewBox="0 0 54 42" aria-hidden="true"><path pathLength="1" d="M39 5C22 0 2 11 4 24S29 44 44 32 44 1 23 8" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>
      </button><div>${homeward(r.ym, extra.returnAt, sum)}${plant(r.month)}${marks}${pictures.length ? `<small>写真 ${photos.counts[r.ym]}枚</small>${photoTicks(photos.counts[r.ym])}` : ''}${film}</div>
    </div>${inserts[index]}`;
  }).join('');
  return `<div class="imprint"><img src="styles/title.svg" alt="日々の年表"><img src="styles/seal.svg" alt=""></div><p class="campus">神山まるごと高専　${esc(extra.dorm)}</p>${period(sum)}
    ${vignette(items[0], 0)}
    ${townSky(extra.region, extra.weather, extra.sample)}
    ${extra.returnAt ? `<div class="homeward"><b>${esc(extra.returnAt)}　寮への帰り道</b>
      <p>● 日没前　○ 日没時刻以降</p>
      <small>月の左端が1日。神山町の日没との比較です。<br>Open-Meteo　2023.04.01 — 2026.12.14<br>期間外の記号は省いています。</small></div>` : ''}
    ${months}
    <p class="credit">季節の絵　神山町「神山花ごよみ」ほか<br>桜の開花日　気象庁・徳島の観測記録</p>
    <p class="closing-days">この寮で過ごした ${n(sum.days)} 日</p>
    ${daysPattern(sum.days)}
    <div class="keepsake-line"><p></p></div>
    <footer>${esc(sum.moveOut)}　この寮を出る日<img src="styles/move.svg" alt=""></footer>`;
}

export function card(c, url, qr) {
  const en = esc(c.en || '').replace(/ (?=\S+$)/, '<br>');
  return `<article class="card">
    <div class="face">
      <div class="head"><b lang="en">${en}</b><span>${esc(c.no || '')}</span></div>
      <h2>${esc(c.name || c.object)}</h2>
      ${c.number ? `<strong>${esc(c.number)}</strong>` : ''}
      <p>${esc(c.text.replace(/この家/g, 'この寮'))}</p>
      ${c.app ? `<p class="app"><small>あなたの数字</small>${esc(c.app)}</p>` : ''}
    </div>
    ${url ? `<div class="reverse" aria-label="カードの裏">${ribbons()}
      <a href="${esc(url)}" target="_blank" rel="noopener" aria-label="カードを別画面で開く">${qr}</a></div>
    <button class="primary">このカードを印刷</button>` : ''}
  </article>`;
}

// カードの裏: 紐の結び目が4本。紙のカードの裏と同じ柄
function ribbons() {
  const bow = (x, y) => `<g transform="translate(${x} ${y}) scale(.62)"><path d="M0 0C-12-14-48-18-52-2-54 12-14 8 0 0ZM0 0C12-14 48-18 52-2 54 12 14 8 0 0ZM0 0-18 40M0 0 18 40"/></g>`;
  return `<svg class="ribbons" viewBox="0 0 200 316" preserveAspectRatio="xMidYMid slice" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
    ${[[118, 44], [54, 114], [88, 196], [152, 268]].map(([x, y]) => `<path d="M0 ${y}H200"/>${bow(x, y)}`).join('')}
  </svg>`;
}

// 感熱紙で中間色が潰れないように、4×4の網点で階調を表す。
export async function monochrome(file) {
  const url = URL.createObjectURL(file);
  const image = new Image();
  try {
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    const scale = Math.min(420 / image.naturalWidth, 480 / image.naturalHeight);
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = pixels.data;
    // 白黒にする前に、左右五つの帯の平均色を取得する。
    const bands = Array.from({length:5}, () => [0,0,0,0]);
    const matrix = [0,8,2,10, 12,4,14,6, 3,11,1,9, 15,7,13,5];
    for (let y = 0; y < canvas.height; y++) {
      for (let x = 0; x < canvas.width; x++) {
        const i = (y * canvas.width + x) * 4;
        const band = bands[Math.floor(5*x/canvas.width)];
        band[0] += data[i];
        band[1] += data[i+1];
        band[2] += data[i+2];
        band[3]++;
        const gray = .299 * data[i] + .587 * data[i+1] + .114 * data[i+2];
        const threshold = 16 * matrix[(y % 4) * 4 + x % 4] + 8;
        data[i] = data[i+1] = data[i+2] = gray > threshold ? 255 : 0;
      }
    }
    ctx.putImageData(pixels, 0, 0);
    const palette = bands.filter(b => b[3]).map(([r,g,b,size]) =>
      'rgb(' + [r,g,b].map(c => Math.round(c / size)).join(',') + ')');
    return { src: canvas.toDataURL('image/png'), palette };
  } finally {
    URL.revokeObjectURL(url);
  }
}
