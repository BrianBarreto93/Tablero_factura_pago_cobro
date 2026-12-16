// dolores.jsx · dolores del cliente de UNA vista. El catálogo viene del ETL (DATOS.dolores.catalogo: cada dolor dice su estudio y
// su vista), así un dolor nuevo aparece solo en su vista y uno que desaparece se va sin tocar el front.
// Cada dolor: cuántas encuestas lo viven, y en los dos indicadores de la vista (rieles) la cifra con el dolor y sin él (pesas).
// A la derecha, el cambio del % que lo vive frente al periodo anterior (subir es malo). Puntos en juego (en el cursor) = lo que subiría el indicador del estudio si quienes lo viven calificaran como quienes no (parte × brecha).
// Clic en un dolor = lo resalta, apaga el resto y marca «X sin este dolor»; el globo abre «Lo que más repiten».
import {useMemo, useState} from 'react';
import {AnimatePresence, motion} from 'motion/react';
import {etqCorta, f0, fN} from './formato.js';
import {anterior} from './logica.js';
import {analizar, similares} from './nube.js';
import {cfgNube} from './comentarios.js';
import {Ico, Info, Selector, Var, useTip} from './ui.jsx';

export function Dolores({c, vista, herr}) {
  const {M, st, C} = c, VI = M.vistaDol(vista);
  const tip = useTip(), [rango, setRango] = useState('meses'), [sel, setSel] = useState(null), [voz, setVoz] = useState(null);
  const R = useMemo(() => M.calcDolores(M.filasDolor(st, vista, rango), vista), [st, vista, rango]);
  // mismo cálculo en el periodo anterior: cambio del % de encuestas que viven cada dolor (significativo si sale del margen al 95 %)
  const ant = anterior(st.meses);
  const RA = useMemo(() => (ant ? M.calcDolores(M.filasDolor(Object.assign({}, st, {meses: ant}), vista, rango), vista) : null), [st, vista, rango]);
  const pA = {};
  if (RA && RA.n) RA.dol.forEach((d) => { pA[d.k] = d.pct; });
  const ic = (p, n) => 196 * Math.sqrt((p / 100) * (1 - p / 100) / n);
  const varDol = (d) => (pA[d.k] == null || !R.n ? null : {d: d.pct - pA[d.k], sig: Math.abs(d.pct - pA[d.k]) > Math.sqrt(Math.pow(ic(d.pct, R.n), 2) + Math.pow(ic(pA[d.k], RA.n), 2))});
  const etA = ant ? etqCorta(M.PER, ant) : 'el periodo anterior';
  const nomR = R.rieles.map((x) => M.IND[x[0]].corto), uR = R.rieles.map((x) => M.unidad(x[0]));
  const lista = R.dol.filter((d) => d.n > 0).sort((a, b) => (b.rieles[0].pts || 0) - (a.rieles[0].pts || 0) || b.n - a.n);
  const sinCasos = R.dol.filter((d) => !d.n);
  // escala común por riel: de lo más bajo a lo más alto (con y sin), redondeada a 10
  const esc = R.rieles.map((x, j) => {
    const vs = [];
    lista.forEach((d) => { const r = d.rieles[j]; if (r.con != null) vs.push(r.con); if (r.sin != null) vs.push(r.sin); });
    if (R.tot[j] != null) vs.push(R.tot[j]);
    const lo = vs.length ? Math.floor(Math.min.apply(null, vs) / 10) * 10 : 0, hi = vs.length ? Math.ceil(Math.max.apply(null, vs) / 10) * 10 : 100;
    return {lo, hi: hi > lo ? hi : lo + 10};
  });
  const X = (j, v) => ((v - esc[j].lo) / (esc[j].hi - esc[j].lo)) * 100;
  const al = R.alguno, techo = al && al.rieles[0].sin;
  const elegido = sel ? lista.filter((d) => d.k === sel)[0] : null;
  const CAT = M.catalogo;

  return (
    <section className="panel p-dol" data-tour="dolores">
      <header>
        <div>
          <h3>Dolores del cliente · {VI.nombre}</h3>
          <p className="sub">Estudio {VI.proceso} · {R.n ? f0(R.n) + ' encuestas' : 'sin encuestas'} · ordenados por lo que le quitan al {nomR[0]} · a la derecha, cambio frente a {etA}.
            {techo != null && R.tot[0] != null && <> Sin ninguno de estos dolores, el {nomR[0]} sería <b>{fN(techo, 1)}</b> (hoy {fN(R.tot[0], 1)}).</>}</p>
        </div>
        <div className="dol-herr">{herr}<Selector id={'dol-r' + vista} aria="Periodo de los dolores" val={rango} set={setRango} ops={[['meses', 'Meses elegidos'], ['acum', 'Año corrido']]} /></div>
      </header>
      {lista.length ? (
        <div className={'dol' + (sel ? ' con-sel' : '')} role="list">
          <div className="dol-cab" aria-hidden="true">
            <span>Dolor</span><span>Lo viven</span>
            {R.rieles.map((x, j) => <span key={j}>{nomR[j]}: <i className="pt con" /> con · <i className="pt sin" /> sin</span>)}
            <span className="dol-var" title={'Cambio del % que vive el dolor frente a ' + etA}>▲▼</span>
          </div>
          {lista.map((d, i) => {
            const on = sel === d.k, def = CAT[d.k] || {titulo: d.k}, vr = varDol(d);
            return (
              <motion.div key={d.k} role="listitem" className={'dol-f' + (on ? ' on' : '')} layout initial={{opacity: 0, y: 8}} animate={{opacity: 1, y: 0}} transition={{delay: i * 0.04}}
                onClick={() => { setSel(on ? null : d.k); if (on) setVoz(null); }} tabIndex={0}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSel(on ? null : d.k); } }}>
                <span className="dol-t">
                  <b>{def.titulo}</b>
                  <small>{def.momento} · <span {...tip(<><div className="t">Cómo se marca</div>{def.regla}</>)}>{def.regla}</span></small>
                </span>
                <span className="dol-n" {...tip(<>{f0(d.n)} de {f0(R.n)} encuestas viven este dolor ({fN(d.pct, 1)} %)</>)}>
                  <b>{fN(d.pct, 1)} %</b><small>{f0(d.n)} enc.</small>
                  <span className="dol-bar"><motion.i initial={{width: 0}} animate={{width: Math.min(100, d.pct) + '%'}} transition={{duration: 0.6}} /></span>
                </span>
                {d.rieles.map((r, j) => (
                  <span className="pesa" key={j} {...tip(<><div className="t">{nomR[j]} · {def.titulo}</div>
                    Con el dolor: <b>{r.con == null ? '—' : fN(r.con, 1)}</b> (n {f0(r.nCon)}) · sin él: <b>{r.sin == null ? '—' : fN(r.sin, 1)}</b> (n {f0(r.nSin)})<br />
                    Total del estudio: {R.tot[j] == null ? '—' : fN(R.tot[j], 1)}{r.nCon < M.NMIN ? <><br />Menos de {M.NMIN} respuestas con el dolor: cifra frágil.</> : null}</>)}>
                    {r.con != null && r.sin != null && (
                      <>
                        <motion.i className="pesa-l" initial={{left: X(j, r.sin) + '%', width: 0}} animate={{left: Math.min(X(j, r.con), X(j, r.sin)) + '%', width: Math.abs(X(j, r.sin) - X(j, r.con)) + '%'}} transition={{duration: 0.7, delay: 0.1 + i * 0.04}} />
                        <i className="pt sin" style={{left: X(j, r.sin) + '%'}} />
                        <motion.i className={'pt con' + (r.nCon < M.NMIN ? ' hueco' : '')} initial={{left: X(j, r.sin) + '%'}} animate={{left: X(j, r.con) + '%'}} transition={{duration: 0.7, delay: 0.1 + i * 0.04}} />
                        {on && <b className="pesa-v" style={{left: X(j, r.con) + '%'}}>{fN(r.con, 0)}</b>}
                      </>
                    )}
                    {R.tot[j] != null && <i className="pesa-tot" style={{left: X(j, R.tot[j]) + '%'}} />}
                  </span>
                ))}
                <span className="dol-pts">
                  <span {...tip(<><div className="t">{def.titulo}</div>Lo vive el {fN(d.pct, 1)} %{vr ? <> · {etA}: {fN(pA[d.k], 1)} %</> : ' · sin periodo anterior para comparar'}
                    {vr && !vr.sig ? <><br />Dentro del margen de error.</> : null}
                    {d.rieles[0].pts != null ? <><br />Si desapareciera, el {nomR[0]} subiría {fN(d.rieles[0].pts, 1)} {uR[0]}.</> : null}</>)}>
                    <Var d={vr ? vr.d : null} unidad="pp" sube="mal" sig={!!vr && vr.sig} />
                  </span>
                  {C && C.length > 0 && C.dlClaves.indexOf(d.k) >= 0 && (
                    <button type="button" className="dol-com" aria-label={'Lo que más repiten quienes viven «' + def.titulo + '»'} title="Lo que más repiten"
                      onClick={(e) => { e.stopPropagation(); setSel(d.k); setVoz(voz === d.k ? null : d.k); }}><Ico k="voces" /></button>
                  )}
                </span>
              </motion.div>
            );
          })}
        </div>
      ) : <p className="vacio">Ningún dolor de {VI.nombre.toLowerCase()} tiene casos con estos filtros.</p>}
      <AnimatePresence>
        {elegido && (
          <motion.p className="dol-marca" initial={{opacity: 0, y: -4}} animate={{opacity: 1, y: 0}} exit={{opacity: 0}}>
            Sin «{(CAT[elegido.k] || {}).titulo}»: {R.rieles.map((x, j) => (elegido.rieles[j].sin == null ? null : <span key={j}><b>{nomR[j]} {fN(elegido.rieles[j].sin, 1)}</b> (hoy {fN(R.tot[j], 1)}) </span>))}
            <button type="button" className="btn-s" onClick={() => { setSel(null); setVoz(null); }}>Quitar resaltado</button>
          </motion.p>
        )}
      </AnimatePresence>
      <AnimatePresence>{voz && <Repiten c={c} clave={voz} vista={vista} rango={rango} cerrar={() => setVoz(null)} />}</AnimatePresence>
      <p className="nota dol-pie">
        <i className="pt con" /> con el dolor · <i className="pt sin" /> sin él · <i className="pesa-tot-l" /> total del estudio · punto hueco = menos de {M.NMIN} respuestas.
        {sinCasos.length > 0 && <> {sinCasos.length === 1 ? 'Un dolor del catálogo no tiene' : sinCasos.length + ' dolores del catálogo no tienen'} casos con estos filtros: {sinCasos.map((d) => (CAT[d.k] || {}).titulo).join(', ')}.</>}
        <Info>Cada dolor sale de una regla sobre las respuestas cerradas o del texto del comentario (catálogo del ETL). Una encuesta puede vivir varios. ▲▼ = cambio del % de encuestas que viven el dolor frente al periodo anterior (rojo = sube fuera del margen de error, verde = baja). El orden usa los puntos en juego = parte de las respuestas que lo viven × (cifra sin el dolor − cifra con el dolor): lo que subiría el indicador si esas personas calificaran como el resto. Es una hipótesis, no una causa probada.</Info>
      </p>
    </section>
  );
}

