// Sayfa bileşenleri (HTML dizeleri). Tüm sayfalar .page içinde; boyut CSS değişkenleriyle.
export const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const FORMATS = { a4: { w: '210mm', h: '297mm', pdf: 'A4' }, letter: { w: '8.5in', h: '11in', pdf: 'Letter' } };

export function css(fmt, accent) {
  const f = FORMATS[fmt];
  return `
@page { size: ${f.w} ${f.h}; margin: 0; }
:root { --acc: ${accent}; --ink: #1d1c1a; --muted: #77736b; --line: #cfc9bd; --soft: #f4efe5; --serif: "Cormorant Garamond", "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif; --sans: "Helvetica Neue", Arial, sans-serif; }
* { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
html, body { margin: 0; background: #fff; color: var(--ink); font: 9.2pt/1.35 var(--sans); }
.page { width: ${f.w}; height: ${f.h}; padding: 15mm 15mm 12mm; display: flex; flex-direction: column; position: relative; overflow: hidden; break-after: page; }
.page:last-child { break-after: auto; }
.hd { display: flex; justify-content: space-between; align-items: baseline; border-bottom: .6pt solid var(--acc); padding-bottom: 2.5mm; margin-bottom: 5mm; }
.hd h2 { font-family: var(--serif); font-weight: 500; font-size: 19pt; margin: 0; letter-spacing: .01em; }
.hd span { font-size: 7pt; letter-spacing: .22em; text-transform: uppercase; color: var(--acc); }
.ft { margin-top: auto; padding-top: 3mm; display: flex; justify-content: space-between; font-size: 6.5pt; letter-spacing: .2em; text-transform: uppercase; color: var(--muted); }
.body { flex: 1; display: flex; flex-direction: column; gap: 4mm; min-height: 0; }
.fill { flex: 1; min-height: 0; }
table { width: 100%; border-collapse: collapse; table-layout: fixed; }
table.fill { height: 100%; }
th { font-size: 6.4pt; letter-spacing: .12em; text-transform: uppercase; color: var(--muted); text-align: left; font-weight: 600; padding: 0 1.5mm 1.5mm; border-bottom: .8pt solid var(--ink); vertical-align: bottom; }
td { border-bottom: .4pt solid var(--line); padding: 0 1.5mm; }
td + td, th + th { border-left: .4pt solid var(--line); }
tbody tr:nth-child(even) td { background: #fbf9f4; }
.fields { display: grid; gap: 0 6mm; }
.field { display: flex; align-items: flex-end; gap: 2mm; border-bottom: .4pt solid var(--line); min-height: 8.2mm; padding-bottom: 1mm; }
.field label { font-size: 6.4pt; letter-spacing: .12em; text-transform: uppercase; color: var(--muted); white-space: nowrap; }
.box { border: .6pt solid var(--line); border-radius: 1.5mm; display: flex; align-items: center; justify-content: center; color: var(--muted); font-size: 6.5pt; letter-spacing: .2em; text-transform: uppercase; }
.lines { background-image: linear-gradient(to bottom, transparent calc(100% - .4pt), var(--line) calc(100% - .4pt)); background-size: 100% 7.5mm; }
.dots { background-image: radial-gradient(circle, #bdb6a8 .35mm, transparent .4mm); background-size: 5mm 5mm; background-position: 2.5mm 2.5mm; }
.label { font-size: 6.4pt; letter-spacing: .16em; text-transform: uppercase; color: var(--acc); margin: 0 0 1.5mm; font-weight: 600; }
.checks { display: flex; flex-wrap: wrap; gap: 2mm 6mm; font-size: 8pt; } .checks span::before { content: ''; display: inline-block; width: 3mm; height: 3mm; border: .6pt solid var(--ink); margin-right: 1.5mm; vertical-align: -0.4mm; }
.two { display: grid; grid-template-columns: 1fr 1fr; gap: 6mm; }
.prose { font-size: 9.5pt; line-height: 1.55; max-width: 150mm; } .prose p { margin: 0 0 3mm; } .prose h3 { font-family: var(--serif); font-weight: 500; font-size: 13pt; margin: 4mm 0 1.5mm; }
.note { border-left: 1.2pt solid var(--acc); padding: 2mm 4mm; background: var(--soft); font-size: 8.5pt; }
/* kapak */
.cover { padding: 0; background: var(--soft); }
.cover .frame { position: absolute; inset: 10mm; border: .8pt solid var(--acc); }
.cover .frame::after { content: ''; position: absolute; inset: 2.2mm; border: .3pt solid var(--acc); }
.cover .inner { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 30mm; }
.cover .kicker { font-size: 8pt; letter-spacing: .4em; text-transform: uppercase; color: var(--acc); margin-bottom: 10mm; }
.cover h1 { font-family: var(--serif); font-weight: 400; font-size: 40pt; line-height: 1.05; margin: 0; }
.cover .sub { font-family: var(--serif); font-style: italic; font-size: 14pt; color: var(--muted); margin-top: 6mm; }
.cover .orn { width: 34mm; height: 8mm; margin: 12mm 0; color: var(--acc); }
.cover .owner { margin-top: 18mm; width: 100mm; border-bottom: .5pt solid var(--ink); font-size: 7pt; letter-spacing: .3em; text-transform: uppercase; color: var(--muted); padding-bottom: 1mm; }
.cover .brand { position: absolute; bottom: 18mm; left: 0; right: 0; text-align: center; font-size: 7pt; letter-spacing: .5em; text-transform: uppercase; color: var(--acc); }
.divider { background: var(--soft); justify-content: center; align-items: center; text-align: center; }
.divider h2 { font-family: var(--serif); font-weight: 400; font-size: 30pt; margin: 0; } .divider p { color: var(--muted); font-family: var(--serif); font-style: italic; font-size: 12pt; }
.grid12 td, .grid12 th { text-align: center; padding: 0; } .grid12 td:first-child, .grid12 th:first-child { text-align: left; padding-left: 1.5mm; }
`;
}

