// vistas.jsx · Resumen (KPI por estudio que llevan a su vista + tarjeta de Alarmas, tendencia de NPS, Facilidad y CSAT, tabla mes a mes
// y dolores generales)
// y las vistas de estudio Factura, Pago y Cobranza (encabezado con aurora, KPI con anillo, gráficos, dolores de esa vista, voz del
// cliente y ranking). Las fórmulas están en logica.js.
import {useEffect, useMemo, useRef, useState} from 'react';
import {motion} from 'motion/react';
import {etqCorta, f0, fN, mesC, mesL} from './formato.js';
import {anterior, margenDe} from './logica.js';
import {Anillo, Cuenta, Ico, Info, Kpi, Selector, Spark, Tendencia, Var, useTip} from './ui.jsx';
import {Apiladas, Divergente, Paletas, Radial, Ranking, Waffle} from './graficos.jsx';
import {TablaInd} from './tabla.jsx';
import {Dolores} from './dolores.jsx';
import {Carrusel} from './voces.jsx';

const Em = ({children}) => <em className="em">{children}</em>;
export function Hero({paso, titulo, children, extra}) {
  return (
    <section className="hero">
      <div className="aurora" aria-hidden="true"><i /><i /><i /></div>
      <span className="paso">{paso}</span>
      <h2>{titulo}</h2>
      {children && <p className="lede">{children}</p>}
      {extra}
    </section>
  );
}
export function Panel({titulo, sub, children, className = '', der, tour, id}) {
  return (
    <section className={'panel ' + className} data-tour={tour} id={id}>
      <header>
        <div><h3>{titulo}</h3>{sub && <p className="sub">{sub}</p>}</div>
        {der}
      </header>
      {children}
    </section>
  );
}
const sufK = (M, k) => (M.IND[k].suf === 'pts' ? ' pts' : ' %');
// cifra, anterior y variación de un indicador con los filtros (pm = sumas por mes de su estudio)
function cifra(M, pm, ms, k) {
  const I = M.IND[k], P = pm[I.proc], ant = anterior(ms);
  const r = I.calc(M.enMeses(P, ms)), rA = ant ? I.calc(M.enMeses(P, ant)) : null;
  const d = r && rA ? r.v - rA.v : null;
  return {I, r, rA, d, sig: d != null && Math.abs(d) > margenDe(r, rA), ant,
    pts: P.map((a, i) => { const x = I.calc(a); return x && x.n ? {i, v: x.v} : null; }).filter(Boolean)};
}

// último mes con respuestas de un estudio (para ofrecerlo cuando el elegido no tiene)
const ultimoCon = (P) => { for (let i = P.length - 1; i >= 0; i--) if (P[i].n) return i; return null; };

