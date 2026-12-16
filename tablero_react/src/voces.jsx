// voces.jsx · la voz del cliente: carrusel de comentarios por «lente» (detractores, insatisfechos con el pago…) en cada vista de
// estudio, y la vista Voces con la nube (temas, palabras que más se repiten coloreadas por su nota y los comentarios de cada
// palabra, los casi iguales juntos ×n). Los comentarios ya vienen con nombres tapados y sin plantillas del analista.
import {useEffect, useMemo, useRef, useState} from 'react';
import {AnimatePresence, motion} from 'motion/react';
import {f0, fN, mesC, norm} from './formato.js';
import {analizar, disponer, marcar, similares} from './nube.js';
import {LENTES, cfgNube, ejemplos, notaCom} from './comentarios.js';
import {Ico, Info, Selector, tono, useAncho, useTip} from './ui.jsx';

const SPAN = 0.23;
const colorNota = (x, prom) => (x == null ? 'var(--ink-3)' : tono(prom == null ? x : 0.5 + (x - prom) / (2 * SPAN)));
export function ChipNota({v}) {
  const tip = useTip();
  if (v.nps >= 0) return <span className="nota-c" style={{background: tono(v.nps <= 6 ? 0.05 : v.nps <= 8 ? 0.5 : 0.95)}} {...tip('Recomendación: ' + v.nps + ' de 10')}>{v.nps}</span>;
  const s = v.cinf >= 1 ? v.cinf : v.ctra >= 1 ? v.ctra : v.fsat;
  return s >= 1 ? <span className="nota-c" style={{background: tono(s <= 2 ? 0.05 : s === 3 ? 0.5 : 0.95)}} {...tip('Satisfacción: ' + s + ' de 5')}>{s}/5</span> : null;
}
function Meta({M, v}) {
  const neg = M.NEG[v.r[M.DI.negocio]], pq = M.D.preguntas[M.D.cod_preguntas.indexOf(v.preg)];
  return <span className="meta"><i className={'punto ' + (neg === 'Hogar' ? 'hog' : 'mov')} />{M.PROC[v.r[M.DI.proceso]]} {neg} · {mesC(M.PER[v.r[0]])} · <span title={pq}>{pq}</span></span>;
}

// ------------------------------------------------------------ carrusel de la vista: ejemplos variados del lente elegido
export function Carrusel({c, lentes, proc, titulo = 'La voz del cliente'}) {
  const {M, st, C} = c, [lente, setLente] = useState(lentes[0]), [q, setQ] = useState(''), riel = useRef(null);
  const ej = useMemo(() => (C ? ejemplos(C, lente, (r) => M.pasa(r, st, {proceso: proc}), M.DI.proceso, M.DI.negocio, 14, q) : null), [C, lente, st, q, proc]);
  const mover = (s) => { const el = riel.current; if (el) el.scrollBy({left: s * el.clientWidth * 0.9, behavior: 'smooth'}); };
  return (
    <section className="panel p-voz" data-tour="voz">
      <header>
        <div>
          <h3>{titulo}</h3>
          <p className="sub">{ej ? f0(ej.total) + ' comentarios · ' + ej.items.length + ' ejemplos variados por negocio y pregunta' : 'Preparando comentarios…'} · datos personales tapados</p>
        </div>
        <label className="buscar mini-b"><Ico k="buscar" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar en comentarios" aria-label="Buscar en comentarios" /></label>
      </header>
      <Selector id={'lente' + lentes.join('')} aria="Tipo de comentario" val={lente} set={setLente} ops={lentes.map((l) => [l, LENTES[l].t])} />
      <div className="voces">
        <button type="button" className="flecha" aria-label="Anteriores" onClick={() => mover(-1)}><Ico k="izq" /></button>
        <div className="riel-v" ref={riel}>
          {!ej ? [0, 1, 2, 3].map((i) => <div key={i} className="esqueleto" aria-hidden="true" />)
            : ej.items.length ? ej.items.map((v, i) => (
              <motion.article key={v.texto} className="voz" tabIndex={0} initial={{opacity: 0, y: 10}} animate={{opacity: 1, y: 0}} transition={{delay: Math.min(i, 6) * 0.04}}>
                <q>{v.texto}</q>
                <div className="m"><ChipNota v={v} /><Meta M={M} v={v} /></div>
              </motion.article>
            )) : <p className="vacio">Sin comentarios con estos filtros</p>}
        </div>
        <button type="button" className="flecha" aria-label="Siguientes" onClick={() => mover(1)}><Ico k="der" /></button>
      </div>
    </section>
  );
}

