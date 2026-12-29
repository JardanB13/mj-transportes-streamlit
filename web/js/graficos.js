// Gráficos em SVG, traço fino. Cada função desenha dentro do elemento recebido.
import { MESES, curto, reais, reaisInt, esc, num } from './formato.js';

const passo = v => { const p = 10 ** Math.floor(Math.log10(v)), f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; };
const f1 = v => Math.round(v * 10) / 10;

// Curva suave que nunca passa dos pontos (cúbica monotônica).
function curva(p, ini = 'M') {
  const n = p.length; if (!n) return ''; if (n === 1) return `${ini}${p[0]}`;
  const d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((p[i + 1][1] - p[i][1]) / (p[i + 1][0] - p[i][0]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  let s = `${ini}${f1(p[0][0])} ${f1(p[0][1])}`;
  for (let i = 0; i < n - 1; i++) { const h = (p[i + 1][0] - p[i][0]) / 3; s += `C${f1(p[i][0] + h)} ${f1(p[i][1] + m[i] * h)} ${f1(p[i + 1][0] - h)} ${f1(p[i + 1][1] - m[i + 1] * h)} ${f1(p[i + 1][0])} ${f1(p[i + 1][1])}`; }
  return s;
}
const trechos = p => p.reduce((o, q) => { if (q[1] == null) o.push([]); else o.at(-1).push(q); return o; }, [[]]).filter(t => t.length);
const pronto = (el, W, H, s) => { el.setAttribute('height', H); el.setAttribute('viewBox', `0 0 ${W} ${H}`); el.innerHTML = s; };

/* linhas: series [{nome, v, cor, fina, area}], x = rótulos do eixo, entre = preenche o vão das duas primeiras */
export function linhas(el, { series, x, altura, fmt = reais, eixo = curto, zero = true, entre = false, sel = 0, acaoMes = false, simples = false, titulo = i => x[i] }) {
  const W = el.clientWidth; if (!W) return; const n = x.length, E = simples ? 6 : 52, D = 10, T = 14, B = 28, vs = series.flatMap(s => s.v).filter(v => v != null);
  let hi = Math.max(...vs, zero ? 0 : -Infinity), lo = zero ? Math.min(0, ...vs) : Math.min(...vs); if (!vs.length || hi === lo) { hi = (vs.length ? hi : 0) + (zero ? 100000 : 1); }
  const st = passo((hi - lo) / 4); hi = Math.ceil(hi / st - 1e-9) * st; lo = Math.floor(lo / st + 1e-9) * st;
  const X = i => E + (W - E - D) * (n > 1 ? i / (n - 1) : .5), Y = v => T + (hi - v) / (hi - lo) * (altura - T - B), larg = (W - E - D) / (n - 1), pt = s => s.v.map((v, i) => [X(i), v == null ? null : Y(v)]);
  let s = '';
  if (!simples) for (let v = lo; v <= hi + st / 9; v += st) s += `<path d="M${E} ${f1(Y(v))}H${W - D}" stroke="var(--line)" ${Math.abs(v) < st / 9 ? '' : 'stroke-dasharray="1 5" stroke-linecap="round"'}/><text x="${E - 12}" y="${f1(Y(v)) + 4}" text-anchor="end">${eixo(v)}</text>`;
  if (sel) s += `<path d="M${X(sel - 1)} ${T - 6}V${altura - B}" stroke="var(--ink)" stroke-width="1" stroke-dasharray="2 4"/>`;
  if (entre) { const [a, b] = series.map(pt), at = trechos(a), bt = trechos(b); at.forEach((t, k) => s += `<path d="${curva(t)}${curva([...bt[k]].reverse(), 'L')}Z" fill="${series[0].cor}" opacity=".13"/>`); }
  for (const r of series) for (const t of trechos(pt(r))) {
    if (r.area) s += `<path d="${curva(t)}V${Y(Math.max(lo, 0))}H${t[0][0]}Z" fill="${r.cor}" opacity=".1"/>`;
    s += `<path d="${curva(t)}" fill="none" stroke="${r.cor}" stroke-width="${r.fina ? 1.5 : 2.25}" stroke-linecap="round" ${r.fina ? 'stroke-dasharray="1 6"' : ''}/>`;
    if (t.length === 1 || !r.fina) { const u = t.at(-1); s += `<circle cx="${u[0]}" cy="${u[1]}" r="4" fill="${r.cor}" stroke="var(--fundo,var(--sup))" stroke-width="2"/>`; }
  }
  const cada = Math.ceil(n / Math.max(2, Math.floor((W - E) / 44)));
  x.forEach((r, i) => { if (n === 12 || i % cada === 0) s += `<text x="${X(i)}" y="${altura - 6}" text-anchor="middle"${sel === i + 1 ? ' class="on"' : ''}>${n === 12 && larg < 34 ? r[0] : r}</text>`; });
  s += `<g class="guia" visibility="hidden"><path d="M0 ${T}V${altura - B}" stroke="var(--mut)"/></g>`;
  x.forEach((_, i) => s += `<rect data-dica="${i}" data-x="${X(i)}" ${acaoMes ? `data-acao="mes" data-mes="${i + 1}" style="cursor:pointer"` : ''} x="${X(i) - larg / 2}" y="0" width="${larg}" height="${altura}" fill="transparent"/>`);
  pronto(el, W, altura, s);
  el.dica = i => series.every(r => r.v[i] == null) ? '' : `<b>${titulo(i)}</b>` + series.filter(r => r.v[i] != null).map(r => `<br><i style="background:${r.cor}"></i>${esc(r.nome)} <span class="n">${fmt(r.v[i])}</span>`).join('') + (entre && series[0].v[i] != null ? `<br><i></i>Lucro <span class="n">${fmt(series[0].v[i] - series[1].v[i])}</span>` : '');
}

/* fluxo: de onde veio (carros) e para onde foi (gastos e lucro) */
export function fluxo(el, { origens, destinos, centro }) {
  const W = el.clientWidth; if (!W) return; const m = W < 620, tot = origens.reduce((a, o) => a + o.valor, 0); if (!tot) { pronto(el, W, 0, ''); return; }
  const k = (m ? 210 : 250) / tot, vagas = (l, min) => { let y = 0; const o = l.map(x => { const h = Math.max(2, x.valor * k), v = Math.max(h, min), r = { ...x, h, y: y + (v - h) / 2 }; y += v + 10; return r; }); return [o, y - 10]; };
  const [a, ha] = vagas(origens, 44), [b, hb] = vagas(destinos, m ? 42 : 36), T = 30, H = Math.max(ha, hb, tot * k) + T, xm = W * (m ? .4 : .42), xr = W - (m ? 116 : 190), da = T + (H - T - ha) / 2, db = T + (H - T - hb) / 2, ym = T + (H - T - tot * k) / 2;
  const fita = (x0, y0, x1, y1, h, c, t) => { const q = (x0 + x1) / 2; return `<path d="M${f1(x0)} ${f1(y0)}C${f1(q)} ${f1(y0)} ${f1(q)} ${f1(y1)} ${f1(x1)} ${f1(y1)}V${f1(y1 + h)}C${f1(q)} ${f1(y1 + h)} ${f1(q)} ${f1(y0 + h)} ${f1(x0)} ${f1(y0 + h)}Z" fill="${c}" opacity=".17"><title>${esc(t)}</title></path>`; };
  let s = '', y = ym; for (const o of a) { s += fita(5, da + o.y, xm, y, o.h, o.cor, `${o.nome}: ${reais(o.valor)}`); y += o.valor * k; }
  y = ym; for (const d of b) { s += fita(xm + 5, y, xr, db + d.y, d.h, d.cor, `${d.nome}: ${reais(d.valor)}`); y += d.valor * k; }
  const no = (x, y, h, c) => `<rect x="${f1(x)}" y="${f1(y)}" width="5" height="${f1(h)}" rx="2.5" fill="${c}"/>`;
  s += no(xm, ym, tot * k, 'var(--ink)') + `<text x="${xm + 2}" y="${ym - 11}" text-anchor="middle"><tspan class="on">${centro}</tspan></text>`;
  for (const o of a) { const c = da + o.y + o.h / 2; s += no(0, da + o.y, o.h, o.cor) + `<text class="on" x="15" y="${f1(c - 2)}">${esc(o.nome)}</text><text x="15" y="${f1(c + 15)}">${reaisInt(o.valor)}</text>`; }
  for (const d of b) { const c = db + d.y + d.h / 2, p = num(d.valor / tot * 100) + '%'; s += no(xr, db + d.y, d.h, d.cor) + (m ? `<text class="on" x="${xr + 13}" y="${f1(c - 2)}">${esc(d.nome)}</text><text x="${xr + 13}" y="${f1(c + 15)}">${reaisInt(d.valor)}</text>` : `<text class="on" x="${xr + 16}" y="${f1(c + 5)}">${esc(d.nome)}</text><text x="${W}" y="${f1(c - 3)}" text-anchor="end">${reaisInt(d.valor)}</text><text x="${W}" y="${f1(c + 14)}" text-anchor="end">${p}</text>`); }
  pronto(el, W, Math.ceil(H + 4), s);
}

/* dispersão: cada frete é um ponto (km × valor); a reta é a média de R$ por km */
export function dispersao(el, { pontos, media, altura }) {
  const W = el.clientWidth; if (!W) return; const E = 52, D = 14, T = 14, B = 42, mx = Math.max(100, ...pontos.map(p => p.km)), my = Math.max(100000, ...pontos.map(p => p.valor)), sx = passo(mx / 4), sy = passo(my / 4), hx = Math.ceil(mx / sx) * sx, hy = Math.ceil(my / sy) * sy;
  const X = v => E + v / hx * (W - E - D), Y = v => T + (1 - v / hy) * (altura - T - B); let s = '';
  for (let v = 0; v <= hy; v += sy) s += `<path d="M${E} ${f1(Y(v))}H${W - D}" stroke="var(--line)" ${v ? 'stroke-dasharray="1 5" stroke-linecap="round"' : ''}/><text x="${E - 12}" y="${f1(Y(v)) + 4}" text-anchor="end">${curto(v)}</text>`;
  for (let v = 0; v <= hx; v += sx) s += `<text x="${X(v)}" y="${altura - 22}" text-anchor="middle">${num(v)}</text>`;
  s += `<text x="${(E + W) / 2}" y="${altura - 3}" text-anchor="middle">km da viagem</text>`;
  if (media) { const x = Math.min(hx, hy / media); s += `<path d="M${X(0)} ${Y(0)}L${X(x)} ${Y(x * media)}" stroke="var(--mut)" stroke-dasharray="1 6" stroke-width="1.5" stroke-linecap="round"/>`; }
  pontos.forEach((p, i) => s += `<circle data-dica="${i}" cx="${f1(X(p.km))}" cy="${f1(Y(p.valor))}" r="6.5" fill="${p.cor}" fill-opacity=".55" stroke="${p.cor}" stroke-width="1.5"/>`);
  pronto(el, W, altura, s); el.dica = i => { const p = pontos[i]; return `<b>${esc(p.nome)}</b><br>${esc(p.quem)}<br><span class="n">${reais(p.valor)}</span> em ${num(p.km)} km<br><span class="n">${reais(p.valor / p.km)}</span> por km`; };
}

/* agenda de recebimento: uma bolha por frete em aberto, na data em que vence */
export function agenda(el, { itens, dias, hojeRot }) {
  const W = el.clientWidth; if (!W) return; const d = itens.map(i => i.dias), lo = Math.min(-3, ...d) - 1, hi = Math.max(7, ...d) + 1, H = 128, X = v => 22 + (v - lo) / (hi - lo) * (W - 44), m = Math.max(...itens.map(i => i.valor), 1), c = 66;
  let s = `<path d="M8 ${c}H${W - 8}" stroke="var(--line)" stroke-width="1.5"/>`;
  for (let v = lo; v <= hi; v++) s += `<path d="M${f1(X(v))} ${c - (v % 7 ? 3 : 6)}V${c + (v % 7 ? 3 : 6)}" stroke="var(--mut)" opacity="${v % 7 ? .35 : .8}"/>`;
  s += `<path d="M${X(0)} 22V104" stroke="var(--ink)" stroke-dasharray="2 4"/><text class="on" x="${X(0)}" y="14" text-anchor="middle">Hoje</text><text x="8" y="122">${dias(lo)}</text><text x="${W - 8}" y="122" text-anchor="end">${dias(hi)}</text>`;
  itens.forEach((i, k) => { const cor = i.dias < 0 ? 'var(--ruim)' : 'var(--gan)'; s += `<circle data-dica="${k}" cx="${f1(X(i.dias))}" cy="${c}" r="${f1(8 + 20 * Math.sqrt(i.valor / m))}" fill="${cor}" fill-opacity=".22" stroke="${cor}" stroke-width="1.5"/>`; });
  pronto(el, W, H, s); el.dica = k => { const i = itens[k]; return `<b>${esc(i.nome)}</b><br>${esc(i.quem)}<br><span class="n">${reais(i.valor)}</span><br>${esc(i.txt)}`; };
}

/* ---- peças pequenas, devolvem texto SVG ---- */
const polar = (r, g) => { const a = (g - 90) * Math.PI / 180; return [f1(100 + r * Math.cos(a)), f1(100 + r * Math.sin(a))]; };
// Mostrador: 270 graus de marcas; a parte coral é o que saiu, a verde o que sobrou.
export function mostrador({ gasto, rotulo, valor, sub }) {
  const n = 72, ate = gasto == null ? 0 : Math.round(Math.min(1, gasto) * n); let s = '';
  for (let i = 0; i < n; i++) { const g = -135 + 270 * i / (n - 1), [x1, y1] = polar(94, g), [x2, y2] = polar(80, g); s += `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${gasto == null ? 'var(--line)' : i < ate ? 'var(--gas)' : 'var(--gan)'}"/>`; }
  const arco = (r, a, b) => `M${polar(r, a)}A${r} ${r} 0 1 1 ${polar(r, b)}`;
  const [px, py] = polar(71, -135 + 270 * Math.min(1, gasto || 0));
  return `<div class="most"><svg viewBox="0 0 200 178" aria-hidden="true"><g stroke-width="2" stroke-linecap="round">${s}</g><path d="${arco(71, -135, 135)}" fill="none" stroke="var(--line)"/>${gasto == null ? '' : `<circle cx="${px}" cy="${py}" r="4" fill="var(--ink)" stroke="var(--bg)" stroke-width="2"/>`}</svg><div><span>${rotulo}</span><b class="n">${valor}</b><small>${sub}</small></div></div>`;
}
export function anel(p, cor, tam = 58, texto = '') {
  const c = 2 * Math.PI * 42, v = Math.max(0, Math.min(100, p || 0)) / 100;
  return `<span class="anel" style="width:${tam}px;height:${tam}px"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="42" fill="none" stroke="var(--line)" stroke-width="5"/>${v ? `<circle cx="50" cy="50" r="42" fill="none" stroke="${cor}" stroke-width="7" stroke-linecap="round" stroke-dasharray="${c * v} ${c}" transform="rotate(-90 50 50)"/>` : ''}</svg><b class="n">${texto}</b></span>`;
}
export function faisca(v, cor, sel = 0) {
  const q = v.map((y, i) => [i, y]).filter(p => p[1] != null); if (q.length < 2) return '<svg class="fai" viewBox="0 0 120 34"></svg>';
  const a = Math.min(...q.map(p => p[1])), b = Math.max(...q.map(p => p[1])), P = q.map(([i, y]) => [3 + i / (v.length - 1) * 114, 30 - (b > a ? (y - a) / (b - a) : .5) * 25]), u = P[q.findIndex(p => p[0] === sel - 1)];
  return `<svg class="fai" viewBox="0 0 120 34" aria-hidden="true"><path d="${curva(P)}" fill="none" stroke="${cor}" stroke-width="1.75" stroke-linecap="round"/>${u ? `<circle cx="${u[0]}" cy="${u[1]}" r="3.2" fill="${cor}"/>` : ''}</svg>`;
}

export function ligarDica(dica) {
  let ant = null;
  document.addEventListener('pointermove', e => {
    const r = e.target.closest?.('[data-dica]'), svg = r?.ownerSVGElement, h = r ? svg.dica(+r.dataset.dica) : '';
    if (ant && ant !== svg) ant.querySelector('.guia')?.setAttribute('visibility', 'hidden'); ant = svg || null;
    if (!h) { dica.hidden = true; return; }
    const g = svg.querySelector('.guia'); if (g) { g.setAttribute('visibility', 'visible'); g.setAttribute('transform', `translate(${r.dataset.x})`); }
    dica.innerHTML = h; dica.hidden = false;
    dica.style.left = Math.max(8, Math.min(innerWidth - dica.offsetWidth - 8, e.clientX + 16)) + 'px'; dica.style.top = Math.max(8, e.clientY - dica.offsetHeight - 14) + 'px';
  });
}
