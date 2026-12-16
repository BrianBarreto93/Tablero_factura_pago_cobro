// filtros.jsx · barra de vidrio: selector de mes (un año con flechas, rejilla 4×3, Ctrl suma, Mayús rango, atajos) y cápsulas de
// lista con el nombre sobre el borde, buscador y encuestas de cada opción. Del tablero Indicadores CX.
import {useEffect, useMemo, useRef, useState} from 'react';
import {AnimatePresence, motion} from 'motion/react';
import {MESES_CORTOS, anio, cap, f0, mesL, mesN, mesNum, norm} from './formato.js';
import {Ico} from './ui.jsx';

// cierra un desplegable al hacer clic fuera o con Esc
export function useFuera(abierto, ref, cerrar) {
  useEffect(() => {
    if (!abierto) return undefined;
    const fuera = (e) => { if (ref.current && !ref.current.contains(e.target)) cerrar(); };
    const esc = (e) => { if (e.key === 'Escape') { e.stopPropagation(); cerrar(true); } };
    document.addEventListener('mousedown', fuera);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', fuera); document.removeEventListener('keydown', esc); };
  }, [abierto]);
}
export const pop = {initial: {opacity: 0, y: -6, scale: 0.98}, animate: {opacity: 1, y: 0, scale: 1}, exit: {opacity: 0, y: -6, scale: 0.98}, transition: {duration: 0.16}};
// un desplegable nunca se sale por la derecha (cápsulas de la segunda fila, celular): se corre a la izquierda lo que haga falta
export function encaja(el) {
  if (!el) return;
  el.style.left = '';
  const r = el.getBoundingClientRect(), d = r.right - (document.documentElement.clientWidth - 8);
  if (d > 0) el.style.left = -Math.max(0, Math.min(d, r.left - 8)) + 'px';
}

