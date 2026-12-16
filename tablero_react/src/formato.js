// formato.js · números y meses en es-CO (copia propia de este tablero: nada compartido entre tableros).
// Cifras con un decimal (como el tablero v5); el signo menos es «−».
const nfs = {};
export const fN = (x, d = 1) => { if (!nfs[d]) nfs[d] = new Intl.NumberFormat('es-CO', {minimumFractionDigits: d, maximumFractionDigits: d}); return nfs[d].format(x).replace('-', '−'); };
export const f0 = (x) => (x == null ? '—' : fN(x, 0));
export const f1 = (x) => (x == null ? '—' : fN(x, 1));
export const sgn = (x, d = 1) => (x > 0 ? '+' : '') + fN(x, d);
export const cap = (s) => String(s).charAt(0).toUpperCase() + String(s).slice(1);
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MESL = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const MESES_CORTOS = MES;
export const mesC = (p) => MES[+p.slice(4) - 1] + '-' + p.slice(2, 4);
export const mesL = (p) => MESL[+p.slice(4) - 1] + ' ' + p.slice(0, 4);
export const mesN = (p) => MESL[+p.slice(4) - 1];
export const anio = (p) => +p.slice(0, 4);
export const mesNum = (p) => +p.slice(4);
export const semC = (s) => { const x = s.split('-'); return +x[2] + ' ' + MES[+x[1] - 1]; };
// «noviembre 2026» · «sep-26 a nov-26» · «sep-26, nov-26»
export function etqMeses(per, ms) {
  if (!ms || !ms.length) return '';
  if (ms.length === 1) return mesL(per[ms[0]]);
  if (ms[ms.length - 1] - ms[0] === ms.length - 1) return mesC(per[ms[0]]) + ' a ' + mesC(per[ms[ms.length - 1]]);
  return ms.map((i) => mesC(per[i])).join(', ');
}
export const etqCorta = (per, ms) => (ms.length === 1 ? mesC(per[ms[0]]) : etqMeses(per, ms));
export const norm = (s) => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
export const slug = (t) => norm(t).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
