// 儀式カード。紙のカードゲーム（01〜06）と同じ6枚で、アプリはその人の数字を一行添える。
// カードは OBJECT（モノ）と ACTION（行為）の組。紙のカードは共通のセットで、裏の QR（?card=<id>、全員同じ）からそのカードのページを開く。

/** 紙のカードと同じ並び・名前・文面 */
export const BASIC_CARDS = [
  { id: 'omamori', no: '01', en: 'Good Luck Charm', name: 'お守り',
    object: '手放すモノ', action: '切り取る',
    text: '手放すモノの一部を切り取り、ポチ袋に納める。そして、それを新しい家に持っていく段ボールに忍ばせる。' },
  { id: 'cans', no: '02', en: 'Decluttering', name: '断捨離',
    object: '缶', action: '納める',
    text: '「この家で大切にしていたもの」\n「次の家で大切にしたいもの」\nそれぞれの缶にモノを納めよう。' },
  { id: 'seal', no: '03', en: 'Final Sealing', name: '封じ納め',
    object: '段ボール', action: '結ぶ',
    text: '全ての荷物を入れ終わった段ボールを紐で結び、お別れのシールを貼ろう。' },
  { id: 'neighbor', no: '04', en: 'Sharing Others', name: 'おすそわけ',
    object: 'お菓子', action: '渡す',
    text: 'お菓子に感謝の言葉を綴ったカードを添え、お世話になった隣人に手渡そう。' },
  { id: 'walk', no: '05', en: 'Last Walk', name: '歩きおさめ',
    object: '思い出の場所', action: '巡る',
    text: '思い出深い場所を一巡しよう。\nこれまでの日々に想いを馳せながら、家へ帰る。',
    app: '写真を選ぶと、撮った場所を撮った順につなぐ道すじができる。' },
  { id: 'candle', no: '06', en: 'The Last Supper', name: '最後の晩餐',
    object: '蝋燭', action: '吹き消す',
    text: 'この家で暮らした年数分の蝋燭を灯そう。そしてそれまでに日々に感謝を込めて吹き消そう。' },
];

/** その人の数字を添えた6枚 */
export function ritualCards(sum, { walk } = {}) {
  const years = Math.max(1, Math.round(sum.years));
  const m = (Math.round(sum.days / 10) / 100).toFixed(2); // 1 日 = 1mm
  const extra = {
    seal: { number: `紐 ${m} m`, app: `暮らした ${sum.days.toLocaleString()} 日を 1 日 1mm にすると、結ぶ紐は ${m}m。` },
    candle: { number: `${years} 本`, app: `暮らした ${years} 年分、${years} 本の蝋燭を立てる。` },
  };
  // 写真の撮影場所から、散歩の道すじを自動でつくってある場合
  if (walk?.stops?.length >= 2) {
    extra.walk = { number: `${walk.stops.length} か所・${walk.distance}`,
      app: `年表に選んだ写真から、撮った ${walk.stops.length} か所を撮った順につなぐ道すじができています。` };
  }
  return BASIC_CARDS.map((c) => ({ ...c, ...extra[c.id] }));
}

export function findCard(cards, id) {
  return cards.find((c) => c.id === id) || BASIC_CARDS.find((c) => c.id === id) || null;
}
