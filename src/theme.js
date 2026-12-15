// 色ちがいの切りかえ。?theme=warm|blue か、前に選んだ色を使う。
// <img> の SVG は CSS の色を受け取れないので、styles/warm/ の色ちがいに差しかえる。
const WARM = ['move', 'cloth', 'title', 'seal', 'tie'];
const root = document.documentElement;

export function currentTheme() { return root.dataset.theme === 'warm' ? 'warm' : 'blue'; }

export function setTheme(theme) {
  root.dataset.theme = theme;
  try { localStorage.setItem('theme', theme); } catch { /* 保存できなくても切りかえる */ }
  swap(document);
}

function swap(scope) {
  const warm = currentTheme() === 'warm';
  for (const img of scope.querySelectorAll('img[src^="styles/"]')) {
    const m = img.getAttribute('src').match(/^styles\/(?:warm\/)?([a-z]+)\.svg$/);
    if (m && WARM.includes(m[1])) {
      const next = `styles/${warm ? 'warm/' : ''}${m[1]}.svg`;
      if (img.getAttribute('src') !== next) img.setAttribute('src', next);
    }
  }
}

// あとから描かれる年表やカードの画像も差しかえる
new MutationObserver((records) => {
  if (currentTheme() !== 'warm') return;
  for (const r of records) for (const n of r.addedNodes) if (n.nodeType === 1) swap(n.parentNode || n);
}).observe(document.body, { childList: true, subtree: true });

swap(document);
