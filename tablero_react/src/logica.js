// logica.js · fórmulas del tablero: funciones puras sobre window.DATOS y el estado de filtros (sin DOM).
// DATOS.cubo = filas de CONTEOS sumables (combinación de dimensiones + medidas). Todo indicador se calcula sumando las filas
// que pasan los filtros, así cualquier combinación da el valor ponderado correcto (mismas fórmulas que el tablero v5).
// Chromium viejo de Tableau: sin .at(), replaceAll, flat, flatMap ni Object.fromEntries.
import {etqCorta, f0, f1, mesC, sgn} from './formato.js';

export const MULTI = [['region', 'Región']];
export const ultimo = (a) => a[a.length - 1];
const rango = (a, b) => { const r = []; for (let i = a; i <= b; i++) r.push(i); return r; };
const prop = (x, b) => (b ? {v: (x / b) * 100, n: b, ic: 196 * Math.sqrt(((x / b) * (1 - x / b)) / b)} : null);
const top2 = (k) => (a) => prop(a[k + '_4'] + a[k + '_5'], a[k + '_1'] + a[k + '_2'] + a[k + '_3'] + a[k + '_4'] + a[k + '_5']);
export const margenDe = (a, b) => Math.sqrt(a.ic * a.ic + b.ic * b.ic);
export const npsDe = (v, prom, det) => (v ? ((prom - det) / v) * 100 : null);
const pctDe = (ok, v) => (v ? (ok / v) * 100 : null);

// Bloque anterior del mismo largo (solo si los meses elegidos van seguidos): nov → oct; sep–oct → jul–ago
export function anterior(ms) {
  const n = ms.length, a = ms[0];
  if (ultimo(ms) - a !== n - 1 || a - n < 0) return null;
  return rango(a - n, a - 1);
}

