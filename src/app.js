// 入力を集めて計算し、各区画に描く。
import { summarize, timelineRows } from './calc.js';
import { rainSnowDays } from './weather.js';
import { photoSpots, photosByMonth } from './photos.js';
import { walkRoute, encodeStops, decodeStops, meters } from './walk.js';
import { ritualCards, findCard } from './cards.js';
import * as R from './render.js';
import { PUBLIC_URL } from './config.js';
import { mountWalk } from './walk-ui.js';
import { currentTheme, setTheme } from './theme.js';

const $ = (sel) => document.querySelector(sel);
const form = $('#input form');
const place = { label: '徳島県 神山町', latitude: 33.96, longitude: 134.36 };
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');


function show(id) {
  if (!$('#intro').hidden && id !== 'single' && document.startViewTransition && !reducedMotion.matches) {
    document.startViewTransition(() => displaySection(id));
  } else {
    displaySection(id);
  }
}

function displaySection(id) {
  for (const section of document.querySelectorAll('main > section')) {
    section.hidden = section.id !== id;
  }
  $('main').focus({ preventScroll: true });
  window.scrollTo(0, 0);
  if (id === 'timeline') updateLength();
  if (id === 'story') turnPage(0);
}

function updateLength() {
  const strip = $('#strip');
  strip.classList.add('printing');
  $('#length').textContent = Math.round(paperHeight(strip) / 10);
  strip.classList.remove('printing');
}

function reset() {
  form.reset();
  location.replace(location.pathname);
}

function addEvent(kind, name = '', date = '') {
  const birthday = kind === 'birthday';
  const row = document.createElement('div');
  row.className = kind;
  row.innerHTML = R.eventRow(birthday);
  row.querySelector('input').value = name;
  row.querySelector('[type=date]').value = date;
  row.querySelector('button').onclick = () => row.remove();
  $('#events').append(row);
  if (!date) row.querySelector('input').focus();
}

function readInput() {
  const birthdays = [];
  const anniversaries = [];
  for (const row of $('#events').children) {
    const name = row.querySelector('input').value.trim();
    const date = row.querySelector('[type=date]').value;
    if (row.className === 'birthday') birthdays.push({ name: name || 'わたし', mmdd: date.slice(5) });
    else anniversaries.push({ date, label: name || '記念日' });
  }
  return { moveIn: form.moveIn.value, moveOut: form.moveOut.value, birthdays, anniversaries };
}

// 選択した原本は保持せず、紙幅に合わせた白黒の画像と日付だけを使う。
let batch = 0;
const album = $('#album');
const folder = $('#folder');
const monthly = $('#monthly');
$('#folder-control').hidden = !('webkitdirectory' in folder);

function setBusy(busy) {
  $('#photos').disabled = folder.disabled = form.querySelector('[type=submit]').disabled = busy;
  album.setAttribute('aria-busy', busy);
}

function clearPhotos() {
  batch++;
  album.replaceChildren();
  $('#photos').value = folder.value = '';
  $('#photo-status').textContent = $('#photo-count').textContent = '';
  setBusy(false);
}

function updateDates() {
  const dates = [];
  const ready = form.moveIn.value && form.moveOut.value && form.moveIn.value < form.moveOut.value;
  for (const row of album.children) {
    const date = row.querySelector('input').value;
    const outside = date && ready &&
      !photosByMonth([date], form.moveIn.value, form.moveOut.value).total;
    if (date && !outside) dates.push(date);
    row.querySelector('small').textContent = !date ? '日付を選んでください' : outside ? '期間外のため掲載されません' : '';
  }
  const count = monthly.checked ? new Set(dates.map(date => date.slice(0, 7))).size : dates.length;
  $('#photo-count').textContent = album.children.length ? `読み込み ${album.children.length}枚` : '';
  if (album.children.length && ready) $('#photo-count').textContent += `　／　期間内 ${dates.length}枚　／　掲載 ${count}枚`;
}

