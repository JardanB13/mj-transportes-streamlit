// Liga as partes: navegação pelo endereço (#painel, #extrato...), cliques e atualização da tela.
import * as dados from './repositorio.js';
import * as app from './app.js';
import * as painel from './painel.js';
import * as form from './formulario.js';
import { exportar } from './excel.js';
import { ligarDica } from './graficos.js';
import { marca } from './ilustracao.js';
import { CARROS, CATEGORIAS, empresas } from './config.js';
import { esc, placaFmt, reais, hoje, iso, diaMes } from './formato.js';
import { $, toast } from './pecas.js';

const NO_APP = { app: app.inicio, extrato: app.telaExtrato, receber: app.receber };
const NO_PAINEL = ['painel', 'frota', 'fretes', 'resultado', 'lancamentos'];
let tela = '';
const telasDoModo = () => dados.estado.modo === 'painel' ? NO_PAINEL : Object.keys(NO_APP);

let montado = false;
// Monta uma vez as partes que dependem da frota, que só chega depois da entrada.
function montarFrota() {
  if (montado || !CARROS.length) return; montado = true;
  $('xcarro').insertAdjacentHTML('beforeend', CARROS.map(c => `<option value="${c.placa}">${c.motorista}, ${placaFmt(c.placa)}</option>`).join(''));
  $('emps').innerHTML = ['', ...empresas()].map((e, i) => `<input class="so" type="radio" name="emp" id="e${i}" value="${esc(e)}"${i ? '' : ' checked'}><label for="e${i}">${esc(e || 'Todas')}</label>`).join('');
  $('emps').addEventListener('change', () => { painel.opcoesCarro(); pintar(); });
  painel.opcoesCarro(); form.montar();
}
function pintar() {
  const e = dados.estado, dentro = e.liberado || dados.emExemplo(); $('porta').hidden = dentro;
  if (!dentro) { $('app').hidden = $('painel').hidden = true; return; }
  montarFrota();
  if (!telasDoModo().includes(tela)) tela = telasDoModo()[0];
  $('lpainel').href = e.linkPainel || '#'; $('lpainel').hidden = !e.linkPainel; $('lapp').href = e.linkApp || '#'; $('lapp').hidden = !e.linkApp;
  const p = NO_PAINEL.includes(tela), aviso = dados.emExemplo() ? '' : dados.estado.aviso;
  $('painel').hidden = !p; $('app').hidden = p; $('xtopo').hidden = tela !== 'extrato';
  $('fx-exemplo').hidden = !dados.emExemplo(); $('fx-aviso').hidden = !aviso; $('fx-aviso').textContent = aviso;
  document.querySelectorAll('.abas a,.rodape a').forEach(a => a.id !== 'lpainel' && a.hash === '#' + tela ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  const v = $('vivo'), s = dados.estado.situacao, ult = dados.lista().reduce((a, x) => String(x.criado) > a ? String(x.criado) : a, ''), q = ult && new Date(ult);
  v.className = 'vivo ' + (dados.emExemplo() ? 'ex' : s === 'pronto' ? 'on' : '');
  v.textContent = dados.emExemplo() ? 'Exemplo, desligado do app' : s === 'pronto' ? 'Ligado ao app' + (q && !isNaN(q) ? `, último lançamento ${iso(q) === hoje() ? 'às ' + q.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : 'em ' + diaMes(iso(q))}` : '') : s === 'carregando' ? 'Conectando ao app…' : 'Sem conexão com o app';
  p ? painel.desenhar(tela) : NO_APP[tela]();
}
function navegar() {
  tela = location.hash.slice(1);
  painel.filtro.limite = 40; $('dica').hidden = true; pintar();
  document.querySelector('.abas a[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
}
const ir = h => { if (location.hash === '#' + h) navegar(); else location.hash = h; };

// O painel é só leitura: mesmo que um botão escape, estas ações só valem no app.
const GRAVAM = ['novo', 'editar', 'apagar', 'recebi'];
const acoes = {
  novo: d => form.novo(d.tipo), editar: d => form.editar(d.id), fechar: form.fechar, apagar: form.apagar, recebi: d => form.recebi(d.id), 'usar-rota': form.usarRota,
  exemplo: () => dados.usarExemplo(true), 'sair-exemplo': () => dados.usarExemplo(false),
  'extrato-carro': d => { $('xcarro').value = d.placa; ir('extrato'); }, 'extrato-mes': d => { app.mudarMes(+d.d); pintar(); }, 'extrato-mais': () => { app.extrato.limite += 60; pintar(); },
  periodo: d => { painel.periodo(+d.d); pintar(); }, mes: d => { painel.escolherMes(+d.mes); pintar(); }, mais: () => { painel.filtro.limite += 40; pintar(); },
  incompletos: () => { $('qcat').value = $('qcat').value === '?' ? '' : '?'; painel.filtro.limite = 40; pintar(); },
  'ver-carro': d => { $('fcarro').value = d.placa; ir('frota'); },
  excel: async (_, b) => {
    if (!dados.lista().length) return toast('Ainda não há lançamentos para exportar.');
    b.disabled = true; try { await exportar(painel.escopo(), painel.filtro.ano); } catch (e) { if (e?.code !== 'declined') toast('Não consegui gerar o arquivo. Tente de novo.'); } finally { b.disabled = false; }
  },
};
document.addEventListener('click', e => { const b = e.target.closest?.('[data-acao]'); if (b && !(GRAVAM.includes(b.dataset.acao) && NO_PAINEL.includes(tela))) acoes[b.dataset.acao]?.(b.dataset, b); });

$('marca').innerHTML = marca + 'MJ Transportes';
$('qcat').insertAdjacentHTML('beforeend', ['Frete', ...CATEGORIAS.map(c => c.nome)].map(c => `<option>${c}</option>`).join('') + '<option value="?">Só incompletos</option>');
ligarDica($('dica'));
$('fcarro').addEventListener('change', pintar); $('pmodo').addEventListener('change', e => { painel.modo(e.target.value === 'ano'); pintar(); });
for (const i of ['xcarro', 'xtipo', 'qcat']) $(i).addEventListener('change', pintar);
$('q').addEventListener('input', () => tela === 'lancamentos' && pintar());
let largura = innerWidth; addEventListener('resize', () => { if (largura !== innerWidth) { largura = innerWidth; pintar(); } });
addEventListener('hashchange', () => { navegar(); scrollTo(0, 0); });
dados.aoChegar(l => toast(l.length > 1 ? `${l.length} lançamentos novos chegaram` : `Chegou: ${l[0].tipo === 'entrada' ? 'frete' : l[0].cat.toLowerCase()} de ${reais(l[0].valor)}, ${l[0].motorista}`));
dados.ouvir(pintar);

/* entrada: tenta o passe guardado no aparelho; se não houver, pede o PIN */
$('pmarca').innerHTML = marca + 'MJ Transportes';
const pedirPin = () => { $('ptit').textContent = dados.estado.modo === 'painel' ? 'Entrar no painel' : 'Entrar no app'; $('pcampo').hidden = false; };
// Também roda quando o servidor reinicia e esquece esta sessão.
let conferir = true; dados.ouvir(async () => {
  if (!dados.estado.modo) return; if (dados.estado.liberado) { conferir = true; return; }
  if (conferir) { conferir = false; if (!await dados.retomar()) pedirPin(); }
});
$('pver').addEventListener('click', () => { const v = $('pin').type === 'password'; $('pin').type = v ? 'text' : 'password'; $('pver').textContent = v ? 'Ocultar' : 'Mostrar'; $('pver').setAttribute('aria-pressed', v); $('pin').focus(); });
$('fpin').addEventListener('submit', async e => {
  e.preventDefault(); const b = $('pentrar'); if (!$('pin').value) return $('pin').focus(); b.disabled = true; $('perro').hidden = true;
  try { await dados.entrar($('pin').value); $('pin').value = ''; }
  catch (x) { $('perro').textContent = x.code === 'tempo' ? 'Sem resposta do servidor. Tente de novo.' : x.code; $('perro').hidden = false; $('pin').select(); }
  finally { b.disabled = false; }
});
navegar(); dados.conectar();
