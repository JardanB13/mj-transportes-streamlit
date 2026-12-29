// A frota vem dos Secrets (FROTA) depois da entrada com PIN; não fica no código.
// Os lançamentos antigos guardam o motorista e a empresa da época.
const CORES = ['#c98a00', '#3b7de0', '#a8326e', '#2c8f8f', '#7a6a2e', '#6b6f8f'];
export const CARROS = [];
export const empresas = () => [...new Set(CARROS.map(c => c.empresa))].sort();
export function definirFrota(l) { CARROS.splice(0, CARROS.length, ...l.map((c, i) => ({ ...c, cor: CORES[i % CORES.length] }))); }
export const CATEGORIAS = [
  { nome: 'Combustível', icone: 'bomba' },
  { nome: 'Manutenção', icone: 'chave' },
  { nome: 'Salário', icone: 'cracha' },
  { nome: 'Alimentação', icone: 'prato' },
  { nome: 'Pousada', icone: 'cama' },
];
export const carro = placa => CARROS.find(c => c.placa === placa) || { placa, motorista: '', empresa: '', cor: '#aab5b0' };

// Limites usados nos avisos do painel.
export const LIMITES = { manutencaoAcima: 1.4, consumoAbaixo: 0.9, diasSemLancar: 7, diasParaVencer: 7 };