// ------------------------------------------------------------ vista Voces: nube de comentarios
const GRUPOS = [['Factura y pago', ['det', 'pro', 'fmal', 'fbien', 'fdif', 'ffac', 'vano', 'vasi', 'pmal', 'pbien', 'pdif', 'pfac', 'seg1', 'seg23', 'rap1', 'rap23']],
  ['Cobranza', ['imal', 'ibien', 'tmal', 'tbien', 'cnoc', 'cclar']]];
// grupos de NPS y de satisfacción de quien escribe el comentario
const grupoNps = (v, g) => v.nps != null && (g === 'p' ? v.nps >= 9 : g === 'n' ? v.nps >= 7 && v.nps <= 8 : v.nps <= 6);
function grupoSat(v, M) {
  const ks = v.r[M.DI.proceso] === M.FP ? ['fsat', 'psat'] : ['cinf', 'ctra'];
  const ns = ks.map((k) => v[k]).filter((x) => x >= 1 && x <= 5);
  return !ns.length ? null : ns.some((x) => x <= 3) ? 'i' : 's';
}
export function VistaVoces({c}) {
  const {M, st, C, alcance, etqM} = c;
  const [qIn, setQIn] = useState(''), [q, setQ] = useState(''), [lente, setLente] = useState(''), [proc, setProc] = useState('t'), [cat, setCat] = useState(null), [palabra, setPalabra] = useState(null);
  const [gNps, setGNps] = useState('t'), [gSat, setGSat] = useState('t');
  useEffect(() => { const t = setTimeout(() => setQ(qIn.trim()), 250); return () => clearTimeout(t); }, [qIn]);
  const pr = proc === 't' ? null : +proc;
  const base = useMemo(() => {
    if (!C) return null;
    const L = lente ? LENTES[lente] : null, qn = norm(q), visto = {}, ip = M.D.dims.length;
    const items = C.filter((v) => {
      if ((gNps !== 't' && !grupoNps(v, gNps)) || (gSat !== 't' && grupoSat(v, M) !== gSat)) return false;
      if (!v.nube || !((!L || (L.pred(v) && L.preg.indexOf(v.preg) >= 0)) && M.pasa(v.r, st, {proceso: pr}) && (!qn || norm(v.nube).indexOf(qn) >= 0))) return false;
      // el mismo texto de una encuesta pegado en dos preguntas cuenta una vez
      const k = v.r.slice(0, ip).join('|') + '|' + norm(v.nube).replace(/\W+/g, ' ').trim(), p = visto[k];
      if (p && !p[v.preg]) return false;
      (visto[k] = p || {})[v.preg] = 1;
      return true;
    }).map((v) => ({r: v.r, texto: v.nube, nps: v.nps, cinf: v.cinf, ctra: v.ctra, fsat: v.fsat, preg: v.preg}));
    const cn = cfgNube(items, M.DI.proceso);
    return {items, cfg: cn.cfg, aj: cn.aj, an: analizar(items, cn.cfg)};
  }, [C, lente, q, pr, st, gNps, gSat]);
  useEffect(() => { setCat(null); setPalabra(null); }, [lente, q, pr, st, gNps, gSat]);
  const sub = useMemo(() => {
    if (!base) return null;
    const items = cat ? base.items.filter((v) => v._nb.cats.indexOf(cat) >= 0) : base.items;
    return {items, an: cat ? analizar(items, base.cfg) : base.an};
  }, [base, cat]);
  const etqNota = (x) => {
    if (x == null) return '';
    if (!base.aj) return 'nota media ' + fN(x * 10, 1) + ' de 10';
    const d = (x - base.aj.base) * 10;
    return Math.abs(d) < 0.05 ? 'nota igual a la media de su proceso' : 'nota ' + fN(Math.abs(d), 1) + (d > 0 ? ' sobre' : ' bajo') + ' la media de su proceso';
  };
  return (
    <>
      <section className="hero hero-s">
        <div className="aurora" aria-hidden="true"><i /><i /><i /></div>
        <span className="paso">Voz del cliente · {alcance} · {etqM}</span>
        <h2>Lo que más repiten <em className="em">{base ? f0(base.items.length) : '…'}</em> comentarios</h2>
        <p className="lede">Cada comentario se clasifica en uno o varios temas según lo que dice. El tamaño de una palabra es cuántos la mencionan y su color, la nota de quienes la usan frente al promedio (recomendación 0–10 en factura y pago; satisfacción con la información 1–5 en cobranza).</p>
      </section>
      <section className="panel p-nube">
        <header>
          <div className="nb-herr">
            <label className="buscar"><Ico k="buscar" /><input type="search" value={qIn} onChange={(e) => setQIn(e.target.value)} placeholder="Buscar: factura, llamadas, Nequi, aumento…" aria-label="Buscar en comentarios" /></label>
            <select className="sel" value={lente} onChange={(e) => setLente(e.target.value)} aria-label="Tipo de comentario">
              <option value="">Todos los comentarios</option>
              {GRUPOS.map(([g, ls]) => <optgroup key={g} label={g}>{ls.map((l) => <option key={l} value={l}>{LENTES[l].t}</option>)}</optgroup>)}
            </select>
            <Selector id="nb-proc" aria="Estudio" val={proc} set={setProc} ops={[['t', 'Ambos estudios'], [String(M.FP), 'Factura y pago'], [String(M.COB), 'Cobranza']]} />
            <Selector id="nb-nps" aria="Grupo de NPS" val={gNps} set={setGNps} ops={[['t', 'NPS: todos'], ['p', 'Promotores'], ['n', 'Neutros'], ['d', 'Detractores']]} />
            <Selector id="nb-sat" aria="Grupo de satisfacción" val={gSat} set={setGSat} ops={[['t', 'CSAT: todos'], ['s', 'Satisfechos'], ['i', 'Insatisfechos']]} />
            <Info>NPS: promotores 9–10, neutros 7–8, detractores 0–6 (cobranza no pregunta recomendación). CSAT de su estudio (factura y pago: valor facturado y pago; cobranza: información y trato): insatisfecho si califica 1 a 3 alguna, satisfecho si da 4 o 5 en todas las que respondió.</Info>
          </div>
        </header>
        {!sub ? <div className="nb-esq"><div className="esqueleto" /><div className="esqueleto" /></div> : (
          <div className="nb">
            <aside className="nb-cats" aria-label="Temas">
              <h4>Temas <Info>% de comentarios que tocan cada tema (uno puede tocar varios). Clic para ver solo ese tema.</Info></h4>
              <button type="button" className={'nb-cat todas' + (!cat ? ' sel' : '')} aria-pressed={!cat} onClick={() => { setCat(null); setPalabra(null); }}>
                <span className="nb-cat-n">Todos los temas</span><b>{f0(base.an.total)}</b>
              </button>
              {base.an.cats.slice().sort((a, b) => (a.k === '_otros') - (b.k === '_otros') || b.n - a.n).map((x) => (
                <button type="button" key={x.k} className={'nb-cat' + (cat === x.k ? ' sel' : '')} aria-pressed={cat === x.k} onClick={() => { setCat(cat === x.k ? null : x.k); setPalabra(null); }}>
                  <i style={{background: colorNota(x.nota, base.an.prom)}} /><span className="nb-cat-n">{x.nombre}</span><b>{fN(x.pct, 0)} %</b>
                  <span className="nb-cat-b"><motion.em initial={{width: 0}} animate={{width: Math.min(100, x.pct) + '%'}} style={{background: colorNota(x.nota, base.an.prom)}} /></span>
                </button>
              ))}
            </aside>
            <div className="nb-lado">
              <div className="nb-cab">
                <span className="nota">{f0(sub.an.total)} comentarios · tamaño = cuántos la mencionan · color = su nota frente al promedio · clic en una palabra para leer los comentarios</span>
                {sub.an.prom != null && <span className="nb-ley"><span>Peor que el promedio</span><i /><span>Mejor</span><em>{etqNota(sub.an.prom)}</em></span>}
              </div>
              <Nube an={sub.an} sel={palabra && palabra.key} onElegir={(p) => setPalabra(palabra && palabra.key === p.key ? null : p)} etqNota={etqNota} />
              <AnimatePresence>
                {palabra && <Palabra M={M} p={palabra} items={sub.items} cfg={base.cfg} an={sub.an} etqNota={etqNota} cerrar={() => setPalabra(null)} />}
              </AnimatePresence>
            </div>
          </div>
        )}
      </section>
    </>
  );
}

