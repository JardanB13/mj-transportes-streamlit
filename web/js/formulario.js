// Lançar e editar. O mesmo formulário serve ao app e ao painel.
import { CARROS, CATEGORIAS, carro } from './config.js';
import { esc, reais, placaFmt, hoje, dataBr } from './formato.js';
import { rotas } from './calculo.js';
import { lista, salvar, excluir, novoId, mensagemErro } from './repositorio.js';
import { caminhao, arcoRota, icone } from './ilustracao.js';
import { $, toast } from './pecas.js';

let idNovo = null, dataMexida = false;
const marcado = n => document.querySelector(`#f input[name=${n}]:checked`)?.value || '';
const poe = (id, v) => { const e = $(id); if (e.type === 'radio') e.checked = v; else e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); };
const digitos = (id, max = 11) => +$(id).value.replace(/\D/g, '').slice(0, max) || 0;
const moeda = c => c ? (c / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : '';
const milhar = v => v ? v.toLocaleString('pt-BR') : '';
const original = () => lista().find(x => x.id === $('editid').value);

export function montar() {
  $('gcat').innerHTML = CATEGORIAS.map((c, i) => `<input class="so" type="radio" name="cat" id="g${i}" value="${c.nome}"><label for="g${i}"><span>${icone(c.icone)}</span>${c.nome}</label>`).join('');
  $('gcar').innerHTML = CARROS.map((c, i) => `<input class="so" type="radio" name="carro" id="v${i}" value="${esc(c.placa)}"><label for="v${i}" style="--c:${c.cor}">${caminhao(c)}<b>${esc(c.motorista)}</b><small>${esc(placaFmt(c.placa))}</small></label>`).join('');
  $('valor').addEventListener('input', e => { const v = e.target.value = moeda(digitos('valor')), n = v.length || 4; e.target.style.fontSize = n > 10 ? '38px' : ''; e.target.style.width = n * .6 + .25 + 'em'; $('erro').hidden = true; });
  for (const id of ['km', 'odometro']) $(id).addEventListener('input', () => $(id).value = milhar(digitos(id, 7)));
  $('litros').addEventListener('input', e => e.target.value = e.target.value.replace(/[^\d,]/g, ''));
  $('data').addEventListener('input', () => dataMexida = true);
  $('aberto').addEventListener('change', e => { if (e.target.value && !$('lancar').open) $('lancar').showModal(); });
  $('f').addEventListener('change', ajustar);
  $('f').addEventListener('submit', enviar);
  $('lancar').addEventListener('close', () => { if ($('editid').value || !$('feito').hidden) limpar(); poe('aberto', ''); });
  document.addEventListener('visibilitychange', () => document.hidden || dataDeHoje());
  dataDeHoje(); ajustar();
}
function dataDeHoje() { $('data').max = hoje(); if (!dataMexida && !$('editid').value) $('data').value = hoje(); }

function ajustar() {
  const sai = marcado('tipo') === 'saida', ed = !!$('editid').value, diesel = sai && marcado('cat') === 'Combustível', placa = marcado('carro');
  $('lancar').className = sai ? 'saida' : 'entrada';
  $('bx-cat').hidden = !sai; $('bx-rota').hidden = $('bx-rec').hidden = sai; $('bx-diesel').hidden = !diesel; $('bx-vence').hidden = marcado('rec') !== 'nao';
  $('lvalor').textContent = sai ? 'Quanto saiu' : 'Valor do frete'; $('lcarro').textContent = sai ? 'Gasto de qual carro?' : 'Qual carro fez essa rota?';
  $('ftit').textContent = ed ? 'Editar lançamento' : 'Novo lançamento'; $('gravar').textContent = ed ? 'Salvar alteração' : sai ? 'Salvar gasto' : 'Salvar frete'; $('apagar').hidden = !ed;
  const r = sai || ed ? [] : rotas(lista().filter(x => !placa || x.placa === placa)).slice(0, 3);
  $('freq').hidden = !r.length; $('freq').innerHTML = r.map(x => `<button type="button" data-acao="usar-rota" data-o="${esc(x.origem)}" data-d="${esc(x.destino)}" data-km="${esc(x.ultimoKm || '')}">${esc(x.nome)}</button>`).join('');
  $('cidades').innerHTML = [...new Set(lista().flatMap(x => [x.origem, x.destino]).filter(Boolean))].sort().map(c => `<option value="${esc(c)}">`).join('');
}
export function usarRota(d) { poe('origem', d.o); poe('destino', d.d); poe('km', milhar(+d.km || 0)); }

function limpar() {
  for (const id of ['editid', 'valor', 'origem', 'destino', 'km', 'litros', 'odometro', 'obs', 'vence']) poe(id, '');
  $('f').querySelectorAll('input[name=cat],input[name=carro]').forEach(e => e.checked = false); poe('r0', true);
  idNovo = null; dataMexida = false; $('erro').hidden = true; $('feito').hidden = true; $('f').hidden = false; dataDeHoje(); ajustar();
}
const abrir = () => { poe('aberto', '1'); $('rola').scrollTop = 0; };
export function novo(tipo = 'entrada') { if (!$('feito').hidden || $('editid').value) limpar(); poe(tipo === 'saida' ? 't1' : 't0', true); abrir(); $('valor').focus(); }
export function editar(id) {
  const x = lista().find(y => y.id === id); if (!x) return;
  limpar(); poe('editid', id); poe(x.tipo === 'saida' ? 't1' : 't0', true); poe('valor', moeda(x.valor));
  const c = CARROS.findIndex(k => k.placa === x.placa), g = CATEGORIAS.findIndex(k => k.nome === x.cat); if (c >= 0) poe('v' + c, true); if (g >= 0) poe('g' + g, true);
  for (const k of ['origem', 'destino', 'obs', 'vence']) poe(k, x[k] || ''); poe('km', milhar(x.km)); poe('odometro', milhar(x.odometro)); poe('litros', x.litros ? String(x.litros).replace('.', ',') : '');
  poe(x.recebido === false ? 'r1' : 'r0', true); poe('data', x.data); abrir();
}
export const fechar = () => $('lancar').close();

function ler() {
  const tipo = marcado('tipo'), placa = marcado('carro'), valor = digitos('valor'), entrada = tipo === 'entrada', cat = entrada ? 'Frete' : marcado('cat'), data = dataMexida ? $('data').value : hoje(), litros = parseFloat($('litros').value.replace(',', '.')) || 0, rec = marcado('rec') !== 'nao';
  const falta = (m, id) => { throw { campo: id, texto: m }; };
  if (!valor) falta('Digite o valor.', 'valor');
  if (!cat) falta('Escolha o tipo de gasto.', 'g0');
  if (!placa) falta(entrada ? 'Escolha qual carro fez essa rota.' : 'Escolha o carro desse gasto.', 'v0');
  if (!data || data > hoje()) falta(data ? 'A data não pode ser depois de hoje.' : 'Escolha a data.', 'data');
  if (entrada && !rec && !$('vence').value) falta('Informe quando vai receber.', 'vence');
  if (entrada && !rec && $('vence').value < data) falta('O recebimento não pode ser antes do frete.', 'vence');
  const c = carro(placa), a = original(), mesmo = a && a.placa === placa;
  const x = { tipo, cat, placa, motorista: mesmo ? a.motorista : c.motorista, empresa: mesmo ? a.empresa : c.empresa, valor, data, obs: $('obs').value.trim(), criado: a?.criado || new Date().toISOString() };
  if (a) x.alterado = new Date().toISOString();
  if (entrada) { Object.assign(x, { origem: $('origem').value.trim(), destino: $('destino').value.trim(), recebido: rec }); if (digitos('km', 7)) x.km = digitos('km', 7); if (!rec) x.vence = $('vence').value; else if (a?.recebidoEm) x.recebidoEm = a.recebidoEm; }
  else if (cat === 'Combustível') { if (litros) x.litros = litros; if (digitos('odometro', 7)) x.odometro = digitos('odometro', 7); }
  return x;
}
async function enviar(ev) {
  ev.preventDefault(); const erro = m => { $('erro').textContent = m; $('erro').hidden = false; }; let x;
  try { x = ler(); } catch (e) { if (!e.campo) throw e; erro(e.texto); $(e.campo).focus(); return; }
  const ed = $('editid').value, id = ed || (idNovo ||= novoId()), b = $('gravar'); b.disabled = true; b.textContent = 'Salvando…';
  try { await salvar(id, x); if (ed) { fechar(); toast('Alteração salva.'); } else confirmar(x); }
  catch (e) { erro(mensagemErro(e)); } finally { b.disabled = false; ajustar(); }
}
function confirmar(x) {
  limpar(); $('f').hidden = true; const c = { ...carro(x.placa), empresa: x.empresa }, e = x.tipo === 'entrada';
  const local = e && x.origem && x.destino;
  $('feito').innerHTML = `<span class="ok">${icone('certo')}</span><div role="status"><span class="mut">${e ? 'Frete salvo' : esc(x.cat) + ', gasto salvo'}</span><span class="q n">${reais(x.valor)}</span></div>${local ? arcoRota(c, x.origem, x.destino) : caminhao(c)}<p><b>${esc(x.motorista)}</b>, ${esc(placaFmt(x.placa))}, ${esc(x.empresa)}<br><span class="mut">${dataBr(x.data)}${x.km ? `, ${x.km.toLocaleString('pt-BR')} km` : ''}${e && !x.recebido ? `, a receber em ${dataBr(x.vence)}` : ''}</span></p><div class="bts"><button type="button" class="bt cheio" data-acao="novo" data-tipo="${x.tipo}">Lançar outro</button><button type="button" class="bt suave" data-acao="fechar">Concluir</button></div>`;
  $('feito').hidden = false; $('feito').querySelector('.bt').focus({ preventScroll: true });
}
const semId = ({ id, ...x }) => x;
export async function apagar() {
  const x = original(); if (!x) return fechar();
  try { await excluir(x.id); fechar(); toast('Lançamento excluído.', () => salvar(x.id, semId(x)).catch(e => toast(mensagemErro(e)))); } catch (e) { $('erro').textContent = mensagemErro(e).replace('salvo', 'excluído'); $('erro').hidden = false; }
}
export async function recebi(id) {
  const x = lista().find(y => y.id === id); if (!x) return; const { vence, ...r } = semId(x);
  try { await salvar(id, { ...r, venceEra: vence || '', recebido: true, recebidoEm: hoje() }); toast('Frete recebido.', () => salvar(id, semId(x)).catch(e => toast(mensagemErro(e)))); } catch (e) { toast(mensagemErro(e)); }
}
