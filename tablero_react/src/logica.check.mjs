// npm run check · compara logica.js contra las cifras del tablero v5.2 (referencia.json) sobre data/salida/datos.js
import {readFileSync} from 'node:fs';
import {motor, estadoInicial} from './logica.js';

const leer = (ruta, v) => { const s = readFileSync(new URL(ruta, import.meta.url), 'utf8'); return JSON.parse(s.slice(s.indexOf('=') + 1).trim().replace(/;$/, '')); };
const D = leer('../../data/salida/datos.js', 'DATOS');
const REF = JSON.parse(readFileSync(new URL('../referencia.json', import.meta.url), 'utf8'));
const M = motor(D);
const ix = (dim, v) => (v == null ? null : D.valores[dim].indexOf(v));
let mal = 0, total = 0;
const igual = (et, a, b) => {
  total++;
  if (a == null && b == null) return;
  if (a == null || b == null || Math.abs(a - b) > 0.0002) { mal++; console.log('✗', et, 'logica', a, 'referencia', b); }
};

REF.casos.forEach((c) => {
  const st = Object.assign(estadoInicial(M), {meses: [ix('periodo', c.periodo)], negocio: ix('negocio', c.negocio), segmento: ix('segmento', c.segmento)});
  const a = M.sumar(M.filas(st, {proceso: ix('proceso', c.proceso)}));
  const et = [c.periodo, c.proceso || 'Total', c.negocio || 'H+M', c.segmento || 'todos'].join(' · ');
  igual(et + ' n', a.n, c.v.n);
  M.KS.forEach((k) => { if (k in c.v) { const r = M.IND[k].calc(a); igual(et + ' ' + k, r && +r.v.toFixed(4), c.v[k]); } });
});

REF.dolores.forEach((c) => {
  const vista = M.catalogo[c.dolor] && M.catalogo[c.dolor].vista;
  if (!vista) { mal++; console.log('✗ dolor sin vista', c.dolor); return; }
  const st = Object.assign(estadoInicial(M), {meses: [ix('periodo', c.periodo)]});
  const r = M.calcDolores(M.filasDolor(st, vista), vista);
  const x = r.dol.filter((d) => d.k === c.dolor)[0];
  const et = c.periodo + ' · ' + c.dolor;
  igual(et + ' n', x ? x.n : null, c.n);
  r.rieles.forEach((rl, i) => {
    if (rl[1] === 'nps') igual(et + ' NPS con', x && +x.rieles[i].con.toFixed(4), c.nps_con);
    if (rl[1] === 'a') igual(et + ' ' + rl[0] + ' con', x && x.rieles[i].con != null ? +x.rieles[i].con.toFixed(4) : null, c.a_con);
  });
});

// dolores: cada uno está en la vista de su estudio y la suma «con + sin» reconstruye el total
Object.keys(M.vistas).forEach((v) => {
  const st = estadoInicial(M), r = M.calcDolores(M.filasDolor(st, v), v);
  r.dol.forEach((d) => d.rieles.forEach((x, i) => {
    if (x.con == null || x.sin == null) return;
    const rec = (x.con * x.nCon + x.sin * x.nSin) / (x.nCon + x.nSin);
    igual('reconstruye ' + v + ' ' + d.k, +rec.toFixed(4), +r.tot[i].toFixed(4));
  }));
});
const st = estadoInicial(M);
// cruce claridad × satisfacción de cobranza (nov-2026, calculado aparte en pandas): 691 claras, 79,3 % satisfechos con la información
const BASE = leer('../../data/salida/base.js');
const cl = M.porClaridad(Object.assign(estadoInicial(M), {meses: [ix('periodo', '202611')]}), BASE, 'cinf')[2], ncl = cl.reduce((p, q) => p + q, 0);
igual('claridad nov clara n', ncl, 691);
igual('claridad nov clara % sat', +((cl[3] + cl[4]) / ncl * 100).toFixed(1), 79.3);
console.log('alarmas del último mes:', M.alarmas(st).length);
console.log(mal ? '✗ ' + mal + ' de ' + total + ' cifras no cuadran' : '✓ ' + total + ' cifras cuadran con el tablero v5.2');
process.exit(mal ? 1 : 0);
