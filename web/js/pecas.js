// Pedaços de tela usados no app e no painel.
import { CATEGORIAS } from './config.js';
import { esc, reais, placaFmt, hoje, diaMes, diaExtenso } from './formato.js';
import { rota, pendente } from './calculo.js';
import { icone } from './ilustracao.js';
import { estado } from './repositorio.js';

export const $ = id => document.getElementById(id);
export const iconeDe = x => x.tipo === 'entrada' ? 'frete' : CATEGORIAS.find(c => c.nome === x.cat)?.icone || 'lista';
export const titulo = x => x.tipo === 'entrada' ? rota(x) || 'Frete sem rota' : x.cat;
export const situacao = x => !pendente(x) ? { txt: 'Recebido', cls: 'pos' } : x.vence && x.vence < hoje() ? { txt: `Venceu ${diaMes(x.vence)}`, cls: 'neg' } : { txt: x.vence ? `Vence ${diaMes(x.vence)}` : 'A receber', cls: 'av' };

// leitura = true no painel: mostra o mesmo conteúdo, sem abrir edição.
export function item(x, leitura = false) {
  const e = x.tipo === 'entrada', s = e && pendente(x) ? situacao(x) : null;
  return `${leitura ? '<div class="item">' : `<button type="button" class="item" data-acao="editar" data-id="${esc(x.id)}">`}<span class="ic ${e ? 'e' : ''}">${icone(iconeDe(x))}</span><span><span class="t">${esc(titulo(x))}</span><small>${esc(placaFmt(x.placa))}, ${esc(x.motorista)}${x.obs ? '. ' + esc(x.obs) : ''}</small></span><span class="v n ${e ? 'pos' : ''}">${e ? '+' : '−'} ${reais(x.valor)}${s ? `<small class="${s.cls}">${s.txt}</small>` : ''}</span>${leitura ? '</div>' : '</button>'}`;
}
export const itemReceber = (x, leitura = false) => { const s = situacao(x); return `<div class="item" style="grid-template-columns:minmax(0,1fr) auto auto"><${leitura ? 'span' : `button type="button" style="text-align:left" data-acao="editar" data-id="${esc(x.id)}"`}><span class="t">${esc(titulo(x))}</span><small>${esc(placaFmt(x.placa))}, ${esc(x.motorista)}</small><small class="${s.cls}">${s.txt}</small></${leitura ? 'span' : 'button'}><span class="v n">${reais(x.valor)}</span>${leitura ? '' : `<button type="button" class="bt e" style="min-height:44px;padding:0 15px;font-size:14px" data-acao="recebi" data-id="${esc(x.id)}">Recebi</button>`}</div>`; };
export function porDia(l, leitura = false) { let d = '', o = ''; for (const x of l) { if (x.data !== d) { d = x.data; o += `<div class="dia">${esc(diaExtenso(d))}</div>`; } o += item(x, leitura); } return o; }

export const semDados = (leitura = false) => estado.situacao === 'carregando' ? '<div class="vazio"><h2>Carregando os lançamentos…</h2></div>'
  : `<div class="vazio"><h2>Nenhum lançamento ainda</h2><p class="mut">${leitura ? 'Os fretes e gastos são lançados no app do celular e aparecem aqui sozinhos.' : 'Registre o primeiro frete ou gasto. O painel é montado sozinho a partir daí.'}</p><div class="bts">${leitura ? '' : '<button type="button" class="bt cheio" data-acao="novo" data-tipo="entrada">Lançar um frete</button>'}<button type="button" class="bt suave" data-acao="exemplo">Ver com dados de exemplo</button></div></div>`;

let relogio;
export function toast(texto, desfazer) {
  clearTimeout(relogio); const t = $('toast'); t.textContent = texto;
  if (desfazer) { const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Desfazer'; b.onclick = () => { t.hidden = true; desfazer(); }; t.append(b); }
  t.hidden = false; relogio = setTimeout(() => t.hidden = true, 8000);
}
