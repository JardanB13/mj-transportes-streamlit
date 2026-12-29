// Regras do negócio. Funções puras: recebem a lista e devolvem números, sem tocar na tela.
import { CARROS, CATEGORIAS, LIMITES } from './config.js';
import { hoje, somaDias, entreDias, reais, reaisInt, placaFmt, plural, num, diaMes } from './formato.js';

const ehFrete = x => x.tipo === 'entrada';
export const pendente = x => ehFrete(x) && x.recebido === false;   // sem o campo = já recebido
export const rota = x => [x.origem, x.destino].filter(Boolean).join(' → ');
export const maisNovo = (a, b) => b.data.localeCompare(a.data) || String(b.criado).localeCompare(String(a.criado));

/* ---- período: {ano, mes} com mes 0 = ano inteiro ---- */
export const prefixo = p => p.mes ? `${p.ano}-${String(p.mes).padStart(2, '0')}` : String(p.ano);
export const anterior = p => !p.mes ? { ano: p.ano - 1, mes: 0 } : p.mes === 1 ? { ano: p.ano - 1, mes: 12 } : { ano: p.ano, mes: p.mes - 1 };
export const seguinte = p => !p.mes ? { ano: p.ano + 1, mes: 0 } : p.mes === 12 ? { ano: p.ano + 1, mes: 1 } : { ano: p.ano, mes: p.mes + 1 };
export const doPeriodo = (l, p) => { const k = prefixo(p); return l.filter(x => x.data.startsWith(k)); };
export const doEscopo = (l, { empresa = '', placa = '' }) => l.filter(x => (!empresa || x.empresa === empresa) && (!placa || x.placa === placa));

// Período anterior para comparar. Se o atual ainda está correndo, corta no mesmo dia.
export function comparavel(l, p, ref = hoje()) {
  const a = doPeriodo(l, anterior(p)), corre = ref.startsWith(prefixo(p)), i = p.mes ? 8 : 5;
  return { lista: corre ? a.filter(x => x.data.slice(i) <= ref.slice(i)) : a, parcial: corre };
}

export function resumo(l, ref = hoje()) {
  const r = { ganhos: 0, gastos: 0, fretes: 0, aReceber: 0, vencido: 0, km: 0, ganhoComKm: 0, semKm: 0, litros: 0, cats: Object.fromEntries(CATEGORIAS.map(c => [c.nome, 0])) };
  for (const x of l) {
    if (ehFrete(x)) {
      r.ganhos += x.valor; r.fretes++;
      if (x.km > 0) { r.km += x.km; r.ganhoComKm += x.valor; } else r.semKm++;
      if (pendente(x)) { r.aReceber += x.valor; if (x.vence && x.vence < ref) r.vencido += x.valor; }
    } else { r.gastos += x.valor; r.cats[x.cat] = (r.cats[x.cat] || 0) + x.valor; }
  }
  r.lucro = r.ganhos - r.gastos;
  r.margem = r.ganhos ? r.lucro / r.ganhos * 100 : null;
  r.ticket = r.fretes ? r.ganhos / r.fretes : null;
  r.ganhoKm = r.km ? r.ganhoComKm / r.km : null;
  r.custoKm = r.km && !r.semKm ? r.gastos / r.km : null;           // só com km em todos os fretes
  return r;
}

export const porMes = (l, ano) => Array.from({ length: 12 }, (_, i) => resumo(doPeriodo(l, { ano, mes: i + 1 })));

// km/l pelo hodômetro: distância entre dois abastecimentos seguidos ÷ litros do segundo.
// Abastecimento sem km ou litros quebra a corrente, para não inflar o resultado.
export function consumo(l, dentro = () => true) {
  let km = 0, litros = 0;
  for (const placa of new Set(l.map(x => x.placa))) {
    let ant = null;
    for (const x of l.filter(x => x.placa === placa && x.cat === 'Combustível').sort((a, b) => -maisNovo(a, b))) {
      if (!(x.odometro > 0 && x.litros > 0)) { ant = null; continue; }
      if (ant && x.odometro > ant.odometro && dentro(x)) { km += x.odometro - ant.odometro; litros += x.litros; }
      ant = x;
    }
  }
  return litros ? km / litros : null;
}

export function rotas(l) {
  const m = new Map();
  for (const x of l) if (ehFrete(x) && x.origem && x.destino) {
    const k = rota(x).toLocaleLowerCase('pt-BR'), r = m.get(k) || { nome: rota(x), origem: x.origem, destino: x.destino, n: 0, total: 0, km: 0, comKm: 0 };
    r.n++; r.total += x.valor; if (x.km > 0) { r.km += x.km; r.comKm += x.valor; r.ultimoKm = r.ultimoKm || x.km; }
    m.set(k, r);
  }
  return [...m.values()].sort((a, b) => b.n - a.n || b.total - a.total);
}

