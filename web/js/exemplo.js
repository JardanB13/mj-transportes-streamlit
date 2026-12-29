// Dados fictícios para demonstração. Ficam só na memória e nunca vão para o banco.
import { CARROS } from './config.js';
import { iso, hoje, somaDias } from './formato.js';

const TRECHOS = [['Fortaleza','Recife',800],['Fortaleza','Natal',530],['Fortaleza','Mossoró',245],['Fortaleza','Juazeiro do Norte',495],['Recife','Natal',290],['Recife','Petrolina',715],['Natal','Mossoró',280],['Fortaleza','Sobral',235]];

export function gerarExemplo() {
  let s = 11; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  const agora = new Date(), ate = hoje(), o = []; let n = 0;
  CARROS.forEach((c, i) => {
    let odo = 182000 + i * 41000; const media = [2.55, 2.4, 2.7][i % 3];
    for (let k = 23; k >= 0; k--) {
      const mes = new Date(agora.getFullYear(), agora.getMonth() - k, 1);
      const add = (dia, x) => { const data = iso(new Date(mes.getFullYear(), mes.getMonth(), dia)); if (data <= ate) o.push({ id: 'ex' + n, criado: `${data}T${String(10 + n++ % 9)}:00:00`, placa: c.placa, motorista: c.motorista, empresa: c.empresa, data, obs: '', ...x }); return data <= ate; };
      const q = 8 + Math.floor(r() * 4) - (i === 1 ? 1 : 0);
      for (let j = 0; j < q; j++) {
        const [a, b, km] = TRECHOS[Math.floor(r() * TRECHOS.length)], ida = r() > .4, dia = 2 + Math.floor(j * 26 / q);
        const data = iso(new Date(mes.getFullYear(), mes.getMonth(), dia)), alvo = i === 1 && k === 0 && j === 1, prazo = alvo || r() > .5 ? 15 : 0, vence = somaDias(data, prazo);
        const aberto = prazo > 0 && (vence >= ate || alvo);
        add(dia, { tipo: 'entrada', cat: 'Frete', valor: Math.round(km * (5.1 + r() * 1.5) + 420) * 100, origem: ida ? a : b, destino: ida ? b : a, km, recebido: !aberto, ...(aberto ? { vence } : {}) });
        const rodou = Math.round(km * 1.12), litros = Math.round(rodou / (media * (.95 + r() * .1) * (i === 2 && k === 0 ? .84 : 1))); odo += rodou;
        add(dia, { tipo: 'saida', cat: 'Combustível', valor: Math.round(litros * (595 + r() * 30)), litros, odometro: odo });
        if (j % 2) add(dia, { tipo: 'saida', cat: 'Alimentação', valor: Math.round(55 + r() * 80) * 100 });
        if (km > 450) add(dia, { tipo: 'saida', cat: 'Pousada', valor: Math.round(90 + r() * 60) * 100 });
      }
      add(5, { tipo: 'saida', cat: 'Salário', valor: 320000 });
      if (k ? r() > .3 : i === 0) add(17, { tipo: 'saida', cat: 'Manutenção', valor: Math.round((i === 0 && !k ? 3400 : 350) + r() * 1500) * 100, obs: ['Troca de óleo e filtros', 'Pastilhas de freio', 'Dois pneus', 'Suspensão'][Math.floor(r() * 4)] });
    }
  });
  return o;
}