export const ORN = `<svg class="orn" viewBox="0 0 120 24"><path d="M0 12h46M74 12h46" stroke="currentColor" stroke-width=".8"/><path d="M60 3l9 9-9 9-9-9z" fill="none" stroke="currentColor" stroke-width=".8"/><circle cx="60" cy="12" r="2" fill="currentColor"/></svg>`;

export function page(ctx, title, kicker, inner, cls = '') {
  ctx.n++;
  return `<section class="page ${cls}"><div class="hd"><h2>${esc(title)}</h2><span>${esc(kicker)}</span></div><div class="body">${inner}</div><div class="ft"><span>${esc(ctx.product)}</span><span>${ctx.n}</span></div></section>`;
}
export function cover(ctx, { kicker, title, sub, owner }) {
  ctx.n++;
  return `<section class="page cover"><div class="frame"></div><div class="inner"><div class="kicker">${esc(kicker)}</div><h1>${title}</h1>${ORN}<div class="sub">${esc(sub)}</div><div class="owner">${esc(owner)}</div></div><div class="brand">${esc(ctx.brand)}</div></section>`;
}
export function divider(ctx, title, sub) {
  ctx.n++;
  return `<section class="page divider"><div class="inner">${ORN.replace('class="orn"', 'class="orn" style="width:34mm;height:8mm;color:var(--acc)"')}<h2>${esc(title)}</h2><p>${esc(sub)}</p></div><div class="ft" style="width:100%"><span>${esc(ctx.product)}</span><span>${ctx.n}</span></div></section>`;
}
/** cols: [[başlık, genişlik%]] */
export function table(cols, rows) {
  return `<table class="fill"><colgroup>${cols.map(([, w]) => `<col style="width:${w}%">`).join('')}</colgroup><thead><tr>${cols.map(([h]) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${Array.from({ length: rows }, () => `<tr>${cols.map(() => '<td></td>').join('')}</tr>`).join('')}</tbody></table>`;
}
export const fields = (labels, cols = 2) => `<div class="fields" style="grid-template-columns:repeat(${cols},1fr)">${labels.map((l) => `<div class="field"><label>${esc(l)}</label></div>`).join('')}</div>`;
export const lines = (h = 'auto') => `<div class="lines ${h === 'auto' ? 'fill' : ''}" style="${h === 'auto' ? '' : `height:${h}`}"></div>`;