/* ---- o que pede atenção, do mais urgente para o menos ---- */
export function avisos(l, ref = hoje()) {
  const o = [], mes = { ano: +ref.slice(0, 4), mes: +ref.slice(5, 7) };
  const pend = l.filter(pendente), venc = pend.filter(x => x.vence && x.vence < ref).sort((a, b) => a.vence.localeCompare(b.vence));
  if (venc.length) o.push({ grau: 'alto', titulo: `${reais(venc.reduce((a, x) => a + x.valor, 0))} em fretes vencidos`, texto: `${plural(venc.length, 'frete', 'fretes')} sem receber; o mais antigo venceu em ${diaMes(venc[0].vence)}.`, ir: 'fretes' });
  const prox = pend.filter(x => x.vence && x.vence >= ref && x.vence <= somaDias(ref, LIMITES.diasParaVencer));
  if (prox.length) o.push({ grau: 'info', titulo: `${reais(prox.reduce((a, x) => a + x.valor, 0))} para receber em ${LIMITES.diasParaVencer} dias`, texto: `${plural(prox.length, 'frete vence', 'fretes vencem')} até ${diaMes(somaDias(ref, LIMITES.diasParaVencer))}.`, ir: 'fretes' });
  for (const c of CARROS) {
    const q = l.filter(x => x.placa === c.placa); if (!q.length) continue;
    const nome = `${placaFmt(c.placa)} (${c.motorista})`, at = resumo(doPeriodo(q, mes));
    if (at.lucro < 0) o.push({ grau: 'alto', titulo: `${nome} no prejuízo neste mês`, texto: `Os gastos passaram os fretes em ${reais(-at.lucro)}.`, ir: 'frota' });
    let p = mes, h = []; for (let i = 0; i < 6; i++) { p = anterior(p); const d = doPeriodo(q, p); if (d.length) h.push(resumo(d).cats['Manutenção']); }
    const med = h.length >= 3 ? h.reduce((a, b) => a + b, 0) / h.length : 0, man = at.cats['Manutenção'];
    if (med && man > med * LIMITES.manutencaoAcima) o.push({ grau: 'medio', titulo: `Manutenção alta no ${nome}`, texto: `${reaisInt(man)} neste mês, contra média de ${reaisInt(med)} nos anteriores.`, ir: 'frota' });
    const k = x => x.data.startsWith(prefixo(mes)), ca = consumo(q, k), cb = consumo(q, x => !k(x));
    if (ca && cb && ca < cb * LIMITES.consumoAbaixo) o.push({ grau: 'medio', titulo: `${nome} gastando mais diesel`, texto: `${num(ca, 2)} km/l neste mês, contra ${num(cb, 2)} km/l de costume.`, ir: 'frota' });
    const ult = q.reduce((a, x) => x.data > a ? x.data : a, ''), d = entreDias(ult, ref);
    if (d >= LIMITES.diasSemLancar) o.push({ grau: 'info', titulo: `${nome} sem lançamentos há ${d} dias`, texto: `O último foi em ${diaMes(ult)}. Confira se faltou anotar algo.`, ir: 'lancamentos' });
  }
  const g = { alto: 0, medio: 1, info: 2 };
  return o.sort((a, b) => g[a.grau] - g[b.grau]);
}

/* ---- séries para os gráficos ---- */
// Soma corrida dentro do período: por dia (mês) ou por mês (ano). Para no dia de hoje.
export function acumulado(l, p, ref = hoje()) {
  const n = p.mes ? new Date(p.ano, p.mes, 0).getDate() : 12, corre = ref.startsWith(prefixo(p)), fim = corre ? +ref.slice(p.mes ? 8 : 5, p.mes ? 10 : 7) : n;
  const g = Array(n).fill(0), s = Array(n).fill(0);
  for (const x of doPeriodo(l, p)) (ehFrete(x) ? g : s)[+x.data.slice(p.mes ? 8 : 5, p.mes ? 10 : 7) - 1] += x.valor;
  let a = 0, b = 0; const o = { ganhos: [], gastos: [], lucro: [] };
  for (let i = 0; i < n; i++) { a += g[i]; b += s[i]; const v = i < fim; o.ganhos.push(v ? a : null); o.gastos.push(v ? b : null); o.lucro.push(v ? a - b : null); }
  return o;
}
export const consumoPorMes = (l, ano) => Array.from({ length: 12 }, (_, i) => consumo(l, x => x.data.startsWith(prefixo({ ano, mes: i + 1 }))));

/* ---- qualidade dos dados: o que falta em cada lançamento para os indicadores fecharem ---- */
export function faltas(x) {
  if (ehFrete(x)) return [!(x.origem && x.destino) && 'rota', !(x.km > 0) && 'km'].filter(Boolean);
  if (x.cat === 'Combustível') return [!(x.litros > 0) && 'litros', !(x.odometro > 0) && 'km do painel'].filter(Boolean);
  return [];
}
export function qualidade(l) {
  const pares = [['Fretes com rota', x => ehFrete(x), 'rota'], ['Fretes com km', x => ehFrete(x), 'km'], ['Abastecimentos com litros', x => x.cat === 'Combustível', 'litros'], ['Abastecimentos com km do painel', x => x.cat === 'Combustível', 'km do painel']];
  const itens = pares.map(([nome, f, campo]) => { const q = l.filter(f); return { nome, total: q.length, ok: q.filter(x => !faltas(x).includes(campo)).length }; });
  const t = itens.reduce((a, i) => a + i.total, 0);
  return { itens, pct: t ? itens.reduce((a, i) => a + i.ok, 0) / t * 100 : null, incompletos: l.filter(x => faltas(x).length).length };
}