// ============================================================ RESUMEN
const BANDA = [
  {k: 'fp', t: 'Factura y pago', s: 'NPS · CSAT · Facilidad', ks: ['nps', 'fsat', 'ces1', 'psat', 'ces2']},
  {k: 'cob', t: 'Cobranza', s: 'CSAT', ks: ['cinf', 'ctra']},
];
const COL_FAM = {nps: 'var(--c-nps)', ces: 'var(--c-ces)', csat: 'var(--c-csat)'};
export function Resumen({c}) {
  const {M, st, ms, per, onMes, version, alcance, etqM} = c;
  const [est, setEst] = useState('t'), [dv, setDv] = useState('fp');
  const proc = est === 't' ? null : est === 'fp' ? M.FP : M.COB;
  const pt = useMemo(() => M.porMes(st, proc), [st, proc]);
  const series = ['nps', 'ces', 'csat'].map((f) => ({k: f, nombre: M.FAM[f].nombre, color: COL_FAM[f], suf: M.FAM[f].suf, def: M.FAM[f].def,
    pts: pt.map((a, i) => { const r = M.calcFam(f, a); return r && r.n ? {i, v: r.v, n: r.n} : null; }).filter(Boolean)}));
  let k0 = 0;
  return (
    <>
      <div className="res-cab">
        <span className="paso">Resumen · {etqM} · {alcance}</span>
        <span className="nota">Clic en una tarjeta para abrir su estudio</span>
      </div>
      <div className="banda" data-tour="kpis">
        {BANDA.map((g) => (
          <section key={g.k} className={'est est-' + g.k} aria-label={'Estudio ' + g.t}>
            <h3 className="est-t"><span>{g.t}</span><small>{g.s}</small></h3>
            <div className="est-k" style={{gridTemplateColumns: 'repeat(' + g.ks.length + ',minmax(0,1fr))'}}>
              {g.ks.map((k) => <KpiInd key={k} c={c} k={k} i={k0++} />)}
            </div>
          </section>
        ))}
        <section className="est est-al" aria-label="Alarmas">
          <h3 className="est-t"><span>Alarmas</span><small>ambos</small></h3>
          <KpiAlertas c={c} />
        </section>
      </div>
      <Panel titulo="Tendencia de NPS, Facilidad y CSAT" className="p-tend" tour="tendencia"
        sub={<>Mes a mes · {alcance} · Facilidad y CSAT combinan las respuestas de sus preguntas{est === 'cob' ? ' · cobranza solo pregunta CSAT' : ''} · clic en un mes para verlo</>}
        der={<Selector id="tend-est" aria="Estudio" val={est} set={setEst} ops={[['t', 'Ambos estudios'], ['fp', 'Factura y pago'], ['cob', 'Cobranza']]} />}>
        <Tendencia series={series} vol={pt.map((a) => a.n)} per={per} sel={ms} onMes={onMes} nmin={M.NMIN} version={version + est} alto={200} />
      </Panel>
      <Panel titulo="Indicadores mes a mes" className="p-tabla" sub={<>{alcance} · clic en un indicador para abrir su vista</>}>
        <TablaInd c={c} />
      </Panel>
      <Dolores c={c} vista={dv} herr={<Selector id="dol-est" aria="Estudio de los dolores" val={dv} set={setDv} ops={[['fp', 'Factura y pago'], ['cobranza', 'Cobranza']]} />} />
    </>
  );
}

function KpiInd({c, k, i}) {
  const {M, ms, per, pm, irA, marca, version} = c, x = cifra(M, pm, ms, k), I = x.I, vista = M.vistas[I.vista];
  const ir = () => irA(I.vista, k);
  return (
    <Kpi i={i} version={version} className={'kpi-s' + (marca === k ? ' brilla' : '')} role="link" tabIndex={0} aria-label={I.corto + ': abrir la vista ' + vista.nombre}
      onClick={ir} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ir(); } }}>
      <span className="et">{I.corto}<Info>{I.nombre}. {I.def}</Info></span>
      <span className="v"><Cuenta v={x.r ? x.r.v : null} d={1} suf={I.suf === 'pts' ? 'pts' : '%'} /></span>
      <Spark pts={x.pts} n={per.length} sel={ms} alto={30} halo />
      <span className="pie">
        {x.r ? <Var d={x.d} unidad={M.unidad(k)} sig={x.sig} /> : <span className="nota">sin respuestas{ultimoCon(pm[I.proc]) != null ? ' · último: ' + mesC(per[ultimoCon(pm[I.proc])]) : ''}</span>}
        {x.r && <span className={'kn' + (x.r.n < M.NMIN ? ' baja' : '')} title={'Respuestas válidas · margen ± ' + fN(x.r.ic, 1)}>n {f0(x.r.n)}</span>}
      </span>
      <span className="kpi-ir">{vista.nombre}<Ico k="ir" /></span>
    </Kpi>
  );
}

