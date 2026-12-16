// tabla.jsx · indicadores mes a mes (firma del Resumen), como la tabla de Indicadores CX: una banda por estudio, NPS arriba y los
// grupos Facilidad y CSAT con el % combinado que se abren con el círculo + / −. Columnas: los dos meses anteriores, el elegido en
// negrita, la variación en píldora (rellena si sale del margen de error), la base y el mes a mes. Clic en el encabezado de un mes
// resalta la columna; clic en un indicador lleva a su vista; el cursor sobre una cifra da n, margen, Hogar/Móvil y r con el NPS.
import {Fragment, useState} from 'react';
import {f0, fN, mesC, mesL} from './formato.js';
import {anterior, margenDe} from './logica.js';
import {Marca, Spark, Var, useTip} from './ui.jsx';

export const SECC = (M) => [
  {t: 'Factura y pago', s: 'Encuesta de factura y pago', proc: M.FP, filas: [
    {k: 'nps'},
    {g: 'ces', t: 'Facilidad', ks: ['ces1', 'ces2']},
    {g: 'csat', t: 'CSAT · satisfacción', ks: ['fsat', 'psat']},
    {g: 'otras', t: 'Otras preguntas', ks: ['va', 'rap', 'seg'], sinValor: true},
  ]},
  {t: 'Cobranza', s: 'Gestión de cobro · no pregunta NPS ni facilidad', proc: M.COB, filas: [
    {g: 'csatc', t: 'CSAT · satisfacción', ks: ['cinf', 'ctra']},
    {k: 'clar'},
  ]},
];