function Nube({an, sel, onElegir, etqNota}) {
  const ref = useRef(null), W = useAncho(ref, 700);
  const d = useMemo(() => disponer(an.palabras, W, {alto: Math.max(240, Math.min(400, W * 0.46))}), [an, W]);
  if (!an.palabras.length) return <div className="nb-nube" ref={ref}><p className="vacio">Sin palabras que se repitan con estos filtros. Prueba con otro mes o quita un filtro.</p></div>;
  return (
    <div className={'nb-nube' + (sel ? ' con-sel' : '')} ref={ref} style={{height: d.alto}} role="group" aria-label="Nube de palabras">
      {d.cajas.map((x, i) => (
        <motion.button type="button" key={x.p.key} className={'nb-p' + (sel === x.p.key ? ' sel' : '')} title={x.p.t + ': ' + x.p.n + ' comentarios' + (x.p.nota != null ? ' · ' + etqNota(x.p.nota) : '')}
          style={{left: x.r.x, top: x.r.y, fontSize: x.px, fontWeight: x.peso, color: colorNota(x.p.nota, an.prom)}}
          initial={{opacity: 0, scale: 0.3}} animate={{opacity: x.p.nNota < 5 ? 0.55 : 1, scale: 1}} transition={{delay: Math.min(i, 50) * 0.015, type: 'spring', stiffness: 260, damping: 18}}
          onClick={() => onElegir(x.p)}>{x.p.t}</motion.button>
      ))}
      {d.ocultas > 0 && <span className="nb-ocultas">+{d.ocultas} palabras que no cupieron</span>}
    </div>
  );
}