// ------------------------------------------------------------ tarjeta de alarmas (late con críticas; abre el cajón)
const NIV = {critica: {nom: 'Crítica', pl: 'críticas'}, seguimiento: {nom: 'A vigilar', pl: 'a vigilar'}, mejora: {nom: 'Mejora', pl: 'mejoras'}};
function KpiAlertas({c}) {
  const {al, alertasAbiertas, setAlertas, version} = c;
  const n = (k) => al.filter((a) => a.nivel === k).length, cr = n('critica');
  const top = al.length ? al[0].nivel : 'ok', abrir = () => setAlertas(true);
  return (
    <Kpi i={8} version={version} className={'kpi-al ' + top} role="button" tabIndex={0} aria-haspopup="dialog" aria-expanded={alertasAbiertas} data-tour="alertas"
      onClick={abrir} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrir(); } }}>
      <span className="et"><Ico k="alerta" />Alarmas<Info>{REGLAS}</Info></span>
      <span className="v"><Cuenta v={cr} d={0} /><small>{cr === 1 ? 'crítica' : 'críticas'}</small></span>
      <span className="niveles">{al.length ? Object.keys(NIV).filter((k) => n(k)).map((k) => <i key={k} className={k}>{n(k)} {n(k) === 1 ? NIV[k].nom.toLowerCase() : NIV[k].pl}</i>) : <i className="ok">sin alarmas</i>}</span>
      {al.length > 0 && <span className="kal-top" title={al[0].tit}>{al[0].tit}</span>}
      <span className="pie"><b>Ver todas</b><Ico k="ir" /></span>
    </Kpi>
  );
}
const REGLAS = (
  <>
    Una diferencia cuenta solo si sale del margen de error al 95 % de las dos cifras juntas.<br />
    <b>Crítica</b>: un indicador, o un negocio, segmento o región (n ≥ 30), cae frente al periodo anterior; las encuestas caen 50 % o más.<br />
    <b>A vigilar</b>: tres meses seguidos bajando o el valor más bajo de la serie; un segmento bajo el total de su estudio; un dolor que sube; encuestas ±25 % frente al promedio.<br />
    <b>Mejora</b>: un indicador sube frente al periodo anterior.
  </>
);
export function CajonAlertas({c}) {
  const {M, al, setAlertas, irA, onFiltrar, etqM, alcance} = c, cerrar = () => setAlertas(false);
  const [tab, setTab] = useState('pri'), ref = useRef(null);
  useEffect(() => {
    const f = (e) => { if (e.key === 'Escape') cerrar(); };
    addEventListener('keydown', f);
    if (ref.current) ref.current.focus();
    return () => removeEventListener('keydown', f);
  }, []);
  const grupos = {pri: al.filter((a) => a.nivel === 'critica'), mej: al.filter((a) => a.nivel === 'mejora'), seg: al.filter((a) => a.nivel === 'seguimiento'), todas: al};
  const lista = grupos[tab];
  return (
    <>
      <motion.div className="velo" onClick={cerrar} initial={{opacity: 0}} animate={{opacity: 1}} exit={{opacity: 0}} />
      <motion.aside className="cajon" role="dialog" aria-modal="true" aria-label="Alarmas"
        initial={{x: '100%'}} animate={{x: 0}} exit={{x: '100%'}} transition={{type: 'spring', stiffness: 320, damping: 34}}>
        <header>
          <div><span className="paso">Alarmas · {alcance}</span><h3>{etqM}</h3></div>
          <button type="button" className="x" ref={ref} onClick={cerrar} aria-label="Cerrar alarmas"><Ico k="cerrar" /></button>
        </header>
        <Selector id="al-tab" aria="Tipo de alarma" val={tab} set={setTab}
          ops={[['pri', 'Críticas ' + grupos.pri.length], ['mej', 'Mejoras ' + grupos.mej.length], ['seg', 'A vigilar ' + grupos.seg.length], ['todas', 'Todas ' + grupos.todas.length]]} />
        {lista.length ? (
          <ol className="al-lista">
            {lista.map((a, k) => (
              <motion.li key={a.tit + k} className={'al ' + a.nivel} initial={{opacity: 0, x: 14}} animate={{opacity: 1, x: 0}} transition={{delay: 0.03 * k}}>
                <i className="al-p" aria-hidden="true" />
                <div className="al-x">
                  <div className="al-t">{a.tit}</div>
                  <p>{a.det}</p>
                  <p className="al-tags"><span className={'tag ' + (a.tipo === 'Dato' ? 'dato' : a.tipo === 'Hipótesis' ? 'hip' : 'ctx')}>{a.tipo === 'Encuestas' ? 'Contexto' : a.tipo}</span><span className="tag">{M.PROC[a.e]}</span></p>
                </div>
                <div className="al-b">
                  {a.filtro && <button type="button" className="al-f" onClick={() => { cerrar(); onFiltrar(a.filtro.dim, a.filtro.v); }}><Ico k="filtro" />Filtrar</button>}
                  {a.k && <button type="button" className="al-f" onClick={() => { cerrar(); irA(M.IND[a.k].vista, a.k); }}>Ver {M.vistas[M.IND[a.k].vista].nombre}</button>}
                  {a.vista && <button type="button" className="al-f" onClick={() => { cerrar(); irA(a.vista, null, 'dolores'); }}>Ver dolores</button>}
                </div>
              </motion.li>
            ))}
          </ol>
        ) : <p className="al-ok"><b>Nada en esta pestaña.</b> {tab === 'pri' ? 'Ninguna cifra cae fuera del margen de error.' : ''}</p>}
        <footer className="al-pie"><p className="nota">{REGLAS}</p><p className="nota">Dato = cifra medida · Hipótesis = posible causa (dolores) · Contexto = volumen de encuestas.</p></footer>
      </motion.aside>
    </>
  );
}

