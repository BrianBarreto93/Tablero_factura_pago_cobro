// App.jsx · esqueleto: banner, dock de vistas, barra de filtros de vidrio, enrutado por #vista, teclado (1–6, ?, Esc), tema
// guardado, descarga de la base con los filtros activos, cajón de alarmas y recorrido guiado al entrar.
import {Component, useEffect, useMemo, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {AnimatePresence, LayoutGroup, MotionConfig, motion} from 'motion/react';
import {MULTI, alcanceTxt, estadoInicial, filtrosTxt, motor} from './logica.js';
import {etqMeses, f0, mesC, slug} from './formato.js';
import {Ico, Selector, TipProvider} from './ui.jsx';
import {Lista, MesPicker, encaja, pop, useFuera} from './filtros.jsx';
import {CajonAlertas, Resumen, VistaEstudio} from './vistas.jsx';
import {VistaVoces} from './voces.jsx';
import {Guia} from './guia.jsx';
import {Tutorial, mostrarAlEntrar} from './tutorial.jsx';
import {cargar} from './comentarios.js';
import {crear} from './exportar.js';
import banner from './banner.webp';   // Vite lo mete en el HTML

const D = window.DATOS;
const CLAVE_TEMA = 'fpc-tema';
const reducido = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const TABS = [
  {k: 'resumen', nom: 'Resumen'}, {k: 'factura', nom: 'Factura'}, {k: 'pago', nom: 'Pago'},
  {k: 'cobranza', nom: 'Cobranza'}, {k: 'voces', nom: 'Voces'}, {k: 'guia', nom: 'Guía'},
];

export default function App() {
  const ok = D && D.cubo && D.cubo.length && D.valores && D.valores.periodo.length;
  return (
    <MotionConfig reducedMotion="user">
      <TipProvider>
        <Escudo>{ok ? <Tablero /> : <SinDatos />}</Escudo>
      </TipProvider>
    </MotionConfig>
  );
}

// ------------------------------------------------------------ si una vista falla, el resto sigue y el mensaje dice qué hacer
class Escudo extends Component {
  constructor(p) { super(p); this.state = {error: null}; }
  static getDerivedStateFromError(error) { return {error}; }
  render() {
    const e = this.state.error;
    if (!e) return this.props.children;
    return (
      <div className="caida" role="alert">
        <h2>Esta vista no se pudo dibujar</h2>
        <p>Las demás vistas siguen disponibles en el menú. Vuelve a cargar la página; si se repite, comparte este detalle con quien mantiene el tablero:</p>
        <code>{String((e && e.message) || e)}</code>
        <button type="button" className="tour-btn prim" onClick={() => location.reload()}>Volver a cargar</button>
      </div>
    );
  }
}
function SinDatos() {
  return (
    <div className="caida" role="alert">
      <h2>Faltan los datos del tablero</h2>
      <p>Este archivo es la plantilla sin cifras. El tablero completo es <code>tablero/tablero_Factura.html</code> y lo arma <code>python -m etl.construir</code>.</p>
    </div>
  );
}

function Tablero() {
  const M = useMemo(() => motor(D), []);
  const PER = M.PER, P = PER.length;
  const deHash = () => {
    const h = location.hash.slice(1);
    return TABS.some((t) => t.k === h) ? h : 'resumen';
  };
  const [tab, setTab] = useState(deHash);
  const [st, setSt] = useState(() => estadoInicial(M));
  const [tema, setTema] = useState(() => document.documentElement.dataset.theme || 'light');
  const [marca, setMarca] = useState(null), [ancla, setAncla] = useState(null);
  const [alertasAbiertas, setAlertas] = useState(false);
  const [tour, setTour] = useState(mostrarAlEntrar);
  const [C, setC] = useState(null);
  const set = (o) => setSt((s) => Object.assign({}, s, o));
  const ms = st.meses;

  // comentarios: se preparan después del primer dibujo (tapar nombres toma un momento con miles de textos)
  useEffect(() => { const t = setTimeout(() => setC(cargar(D)), 60); return () => clearTimeout(t); }, []);
  useEffect(() => { const f = () => setTab(deHash()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  useEffect(() => { document.documentElement.dataset.theme = tema; try { localStorage.setItem(CLAVE_TEMA, tema); } catch (e) { /* sin almacenamiento */ } }, [tema]);
  useEffect(() => { document.title = TABS.filter((t) => t.k === tab)[0].nom + ' · Factura, pago y cobro · Claro'; }, [tab]);

  // ir a una vista; k = indicador que se resalta al llegar; anc = sección a la que se baja (dolores)
  const ir = (k, ind, anc) => {
    setTab(k);
    setAlertas(false);
    setMarca(ind || null);
    setAncla(anc || null);
    if (ind) setTimeout(() => setMarca(null), 2600);
    if (location.hash.slice(1) !== k) history.replaceState(null, '', '#' + k);
    if (!anc) window.scrollTo({top: 0, behavior: reducido() ? 'auto' : 'smooth'});
  };
  // Teclas: 1–6 vistas · ? recorrido (nada de esto mientras se escribe)
  useEffect(() => {
    const f = (e) => {
      if (tour) return;
      if (e.target.closest && e.target.closest('input, textarea, select')) return;
      if (e.key === '?') { setTour(true); return; }
      const n = +e.key;
      if (n >= 1 && n <= TABS.length && !e.ctrlKey && !e.metaKey && !e.altKey) ir(TABS[n - 1].k);
    };
    addEventListener('keydown', f);
    return () => removeEventListener('keydown', f);
  });

  // Clic en un mes de la tendencia: solo ese; con Ctrl/Mayús lo suma o lo quita (siempre queda al menos uno)
  const onMes = (i, sumar) => {
    let m = sumar ? (ms.indexOf(i) >= 0 ? ms.filter((x) => x !== i) : ms.concat([i])) : [i];
    if (!m.length) m = [i];
    set({meses: m.sort((a, b) => a - b)});
  };
  // Clic en una fila de ranking o «Filtrar» de una alarma: filtra a ese valor (otra vez = lo quita)
  const onFiltrar = (dim, v) => {
    if (dim === 'negocio' || dim === 'segmento') set({[dim]: st[dim] === v ? null : v});
    else set({[dim]: st[dim].indexOf(v) >= 0 ? st[dim].filter((x) => x !== v) : st[dim].concat([v])});
  };
  const hayFiltro = st.negocio != null || st.segmento != null || MULTI.some((x) => st[x[0]].length);
  const limpiar = () => set({negocio: null, segmento: null, region: [], casa: [], canal: []});

  const pm = useMemo(() => { const o = {}; o[M.FP] = M.porMes(st, M.FP); o[M.COB] = M.porMes(st, M.COB); return o; }, [st]);
  const al = useMemo(() => M.alarmas(st), [st]);
  // opciones de las cápsulas: encuestas de cada valor con los demás filtros (sin el propio)
  const opciones = (dim) => {
    const g = new Map(M.porDim(M.filas(st, {ignorar: dim}), dim).map((x) => [x.v, x.a.n]));
    return D.valores[dim].map((nom, v) => ({v, etq: nom, n: g.get(v) || 0})).filter((o) => o.etq !== 'No aplica' || o.n);
  };
  const version = ms.join(',') + '|' + [st.negocio, st.segmento, st.region.join('.'), st.casa.join('.'), st.canal.join('.')].join('|');
  const alcance = alcanceTxt(M, st) + (MULTI.some((x) => st[x[0]].length) ? ' · con filtros' : '');
  const c = {M, D, st, set, ms, per: PER, pm, C, al, irA: ir, marca, ancla, onMes, onFiltrar, version, alcance, etqM: etqMeses(PER, ms),
    alertasAbiertas, setAlertas, verGuia: () => setTour(true)};
  const fecha = String(D.generado).slice(0, 10).split('-').reverse().join('/');
  const negCol = {};
  negCol['t'] = 'var(--rojo)';
  M.NEG.forEach((n, h) => { negCol[h] = n === 'Hogar' ? 'var(--s-hog)' : 'var(--s-mov)'; });

  return (
    <div className="app">
      {/* Banner de marca completo (logo y personas): el título va entre el logo y las personas */}
      <header className="cab">
        <img className="cab-img" src={banner} width="3840" height="269" alt="Claro" />
        <div className="cab-t">
          <h1>Factura, pago y cobro</h1>
          <p>Dirección de experiencia a clientes</p>
        </div>
        <div className="sello"><span>Actualizado</span><b>{fecha}</b><small>{mesC(PER[0])} a {mesC(PER[P - 1])} · {P} meses</small></div>
      </header>

      <Dock tab={tab} ir={ir} />

      <div className="barra">
        <MesPicker per={PER} ms={ms} onMeses={(m) => set({meses: m})} />
        <div className="f-seg" data-tour="negocio">
          <span className="f-mes-et">Negocio</span>
          <Selector id="neg-on" aria="Negocio" val={st.negocio == null ? 't' : st.negocio} set={(v) => set({negocio: v === 't' ? null : v})} colores={negCol}
            ops={[['t', 'Todos']].concat(M.NEG.map((n, h) => [h, n]))} />
        </div>
        <Lista nombre="Segmento" todos="Todos" ops={opciones('segmento')} sel={st.segmento == null ? [] : [st.segmento]} onSel={(v) => set({segmento: v.length === 1 ? v[v.length - 1] : null})} />
        <Lista nombre="Región" ops={opciones('region')} sel={st.region} onSel={(v) => set({region: v})} />
        <Lista nombre="Casa de cobro" ops={opciones('casa')} sel={st.casa} onSel={(v) => set({casa: v})} nota="Solo cobranza tiene casa de cobro." />
        <Lista nombre="Canal" todos="Todos" ops={opciones('canal')} sel={st.canal} onSel={(v) => set({canal: v})} buscador nota="Canal por el que se enteró del cobro (cobranza)." />
        <AnimatePresence>
          {hayFiltro && (
            <motion.button type="button" className="limpiar" initial={{opacity: 0, scale: 0.8}} animate={{opacity: 1, scale: 1}} exit={{opacity: 0, scale: 0.8}} onClick={limpiar}>
              Limpiar
            </motion.button>
          )}
        </AnimatePresence>
        <div className="barra-der">
          <Descarga M={M} st={st} />
          <button type="button" className="btn-tema btn-guia" onClick={() => setTour(true)} aria-label="Ver el recorrido guiado" title="Recorrido guiado (tecla ?)">
            <span aria-hidden="true">?</span>
          </button>
          <button type="button" className="btn-tema" onClick={() => setTema(tema === 'dark' ? 'light' : 'dark')} aria-label={tema === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}>
            <Ico k={tema === 'dark' ? 'sol' : 'luna'} />
          </button>
        </div>
      </div>

      <main className="escena">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={tab} role="tabpanel" id={'p-' + tab} aria-labelledby={'t-' + tab} className="vista"
            initial={{opacity: 0, y: 12}} animate={{opacity: 1, y: 0}} exit={{opacity: 0, y: -8}} transition={{duration: 0.22}}>
            <Escudo key={tab}>
              {tab === 'resumen' ? <Resumen c={c} />
                : tab === 'voces' ? <VistaVoces c={c} />
                  : tab === 'guia' ? <Guia c={c} />
                    : <VistaEstudio c={c} v={tab} />}
            </Escudo>
          </motion.div>
        </AnimatePresence>
      </main>

      {createPortal(<AnimatePresence>{alertasAbiertas && <CajonAlertas c={c} />}</AnimatePresence>, document.body)}
      <Tutorial abierto={tour} cerrar={() => setTour(false)} preparar={() => { setAlertas(false); if (tab !== 'resumen') ir('resumen'); window.scrollTo(0, 0); }} />
    </div>
  );
}

// ------------------------------------------------------------ menú de vistas: dock a la izquierda que se abre al pasar (abajo en celular)
function Dock({tab, ir}) {
  return (
    <nav className="dock" aria-label="Vistas" data-tour="vistas">
      <LayoutGroup id="dock">
        <div role="tablist" aria-orientation="vertical">
          {TABS.map((t, i) => {
            const on = tab === t.k;
            return (
              <button type="button" key={t.k} role="tab" id={'t-' + t.k} aria-controls={'p-' + t.k} aria-selected={on} tabIndex={on ? 0 : -1}
                onClick={() => ir(t.k)} title={t.nom + ' · tecla ' + (i + 1)}
                onKeyDown={(e) => {
                  const j = ['ArrowDown', 'ArrowRight'].indexOf(e.key) >= 0 ? (i + 1) % TABS.length : ['ArrowUp', 'ArrowLeft'].indexOf(e.key) >= 0 ? (i - 1 + TABS.length) % TABS.length : -1;
                  if (j >= 0) { e.preventDefault(); ir(TABS[j].k); document.getElementById('t-' + TABS[j].k).focus(); }
                }}>
                {on && <motion.span className="dock-on" layoutId="dock-on" transition={{type: 'spring', stiffness: 420, damping: 34}} />}
                <Ico k={t.k} />
                <span className="dock-t">{t.nom}<small>{i + 1}</small></span>
              </button>
            );
          })}
        </div>
      </LayoutGroup>
    </nav>
  );
}

// ------------------------------------------------------------ descarga de la base (va dentro del HTML): Excel, CSV o Parquet con los
// filtros activos, del mes elegido o de todos; se puede detener. Sin datos personales.
const lineaCSV = (f) => f.map((v) => (v == null ? '' : String(v))).map((v) => (/[;"\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v)).join(';');
function Descarga({M, st}) {
  const [abierto, setAbierto] = useState(false), [alc, setAlc] = useState('mes'), [fmt, setFmt] = useState('xlsx'), [est, setEst] = useState(null);
  const ref = useRef(null), parar = useRef(false);
  useFuera(abierto && !(est && est.t === 'trabajando'), ref, () => setAbierto(false));
  const B = D.base, ps = alc === 'mes' ? st.meses.map((i) => M.PER[i]).filter((p) => B.periodos.indexOf(p) >= 0) : B.periodos;
  const n = abierto ? M.sumar(M.filas(st, alc === 'mes' ? {} : {periodo: null})).n : 0;
  const nombre = () => {
    const f = [st.negocio != null ? slug(M.NEG[st.negocio]) : '', st.segmento != null ? slug(M.V.segmento[st.segmento]) : ''].concat(MULTI.filter((x) => st[x[0]].length).map((x) => st[x[0]].map((i) => slug(M.V[x[0]][i])).join('-'))).filter(Boolean);
    return 'factura_pago_cobro_base_' + ps[0] + (ps.length > 1 ? '_a_' + ps[ps.length - 1] : '') + (f.length ? '_' + f.join('_').slice(0, 80) : '') + '.' + fmt;
  };
  const bajar = async () => {
    if (est && est.t === 'trabajando') { parar.current = true; return; }
    parar.current = false;
    try {
      const cols = B.columnas, ci = (c) => cols.indexOf(c), conds = [];
      if (st.negocio != null) { const j = ci(B.filtro.negocio), v = M.NEG[st.negocio]; conds.push((r) => r[j] === v); }
      if (st.segmento != null && B.filtro.segmento) { const j = ci(B.filtro.segmento), v = M.V.segmento[st.segmento]; conds.push((r) => r[j] === v); }
      MULTI.forEach((x) => { const k = x[0]; if (st[k].length && B.filtro[k]) { const j = ci(B.filtro[k]), vs = st[k].map((i) => M.V[k][i]); conds.push((r) => vs.indexOf(r[j]) >= 0); } });
      const w = crear(fmt, cols);
      let tot = 0;
      for (let i = 0; i < ps.length; i++) {
        setEst({t: 'trabajando', p: (i / ps.length) * 100, m: 'Preparando ' + Math.round((i / ps.length) * 100) + ' %'});
        await new Promise((ok) => setTimeout(ok, 0));
        if (parar.current) { setEst({t: 'error', m: 'Descarga detenida'}); return; }
        const rows = (window.BASE[ps[i]] || []).filter((r) => conds.every((cd) => cd(r)));
        for (let j = 0; j < rows.length; j += 5000) await w.agregar(rows.slice(j, j + 5000).map(lineaCSV));
        tot += rows.length;
      }
      setEst({t: 'trabajando', p: 100, m: 'Generando archivo…'});
      const blob = await w.cerrar(), a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = nombre(); a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      setEst({t: 'listo', m: 'Listo: ' + f0(tot) + ' filas'});
    } catch (e) {
      console.warn(e);
      setEst({t: 'error', m: 'No se pudo generar el archivo'});
    }
    setTimeout(() => setEst(null), 3500);
  };
  const trabajando = est && est.t === 'trabajando';
  return (
    <div className="dl" ref={ref}>
      <button type="button" className="btn-tema" aria-haspopup="dialog" aria-expanded={abierto} onClick={() => setAbierto(!abierto)} aria-label="Descargar la base de encuestas" title="Descargar la base de encuestas">
        <Ico k="descargar" />
      </button>
      <AnimatePresence>
        {abierto && (
          <motion.div className="pop pop-dl" ref={encaja} role="dialog" aria-label="Descargar base de encuestas" {...pop}>
            <h4>Descargar base de encuestas</h4>
            <div><span className="f-mes-et">Meses</span>
              <Selector id="dl-a" aria="Meses" val={alc} set={setAlc} ops={[['mes', etqMeses(M.PER, st.meses)], ['todos', 'Todos (' + mesC(B.periodos[0]) + ' a ' + mesC(B.periodos[B.periodos.length - 1]) + ')']]} /></div>
            <div><span className="f-mes-et">Formato</span>
              <Selector id="dl-f" aria="Formato" val={fmt} set={setFmt} ops={[['xlsx', 'Excel', 'Libro de Excel (.xlsx)'], ['csv', 'CSV', 'Texto separado por punto y coma'], ['parquet', 'Parquet', 'Columnar y comprimido, para Python o Power BI']]} /></div>
            <p className="resumen-dl"><b>{f0(n)} encuestas</b> · {filtrosTxt(M, st)}</p>
            <button type="button" className={'ir-dl' + (trabajando ? ' trabajando' : '')} disabled={!n || !ps.length} onClick={bajar} style={{'--p': (est && est.p != null ? est.p : 0) + '%'}}>
              <span>{trabajando ? est.m + ' · Detener descarga' : est ? est.m : 'Descargar ' + (fmt === 'xlsx' ? 'Excel' : fmt.toUpperCase())}</span>
            </button>
            <p className="nota">Una fila por encuesta con notas, motivos, segmentos y comentarios. Sin datos personales: no trae nombre, cédula, teléfono ni analista; los comentarios van con [nombre], [#] y [correo] tapados.</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