// ------------------------------------------------------------ el motor: se arma una vez con los datos
export function motor(D) {
  const DIMS = D.dims, ND = DIMS.length, V = D.valores, MED = D.medidas;
  const DI = {}, MI = {};
  DIMS.forEach((d, i) => { DI[d] = i; });
  MED.forEach((m, i) => { MI[m] = ND + i; });
  const PER = V.periodo, PROC = V.proceso, NEG = V.negocio, NMIN = D.n_minimo;
  const FP = PROC.indexOf('Factura y pago'), COB = PROC.indexOf('Cobranza');
  const MT = new Map();                                     // fila del cubo → [[motivo, conteo]]
  D.motivos.filas.forEach((f) => { if (!MT.has(f[0])) MT.set(f[0], []); MT.get(f[0]).push([f[1], f[2]]); });

  // ---------------------------------------------------------- indicadores
  const esc5 = (k, corto, proc, vista, fam, fuente) => ({nombre: D.escalas[k], corto, proc, vista, fam, min: 0, max: 100, tipo: 'esc5', suf: '%',
    def: '% que califica 4 o 5 en la escala de 1 a 5 (' + fuente + '). Base: respuestas válidas. Más alto = mejor.', calc: top2(k)});
  const IND = {
    nps: {nombre: 'NPS · recomendación', corto: 'NPS', proc: FP, vista: 'factura', fam: 'nps', min: -100, max: 100, tipo: 'nps', suf: 'pts',
      def: 'Net Promoter Score de factura y pago: % promotores (9–10) − % detractores (0–6). Base: todas las respuestas de recomendación.',
      calc: (a) => { if (!a.nps_val) return null; const p = a.prom / a.nps_val, d = a.det / a.nps_val; return {v: (p - d) * 100, n: a.nps_val, ic: 196 * Math.sqrt((p + d - (p - d) * (p - d)) / a.nps_val)}; }},
    fsat: esc5('fsat', 'CSAT factura', FP, 'factura', 'csat', 'pregunta «CSAT - valor facturado»'),
    ces1: esc5('ces1', 'Facilidad factura', FP, 'factura', 'ces', 'pregunta de facilidad para entender el contenido de la factura: fácil y muy fácil'),
    va: {nombre: 'Valores acordes al plan', corto: 'Valores acordes', proc: FP, vista: 'factura', fam: 'otro', min: 0, max: 100, tipo: 'sino', suf: '%',
      def: '% que responde «Sí» a si los valores de la factura van de acuerdo con su plan. Base: Sí + No.', calc: (a) => prop(a.va_si, a.va_si + a.va_no)},
    psat: esc5('psat', 'CSAT pago', FP, 'pago', 'csat', 'pregunta «CSAT - proceso pago de factura»'),
    ces2: esc5('ces2', 'Facilidad pago', FP, 'pago', 'ces', 'pregunta de facilidad para realizar el pago de la factura: fácil y muy fácil'),
    rap: {nombre: 'Rapidez al pagar', corto: 'Rapidez', proc: FP, vista: 'pago', fam: 'otro', min: 0, max: 100, tipo: 'esc3', suf: '%',
      def: '% que califica 2 o 3 la rapidez del pago (escala de 1 a 3; el 1 es la respuesta mala). Supuesto sin confirmar con negocio.',
      calc: (a) => prop(a.rap_2 + a.rap_3, a.rap_1 + a.rap_2 + a.rap_3)},
    seg: {nombre: 'Seguridad al pagar', corto: 'Seguridad', proc: FP, vista: 'pago', fam: 'otro', min: 0, max: 100, tipo: 'esc3', suf: '%',
      def: '% que califica 2 o 3 la seguridad del pago (escala de 1 a 3; el 1 es la respuesta mala). Supuesto sin confirmar con negocio.',
      calc: (a) => prop(a.seg_2 + a.seg_3, a.seg_1 + a.seg_2 + a.seg_3)},
    cinf: esc5('cinf', 'CSAT información', COB, 'cobranza', 'csat', 'campo CSAT de cobranza'),
    ctra: esc5('ctra', 'CSAT trato', COB, 'cobranza', 'csat', 'campo CSAT1 de cobranza'),
    clar: esc5('clar', 'Claridad', COB, 'cobranza', 'otro', 'campo CLARIDAD de cobranza: clara y muy clara'),
  };
  const KS = Object.keys(IND);
  KS.forEach((k) => { IND[k].k = k; });
  const unidad = (k) => (IND[k].suf === 'pts' ? 'pts' : 'pp');
  const fmt = (k, r) => (r == null ? '—' : IND[k].suf === 'pts' ? f1(r.v) : f1(r.v) + ' %');
  // NPS, CES y CSAT combinados: aciertos sumados ÷ respuestas sumadas de los indicadores de la familia
  const FAM = {
    nps: {nombre: 'NPS', ks: ['nps'], suf: 'pts', def: 'NPS de factura y pago (cobranza no pregunta recomendación).'},
    ces: {nombre: 'Facilidad', ks: ['ces1', 'ces2'], suf: '%', def: 'Facilidad combinada: entender la factura y pagarla (fácil y muy fácil). Cobranza no pregunta facilidad.'},
    csat: {nombre: 'CSAT', ks: ['fsat', 'psat', 'cinf', 'ctra'], suf: '%', def: 'CSAT combinado de los estudios elegidos: factura, pago, información del cobro y trato (4 y 5).'},
  };
  function combinar(rs) {
    const ok = rs.filter(Boolean);
    if (!ok.length) return null;
    return prop(ok.reduce((s, r) => s + (r.v * r.n) / 100, 0), ok.reduce((s, r) => s + r.n, 0));
  }
  const calcFam = (f, a) => (f === 'nps' ? IND.nps.calc(a) : combinar(FAM[f].ks.map((k) => IND[k].calc(a))));

  // ---------------------------------------------------------- filtros
  // st = {meses: [i], negocio: null|i, segmento: null|i, region: [i]}
  // o.periodo: null = todos, número = un mes, arreglo = esos meses; si no viene, los meses elegidos. o.proceso: null = los dos.
  function pasa(r, st, o) {
    o = o || {};
    const per = 'periodo' in o ? o.periodo : st.meses, pro = 'proceso' in o ? o.proceso : null;
    const neg = 'negocio' in o ? o.negocio : st.negocio, seg = 'segmento' in o ? o.segmento : st.segmento;
    if (per != null && (Array.isArray(per) ? per.indexOf(r[0]) < 0 : r[0] !== per)) return false;
    if (pro != null && r[DI.proceso] !== pro) return false;
    if (neg != null && r[DI.negocio] !== neg) return false;
    if (seg != null && r[DI.segmento] !== seg) return false;
    for (let j = 0; j < MULTI.length; j++) {
      const k = MULTI[j][0];
      if (k !== o.ignorar && st[k].length && st[k].indexOf(r[DI[k]]) < 0) return false;
    }
    return true;
  }
  const filas = (st, o) => { const out = []; D.cubo.forEach((r, i) => { if (pasa(r, st, o)) out.push(i); }); return out; };
  const cero = () => { const a = {}; MED.forEach((m) => { a[m] = 0; }); return a; };
  function sumar(idx) {
    const a = cero();
    idx.forEach((i) => { const r = D.cubo[i]; MED.forEach((m) => { a[m] += r[MI[m]]; }); });
    return a;
  }
  function porDim(idx, dim) {
    const g = new Map();
    idx.forEach((i) => { const v = D.cubo[i][DI[dim]]; if (!g.has(v)) g.set(v, []); g.get(v).push(i); });
    const out = [];
    g.forEach((ix, v) => out.push({v, nombre: V[dim][v], idx: ix, a: sumar(ix)}));
    return out;
  }
  // sumas por mes de un proceso (null = los dos) con los filtros, sin el de mes: base de KPI, sparks, tabla y tendencia
  function porMes(st, proc) {
    const out = PER.map(() => cero());
    D.cubo.forEach((r) => { if (pasa(r, st, {periodo: null, proceso: proc})) { const a = out[r[0]]; MED.forEach((m) => { a[m] += r[MI[m]]; }); } });
    return out;
  }
  function enMeses(pm, ms) {
    const a = cero();
    ms.forEach((i) => { const x = pm[i]; MED.forEach((m) => { a[m] += x[m]; }); });
    return a;
  }

  // ---------------------------------------------------------- correlación con el NPS (Pearson, encuesta por encuesta)
  function corr(k, a) {
    const n = a['r_' + k + '_n'];
    if (n == null || n < NMIN) return null;
    const mx = a['r_' + k + '_x'] / n, my = a['r_' + k + '_y'] / n;
    const vx = a['r_' + k + '_xx'] / n - mx * mx, vy = a['r_' + k + '_yy'] / n - my * my, cv = a['r_' + k + '_xy'] / n - mx * my;
    return vx > 0 && vy > 0 ? {r: cv / Math.sqrt(vx * vy), n} : null;
  }

  // ---------------------------------------------------------- cobranza: notas 1–5 de k según la claridad, encuesta por encuesta
  // (el cubo no cruza escalas: sale de la base embebida) → [no clara 1–2, neutra 3, clara 4–5] con conteos de 1 a 5
  const COLB = {clar: 'Claridad de la información (1-5)', cinf: 'Satisfacción con la información del cobro (1-5)', ctra: 'Satisfacción con el trato en la gestión (1-5)'};
  function porClaridad(st, base, k) {
    const B = D.base, j = (c) => B.columnas.indexOf(c), F = B.filtro, jc = j(COLB.clar), jk = j(COLB[k]);
    const g = [0, 1, 2].map(() => [0, 0, 0, 0, 0]);
    st.meses.forEach((i) => (base[PER[i]] || []).forEach((r) => {
      if (r[j(F.proceso)] !== 'Cobranza' || (st.negocio != null && r[j(F.negocio)] !== NEG[st.negocio]) || (st.segmento != null && r[j(F.segmento)] !== V.segmento[st.segmento])) return;
      if (MULTI.some((x) => st[x[0]].length && st[x[0]].map((y) => V[x[0]][y]).indexOf(r[j(F[x[0]])]) < 0)) return;
      const c = +r[jc], x = +r[jk];
      if (c >= 1 && c <= 5 && x >= 1 && x <= 5) g[c <= 2 ? 0 : c === 3 ? 1 : 2][x - 1]++;
    }));
    return g;
  }

  // ---------------------------------------------------------- motivos cerrados de una pregunta
  function motivos(k, idx) {
    const c = new Map();
    idx.forEach((i) => (MT.get(i) || []).forEach((x) => { const et = D.motivos.etiquetas[x[0]]; if (et.indexOf(k + '|') === 0) c.set(x[0], (c.get(x[0]) || 0) + x[1]); }));
    const out = [];
    c.forEach((n, t) => { const nom = D.motivos.etiquetas[t].split('|')[1]; out.push({t, nombre: nom, c: n, cod: nom.indexOf('Código') === 0 || nom === 'Otro'}); });
    return out.sort((a, b) => (a.cod - b.cod) || ((a.nombre === 'Otro') - (b.nombre === 'Otro')) || (b.c - a.c));
  }

  // ---------------------------------------------------------- mes en curso: el último del cubo cuando el corte es de ese mes
  function mesParcial() {
    const g = D.generado, u = PER.length - 1;
    if (g.slice(0, 4) + g.slice(5, 7) !== PER[u]) return null;
    const dia = +g.slice(8, 10), dias = new Date(+PER[u].slice(0, 4), +PER[u].slice(4), 0).getDate();
    return dia < dias ? {i: u, dia, dias, factor: dias / dia} : null;
  }

  // ---------------------------------------------------------- dolores del cliente (por vista: cada dolor trae su estudio y su vista)
  const DL = D.dolores, DLF = new Map();
  DL.filas.forEach((f) => { if (!DLF.has(f[0])) DLF.set(f[0], []); DLF.get(f[0]).push(f); });
  const VISTAS_DOL = DL.vistas;
  // Resumen: «Factura y pago» junta los dolores de las vistas Factura y Pago (sin techo «sin ningún dolor»: el ETL no trae uno común)
  const GENERAL = {fp: {nombre: 'Factura y pago', proceso: 'Factura y pago', rieles: [['nps', 'nps'], ['fsat', 'a']], de: ['factura', 'pago']}};
  const vistaDol = (v) => VISTAS_DOL[v] || GENERAL[v];
  const COL_RIEL = {nps: [3, 1, 2], a: [4, 5], b: [6, 7]};   // posiciones en [n, prom, det, npsv, a_ok, a_val, b_ok, b_val]
  // valor de un riel a partir de un vector de conteos; [valor, respuestas válidas]
  const riel = (med, v) => (med === 'nps' ? [npsDe(v[3], v[1], v[2]), v[3]] : med === 'a' ? [pctDe(v[4], v[5]), v[5]] : [pctDe(v[6], v[7]), v[7]]);
  // vector «total» del proceso con las mismas medidas (sale del cubo, para restar y obtener «sin el dolor»)
  function totalVector(a, rieles) {
    const t = [a.n, a.prom, a.det, a.nps_val, 0, 0, 0, 0];
    rieles.forEach((x) => {
      const k = x[0], med = x[1];
      if (med === 'nps') return;
      const j = med === 'a' ? 4 : 6, ok = IND[k].tipo === 'esc5' ? a[k + '_4'] + a[k + '_5'] : 0;
      t[j] = ok;
      t[j + 1] = [1, 2, 3, 4, 5].reduce((s, i) => s + a[k + '_' + i], 0);
    });
    return t;
  }
  function filasDolor(st, vista, rangoD) {
    const proc = PROC.indexOf(vistaDol(vista).proceso);
    if (rangoD !== 'acum') return filas(st, {proceso: proc});
    const ult = ultimo(st.meses), an = PER[ult].slice(0, 4);   // año corrido hasta el último mes elegido
    return filas(st, {proceso: proc, periodo: null}).filter((i) => { const p = D.cubo[i][0]; return PER[p].slice(0, 4) === an && p <= ult; });
  }
  function calcDolores(idx, vista) {
    const VI = vistaDol(vista), rieles = VI.rieles, a = sumar(idx), tv = totalVector(a, rieles);
    const s = DL.claves.map(() => [0, 0, 0, 0, 0, 0, 0, 0]);
    idx.forEach((i) => (DLF.get(i) || []).forEach((f) => { const t = s[f[1]]; for (let j = 0; j < 8; j++) t[j] += f[2 + j]; }));
    const tot = rieles.map((x) => riel(x[1], tv)[0]);
    const fila = (k, v) => {
      const r = v.map((x, j) => tv[j] - x);
      const rs = rieles.map((x) => {
        const c = riel(x[1], v), sn = riel(x[1], r), base = riel(x[1], tv)[1];
        return {con: c[0], sin: sn[0], nCon: c[1], nSin: sn[1], pct: base ? (c[1] / base) * 100 : 0,
          pts: c[0] != null && sn[0] != null && base ? (c[1] / base) * (sn[0] - c[0]) : null};
      });
      return {k, n: v[0], nSin: r[0], pct: a.n ? (v[0] / a.n) * 100 : 0, rieles: rs};
    };
    const porClave = {};
    DL.claves.forEach((k, i) => { porClave[k] = fila(k, s[i]); });
    const cat = DL.catalogo, de = VI.de || [vista], ks = Object.keys(cat).filter((k) => de.indexOf(cat[k].vista) >= 0);
    const dol = ks.map((k) => porClave[k]).filter(Boolean);
    return {n: a.n, tot, rieles, alguno: porClave[DL.alguno[vista]] || null, dol, sinCasos: dol.filter((x) => !x.n).map((x) => x.k)};
  }
  const vistaDeProc = (proc) => Object.keys(VISTAS_DOL).filter((v) => PROC.indexOf(VISTAS_DOL[v].proceso) === proc);

  // ---------------------------------------------------------- alarmas (mismas reglas que Soporte y Fallas masivas)
  // Una diferencia cuenta solo si sale del margen de error al 95 % de las dos cifras juntas: √(ic₁² + ic₂²).
  //  · crítica · el indicador cae frente al periodo anterior; un segmento (n ≥ 30 en ambos) cae frente al periodo anterior
  //  · a vigilar · tres meses seguidos bajando o el valor más bajo de la serie (un mes elegido); un segmento bajo el total;
  //                un dolor que sube; encuestas ±25 % frente al promedio histórico
  //  · mejora · el indicador sube frente al periodo anterior
  const DIM_AL = [['negocio', 'Negocio'], ['segmento', 'Segmento'], ['region', 'Región']];
  const NIVEL = {critica: 0, seguimiento: 1, mejora: 2};
  const SIN_SEG = ['Sin dato', 'No aplica'];
  const ESC = (k) => IND[k].max - IND[k].min;
  const elegido = (st, dim) => (dim === 'negocio' || dim === 'segmento' ? st[dim] != null : st[dim].length === 1);
  function volumen(st, e) {
    const porP = new Map(porDim(filas(st, {proceso: e, periodo: null}), 'periodo').map((g) => [g.v, g.a.n]));
    const ult = PER.length - 1, par = mesParcial();
    const hist = [];
    porP.forEach((_, i) => { if (st.meses.indexOf(i) < 0 && !(i === ult && par)) hist.push(i); });
    if (hist.length < 3) return null;
    const prom = hist.reduce((t, i) => t + porP.get(i), 0) / hist.length;
    if (prom < NMIN) return null;
    const proy = (i) => (porP.get(i) || 0) * (i === ult && par ? par.factor : 1);
    const real = st.meses.reduce((t, i) => t + (porP.get(i) || 0), 0) / st.meses.length, act = st.meses.reduce((t, i) => t + proy(i), 0) / st.meses.length;
    const rel = act / prom - 1;
    if (Math.abs(rel) < 0.25) return null;
    const proyectado = st.meses.indexOf(ult) >= 0 && par, mas = rel > 0;
    return {nivel: !mas && rel <= -0.5 ? 'critica' : 'seguimiento', e, peso: Math.min(Math.abs(rel), 1) / 2, tipo: 'Encuestas',
      tit: act === 0 ? PROC[e] + ': sin encuestas en ' + etqCorta(PER, st.meses) + ' (promedio ' + f0(prom) + ' al mes)'
        : 'Encuestas de ' + PROC[e] + ': ' + f0(act) + (st.meses.length > 1 ? ' al mes' : '') + ', ' + f0(Math.abs(rel) * 100) + ' % ' + (mas ? 'más' : 'menos') + ' que el promedio histórico',
      det: 'Promedio de ' + hist.length + ' meses: ' + f0(prom) + ' al mes · ' + etqCorta(PER, st.meses) + ': ' + f0(real) + (proyectado ? ' hasta el ' + par.dia + ', proyectado al mes completo ' + f0(act) : '') +
        (mas ? ' · más encuestas de lo normal: revisa si cambió la muestra' : ' · con menos encuestas las cifras tienen más margen de error')};
  }
  function serieProc(st, k, e) {
    return porDim(filas(st, {proceso: e, periodo: null}), 'periodo').map((g) => ({x: g.v, et: mesC(PER[g.v]), r: IND[k].calc(g.a)})).filter((p) => p.r).sort((a, b) => a.x - b.x);
  }
  function alarmas(st) {
    const out = [], ant = anterior(st.meses), etA = ant ? etqCorta(PER, ant) : '', etM = etqCorta(PER, st.meses);
    [FP, COB].forEach((e) => {
      const idx = filas(st, {proceso: e}), a = sumar(idx), idxA = ant ? filas(st, {proceso: e, periodo: ant}) : [], aA = ant ? sumar(idxA) : null;
      const seg = [], dol = [];
      const vol = volumen(st, e);
      if (vol) out.push(vol);
      KS.filter((k) => IND[k].proc === e).forEach((k) => {
        const r = IND[k].calc(a), rA = aA ? IND[k].calc(aA) : null;
        if (!r || r.n < NMIN) return;
        if (rA && rA.n >= NMIN) {
          const d = r.v - rA.v, m = margenDe(r, rA);
          if (Math.abs(d) > m) out.push({nivel: d < 0 ? 'critica' : 'mejora', e, k, peso: Math.abs(d) / ESC(k), d, u: unidad(k), tipo: 'Dato',
            tit: IND[k].corto + ' ' + (d < 0 ? 'cae' : 'sube') + ' ' + f1(Math.abs(d)) + ' ' + unidad(k),
            det: etA + ' ' + fmt(k, rA) + ' → ' + etM + ' ' + fmt(k, r) + ' · margen ±' + f1(m) + ' · n ' + f0(rA.n) + ' → ' + f0(r.n)});
        }
        if (st.meses.length === 1) {
          const ult = st.meses[0], pts = serieProc(st, k, e).filter((x) => x.x <= ult && x.r.n >= NMIN), u = pts.length - 1;
          if (u >= 0 && pts[u].x === ult) {
            const u4 = pts.slice(-4), racha = u4.length === 4 && u4.every((x, i) => !i || (x.x === u4[i - 1].x + 1 && x.r.v < u4[i - 1].r.v));
            const minimo = pts.length >= 6 && pts.slice(0, u).every((x) => x.r.v > pts[u].r.v);
            if (racha || minimo) out.push({nivel: 'seguimiento', e, k, peso: 1, tipo: 'Dato',
              tit: IND[k].corto + ': ' + [minimo ? 'el más bajo desde ' + pts[0].et : '', racha ? 'tres meses seguidos bajando' : ''].filter(Boolean).join(' y '),
              det: (racha ? u4 : pts.slice(-4)).map((x) => x.et + ' ' + fmt(k, x.r)).join(' → ')});
          }
        }
        DIM_AL.forEach(([dim, nomDim]) => {
          if (elegido(st, dim)) return;                       // ya filtrado a un solo valor: es el total
          const antD = new Map(ant ? porDim(idxA, dim).map((g) => [g.v, IND[k].calc(g.a)]) : []);
          porDim(idx, dim).forEach((g) => {
            const rs = IND[k].calc(g.a);
            if (!rs || rs.n < NMIN || SIN_SEG.indexOf(g.nombre) >= 0) return;
            const ra = antD.get(g.v), filtro = {dim, v: g.v};
            if (ra && ra.n >= NMIN && rs.v - ra.v < -margenDe(rs, ra)) {
              seg.push({nivel: 'critica', e, k, filtro, clave: dim + g.v, peso: (rs.n * (ra.v - rs.v)) / ESC(k) / a.n, tipo: 'Dato',
                tit: nomDim + ' ' + g.nombre + ': ' + IND[k].corto + ' cae ' + f1(ra.v - rs.v) + ' ' + unidad(k),
                det: etA + ' ' + fmt(k, ra) + ' → ' + etM + ' ' + fmt(k, rs) + ' · n ' + f0(ra.n) + ' → ' + f0(rs.n)});
            } else if (rs.v + rs.ic < r.v) {
              seg.push({nivel: 'seguimiento', e, k, filtro, clave: dim + g.v, peso: (rs.n * (r.v - rs.v)) / ESC(k) / a.n / 2, tipo: 'Dato',
                tit: nomDim + ' ' + g.nombre + ': ' + IND[k].corto + ' ' + f1(r.v - rs.v) + ' ' + unidad(k) + ' bajo el total',
                det: fmt(k, rs) + ' frente a ' + fmt(k, r) + ' del estudio · n ' + f0(rs.n) + ' (' + f0((rs.n / r.n) * 100) + ' %)'});
            }
          });
        });
      });
      // dolores que suben (proporción de encuestas que lo viven), cada uno en su vista
      if (ant && a.n >= NMIN && aA.n >= NMIN) {
        vistaDeProc(e).forEach((vista) => {
          const dAct = calcDolores(idx, vista).dol, dAnt = new Map(calcDolores(idxA, vista).dol.map((x) => [x.k, x]));
          dAct.forEach((x) => {
            const y = dAnt.get(x.k);
            if (!y) return;
            const p1 = x.pct / 100, p0 = y.pct / 100, m = 196 * Math.sqrt((p1 * (1 - p1)) / a.n + (p0 * (1 - p0)) / aA.n);
            if (x.pct - y.pct > m) dol.push({nivel: 'seguimiento', e, vista, peso: (x.pct - y.pct) / 100, tipo: 'Hipótesis',
              tit: 'Dolor en alza: «' + DL.catalogo[x.k].titulo + '»',
              det: 'Lo vive el ' + f1(y.pct) + ' % → ' + f1(x.pct) + ' % de las encuestas (' + sgn(x.pct - y.pct) + ' pp) · vista ' + VISTAS_DOL[vista].nombre});
          });
        });
      }
      const unico = new Map();
      seg.sort((p, q) => NIVEL[p.nivel] - NIVEL[q.nivel] || q.peso - p.peso).forEach((x) => { if (!unico.has(x.clave)) unico.set(x.clave, x); });
      const segs = [];
      unico.forEach((x) => segs.push(x));
      Array.prototype.push.apply(out, segs.filter((x) => x.nivel === 'critica').slice(0, 3));
      Array.prototype.push.apply(out, segs.filter((x) => x.nivel === 'seguimiento').slice(0, 3));
      Array.prototype.push.apply(out, dol.sort((p, q) => q.peso - p.peso).slice(0, 3));
    });
    return out.sort((p, q) => NIVEL[p.nivel] - NIVEL[q.nivel] || q.peso - p.peso);
  }

  return {D, DIMS, DI, MI, V, PER, PROC, NEG, NMIN, FP, COB, IND, KS, FAM, unidad, fmt, combinar, calcFam, pasa, filas, sumar, porDim, porClaridad,
    porMes, enMeses, corr, motivos, mesParcial, calcDolores, filasDolor, vistas: VISTAS_DOL, vistaDol, catalogo: DL.catalogo, alarmas, DIM_AL};
}

// ------------------------------------------------------------ estado inicial y textos del filtro
export const estadoInicial = (M) => ({meses: [M.PER.length - 1], negocio: null, segmento: null, region: []});
export function filtrosTxt(M, st) {
  const V = M.V, p = [];
  if (st.negocio != null) p.push(M.NEG[st.negocio]);
  if (st.segmento != null) p.push(V.segmento[st.segmento]);
  MULTI.forEach(([k, et]) => { if (st[k].length) p.push(et + ': ' + st[k].map((i) => V[k][i]).join(', ')); });
  return p.join(' · ') || 'Sin filtros';
}
export const alcanceTxt = (M, st) => (st.negocio == null ? 'Hogar + Móvil' : M.NEG[st.negocio]) + (st.segmento == null ? '' : ' · ' + M.V.segmento[st.segmento]);