// ------------------------------------------------------------ «Lo que más repiten» quienes viven un dolor: comentarios casi iguales juntos (×n)
function Repiten({c, clave, vista, rango, cerrar}) {
  const {M, st, C} = c, bit = C.dlClaves.indexOf(clave), propia = C.dlPropia[clave];
  const proc = M.PROC.indexOf(M.vistaDol(vista).proceso);
  const r = useMemo(() => {
    const ult = st.meses[st.meses.length - 1], anio = M.PER[ult].slice(0, 4);
    const enRango = (f) => (rango === 'acum' ? M.PER[f[0]].slice(0, 4) === anio && f[0] <= ult : true);
    const items = C.filter((v) => v.nube && (v.dl & (1 << bit)) && M.pasa(v.r, st, {proceso: proc, periodo: rango === 'acum' ? null : st.meses}) && enRango(v.r))
      .map((v) => ({r: v.r, texto: v.nube, nps: v.nps, cinf: v.cinf, ctra: v.ctra, preg: v.preg}));
    const cfg = cfgNube(items, M.DI.proceso).cfg, an = analizar(items, cfg), sim = similares(items, null, cfg, {df: an.df, max: 80});
    // en los dolores de respuesta cerrada pesan doble los grupos que escribió en la pregunta del propio dolor
    const gr = sim.grupos.map((g, i) => ({g, i, peso: g.miembros.length * (propia && g.miembros.some((v) => v.preg === propia) ? 2 : 1)}))
      .sort((a, b) => b.peso - a.peso || a.i - b.i).slice(0, 6).map((z) => z.g);
    return {n: items.length, grupos: gr, pal: an.palabras.slice(0, 8)};
  }, [clave, st, rango]);
  const def = M.catalogo[clave] || {};
  return (
    <motion.div className="repiten" initial={{opacity: 0, y: 8}} animate={{opacity: 1, y: 0}} exit={{opacity: 0, y: 8}}>
      <header>
        <div><span className="paso">Lo que más repiten</span><h4>{def.titulo}</h4><p className="nota">{f0(r.n)} comentarios · los casi iguales van juntos (×n) · datos personales tapados</p></div>
        <button type="button" className="x" onClick={cerrar} aria-label="Cerrar"><Ico k="cerrar" /></button>
      </header>
      {r.pal.length > 0 && <div className="rp-pal">{r.pal.map((w) => <span key={w.key}>{w.t}<small>{f0(w.n)}</small></span>)}</div>}
      {r.grupos.length ? (
        <ol>
          {r.grupos.map((g, i) => (
            <li key={i}>{g.miembros.length > 1 && <span className="nb-rep">×{g.miembros.length}</span>}<q>{g.rep.v.texto}</q></li>
          ))}
        </ol>
      ) : <p className="vacio">Sin comentarios para este dolor con estos filtros.</p>}
    </motion.div>
  );
}