$('#photos').onchange = folder.onchange = async e => {
  const files = [...e.target.files].filter(file => file.type.startsWith('image/'));
  if (e.target === folder && files.length) monthly.checked = true;
  if (!files.length) {
    $('#photo-status').textContent = '画像ファイルが見つかりませんでした。';
    e.target.value = '';
    return;
  }
  const id = ++batch;
  setBusy(true);
  let failed = 0;
  for (const [i, file] of files.entries()) {
    $('#photo-status').textContent = `写真を白黒にしています　${i+1} / ${files.length}`;
    try {
      const [spot] = await photoSpots([file]);
      const date = spot?.time?.slice(0, 10);
      if (batch !== id) return;
      const photo = await R.monochrome(file);
      if (batch !== id) return;
      const row = document.createElement('div');
      row.innerHTML = `<img alt="白黒の仕上がり"><label>写真の日付<input type="date" max="9999-12-31"><small></small></label>
        <button type="button" aria-label="この写真を外す">×</button>`;
      row.querySelector('img').src = photo.src;
      row.dataset.palette = JSON.stringify(photo.palette);
      // 撮影場所は散歩の道すじにだけ使う（原本は残さない）
      if (Number.isFinite(spot?.lat)) row.dataset.spot = JSON.stringify({ lat: spot.lat, lon: spot.lon, time: spot.time });
      row.querySelector('input').value = date || '';
      row.querySelector('button').onclick = () => { row.remove(); updateDates(); };
      album.append(row);
    } catch {
      if (batch !== id) return;
      failed++;
    }
  }
  updateDates();
  e.target.value = '';
  $('#photo-status').textContent = failed ? `${failed}枚を読み込めませんでした。JPEGやPNGでお試しください。` : '';
  setBusy(false);
};
form.addEventListener('input', e => {
  if (e.target.matches('[type=date], #monthly')) updateDates();
});
form.addEventListener('reset', clearPhotos);

function collectPhotos(sum, notices) {
  const pictures = [...album.children].map(row => ({
    date: row.querySelector('input').value, src: row.querySelector('img').src, palette: JSON.parse(row.dataset.palette),
  })).sort((a, b) => a.date.localeCompare(b.date));
  const photos = photosByMonth(pictures.map(p => p.date).filter(Boolean), sum.moveIn, sum.moveOut);
  photos.images = {};
  for (const picture of pictures) {
    if (!picture.date || !photosByMonth([picture.date], sum.moveIn, sum.moveOut).total) continue;
    const month = picture.date.slice(0, 7);
    if (monthly.checked && photos.images[month]) continue;
    (photos.images[month] ??= []).push(picture);
  }
  if (photos.total < pictures.length) notices.push(`期間外または日付のない写真${pictures.length - photos.total}枚を除きました。`);
  return photos;
}

// ---- 計算して描く ----
async function run(input, sampleWeather) {
  const status = $('#status');
  status.textContent = '';
  let sum;
  try { sum = summarize(input); } catch (e) { status.textContent = e.message; return; }

  const withWeather = $('#include-weather').checked;
  const extra = {
    region: withWeather ? place.label : null, sample: !!sampleWeather,
    dorm: form.elements.dorm.value, returnAt: $('#return-at').value,
  };
  $('#example').hidden = !extra.sample;
  const notices = [];
  status.textContent = withWeather ? '神山の天気を調べています…' : '日々を数えています…';

  form.inert = true;
  try {
    if (album.children.length) extra.photos = collectPhotos(sum, notices);
    extra.walk = autoWalk();
    if (withWeather) {
      try { extra.weather = sampleWeather ?? await rainSnowDays(place, sum.moveIn, sum.moveOut); }
      catch { notices.push('天気を取得できませんでした。'); }
    }

    $('#timeline-notice').textContent = notices.join(' ');
    render(sum, extra);
    status.textContent = '';
  } catch {
    status.textContent = '年表を作れませんでした。入力を確認してください。';
  } finally {
    form.inert = false;
  }
}

