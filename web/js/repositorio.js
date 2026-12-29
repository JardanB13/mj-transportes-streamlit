// Único lugar que conversa com o servidor (Streamlit), que por sua vez grava no banco.
import { gerarExemplo } from './exemplo.js';
import { CARROS, definirFrota } from './config.js';

const ouvintes = new Set(), chegadas = new Set(), daqui = new Set();   // daqui: ids gravados nesta tela
let reais = [], exemplo = null, vistos = null, fila = Promise.resolve(), espera = null, n = 0;
const sessao = Math.random().toString(36).slice(2, 8);
export const estado = { situacao: 'carregando', aviso: '', modo: '', liberado: false, linkPainel: '', linkApp: '' };

export const lista = () => exemplo || reais;
export const emExemplo = () => !!exemplo;
export const ouvir = f => ouvintes.add(f);
export const aoChegar = f => chegadas.add(f);     // lançamento novo vindo de outro aparelho
const avisar = () => ouvintes.forEach(f => f());
export function usarExemplo(sim) { exemplo = sim ? gerarExemplo() : null; avisar(); }
export const novoId = () => 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

/* ---- protocolo de componente do Streamlit ---- */
const enviar = (type, x = {}) => window.parent.postMessage({ isStreamlitMessage: true, type, ...x }, '*');
// Um pedido por vez: o próximo só sai quando o servidor responde.
function pedir(acao, corpo = {}) {
  const vez = fila.catch(() => {}).then(() => new Promise((ok, falha) => {
    const pedido = `${sessao}-${++n}`, fim = f => v => { clearTimeout(t); espera = null; f(v); }, t = setTimeout(fim(() => falha({ code: 'tempo' })), 20000);
    espera = { pedido, ok: fim(ok), falha: fim(falha) };
    enviar('streamlit:setComponentValue', { dataType: 'json', value: { pedido, acao, ...corpo } });
  }));
  fila = vez; return vez;
}
function receber(a) {
  Object.assign(estado, { modo: a.modo, liberado: a.liberado, linkPainel: a.link_painel, linkApp: a.link_app });
  if (a.frota && !CARROS.length) definirFrota(a.frota);
  let novos = [];
  if (a.dados) {
    reais = a.dados; novos = vistos ? reais.filter(x => !vistos.has(x.id) && !daqui.has(x.id)) : [];
    vistos = new Set([...(vistos || []), ...reais.map(x => x.id)]); estado.situacao = 'pronto'; estado.aviso = '';
  } else if (a.falha) { estado.situacao = 'erro'; estado.aviso = `Sem conexão com o banco de dados: ${a.falha}. Vou continuar tentando.`; }
  else if (!a.liberado) { reais = []; vistos = null; }
  if (espera && a.resposta?.pedido === espera.pedido) a.resposta.erro ? espera.falha({ code: a.resposta.erro }) : espera.ok(a.resposta);
  avisar(); if (novos.length && !exemplo) chegadas.forEach(f => f(novos));
}
export function conectar() {
  addEventListener('message', e => { if (e.source === window.parent && e.data?.type === 'streamlit:render') receber(e.data.args); });
  enviar('streamlit:componentReady', { apiVersion: 1 }); enviar('streamlit:setFrameHeight', { height: 800 });
}

/* ---- entrada ---- */
const guarda = { ler() { try { return localStorage.getItem('mj-passe-' + estado.modo) || ''; } catch { return ''; } }, por(v) { try { v ? localStorage.setItem('mj-passe-' + estado.modo, v) : localStorage.removeItem('mj-passe-' + estado.modo); } catch { /* sem armazenamento: pede o PIN de novo */ } } };
export async function entrar(pin) { guarda.por((await pedir('entrar', { pin })).passe); }
export async function retomar() { const passe = guarda.ler(); if (!passe) return false; try { await pedir('entrar', { passe }); return true; } catch (e) { if (e.code === 'vencido') guarda.por(''); return false; } }

/* ---- lançamentos ---- */
export async function salvar(id, dados) {
  if (exemplo) { exemplo = exemplo.filter(x => x.id !== id).concat({ ...dados, id }); return avisar(); }
  daqui.add(id); await pedir('salvar', { id, dados });
}
export async function excluir(id) {
  if (exemplo) { exemplo = exemplo.filter(x => x.id !== id); return avisar(); }
  await pedir('excluir', { id });
}
export const mensagemErro = e => ({
  tempo: 'Sem resposta do servidor. Confira o sinal e tente de novo; não vai duplicar.',
  banco: 'Não foi salvo: o banco de dados não respondeu. Tente de novo em instantes.',
  invalido: 'Não foi salvo: confira os campos e tente de novo.',
  'sem-permissao': 'Não foi salvo: entre de novo com a senha.',
}[e?.code] || 'Não foi salvo. Confira a internet e tente de novo; o que você digitou continua aqui.');
