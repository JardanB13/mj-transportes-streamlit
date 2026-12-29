// Telas do celular: início, extrato e fretes a receber.
import { CARROS } from './config.js';
import { MESES, reais, reaisInt, esc, num, placaFmt, plural, hoje } from './formato.js';
import { doPeriodo, comparavel, resumo, seguinte, anterior, prefixo, faltas, maisNovo, pendente, acumulado, porMes } from './calculo.js';
import { lista } from './repositorio.js';
import { marca, icone } from './ilustracao.js';
import { mostrador, anel, faisca, linhas } from './graficos.js';
import { $, item, itemReceber, porDia, semDados } from './pecas.js';

const agora = () => ({ ano: +hoje().slice(0, 4), mes: +hoje().slice(5, 7) });
export const extrato = { p: agora(), limite: 60 };
const duplo = (a, b, c = ['var(--gan)', 'var(--gas)']) => `<div class="duplo">${[a, b].map(([t, v], i) => `<div><span style="--c:${c[i]}">${t}</span><b class="n">${reais(v)}</b></div>`).join('')}</div>`;

export function inicio() {
  const l = lista(), p = agora(), mes = doPeriodo(l, p), r = resumo(mes), a = resumo(comparavel(l, p).lista), nome = MESES[p.mes - 1].toLowerCase();
  const dif = a.lucro > 0 && r.lucro > 0 ? Math.round((r.lucro - a.lucro) / a.lucro * 100) : null, ult = [...l].sort(maisNovo).slice(0, 6), ac = acumulado(l, p);
  $('app-tela').innerHTML = `<div class="apt"><div class="marca">${marca}MJ Transportes</div><span class="mut">${MESES[p.mes - 1]} ${p.ano}</span></div>
  ${mostrador({ gasto: r.ganhos ? r.gastos / r.ganhos : r.gastos ? 1 : null, rotulo: r.lucro < 0 ? 'Prejuízo no mês' : 'Lucro no mês', valor: reais(Math.abs(r.lucro)), sub: dif == null ? r.ganhos ? `${num(r.margem)}% do que entrou` : 'Lance o primeiro frete' : `${Math.abs(dif)}% ${dif < 0 ? 'abaixo' : 'acima'} do mês passado até este dia` })}
  ${duplo(['Entrou', r.ganhos], ['Saiu', r.gastos])}
  <div class="acoes"><button type="button" class="bt e" data-acao="novo" data-tipo="entrada">${icone('entra')}Entrou</button><button type="button" class="bt s" data-acao="novo" data-tipo="saida">${icone('sai')}Saiu</button></div>
  ${mes.length ? `<section class="bl"><h2>Ritmo de ${nome}</h2><svg class="gr" id="aritmo" role="img" aria-label="Lucro acumulado dia a dia em ${nome}"></svg></section>` : ''}
  <section class="bl"><h2>Seus carros</h2>${CARROS.map(c => { const q = l.filter(x => x.placa === c.placa), s = resumo(doPeriodo(q, p)); return `<button type="button" class="lcar" data-acao="extrato-carro" data-placa="${esc(c.placa)}">${anel(s.margem, c.cor, 58, s.margem == null ? '—' : num(s.margem) + '%')}<span><b>${esc(c.motorista)}</b><small>${esc(placaFmt(c.placa))}, ${esc(c.empresa)}</small><small>${plural(s.fretes, 'frete', 'fretes')}</small></span><span class="d"><b class="n ${s.lucro < 0 ? 'neg' : ''}">${reaisInt(s.lucro)}</b>${faisca(porMes(q, p.ano).slice(0, p.mes).map(m => m.lucro), c.cor, p.mes)}</span></button>`; }).join('')}${r.fretes ? '<p class="mut" style="font-size:14px;margin-top:6px">O anel mostra quanto sobrou de cada R$\u00a0100 de frete.</p>' : ''}</section>
  <section class="bl"><header><h2>Últimos lançamentos</h2>${ult.length ? '<a class="elo" href="#extrato">Ver extrato</a>' : ''}</header>${ult.length ? ult.map(item).join('') : semDados()}</section>`;
  if (mes.length) linhas($('aritmo'), { series: [{ nome: 'Lucro até o dia', v: ac.lucro, cor: 'var(--gan)', area: true }], x: ac.lucro.map((_, i) => String(i + 1)), altura: 170, titulo: i => `Dia ${i + 1}` });
}

export function telaExtrato() {
  const p = extrato.p, placa = $('xcarro').value, tipo = $('xtipo').value, l = doPeriodo(lista(), p).filter(x => (!placa || x.placa === placa) && (!tipo || (tipo === '?' ? faltas(x).length : x.tipo === tipo))).sort(maisNovo), r = resumo(l);
  $('xcab').innerHTML = `<div class="passo"><button type="button" class="red" data-acao="extrato-mes" data-d="-1" aria-label="Mês anterior">${icone('esq')}</button><h1>${MESES[p.mes - 1]} ${p.ano}</h1><button type="button" class="red" data-acao="extrato-mes" data-d="1" aria-label="Próximo mês" ${prefixo(p) >= hoje().slice(0, 7) ? 'disabled' : ''}>${icone('dir')}</button></div><div style="height:10px"></div>${duplo(['Entrou', r.ganhos], ['Saiu', r.gastos])}`;
  $('app-tela').innerHTML = l.length ? porDia(l.slice(0, extrato.limite)) + (l.length > extrato.limite ? '<button type="button" class="elo" data-acao="extrato-mais">Mostrar mais</button>' : '') : lista().length ? `<div class="vazio"><h2>${tipo === '?' ? 'Nenhum incompleto neste mês' : 'Nada neste mês'}</h2><p class="mut">Troque o mês ou os filtros acima.</p></div>` : semDados();
}
export const mudarMes = d => { extrato.p = d < 0 ? anterior(extrato.p) : seguinte(extrato.p); extrato.limite = 60; };

export function receber() {
  const l = lista().filter(pendente).sort((a, b) => (a.vence || '9').localeCompare(b.vence || '9')), r = resumo(l);
  $('app-tela').innerHTML = `<div class="passo" style="justify-content:center;min-height:56px"><h1>Fretes a receber</h1></div>${mostrador({ gasto: r.aReceber ? r.vencido / r.aReceber : null, rotulo: 'Em aberto', valor: reais(r.aReceber), sub: plural(l.length, 'frete', 'fretes') })}${duplo(['No prazo', r.aReceber - r.vencido], ['Vencido', r.vencido])}
  <section class="bl" style="padding-top:20px">${l.length ? l.map(itemReceber).join('') : '<div class="vazio" style="padding-top:20px"><h2>Tudo recebido</h2><p class="mut">Quando um frete for pago depois, marque “Vou receber” ao lançar. Ele fica aqui até o dinheiro entrar.</p></div>'}</section>`;
}