function render(sum, extra) {
  // 気象庁・徳島の標本木。神山町のしだれ桜の開花日とは区別する。
  const blossoms = ['2023-03-23','2024-04-01','2025-03-26','2026-03-28'];
  const marks = [
    ...blossoms.filter(date => date >= sum.moveIn && date < sum.moveOut)
      .map(date => ({ date, kind: 'anniversary', label: '桜の開花（徳島）' })),
    { date: sum.moveIn, kind: 'move', label: '入寮した日' },
    ...sum.anniversaries.map((a) => ({ date: a.date, kind: 'anniversary', label: a.label })),
    ...sum.birthdays.flatMap((b) => b.dates.map((d) => ({ date: d, kind: 'birthday', label: `${b.name}の誕生日` }))),
    ...sum.newYearDates.map((d) => ({ date: d, kind: 'newyear', label: 'お正月' })),
    ...sum.christmasDates.map((d) => ({ date: d, kind: 'christmas', label: 'クリスマス' })),
  ];
  if (extra.weather?.wettest?.mm > 0) marks.push({ date: extra.weather.wettest.date, kind: 'weather', label: `降水量が最も多かった日（${extra.weather.wettest.mm}mm）` });

  const items = R.moments(sum, extra);
  const rows = timelineRows(sum.moveIn, sum.moveOut, marks);
  const marked = new Set([...document.querySelectorAll('[data-month][aria-pressed=true]')].map(b => b.dataset.month));
  $('#strip').innerHTML = R.timeline(sum, rows, extra, items);
  setSymbol(chosenSymbol);
  for (const button of document.querySelectorAll('[data-month]')) {
    if (marked.has(button.dataset.month)) button.setAttribute('aria-pressed', 'true');
  }
  updateMarks();
  $('#years').replaceChildren();
  for (const heading of document.querySelectorAll('#strip h3')) {
    const jump = document.createElement('button');
    jump.textContent = heading.textContent;
    jump.onclick = () => heading.scrollIntoView({ behavior: reducedMotion.matches ? 'instant' : 'smooth' });
    $('#years').append(jump);
  }
  const cards = ritualCards(sum, { walk: extra.walk });
  $('#choices').replaceChildren();
  $('#picker').replaceChildren();
  $('#preview').innerHTML = cards.map((card, index) => {
    const button = document.createElement('button');
    for (const word of [`${card.no}　${card.name}`, `${card.object}・${card.action}`]) {
      const span = document.createElement('span');
      span.textContent = word;
      button.append(span);
    }
    button.onclick = () => chooseCard(index);
    $('#choices').append(button);
    $('#picker').add(new Option(`${card.no}　${card.name}`, index));
    const url = cardUrl(card.id, sum, extra.walk);
    return R.card(card, url, qrSvg(url));
  }).join('');
  chooseCard(0);
  show('timeline');
}

function chooseCard(index) {
  $('#picker').selectedIndex = index;
  [...$('#choices').children].forEach((button, i) => {
    button.setAttribute('aria-pressed', i === index);
    $('#preview').children[i].hidden = i !== index;
  });
}

$('#picker').onchange = e => chooseCard(e.target.selectedIndex);

// ---- QR ----
function cardUrl(id, sum, walk) {
  const base = PUBLIC_URL || location.origin + location.pathname;
  // 歩きおさめの道すじは # のあとに入れる（サーバーに送られない）
  const fragment = id === 'walk' && walk ? `#walk=${encodeStops(walk.stops)}` : '';
  const theme = currentTheme() === 'warm' ? '&theme=warm' : '';
  return `${base}?card=${encodeURIComponent(id)}&in=${sum.moveIn}&out=${sum.moveOut}${theme}${fragment}`;
}