// ============================================================ VISTAS DE ESTUDIO
const DIM_FP = [['region', 'Región'], ['negocio', 'Negocio'], ['segmento', 'Segmento']];
const DIM_COB = [['canal', 'Canal'], ['casa', 'Casa de cobro'], ['negocio', 'Negocio']];
export const CONF = {
  factura: {kpis: ['nps', 'fsat', 'ces1', 'va'], lentes: ['det', 'pro', 'vano', 'fdif', 'fmal', 'fbien'], rk: ['nps', 'ces1'], dims: DIM_FP, sub: 'Recomendación, valor facturado y facilidad para entender la factura'},
  pago: {kpis: ['psat', 'ces2', 'rap', 'seg'], lentes: ['pdif', 'pmal', 'rap1', 'seg1', 'pbien', 'pfac'], rk: ['psat', 'ces2'], dims: DIM_FP, sub: 'Satisfacción y facilidad para pagar, rapidez y seguridad'},
  cobranza: {kpis: ['cinf', 'ctra', 'clar'], lentes: ['imal', 'tmal', 'cnoc', 'ibien', 'tbien'], rk: ['cinf', 'ctra'], dims: DIM_COB, sub: 'Información del cobro, trato en la gestión y claridad'},
};

export function VistaEstudio({c, v}) {
  const {M, st, ms, per, pm, alcance, etqM, onFiltrar} = c, F = CONF[v], VI = M.vistas[v], P = M.PROC.indexOf(VI.proceso);
  const idx = useMemo(() => M.filas(st, {proceso: P}), [st, P]);
  const a = useMemo(() => M.sumar(idx), [idx]);
  // los gráficos muestran solo el total con los filtros; la cifra de su indicador va al lado del título
  const gr = [{nombre: st.negocio == null ? 'Total' : M.NEG[st.negocio], a}];
  const vt = (k) => <span className="tit-v">{M.fmt(k, M.IND[k].calc(a))}</span>;
  const x0 = cifra(M, pm, ms, F.kpis[0]), dol = useMemo(() => M.calcDolores(M.filasDolor(st, v), v), [st, v]);
  const top = dol.dol.filter((d) => d.n && d.rieles[0].pts != null).sort((p, q) => q.rieles[0].pts - p.rieles[0].pts)[0];
  const etA = x0.ant ? etqCorta(per, x0.ant) : null, u = M.unidad(F.kpis[0]);
  const g5 = (k) => gr.map((g) => ({nombre: g.nombre, cuentas: [1, 2, 3, 4, 5].map((i) => g.a[k + '_' + i])}));
  const g3 = (k) => gr.map((g) => ({nombre: g.nombre, cuentas: [1, 2, 3].map((i) => g.a[k + '_' + i])}));
  useEffect(() => {
    if (c.ancla) { const el = document.getElementById(c.ancla); if (el) setTimeout(() => el.scrollIntoView({block: 'start', behavior: 'smooth'}), 250); }
  }, [c.ancla]);
  return (
    <>
      <Hero paso={VI.nombre + ' · estudio ' + VI.proceso + ' · ' + alcance + ' · ' + etqM}
        titulo={x0.r ? <>{x0.I.corto} <Em>{M.fmt(F.kpis[0], x0.r)}</Em></> : <>Sin respuestas de {VI.nombre.toLowerCase()} en {etqM}</>}
        extra={!x0.r && ultimoCon(pm[P]) != null && (
          <p className="lede">El estudio {VI.proceso.toLowerCase()} aún no tiene encuestas en este corte. <button type="button" className="btn-s" onClick={() => c.set({meses: [ultimoCon(pm[P])]})}>Ver {mesL(per[ultimoCon(pm[P])])}</button></p>
        )}>
        {x0.r && (
          <>
            {x0.d == null ? 'Sin un periodo anterior igual para comparar' : <>{!x0.sig ? 'Estable' : x0.d > 0 ? 'Sube' : 'Baja'} <b>{(x0.d > 0 ? '+' : '') + fN(x0.d, 1)} {u}</b> frente a {etA} ({M.fmt(F.kpis[0], x0.rA)}){!x0.sig ? ', dentro del margen de error' : ''}</>}
            {', con '}<b>{f0(x0.r.n)}</b> respuestas. {F.sub}.
            {top && <> El dolor que más pesa: <b>«{M.catalogo[top.k].titulo}»</b>, lo vive el {fN(top.pct, 1)} % y vale <b>{fN(top.rieles[0].pts, 1)} {M.unidad(dol.rieles[0][0])}</b> de {M.IND[dol.rieles[0][0]].corto}.</>}
          </>
        )}
      </Hero>
      <div className={'kpis k' + F.kpis.length} data-tour="kpis-est">
        {F.kpis.map((k, i) => <KpiEst key={k} c={c} k={k} i={i} a={a} />)}
      </div>

      {v === 'factura' && (
        <>
          <div className="g g-2">
            <Panel titulo={<>¿Recomendarían a Claro?{vt('nps')}</>} sub="Cada cuadrito es 1 % de quienes respondieron la recomendación (0 a 10)">
              <Waffle grupos={gr.map((g) => ({nombre: g.nombre, cuentas: [g.a.det, g.a.nps_val - g.a.det - g.a.prom, g.a.prom]}))} etiquetas={['Detractores 0–6', 'Neutros 7–8', 'Promotores 9–10']} tonos={[0.05, 0.5, 0.95]} />
            </Panel>
            <Panel titulo={<>¿Los valores cuadran con el plan?{vt('va')}</>} sub="% que dice que los valores de la factura van de acuerdo con su plan">
              <Waffle grupos={gr.map((g) => ({nombre: g.nombre, cuentas: [g.a.va_no, g.a.va_si]}))} etiquetas={['No cuadran', 'Sí cuadran']} tonos={[0.05, 0.95]} />
            </Panel>
          </div>
          <Panel titulo="¿Qué tan fácil es entender la factura?" sub="De 1 a 5, centrado en el 3: a la izquierda lo difícil, a la derecha lo fácil · abajo, la satisfacción con el valor facturado">
            <div className="g g-2 sin-g"><div><h4 className="sub-t">Facilidad para entender{vt('ces1')}</h4><Divergente grupos={g5('ces1')} /></div><div><h4 className="sub-t">Satisfacción con el valor facturado{vt('fsat')}</h4><Divergente grupos={g5('fsat')} /></div></div>
          </Panel>
          <div className="g g-2">
            <Motivos c={c} k="va" idx={idx} titulo="Por qué no cuadran los valores" sub="Motivos de quienes dicen que no" />
            <Motivos c={c} k="ces1" idx={idx} titulo="Qué cuesta entender de la factura" sub="Motivos de quienes califican 1 a 3" />
          </div>
        </>
      )}
      {v === 'pago' && (
        <>
          <div className="g g-2">
            <Panel titulo="¿Qué tan fácil es pagar?" sub="De 1 a 5, centrado en el 3 · abajo, la satisfacción con el pago">
              <h4 className="sub-t">Facilidad para pagar{vt('ces2')}</h4><Divergente grupos={g5('ces2')} />
              <h4 className="sub-t">Satisfacción con el pago{vt('psat')}</h4><Divergente grupos={g5('psat')} />
            </Panel>
            <Panel titulo="Rapidez y seguridad al pagar" sub="Escala de 1 a 3: el 1 es la respuesta mala; el indicador es el % que da 2 o 3">
              <h4 className="sub-t">Rapidez{vt('rap')}</h4><Apiladas grupos={g3('rap')} etiquetas={['1 · la peor', '2', '3 · la mejor']} tonos={[0.05, 0.75, 0.95]} />
              <h4 className="sub-t">Seguridad{vt('seg')}</h4><Apiladas grupos={g3('seg')} etiquetas={['1 · la peor', '2', '3 · la mejor']} tonos={[0.05, 0.75, 0.95]} />
            </Panel>
          </div>
          <div className="g g-3">
            <Motivos c={c} k="ces2" idx={idx} titulo="Qué hace difícil pagar" sub="Motivos de quienes califican 1 a 3" />
            <Motivos c={c} k="rap" idx={idx} titulo="Por qué el pago es lento" sub="Motivos de quienes califican 1" />
            <Motivos c={c} k="seg" idx={idx} titulo="Por qué el pago no da confianza" sub="Motivos de quienes califican 1" />
          </div>
        </>
      )}
      {v === 'cobranza' && (
        <div className="g g-2">
          <Panel titulo="Información y trato en la gestión de cobro" sub="De 1 a 5, centrado en el 3">
            <h4 className="sub-t">Satisfacción con la información{vt('cinf')}</h4><Divergente grupos={g5('cinf')} />
            <h4 className="sub-t">Satisfacción con el trato{vt('ctra')}</h4><Divergente grupos={g5('ctra')} />
            <Claridad c={c} />
          </Panel>
          <Panel titulo="¿Fue clara la información? ¿Por dónde llegó?" sub={'Claridad de 1 a 5 · canal por el que se enteró del cobro, % de ' + f0(a.n) + ' encuestas'}>
            <h4 className="sub-t">Claridad{vt('clar')}</h4><Divergente grupos={g5('clar')} />
            <Radial items={M.porDim(idx, 'canal').filter((x) => x.nombre !== 'No aplica').map((x) => ({nombre: x.nombre, c: x.a.n})).sort((p, q) => q.c - p.c)} base={a.n} />
          </Panel>
        </div>
      )}

      <div id="dolores"><Dolores c={c} vista={v} /></div>
      <Carrusel c={c} lentes={F.lentes} proc={P} />
      <div className="g g-2">
        {F.rk.map((k) => (
          <Panel key={k} titulo={M.IND[k].corto + ' por segmento'} sub="Clic en una fila para filtrar todo el tablero · gris = menos de 30 respuestas">
            <Ranking M={M} st={st} idx={idx} k={k} dims={F.dims} onFiltrar={onFiltrar} />
          </Panel>
        ))}
      </div>
    </>
  );
}

