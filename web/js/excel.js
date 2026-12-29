// Exporta o ano escolhido, respeitando empresa e carro. A biblioteca só carrega quando alguém pede.
import { CARROS, CATEGORIAS } from './config.js';
import { MESES, placaFmt, dataBr } from './formato.js';
import { resumo, porMes, maisNovo, consumo, pendente } from './calculo.js';
import { emExemplo } from './repositorio.js';

const carregar = () => window.XLSX ? Promise.resolve() : new Promise((ok, falha) => { const s = document.createElement('script'); s.src = 'vendor/xlsx.full.min.js'; s.onload = ok; s.onerror = falha; document.head.append(s); });

export async function exportar(escopo, ano) {
  await carregar(); const X = window.XLSX, livro = X.utils.book_new(), l = escopo.filter(x => x.data.startsWith(String(ano))).sort((a, b) => -maisNovo(a, b)), v = c => c / 100, ou = (a, f = y => y) => a == null ? '' : f(a);
  const folha = (nome, linhas, larg, dinheiro) => { const s = X.utils.aoa_to_sheet(linhas); s['!cols'] = larg.map(wch => ({ wch })); for (const k in s) if (dinheiro.includes(k.replace(/\d/g, '')) && s[k].t === 'n') s[k].z = '#,##0.00'; X.utils.book_append_sheet(livro, s, nome); };
  const meses = porMes(l, ano), total = resumo(l), lin = (nome, f) => [nome, ...meses.map(f), f(total)];
  folha('Resultado', [['', ...MESES, 'Total'], lin('Fretes', r => v(r.ganhos)), ...CATEGORIAS.map(c => lin(c.nome, r => -v(r.cats[c.nome]))), lin('Total de gastos', r => -v(r.gastos)), lin('Lucro', r => v(r.lucro))], [18, ...Array(13).fill(13)], 'BCDEFGHIJKLMN'.split(''));
  folha('Por carro', [['Placa', 'Motorista', 'Empresa', 'Fretes', 'Km', 'Ganhos', 'Gastos', 'Lucro', 'Km por litro'], ...CARROS.filter(c => l.some(x => x.placa === c.placa)).map(c => { const q = l.filter(x => x.placa === c.placa), r = resumo(q); return [placaFmt(c.placa), c.motorista, c.empresa, r.fretes, r.km, v(r.ganhos), v(r.gastos), v(r.lucro), ou(consumo(q), k => +k.toFixed(2))]; })], [12, 12, 11, 9, 10, 14, 14, 14, 13], ['F', 'G', 'H']);
  folha('Lançamentos', [['Data', 'Tipo', 'Categoria', 'Placa', 'Motorista', 'Empresa', 'Origem', 'Destino', 'Km', 'Litros', 'Km do painel', 'Situação', 'Vencimento', 'Observação', 'Valor (R$)'], ...l.map(x => { const e = x.tipo === 'entrada'; return [dataBr(x.data), e ? 'Entrada' : 'Saída', x.cat, placaFmt(x.placa), x.motorista, x.empresa, x.origem || '', x.destino || '', x.km || '', x.litros || '', x.odometro || '', e ? pendente(x) ? 'A receber' : 'Recebido' : '', dataBr(x.vence), x.obs || '', (e ? 1 : -1) * v(x.valor)]; })], [12, 10, 14, 11, 12, 11, 20, 20, 9, 9, 13, 12, 12, 28, 14], ['O']);
  X.writeFile(livro, `MJ Transportes ${ano}${emExemplo() ? ' exemplo' : ''}.xlsx`);
}