function Palabra({M, p, items, cfg, an, etqNota, cerrar}) {
  const sim = useMemo(() => similares(items, p.key, cfg, {df: an.df, max: 8}), [p, items]);
  useEffect(() => { const f = (e) => { if (e.key === 'Escape') cerrar(); }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, []);
  return (
    <motion.div className="nb-pop" role="dialog" aria-label={'Comentarios con «' + p.t + '»'} initial={{opacity: 0, y: -6, scale: 0.98}} animate={{opacity: 1, y: 0, scale: 1}} exit={{opacity: 0, y: -6}}>
      <header>
        <div><h4 style={{color: colorNota(p.nota, an.prom)}}>{p.t}</h4><p className="nota">{f0(sim.n)} comentarios{p.nota != null ? ' · ' + etqNota(p.nota) : ''} · primero lo que más se repite; los casi iguales van juntos</p></div>
        <button type="button" className="x" onClick={cerrar} aria-label="Cerrar"><Ico k="cerrar" /></button>
      </header>
      <ol>
        {sim.grupos.map((g, i) => (
          <li key={i}>
            <div className="nb-com-c"><ChipNota v={g.rep.v} />{g.miembros.length > 1 && <span className="nb-rep" title="Comentarios casi iguales">×{g.miembros.length}</span>}</div>
            <q dangerouslySetInnerHTML={{__html: marcar(g.rep.v.texto, p.key)}} />
            <Meta M={M} v={g.rep.v} />
          </li>
        ))}
      </ol>
    </motion.div>
  );
}
export {notaCom};