function KpiEst({c, k, i, a}) {
  const {M, ms, per, pm, marca, version} = c, x = cifra(M, pm, ms, k), I = x.I, cr = k !== 'nps' && I.proc === M.FP ? M.corr(k, a) : null, tip = useTip();
  return (
    <Kpi i={i} version={version} className={'kpi-e' + (marca === k ? ' brilla' : '')}>
      <span className="et">{I.corto}<Info>{I.nombre}. {I.def}</Info></span>
      <div className="kpi-fila">
        <Anillo v={x.r ? x.r.v : null} min={I.min} max={I.max} etq={I.suf === 'pts' ? 'pts' : '%'} color={i ? 'var(--ink)' : 'var(--rojo)'} />
        <div className="kpi-d">
          {x.r ? <Var d={x.d} unidad={M.unidad(k)} sig={x.sig} /> : <span className="nota">sin respuestas</span>}
          {x.r && <span className="kn">n {f0(x.r.n)} · ± {fN(x.r.ic, 1)}</span>}
          {cr && <span className={'corr ' + (Math.abs(cr.r) >= 0.5 ? 'fuerte' : Math.abs(cr.r) >= 0.3 ? 'moderada' : 'baja')}
            {...tip(<><div className="t">Correlación con el NPS: {fN(cr.r, 2)}</div>Pearson entre la nota de este indicador y la recomendación de 0 a 10, encuesta por encuesta ({f0(cr.n)} pares). ≥ 0,50 fuerte · 0,30 a 0,49 moderada · menos de 0,30 baja. Correlación no es causa.</>)}>r NPS {fN(cr.r, 2)}</span>}
        </div>
      </div>
      <Spark pts={x.pts} n={per.length} sel={ms} alto={30} halo />
      {x.ant && x.rA && <span className="pie nota">{etqCorta(per, x.ant)}: {M.fmt(k, x.rA)}</span>}
    </Kpi>
  );
}

