// Runs inside the page: finds text that is hard to read, things outside the screen, cut words and small buttons.
const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), memo = new Map();
const rgba = (c) => { if (memo.has(c)) return memo.get(c); cv.clearRect(0, 0, 1, 1); cv.fillStyle = '#000'; cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); const d = [...cv.getImageData(0, 0, 1, 1).data]; d[3] /= 255; memo.set(c, d); return d; };
const lum = (c) => { const [r, g, b] = c.map((v) => ((v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)); return .2126 * r + .7152 * g + .0722 * b; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
const mix = (t, u) => t.slice(0, 3).map((v, i) => v * t[3] + u[i] * (1 - t[3]));
const back = (el) => { const st = []; for (let e = el; e; e = e.parentElement) { const c = rgba(getComputedStyle(e).backgroundColor); if (c[3]) st.push(c); if (c[3] > .99) break; } let out = [255, 255, 255]; for (const c of st.reverse()) out = mix(c, out); return out; };
const nm = (e) => `${e.tagName.toLowerCase()}.${(e.className.baseVal ?? e.className).toString().trim().replaceAll(' ', '.')}`;
const vis = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && e.checkVisibility({ opacityProperty: true }) && !e.closest('.sr, .skip, [inert], select'); };
window.probeContrast = () => { const out = new Set(); const w = document.createTreeWalker(document.body, 4); while (w.nextNode()) { const e = w.currentNode.parentElement; if (!w.currentNode.data.trim() || !e || /SCRIPT|STYLE|TITLE/.test(e.tagName) || !vis(e) || e.closest('[disabled], svg')) continue; const b = back(e), s = getComputedStyle(e), c = ratio(mix(rgba(s.color), b), b), big = parseFloat(s.fontSize) >= 24 || (parseFloat(s.fontSize) >= 18.6 && +s.fontWeight >= 650); if (c < (big ? 3 : 4.5)) out.add(`${nm(e)}<${nm(e.parentElement)} ${c.toFixed(2)}`); } return [...out]; };
window.probeLayout = () => { const out = new Set(), W = document.documentElement.clientWidth; if (document.documentElement.scrollWidth > W + 1) out.add(`page wider by ${document.documentElement.scrollWidth - W}`);
  for (const e of document.body.querySelectorAll('*')) { if (!vis(e) || e.closest('svg') && e.tagName !== 'svg') continue; const r = e.getBoundingClientRect(), s = getComputedStyle(e);
    let scroller = false; for (let p = e.parentElement; p; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowX) && p !== document.documentElement && p !== document.body) { scroller = true; break; }
    if (!scroller && (r.right > W + 1 || r.left < -1) && !e.closest('.fly')) out.add(`outside ${nm(e)} ${Math.round(r.left)}..${Math.round(r.right)}`);
    const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim());
    if (own && s.overflowX !== 'visible' && e.scrollWidth > e.clientWidth + 1 && !/TEXTAREA|INPUT/.test(e.tagName)) out.add(`cut ${nm(e)} "${e.textContent.trim().slice(0, 30)}"`);
    if (own && s.overflowX === 'visible' && e.scrollWidth > e.clientWidth + 4 && s.display !== 'inline' && !e.matches('text')) out.add(`spills ${nm(e)} "${e.textContent.trim().slice(0, 30)}" ${e.scrollWidth - e.clientWidth}`);
    if (e.matches('button, a, input, select') && !e.matches('input[type=radio]') && innerWidth < 721 && (r.height < 30 || r.width < 30) && !e.matches('input[type=checkbox]') && !e.closest('dialog')) out.add(`small ${nm(e)} ${Math.round(r.width)}x${Math.round(r.height)}`);
    if (e.matches('button, [role=button]') && !e.textContent.trim() && !e.getAttribute('aria-label')) out.add(`unnamed ${nm(e)}`);
    if (/[\u1780-\u17d3]/.test(own ? e.textContent : '') && parseFloat(s.lineHeight) / parseFloat(s.fontSize) < 1.345 && !e.closest('.dots, .face')) out.add(`tight khmer ${nm(e)} ${(parseFloat(s.lineHeight) / parseFloat(s.fontSize)).toFixed(2)}`);
  } return [...out]; };
