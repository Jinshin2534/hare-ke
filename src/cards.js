// 数字から儀式カードを作る。カードは OBJECT（モノ）と ACTION（行為）の組。
// data 由来のカード（その人の数字が入る）と、いつでも出せる定番のカードがある。

export function ritualCards(sum, extra = {}) {
  const cards = [];
  const years = Math.max(1, Math.round(sum.years));

  cards.push({
    id: 'candle',
    object: '蝋燭',
    action: '吹き消す',
    icon: 'candle',
    text: `暮らした ${years} 年分の蝋燭を、この家での最後の食事に立てて、吹き消す。`,
    number: `${years} 本`,
  });

  const cm = Math.round(sum.days / 10); // 1 日 = 1mm
  cards.push({
    id: 'string',
    object: '紐',
    action: '結ぶ',
    icon: 'string',
    text: `暮らした ${sum.days.toLocaleString()} 日を 1 日 1mm として、${(cm / 100).toFixed(2)}m の紐を切る。最後の段ボールを、その紐で結ぶ。`,
    number: `${(cm / 100).toFixed(2)} m`,
  });

  const fav = sum.anniversaries[0];
  cards.push({
    id: 'fold',
    object: '年表',
    action: '折る',
    icon: 'fold',
    text: fav
      ? `年表の ${fav.date}（${fav.label}）に印をつけ、その日が表に来るように折り畳んで、お守りにする。`
      : '年表のいちばん覚えている日に印をつけ、その日が表に来るように折り畳んで、お守りにする。',
  });

  if (extra.weather?.rainDays) {
    cards.push({
      id: 'rain',
      object: '窓',
      action: '拭く',
      icon: 'window',
      text: `この家の窓は ${extra.weather.rainDays} 日の雨を見てきた。最後に一枚、窓を拭く。`,
      number: `${extra.weather.rainDays} 日`,
    });
  }

  cards.push({
    id: 'weekend',
    object: '鍵',
    action: '書く',
    icon: 'key',
    text: `${sum.weekends} 回の週末を過ごした。いちばん好きだった週末のことを、タグに書いて鍵に結ぶ。`,
    number: `${sum.weekends} 回`,
  });

  return cards.map(named).concat(BASIC_CARDS);
}

// カードの通し番号・名前・英語の名前（紙のカードと同じ並び）
const NAMES = {
  omamori: ['01', 'お守り', 'Good Luck Charm'],
  cans: ['02', 'ふたつの缶', 'Two Cans'],
  neighbor: ['03', 'ひとことのお菓子', 'Sweet Note'],
  walk: ['04', '歩きおさめ', 'Last Walk'],
  tear: ['05', 'ふたつに破る', 'Torn in Two'],
  seal: ['06', '最後の封', 'Last Seal'],
  candle: ['07', '最後の灯り', 'Last Light'],
  string: ['08', '日々の紐', 'Days of String'],
  fold: ['09', '年表のお守り', 'Folded Days'],
  rain: ['10', '窓みがき', 'Window Wipe'],
  weekend: ['11', '週末のタグ', 'Weekend Tag'],
};
function named(card) {
  const [no, name, en] = NAMES[card.id] || ['', card.object, ''];
  return { ...card, no, name, en };
}

// ブレストから出た定番の儀式（数字によらない）
export const BASIC_CARDS = [
  { id: 'omamori', object: '捨てるもの', action: '切り取る', icon: 'scissors',
    text: '手放すモノの一部を切り取り、ポチ袋に納める。そして、それを新しい家に持っていく段ボールに忍ばせる。' },
  { id: 'cans', object: '缶', action: '納める', icon: 'can',
    text: '「この家で大事にしていたもの」「次の家で大事にしたいもの」の缶に、それぞれひとつずつ入れる。' },
  { id: 'neighbor', object: 'お菓子', action: '渡す', icon: 'gift',
    text: '隣の人に渡すお菓子に、ひとことのメッセージカードを付ける。' },
  { id: 'walk', object: '写真の場所', action: '歩きおさめる', icon: 'map',
    text: 'この街で撮った写真の場所を、撮った順にもう一度歩く。写真を選ぶと、歩く道すじができる。' },
  { id: 'tear', object: '紙', action: '破る', icon: 'paper',
    text: '一枚の紙を二つに破り、片方をこの家に、片方を新しい家に置く。' },
  { id: 'seal', object: '最後の段ボール', action: '封をする', icon: 'box',
    text: '儀式を終えた年表を最後の段ボールに入れ、封をする。' },
].map(named);

export function findCard(cards, id) {
  return cards.find((c) => c.id === id) || BASIC_CARDS.find((c) => c.id === id) || null;
}