// Motivos cerrados: solo Móvil, que trae el texto de la opción; Hogar trae un código sin catálogo y no se muestra hasta revisarlo
function Motivos({c, k, idx, titulo, sub}) {
  const {M, st} = c, H = M.NEG.indexOf('Hogar'), Mo = M.NEG.indexOf('Móvil');
  const ixM = idx.filter((i) => M.D.cubo[i][M.DI.negocio] === Mo);
  const bM = M.sumar(ixM)['mot_' + k];
  return (
    <Panel titulo={titulo} sub={sub + (bM ? ' · Móvil: % sobre ' + f0(bM) + ' encuestas con motivo (puede elegir varios)' : '')}>
      {bM ? <Paletas items={M.motivos(k, ixM)} base={bM} /> : <p className="vacio">{st.negocio === H ? 'Los motivos de Hogar vienen en código y están en revisión.' : 'Sin motivos con estos filtros'}</p>}
    </Panel>
  );
}

// Hallazgo de cobranza: la satisfacción con la información según qué tan clara le pareció al cliente
function Claridad({c}) {
  const {M, st} = c, NC = ['No clara · 1–2', 'Neutra · 3', 'Clara · 4–5'];
  const g = useMemo(() => (window.BASE ? {i: M.porClaridad(st, window.BASE, 'cinf'), t: M.porClaridad(st, window.BASE, 'ctra')} : null), [st]);
  if (!g) return null;
  const sat = (x) => { const n = x.reduce((p, q) => p + q, 0); return n >= M.NMIN ? fN(((x[3] + x[4]) / n) * 100, 0) + ' %' : null; };
  const si = [sat(g.i[2]), sat(g.t[2])], no = [sat(g.i[0]), sat(g.t[0])];
  return (
    <div className="hallazgo">
      <h4 className="sub-t">Hallazgo: la claridad decide la satisfacción</h4>
      {si[0] && no[0] && <p className="lede-s">Cuando la información le parece <b>clara</b>, el <b>{si[0]}</b> queda satisfecho con ella{si[1] && <> y el {si[1]} con el trato</>}; cuando <b>no es clara</b>, solo el <b>{no[0]}</b>{no[1] && <> y el {no[1]}</>}.</p>}
      <Divergente grupos={[2, 1, 0].map((i) => ({nombre: NC[i], cuentas: g.i[i]}))} />
      <p className="nota">Satisfacción con la información (1 a 5) de cada grupo de claridad, encuesta por encuesta.</p>
    </div>
  );
}
