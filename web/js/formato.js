export const MESES = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
const nf = (min, max = min) => new Intl.NumberFormat('pt-BR', { minimumFractionDigits: min, maximumFractionDigits: max });
const n0 = nf(0), n1 = nf(1), n2 = nf(2);

// Dinheiro é sempre inteiro em centavos; só vira texto aqui.
export const reais = c => (c < 0 ? '−' : '') + 'R$\u00a0' + n2.format(Math.abs(c) / 100);
export const reaisInt = c => (c < 0 ? '−' : '') + 'R$\u00a0' + n0.format(Math.abs(c) / 100);
export const soInt = c => (Math.round(c / 100) < 0 ? '−' : '') + n0.format(Math.abs(c) / 100);
export const curto = c => { const v = Math.abs(c) / 100, s = c < 0 ? '−' : ''; return s + (v >= 1e6 ? n1.format(v / 1e6) + ' mi' : v >= 1000 ? nf(0, 1).format(v / 1000) + ' mil' : n0.format(v)); };
export const pct = v => v == null ? '—' : (v < 0 ? '−' : '') + n1.format(Math.abs(v)) + '%';
export const num = (v, casas = 0) => v == null ? '—' : nf(casas).format(v);
export const plural = (n, um, varios) => `${n0.format(n)} ${n === 1 ? um : varios}`;

export const placaFmt = p => /^[A-Z]{3}/.test(p) ? p.slice(0, 3) + '-' + p.slice(3) : p;
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

// Datas são texto AAAA-MM-DD no fuso do aparelho (toISOString usaria UTC).
export const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const hoje = () => iso(new Date());
export const paraData = s => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d); };
export const somaDias = (s, n) => { const d = paraData(s); d.setDate(d.getDate() + n); return iso(d); };
export const entreDias = (a, b) => Math.round((paraData(b) - paraData(a)) / 864e5);
export const dataBr = s => s ? s.split('-').reverse().join('/') : '';
export const diaMes = s => s.slice(8) + '/' + s.slice(5, 7);
export const diaExtenso = s => s === hoje() ? 'Hoje' : s === somaDias(hoje(), -1) ? 'Ontem'
  : paraData(s).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, c => c.toUpperCase());
