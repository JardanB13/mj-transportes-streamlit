import test from 'node:test';import a from 'node:assert/strict';
import * as C from '../web/js/calculo.js';
import {definirFrota} from '../web/js/config.js';
definirFrota([['ABC1D23','Ana','Norte'],['DEF4G56','Beto','Norte'],['GHI7J89','Caio','Sul']].map(([placa,motorista,empresa])=>({placa,motorista,empresa})));
const f=(data,valor,x={})=>({id:data+valor,tipo:'entrada',cat:'Frete',placa:'ABC1D23',empresa:'Norte',data,valor,criado:data,...x});
const g=(data,valor,cat,x={})=>({id:data+valor,tipo:'saida',cat,placa:'ABC1D23',empresa:'Norte',data,valor,criado:data,...x});
test('resumo',()=>{const r=C.resumo([f('2026-12-01',100000,{km:100}),f('2026-12-02',50000,{recebido:false,vence:'2026-12-10'}),g('2026-12-03',30000,'Pousada')],'2026-12-29');
 a.equal(r.lucro,120000);a.equal(r.margem,80);a.equal(r.aReceber,50000);a.equal(r.vencido,50000);a.equal(r.ganhoKm,1000);a.equal(r.custoKm,null)});
test('resumo vazio',()=>{const r=C.resumo([]);a.equal(r.margem,null);a.equal(r.ticket,null)});
test('consumo ignora corrente quebrada',()=>{const l=[g('2026-01-01',1,'Combustível',{odometro:1000,litros:50}),g('2026-01-02',1,'Combustível',{odometro:1250,litros:100}),g('2026-01-03',1,'Combustível'),g('2026-01-04',1,'Combustível',{odometro:2000,litros:10}),g('2026-01-05',1,'Combustível',{odometro:2300,litros:100})];a.equal(C.consumo(l),2.75)});
test('virada de ano',()=>{a.deepEqual(C.anterior({ano:2026,mes:1}),{ano:2025,mes:12});a.deepEqual(C.seguinte({ano:2026,mes:12}),{ano:2027,mes:1})});
test('comparavel corta no mesmo dia',()=>{const l=[f('2026-11-10',1),f('2026-11-20',2)];a.equal(C.comparavel(l,{ano:2026,mes:12},'2026-12-15').lista.length,1);a.equal(C.comparavel(l,{ano:2026,mes:12},'2027-01-15').lista.length,2)});
test('avisos',()=>{const v=C.avisos([f('2026-12-01',100,{recebido:false,vence:'2026-12-05'}),g('2026-12-02',500,'Pousada')],'2026-12-29');a.match(v[0].titulo,/vencidos/);a.ok(v.some(x=>/prejuízo/.test(x.titulo)));a.ok(v.some(x=>/27 dias/.test(x.titulo)))});
test('exemplo coerente',async()=>{const{gerarExemplo}=await import('../web/js/exemplo.js');const l=gerarExemplo(),k=C.consumo(l),r=C.resumo(l);a.ok(k>2.2&&k<2.9,k);a.ok(r.margem>10&&r.margem<50,r.margem);console.log(l.length,k,r.margem,C.avisos(l))});

test('acumulado para em hoje',()=>{const o=C.acumulado([f('2026-12-02',100),g('2026-12-03',40,'Pousada')],{ano:2026,mes:12},'2026-12-04');a.deepEqual(o.lucro.slice(0,5),[0,100,60,60,null]);a.equal(o.lucro.length,31)});
test('qualidade',()=>{const q=C.qualidade([f('2026-12-02',100,{origem:'A',destino:'B'}),g('2026-12-03',40,'Combustível',{litros:10,odometro:5}),g('2026-12-03',40,'Pousada')]);a.equal(q.pct,75);a.equal(q.incompletos,1)});