// 入力で選んだ写真の撮影場所から、散歩の道すじを勝手につくる
function autoWalk() {
  const spots = [...album.children].map(row => row.dataset.spot && JSON.parse(row.dataset.spot)).filter(Boolean);
  const route = walkRoute(spots);
  return route.stops.length >= 2 ? { stops: route.stops, distance: meters(route.total) } : null;
}

function qrSvg(text) {
  if (!window.qrcode) return '';
  const qr = window.qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  return qr.createSvgTag({ cellSize: 3, margin: 12, scalable: true });
}

// QR から開いたとき: そのカード 1 枚だけを見せる
function showSingleCard(params) {
  const id = params.get('card');
  let card = null;
  try {
    const sum = summarize({ moveIn: params.get('in'), moveOut: params.get('out') });
    card = findCard(ritualCards(sum), id);
    if (id === 'walk') card = { ...card, app: undefined };
  } catch { card = findCard([], id); }
  $('#one').innerHTML = card ? R.card(card) : '<h1>カードが見つかりません</h1>';
  if (card?.id === 'walk') mountWalk($('#one'), decodeStops(new URLSearchParams(location.hash.slice(1)).get('walk')));
  $('#single > p').hidden = !card;
  show('single');
}

// ---- サンプル ----
// 見本はネット接続なしでも同じ年表を出せるよう、同期間の取得値を使用。
const SAMPLE = {
  weather: {
    rainDays: 459, snowDays: 48, totalMm: 5524,
    wettest: { date: '2023-06-02', mm: 192.6 }, until: '2026-03-24',
  },
  input: {
    moveIn: '2023-04-05', moveOut: '2026-03-25',
    birthdays: [{ name: 'わたし', mmdd: '07-14' }],
    anniversaries: [{ date: '2023-08-11', label: '鮎喰川で水遊び' }, { date: '2025-05-12', label: '食堂で友だちの誕生日を祝った' }],
  },
};

// 導入: 寮のいつもの朝から荷造りの日まで、一枚ずつめくる
const pages = [...document.querySelectorAll('#story .pages li')];
let page = 0;
for (const li of pages) {
  li.insertAdjacentHTML('afterbegin', `<svg viewBox="-60 -60 120 120" aria-hidden="true"><use href="styles/cloth.svg#${li.dataset.icon}"/></svg>`);
}
$('#story .dots').innerHTML = pages.map(() => '<span></span>').join('');
function turnPage(n) {
  page = Math.max(0, Math.min(n, pages.length - 1));
  pages.forEach((li, i) => { li.hidden = i !== page; });
  [...$('#story .dots').children].forEach((d, i) => d.classList.toggle('on', i <= page));
  const last = page === pages.length - 1;
  $('#next').innerHTML = (last ? '年表をつくる' : 'つぎへ') + '<i></i>';
  $('#skip').hidden = last;
}
function forward() {
  if (page < pages.length - 1) turnPage(page + 1);
  else show('input');
}
$('#next').onclick = forward;
$('#story .pages').onclick = forward;
document.addEventListener('keydown', e => {
  if ($('#story').hidden || document.querySelector('dialog[open]')) return;
  if (e.key === 'ArrowRight') forward();
  if (e.key === 'ArrowLeft') turnPage(page - 1);
});

function themeButton() {
  const warm = currentTheme() === 'warm';
  $('#theme').setAttribute('aria-pressed', warm);
  $('#theme').setAttribute('aria-label', warm ? '色を青にもどす' : '色を生成りと朱にする');
}
$('#theme').onclick = () => { setTheme(currentTheme() === 'warm' ? 'blue' : 'warm'); themeButton(); };
themeButton();