export function TablaInd({c}) {
  const {M, st, ms, per, pm, irA} = c, tip = useTip();
  const [abiertas, setAbiertas] = useState([]), [orden, setOrden] = useState({k: 'orden', dir: 1}), [col, setCol] = useState(null);
  const unMes = ms.length === 1, ant = anterior(ms), u0 = ms[0];
  const prev = unMes ? [u0 - 2, u0 - 1].filter((i) => i >= 0) : ant ? ant.slice(-2) : [];
  const etqAnt = ant ? (ant.length === 1 ? mesC(per[ant[0]]) : mesC(per[ant[0]]) + ' a ' + mesC(per[ant[ant.length - 1]])) : null;
  const calc = (f, a) => (f.k ? M.IND[f.k].calc(a) : f.sinValor ? null : M.combinar(f.ks.map((k) => M.IND[k].calc(a))));
  const sufDe = (f) => (f.k === 'nps' ? 'pts' : '%'), uDe = (f) => (f.k === 'nps' ? 'pts' : 'pp');
  const nombreDe = (f) => (f.k ? M.IND[f.k].corto : f.t);
  const porNeg = (f, proc) => M.NEG.map((nm, h) => ({nm, r: calc(f, M.sumar(M.filas(Object.assign({}, st, {negocio: h}), {proceso: proc})))}));
  const toggle = (g) => setAbiertas(abiertas.indexOf(g) >= 0 ? abiertas.filter((x) => x !== g) : abiertas.concat([g]));
  const datos = (f, proc) => {
    const P = pm[proc], r = calc(f, M.enMeses(P, ms)), rA = ant ? calc(f, M.enMeses(P, ant)) : null;
    const d = r && rA ? r.v - rA.v : null, sig = d != null && Math.abs(d) > margenDe(r, rA);
    const pts = per.map((_, i) => { const x = calc(f, P[i]); return x && x.n ? {i, v: x.v} : null; }).filter(Boolean);
    return {f, r, rA, d, sig, pts, P};
  };
  const ordenar = (xs) => {
    if (orden.k === 'orden') return orden.dir > 0 ? xs : xs.slice().reverse();
    const val = (x) => (orden.k === 'v' ? (x.r ? x.r.v : -1e9) : orden.k === 'd' ? (x.d == null ? -1e9 : x.d) : x.r ? x.r.n : -1);
    return xs.slice().sort((a, b) => (val(b) - val(a)) * orden.dir);
  };
  const ordBtn = (k, t, title) => {
    const on = orden.k === k;
    return (
      <button type="button" className={'ord' + (on ? ' on' : '')} title={title} onClick={(e) => { e.stopPropagation(); setOrden({k, dir: on ? -orden.dir : 1}); }}>
        {t}<i aria-hidden="true">{on ? (orden.dir > 0 ? '↓' : '↑') : '↕'}</i>
      </button>
    );
  };
  const resumen = (x, proc, cuando) => {
    const f = x.f, r = x.r;
    if (!r) return <>Sin respuestas{cuando ? ' en ' + cuando : ''}.</>;
    const cr = f.k && f.k !== 'nps' ? M.corr(f.k, M.enMeses(x.P, ms)) : null;
    return (
      <>
        <div className="t">{nombreDe(f)}{f.k ? ' · ' + M.IND[f.k].nombre : ''}</div>
        <dl className="tip-cifras">
          <div><dt>{cuando}</dt><dd>{fN(r.v, 1)} {sufDe(f)}</dd></div>
          <div><dt>Respuestas válidas</dt><dd>{f0(r.n)}</dd></div>
          <div><dt>Margen de error (95 %)</dt><dd>± {fN(r.ic, 1)}</dd></div>
          {st.negocio == null && porNeg(f, proc).map((h) => <div key={h.nm}><dt>{h.nm}</dt><dd>{h.r ? fN(h.r.v, 1) + ' · n ' + f0(h.r.n) : '—'}</dd></div>)}
          {cr && <div><dt>Correlación con el NPS</dt><dd>{fN(cr.r, 2)}</dd></div>}
        </dl>
        {x.d != null && <span className="nota">{x.sig ? 'Cambio fuera del margen de error' : 'Cambio dentro del margen de error'} frente a {etqAnt}</span>}
      </>
    );
  };
  const fila = (x, proc, nivel, g) => {
    const f = x.f, abre = g && abiertas.indexOf(f.g) >= 0, vista = f.k ? M.IND[f.k].vista : f.ks ? M.IND[f.ks[0]].vista : null;
    const ir = () => (g ? toggle(f.g) : irA(vista, f.k));
    return (
      <tr key={(f.k || f.g) + nivel} className={'tj-' + (nivel ? 'e' : g ? 'c' : 'i') + (x.r ? '' : ' vacia')} onClick={ir} tabIndex={0}
        onKeyDown={(e) => { if (e.key === 'Enter') ir(); }} title={g ? '' : 'Ir a la vista ' + (vista ? M.vistas[vista].nombre : '')}>
        <th scope="row" className="tj-nom">
          <span className="tj-in">
            {g && (
              <button type="button" className="mm" aria-expanded={abre} aria-label={(abre ? 'Contraer ' : 'Abrir ') + f.t} onClick={(e) => { e.stopPropagation(); toggle(f.g); }}>
                <svg viewBox="0 0 12 12" aria-hidden="true"><path d={abre ? 'M2.5 6h7' : 'M2.5 6h7M6 2.5v7'} /></svg>
              </button>
            )}
            <span className="tj-tx">{nombreDe(f)}</span>
            {g && <small className="tj-n">{f.ks.length}</small>}
            {f.k && <small className="tj-sub">{M.IND[f.k].nombre}</small>}
            {x.r && x.r.n < M.NMIN && <Marca tipo="ojo" tip={<>Menos de {M.NMIN} respuestas: la cifra se mueve mucho.</>}>base baja</Marca>}
          </span>
        </th>
        {prev.map((i) => { const r = f.sinValor ? null : calc(f, x.P[i]); return <td key={i} className={'num tj-prev' + (col === i ? ' col' : '')} {...(r ? tip(resumen({f, r, P: x.P}, proc, mesL(per[i]))) : {})}>{r && r.n ? fN(r.v, 1) : '—'}</td>; })}
        <td className={'num tj-pct' + (col === 'sel' ? ' col' : '')} {...(f.sinValor ? {} : tip(resumen(x, proc, unMes ? mesL(per[u0]) : 'Periodo elegido')))}>
          {f.sinValor ? <span className="nota">abre para ver</span> : <b>{x.r ? fN(x.r.v, 1) : <span className="sinm">sin medición</span>}</b>}{x.r && <small> {sufDe(f)}</small>}
        </td>
        <td className="num tj-d">{f.sinValor ? null : <Var d={x.d} unidad={uDe(f)} sig={x.sig} />}</td>
        <td className="num tj-base">{x.r ? f0(x.r.n) : '—'}</td>
        <td className="tj-spk"><Spark pts={x.pts} n={per.length} sel={ms} alto={26} color={nivel ? 'var(--ink-3)' : 'var(--rojo)'} /></td>
      </tr>
    );
  };
  const S = SECC(M), nCols = 5 + prev.length;
  return (
    <div className="tw tj-w" data-tour="tabla">
      <div className="tj-acc">
        <button type="button" className="btn-s" onClick={() => setAbiertas(['ces', 'csat', 'otras', 'csatc'])}>Expandir todo</button>
        <button type="button" className="btn-s" onClick={() => setAbiertas([])}>Contraer todo</button>
        <span className="semaforo"><span className="var sube">▲ Sube</span><span className="var estable">■ Dentro del margen</span><span className="var baja">▼ Baja</span></span>
      </div>
      <table className="tabla tj">
        <caption className="sr">Indicadores por estudio, mes a mes</caption>
        <thead>
          <tr>
            <th scope="col" className="tj-nom">{ordBtn('orden', 'Indicador', 'Orden de los estudios')}</th>
            {prev.map((i) => <th key={i} scope="col" className={'num tj-prev clic' + (col === i ? ' col' : '')} onClick={() => setCol(col === i ? null : i)} title="Clic: resaltar la columna">{mesC(per[i])}</th>)}
            <th scope="col" className={'num tj-pct clic' + (col === 'sel' ? ' col' : '')} onClick={() => setCol(col === 'sel' ? null : 'sel')}>{ordBtn('v', unMes ? mesC(per[u0]) : 'Periodo', 'Ordenar por la cifra')}</th>
            <th scope="col" className="num tj-d">{ordBtn('d', 'Variación', 'Frente a ' + (etqAnt || 'el periodo anterior'))}</th>
            <th scope="col" className="num tj-base">{ordBtn('n', 'Base', 'Respuestas válidas')}</th>
            <th scope="col" className="tj-spk">Mes a mes</th>
          </tr>
        </thead>
        <tbody>
          {S.map((s) => {
            const xs = ordenar(s.filas.map((f) => datos(f, s.proc)));
            return (
              <Fragment key={s.t}>
                <tr className="tj-band"><th colSpan={nCols} scope="rowgroup"><b>{s.t}</b><span>{s.s}</span></th></tr>
                {xs.map((x) => (
                  <Fragment key={x.f.k || x.f.g}>
                    {fila(x, s.proc, 0, !!x.f.g)}
                    {x.f.g && abiertas.indexOf(x.f.g) >= 0 && x.f.ks.map((k) => fila(datos({k}, s.proc), s.proc, 1, false))}
                  </Fragment>
                ))}
              </Fragment>
            );
          })}
        </tbody>
      </table>
      <p className="nota tj-pie">NPS en puntos (% promotores − % detractores) · Facilidad y CSAT = % que califica 4 o 5 · el grupo suma las respuestas de sus indicadores · variación frente a {etqAnt || 'el periodo anterior'} (pts o pp) · rellena = fuera del margen de error al 95 % · base baja = menos de {M.NMIN} respuestas</p>
    </div>
  );
}