// ------------------------------------------------------------ mes, compacto como el del tablero de Recurrencia: rótulo arriba y caja con
// flecha; un año a la vista con flechas ‹ ›, rejilla de 12 meses, atajos (Último, Últimos 3, el año a la vista, Todo).
// Clic = solo ese mes, Ctrl = suma o quita, Mayús = rango
export function etiquetaMeses(per, ms) {
  const a = per[ms[0]], b = per[ms[ms.length - 1]], c = (p) => cap(MESES_CORTOS[mesNum(p) - 1]);
  if (ms.length === 1) return cap(mesL(a));
  if (ms[ms.length - 1] - ms[0] === ms.length - 1) return anio(a) === anio(b) ? c(a) + ' – ' + c(b) + ' ' + anio(a) : c(a) + ' ' + anio(a) + ' – ' + c(b) + ' ' + anio(b);
  if (ms.length <= 3 && anio(a) === anio(b)) return ms.map((i) => c(per[i])).join(', ') + ' ' + anio(a);
  return ms.length + ' meses · ' + (anio(a) === anio(b) ? anio(a) : anio(a) + '–' + anio(b));
}
export function MesPicker({per, ms, onMeses}) {
  const [abierto, setAbierto] = useState(false), [y, setY] = useState(null), ancla = useRef(null), ref = useRef(null), btn = useRef(null);
  const ANIOS = useMemo(() => per.reduce((a, p) => (a.indexOf(anio(p)) < 0 ? a.concat([anio(p)]) : a), []), [per]);
  const idx = useMemo(() => { const m = {}; per.forEach((p, i) => { m[p] = i; }); return m; }, [per]);
  const cerrar = (foco) => { setAbierto(false); if (foco && btn.current) btn.current.focus(); };
  useFuera(abierto, ref, cerrar);
  const todos = per.map((_, i) => i), ult = per.length - 1;
  const elegir = (l) => { const s = l.filter((x, k) => l.indexOf(x) === k).sort((x, z) => x - z); if (s.length) onMeses(s); };
  const abrir = () => { setY(anio(per[ms[ms.length - 1]])); setAbierto(true); };
  const clicMes = (e, i) => {
    const suma = e.ctrlKey || e.metaKey;
    if (e.shiftKey && ancla.current != null) {
      const r = todos.filter((j) => j >= Math.min(ancla.current, i) && j <= Math.max(ancla.current, i));
      elegir(suma ? ms.concat(r) : r);
    } else if (suma) elegir(ms.indexOf(i) >= 0 ? ms.filter((x) => x !== i) : ms.concat([i]));
    else elegir([i]);
    ancla.current = i;
  };
  const k = ANIOS.indexOf(y), fuera = ms.filter((i) => anio(per[i]) !== y).length;
  const atajos = [['Último', [ult]], ['Últimos 3', todos.slice(-3)], [String(y), todos.filter((i) => anio(per[i]) === y)], ['Todo', todos]];
  const def = ms.length === 1 && ms[0] === ult;
  return (
    <div className="f-mes" ref={ref} data-tour="mes">
      <span className="f-mes-et" id="f-mes-et">Mes</span>
      <button type="button" ref={btn} className={'sel-mes' + (def ? '' : ' activo')} aria-haspopup="dialog" aria-expanded={abierto} aria-labelledby="f-mes-et f-mes-v"
        onClick={() => (abierto ? cerrar() : abrir())} title={ms.map((i) => cap(mesL(per[i]))).join(' · ')}>
        <span className="txt" id="f-mes-v">{etiquetaMeses(per, ms)}</span>{ms.length > 1 && <span className="cuenta-m">{ms.length}</span>}
      </button>
      <AnimatePresence>
        {abierto && (
          <motion.div className="pop pop-mes" ref={encaja} role="dialog" aria-label="Elegir meses" {...pop}>
            <div className="pm-cab">
              <button type="button" className="pm-flecha" aria-label="Año anterior" disabled={k <= 0} onClick={() => setY(ANIOS[k - 1])}>‹</button>
              <b>{y}</b>
              <button type="button" className="pm-flecha" aria-label="Año siguiente" disabled={k >= ANIOS.length - 1} onClick={() => setY(ANIOS[k + 1])}>›</button>
            </div>
            <div className="pm-meses" role="group" aria-label={'Meses de ' + y}>
              {MESES_CORTOS.map((nom, m) => {
                const p = y + String(m + 1).padStart(2, '0'), i = idx[p], ok = i != null;
                return (
                  <button type="button" key={nom} className="pm-mes" disabled={!ok} aria-pressed={ok && ms.indexOf(i) >= 0}
                    title={ok ? cap(mesN(p)) + ' ' + y : 'Sin datos'} onClick={(e) => ok && clicMes(e, i)}>{cap(nom)}</button>
                );
              })}
            </div>
            <div className="pm-atajos" role="group" aria-label="Atajos">
              {atajos.map(([t, l]) => <button type="button" key={t} onClick={() => elegir(l)}>{t}</button>)}
              {fuera > 0 && <span className="pm-fuera">+{fuera} de otro año</span>}
            </div>
            <small className="pm-ayuda">Clic: un mes · Ctrl + clic: sumar · Mayús + clic: rango</small>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ------------------------------------------------------------ cápsula de lista: casillas, buscador y encuestas de cada opción
// ops = [{v, etq, sub?, segs?, n}] · sel = valores elegidos · nombre en el borde (toma color cuando filtra)
export function Lista({nombre, ops, sel, onSel, buscador, nota, tour, todos = 'Todas'}) {
  const [abierto, setAbierto] = useState(false), [q, setQ] = useState(''), ref = useRef(null), btn = useRef(null);
  useFuera(abierto, ref, (foco) => { setAbierto(false); if (foco && btn.current) btn.current.focus(); });
  const n = sel.length, qn = norm(q.trim());
  const lista = ops.filter((o) => !qn || norm(o.etq + ' ' + (o.sub || '')).indexOf(qn) >= 0);
  const una = n === 1 ? ops.find((o) => o.v === sel[0]) : null;
  return (
    <div className={'pill' + (n ? ' filtra' : '')} ref={ref} data-tour={tour} style={{'--et': nombre.length}}>
      <span className="pill-et">{nombre}</span>
      <button type="button" ref={btn} className={n ? 'activo' : ''} aria-haspopup="true" aria-expanded={abierto} onClick={() => setAbierto(!abierto)}>
        <span className="txt">{n === 0 ? todos : una ? una.etq : n + (todos === 'Todos' ? ' elegidos' : ' elegidas')}</span><Ico k="abrir" />
      </button>
      <AnimatePresence>
        {abierto && (
          <motion.div className="pop" ref={encaja} role="group" aria-label={nombre} {...pop}>
            {nota && <p className="nota">{nota}</p>}
            {buscador && <label className="buscar"><Ico k="buscar" /><input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={'Buscar ' + nombre.toLowerCase()} /></label>}
            <div className="ops">
              {lista.map((o) => (
                <label key={o.v} className={'op' + (o.n ? '' : ' sin')}>
                  <input type="checkbox" checked={sel.indexOf(o.v) >= 0} onChange={(e) => onSel(e.target.checked ? sel.concat([o.v]) : sel.filter((x) => x !== o.v))} />
                  <span className="op-t">{o.etq}{o.sub && <small>{o.sub}</small>}</span>
                  <span className="op-n"><small>{o.n ? f0(o.n) : 'sin enc.'}</small></span>
                </label>
              ))}
              {!lista.length && <p className="nota">Nada coincide con «{q}».</p>}
            </div>
            {n > 0 && <button type="button" className="pop-limpiar" onClick={() => onSel([])}>Quitar {nombre.toLowerCase()}</button>}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