$('#about').onclick = () => $('#hare-ke').showModal();
$('#help').onclick = () => $('#guide').showModal();
$('#home').onclick = () => {
  if (!$('#intro').hidden) return;
  if (!$('#story').hidden) return show('intro');
  if (!$('#single').hidden || confirm('入力を消して、はじめに戻りますか？')) reset();
};
$('#cancel').onclick = () => {
  if (album.children.length || [...form.querySelectorAll('input:not([type=checkbox]):not([type=radio])')].some(input => input.value)) $('#home').click();
  else show('intro');
};
$('#finish').onclick = reset;
document.querySelectorAll('[data-to]').forEach(b => b.onclick = () => show(b.dataset.to));
document.querySelectorAll('[data-add]').forEach(b => b.onclick = () => addEvent(b.dataset.add));
$('#clear').onclick = clearPhotos;
form.onsubmit = e => {
  e.preventDefault();
  run(readInput());
};
$('#sample').onclick = () => {
  form.reset();
  $('#events').replaceChildren();
  const input = SAMPLE.input;
  form.moveIn.value = input.moveIn;
  form.moveOut.value = input.moveOut;
  input.birthdays.forEach(b => addEvent('birthday', b.name, '2000-' + b.mmdd));
  input.anniversaries.forEach(a => addEvent('anniversary', a.label, a.date));
  $('#return-at').value = '18:00';
  run(input, SAMPLE.weather);
};
const paper = document.createElement('style');
document.head.append(paper);

// 自動生成に加え、本人が選んだ道具を冒頭の絵と末尾の書き込み欄に使う。
const symbols = [
  ['house', '寮', '寮でよく聞こえた音は？'],
  ['mug', 'カップ', 'いつもの一杯、どこで飲んでいた？'],
  ['lamp', '灯り', '消灯前にどんな話をした？'],
  ['key', '鍵', '寮に帰ると、誰の声が聞こえた？'],
  ['leaf', '鉢植え', 'いちばん日が当たる場所はどこだった？'],
];
let chosenSymbol = 0;
function setSymbol(index) {
  chosenSymbol = index;
  const [motif, , question] = symbols[index];
  [...$('#symbols').children].forEach((b, i) => b.setAttribute('aria-pressed', i === index));
  $('#strip .scene use').setAttribute('href', `styles/cloth.svg#${motif}`);
  $('#strip .keepsake-line p').textContent = question;
  $('#prompt-preview').textContent = `紙の最後の問い　「${question}」`;
}
symbols.forEach(([motif, label], index) => {
  const button = document.createElement('button');
  button.innerHTML = `<svg viewBox="-64 -64 128 128" aria-hidden="true"><use href="styles/cloth.svg#${motif}"/></svg>${label}`;
  button.onclick = () => { setSymbol(index); updateLength(); };
  $('#symbols').append(button);
});

function updateMarks() {
  const count = document.querySelectorAll('[data-month][aria-pressed=true]').length;
  $('#stamps').textContent = count ? `丸をつけた月は ${count} か月。紙の余白にひとこと書いても。` : '丸をつけずに、そのまま印刷しても。';
}

$('#strip').onclick = e => {
  const button = e.target.closest('.month')?.querySelector('button');
  if (!button || window.getSelection()?.type === 'Range') return;
  button.setAttribute('aria-pressed', button.getAttribute('aria-pressed') !== 'true');
  updateMarks();
};

function paperHeight(item) {
  return Math.ceil(item.getBoundingClientRect().height * 25.4 / 96) + 3;
}

function sizePaper() {
  const item = !$('#timeline').hidden ? $('#strip') : $('#cards:not([hidden]) .card:not([hidden])');
  if (!item) return;
  item.classList.add('printing');
  const height = paperHeight(item);
  paper.textContent = `@page { size: 80mm ${height}mm; margin: 0 }`;
}

window.addEventListener('beforeprint', sizePaper);
$('#print').onclick = () => window.print();
$('#preview').onclick = e => {
  if (e.target.closest('button')) window.print();
};
window.addEventListener('afterprint', () => {
  $('.printing')?.classList.remove('printing');
  paper.textContent = '';
});
const params = new URLSearchParams(location.search);
if (params.has('card')) showSingleCard(params);
