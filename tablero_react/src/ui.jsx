// ui.jsx · piezas visuales: tooltip único, cifra que cuenta, variación en píldora, sparkline, tendencia (líneas con curva
// suave, área en degradado, cometa, cifra final en píldora y halo), anillo con cometa en órbita, tarjeta KPI, selector e iconos.
// Copia propia de este tablero (base FWA / Indicadores CX). Nada compartido entre tableros.
import {createContext, useContext, useEffect, useId, useRef, useState} from 'react';
import {animate, motion, useMotionValue, useReducedMotion, useSpring} from 'motion/react';
import {f0, fN, mesC, mesL, sgn} from './formato.js';

// ------------------------------------------------------------ tooltip único (sigue al cursor; con teclado se ancla al elemento)
const TipCtx = createContext(() => ({}));
export function TipProvider({children}) {
  const [t, setT] = useState(null), ref = useRef(null);
  const props = (contenido) => ({
    onMouseMove: (e) => setT({c: contenido, x: e.clientX, y: e.clientY}),
    onMouseLeave: () => setT(null),
    onFocus: (e) => { const b = e.currentTarget.getBoundingClientRect(); setT({c: contenido, x: b.left, y: b.bottom}); },
    onBlur: () => setT(null),
  });
  let st = {opacity: 0};
  if (t && ref.current) {
    const w = ref.current.offsetWidth, h = ref.current.offsetHeight;
    st = {left: Math.min(innerWidth - w - 8, Math.max(8, t.x + 14)), top: t.y + h + 18 > innerHeight ? Math.max(8, t.y - h - 12) : t.y + 14, opacity: 1};
  }
  return (
    <TipCtx.Provider value={props}>
      {children}
      <div className="tip" role="tooltip" ref={ref} style={st}>{t && t.c}</div>
    </TipCtx.Provider>
  );
}
export const useTip = () => useContext(TipCtx);
export function Info({children, etq = 'Cómo se calcula'}) {
  const tip = useTip();
  return <span className="info" tabIndex={0} role="note" aria-label={etq} onClick={(e) => e.stopPropagation()} {...tip(children)}>?</span>;
}

// ------------------------------------------------------------ tarjeta KPI con relieve: entra escalonada, se inclina un poco hacia el
// cursor y se eleva al pasar, una luz suave sigue al cursor y un brillo la cruza cada vez que cambia el corte (version).
// Con «reducir movimiento» queda quieta.
export function Kpi({i = 0, version, className = '', children, ...props}) {
  const ref = useRef(null), quieto = useReducedMotion();
  const rx = useMotionValue(0), ry = useMotionValue(0), muelle = {stiffness: 200, damping: 18};
  const sx = useSpring(rx, muelle), sy = useSpring(ry, muelle);
  const mover = (e) => {
    const el = ref.current;
    if (!el || quieto) return;
    const b = el.getBoundingClientRect(), px = (e.clientX - b.left) / b.width, py = (e.clientY - b.top) / b.height;
    el.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
    el.style.setProperty('--my', (py * 100).toFixed(1) + '%');
    ry.set((px - 0.5) * 5);
    rx.set((0.5 - py) * 5);
  };
  const salir = () => { rx.set(0); ry.set(0); };
  return (
    <motion.div ref={ref} className={'kpi ' + className} style={quieto ? undefined : {rotateX: sx, rotateY: sy, transformPerspective: 900}}
      initial={quieto ? false : {opacity: 0, y: 22, scale: 0.97}} animate={{opacity: 1, y: 0, scale: 1, transition: {type: 'spring', stiffness: 240, damping: 24, delay: 0.06 + i * 0.06}}}
      whileHover={quieto ? undefined : {y: -4, transition: {type: 'spring', stiffness: 320, damping: 22}}}
      onMouseMove={mover} onMouseLeave={salir} {...props}>
      <span className="kpi-luz" aria-hidden="true" />
      <span key={version} className="kpi-brillo" aria-hidden="true" style={{animationDelay: (0.3 + i * 0.08) + 's'}} />
      {children}
    </motion.div>
  );
}

// ------------------------------------------------------------ cifra que cuenta hasta su valor (desde 0 la primera vez)
export function Cuenta({v, d = 1, suf}) {
  const ref = useRef(null), prev = useRef(0);
  useEffect(() => {
    if (v == null || !ref.current) return undefined;
    const c = animate(prev.current, v, {duration: 0.9, ease: [0.2, 0.8, 0.2, 1], onUpdate: (x) => { if (ref.current) ref.current.textContent = fN(x, d); }});
    prev.current = v;
    return () => c.stop();
  }, [v, d]);
  if (v == null) return <span className="cuenta">—</span>;
  return <span className="cuenta"><span ref={ref}>{fN(v, d)}</span>{suf && <small>{suf}</small>}</span>;
}
function CuentaSvg({v, d = 1, suf = '', ...props}) {
  const ref = useRef(null), prev = useRef(v);
  useEffect(() => {
    if (!ref.current) return undefined;
    const c = animate(prev.current, v, {duration: 0.9, ease: [0.2, 0.8, 0.2, 1], onUpdate: (x) => { if (ref.current) ref.current.textContent = fN(x, d) + suf; }});
    prev.current = v;
    return () => c.stop();
  }, [v, d, suf]);
  return <text ref={ref} {...props}>{fN(v, d) + suf}</text>;
}

// ------------------------------------------------------------ variación en píldora: aquí subir es bueno en todos los indicadores.
// sig = false → dentro del margen de error (gris «estable»); sube = 'neutro' para volúmenes
// sube = 'bien' (subir es mejora), 'mal' (subir empeora: dolores) o 'neutro' (volúmenes)
export function Var({d, unidad = 'pp', dec = 1, sube = 'bien', sig = true}) {
  if (d == null || !isFinite(d)) return <span className="var nada">—</span>;
  const igual = Math.abs(d) < Math.pow(10, -dec) / 2;
  const c = sube === 'neutro' ? 'neutro' : igual || !sig ? 'estable' : (d > 0) === (sube !== 'mal') ? 'sube' : 'baja';
  const flecha = igual ? '■' : d > 0 ? '▲' : '▼';
  return (
    <span className={'var ' + c}>
      {flecha} {sgn(d, dec)} {unidad}
      <span className="sr"> {c === 'sube' ? 'mejora' : c === 'baja' ? 'empeora' : c === 'estable' ? 'dentro del margen' : ''}</span>
    </span>
  );
}

// ------------------------------------------------------------ ancho del contenedor (para dibujar a la medida)
export function useAncho(ref, inicial) {
  const [W, setW] = useState(inicial);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    setW(Math.max(160, el.clientWidth || inicial));
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver((es) => setW(Math.max(160, es[0].contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref, inicial]);
  return W;
}

// ------------------------------------------------------------ sparkline (todos los meses; los elegidos con punto; primero rojo, último en tinta)
// Se dibuja al tamaño real que le da el CSS (sin estirar). halo = el último punto late (tarjetas KPI)
export function Spark({pts, n, sel = [], alto = 40, color = 'var(--rojo)', fin = 'var(--ink)', halo}) {
  const ref = useRef(null), [tam, setTam] = useState(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const medir = () => { const r = el.getBoundingClientRect(); if (r.width > 0) setTam([Math.round(r.width), Math.round(r.height) || alto]); };
    medir();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, [alto]);
  if (pts.length < 2 || !tam) return <svg ref={ref} className="spark" aria-hidden="true" />;
  const W = tam[0], H = tam[1], vs = pts.map((p) => p.v), mn = Math.min.apply(null, vs), mx = Math.max.apply(null, vs), r = mx - mn || 1;
  const X = (i) => (n > 1 ? (i / (n - 1)) * (W - 10) + 5 : W / 2), Y = (v) => H - 6 - ((v - mn) / r) * (H - 13);
  const d = pts.map((p, k) => (k ? 'L' : 'M') + X(p.i).toFixed(1) + ' ' + Y(p.v).toFixed(1)).join(' ');
  const u = pts[pts.length - 1];
  return (
    <svg ref={ref} className="spark" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
      <motion.path d={`${d} L${X(u.i).toFixed(1)} ${H} L${X(pts[0].i).toFixed(1)} ${H} Z`} fill={color} initial={{opacity: 0}} animate={{opacity: 0.1}} transition={{duration: 1}} />
      <motion.path d={d} fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"
        initial={{pathLength: 0}} animate={{pathLength: 1}} transition={{duration: 1.1, ease: 'easeOut'}} />
      <circle cx={X(pts[0].i)} cy={Y(pts[0].v)} r="2.6" fill="var(--rojo)" />
      {pts.filter((p) => sel.indexOf(p.i) >= 0 && p !== u).map((p) => <circle key={p.i} cx={X(p.i)} cy={Y(p.v)} r="3.2" fill={color} stroke="var(--panel)" strokeWidth="1.5" />)}
      {halo && <circle className="tm-halo" cx={X(u.i)} cy={Y(u.v)} r="7" fill={fin} />}
      <circle cx={X(u.i)} cy={Y(u.v)} r="3.6" fill={fin} stroke="var(--panel)" strokeWidth="1.5" />
    </svg>
  );
}

// ------------------------------------------------------------ marcas con explicación
export function Marca({tipo, children, tip: contenido}) {
  const tip = useTip();
  return <span className={'marca ' + tipo} tabIndex={0} {...tip(contenido)}>{children}</span>;
}

// ------------------------------------------------------------ selector con píldora deslizante (ops = [[valor, texto, título?]])
// colores = {valor: color}: la píldora toma el color de lo elegido y el texto va en blanco
export function Selector({ops, val, set, id, aria, colores, tour}) {
  return (
    <div className={'seg' + (colores ? ' seg-col' : '')} role="group" aria-label={aria} data-tour={tour}>
      {ops.map(([v, t, title, off]) => {
        const on = val === v;
        return (
          <button type="button" key={String(v)} aria-pressed={on} onClick={() => set(v)} title={title} disabled={off}>
            {on && <motion.span className="seg-on" layoutId={id} transition={{type: 'spring', stiffness: 420, damping: 34}}
              style={colores && colores[v] ? {background: colores[v], boxShadow: '0 6px 16px -8px ' + colores[v]} : undefined} />}
            <span>{t}</span>
          </button>
        );
      })}
    </div>
  );
}

// ------------------------------------------------------------ curva suave que no se pasa de los puntos (monótona en x)
export function curva(q) {
  const n = q.length, f = (v) => v.toFixed(1);
  if (n < 2) return '';
  if (n === 2) return 'M' + f(q[0][0]) + ',' + f(q[0][1]) + 'L' + f(q[1][0]) + ',' + f(q[1][1]);
  const h = [], s = [], t = new Array(n);
  for (let i = 0; i < n - 1; i++) { h[i] = q[i + 1][0] - q[i][0]; s[i] = (q[i + 1][1] - q[i][1]) / h[i]; }
  for (let i = 1; i < n - 1; i++) {
    const p = (s[i - 1] * h[i] + s[i] * h[i - 1]) / (h[i - 1] + h[i]);
    t[i] = (Math.sign(s[i - 1]) + Math.sign(s[i])) * Math.min(Math.abs(s[i - 1]), Math.abs(s[i]), 0.5 * Math.abs(p)) || 0;
  }
  t[0] = (3 * s[0] - t[1]) / 2;
  t[n - 1] = (3 * s[n - 2] - t[n - 2]) / 2;
  let d = 'M' + f(q[0][0]) + ',' + f(q[0][1]);
  for (let i = 0; i < n - 1; i++) {
    const dx = h[i] / 3;
    d += 'C' + f(q[i][0] + dx) + ',' + f(q[i][1] + dx * t[i]) + ' ' + f(q[i + 1][0] - dx) + ',' + f(q[i + 1][1] - dx * t[i + 1]) + ' ' + f(q[i + 1][0]) + ',' + f(q[i + 1][1]);
  }
  return d;
}
const tramos = (pts) => {                                     // meses seguidos con dato (un hueco corta la línea)
  const out = [];
  pts.forEach((p, k) => { if (!k || p.i !== pts[k - 1].i + 1) out.push([]); out[out.length - 1].push(p); });
  return out;
};

// ------------------------------------------------------------ tendencia mensual: líneas al frente y encuestas en barras al fondo
// series = [{k, nombre, color, suf, pts: [{i, v, n}]}] · vol = encuestas por mes · clic en un mes = solo ese; Ctrl/Mayús = lo suma.
// NPS (pts) y los % comparten el eje: todos van de −100/0 a 100, así se leen como cifras reales (nunca índices).
export function Tendencia({series, vol, per, sel, onMes, nmin = 30, alto = 220, version}) {
  const tip = useTip(), ref = useRef(null), W = useAncho(ref, 640), [fuera, setFuera] = useState([]), uid = 'tg' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const vis = series.filter((s) => fuera.indexOf(s.k) < 0 && s.pts.length);
  const vs = [];
  vis.forEach((s) => s.pts.forEach((p) => vs.push(p.v)));
  if (!vs.length) return <div className="tend" ref={ref}><p className="vacio">Sin encuestas para este corte en ningún mes.</p></div>;
  const mn = Math.min.apply(null, vs), mx = Math.max.apply(null, vs);
  let lo = Math.floor((mn - 4) / 10) * 10, hi = Math.ceil((mx + 4) / 10) * 10;
  lo = Math.max(-100, lo); hi = Math.min(100, Math.max(hi, lo + 20));
  const paso = hi - lo > 60 ? 20 : 10, ticks = [];
  for (let t = Math.ceil(lo / paso) * paso; t <= hi; t += paso) ticks.push(t);
  const n = per.length, ang = W < 520, pl = 40, ix = 26, pr = ang ? 70 : 104, pt = 16, yB = pt + alto, volH = vol ? 70 : 0, vBot = yB + 8 + volH, H = vBot + 24, ancho = W - pl - ix - pr;
  const X = (i) => pl + ix + (n > 1 ? (i * ancho) / (n - 1) : ancho / 2), Y = (v) => pt + ((hi - v) / (hi - lo)) * alto;
  const col = n > 1 ? ancho / (n - 1) : ancho;
  const vPos = vol ? vol.filter((v) => v > 0) : [], mnV = vPos.length ? Math.min.apply(null, vPos) : 0, mxV = vPos.length ? Math.max.apply(null, vPos) : 1;
  // barras desde cero: la altura es proporcional a las encuestas (sin exagerar diferencias); arriba, la cifra y el cambio vs el mes anterior
  const hB = volH - 18, altoV = (v) => Math.max(2, (hB * v) / mxV), bw = Math.min(56, col * 0.55);
  const varV = (i) => (i > 0 && vol[i - 1] > 0 ? ((vol[i] / vol[i - 1]) - 1) * 100 : null);
  const fin = vis.map((s) => { const u = s.pts[s.pts.length - 1]; return {s, u, y: Y(u.v)}; }).sort((a, b) => a.y - b.y);
  fin.forEach((e, j) => { if (j && e.y - fin[j - 1].y < 24) e.y = fin[j - 1].y + 24; });
  const tipMes = (i) => (
    <>
      <div className="t">{mesL(per[i])}</div>
      {series.map((s) => {
        const q = s.pts.find((x) => x.i === i), a = s.pts.find((x) => x.i === i - 1);
        return q ? <div key={s.k}><i className="tip-c" style={{background: s.color}} />{s.nombre}: <b>{fN(q.v, 1)} {s.suf}</b> · n {f0(q.n)}{a ? <> · {sgn(q.v - a.v)} {s.suf === 'pts' ? 'pts' : 'pp'}</> : null}{q.n < nmin ? ' · base baja' : ''}</div>
          : <div key={s.k}><i className="tip-c" style={{background: s.color}} />{s.nombre}: sin respuestas</div>;
      })}
      {vol && vol[i] > 0 && <div>Encuestas: <b>{f0(vol[i])}</b></div>}
      <span className="nota">Clic: ver solo este mes · Ctrl o Mayús + clic: sumarlo</span>
    </>
  );
  return (
    <div className="tend" ref={ref}>
      {series.length > 1 && (
        <div className="leyenda tend-ley" role="group" aria-label="Series">
          {series.map((s) => {
            const on = fuera.indexOf(s.k) < 0;
            return (
              <button type="button" key={s.k} aria-pressed={on} disabled={!s.pts.length} title={s.def} onClick={() => setFuera(on ? fuera.concat([s.k]) : fuera.filter((x) => x !== s.k))}>
                <i style={{background: s.color}} />{s.nombre}<small>{s.suf === 'pts' ? 'pts' : '%'}</small>
              </button>
            );
          })}
        </div>
      )}
      <svg width={W} height={H} role="img" aria-label={'Evolución mensual: ' + vis.map((s) => s.nombre + ' ' + s.pts.map((p) => mesC(per[p.i]) + ' ' + fN(p.v, 1)).join(', ')).join('; ')}>
        <defs>
          {vis.map((s) => (
            <linearGradient key={s.k} id={uid + s.k} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor={s.color} stopOpacity="0.2" /><stop offset="1" stopColor={s.color} stopOpacity="0" />
            </linearGradient>
          ))}
        </defs>
        {per.map((p, i) => {
          const on = sel.indexOf(i) >= 0;
          return (
            <g key={p} className={'tm' + (on ? ' on' : '')} onClick={(e) => onMes(i, e.ctrlKey || e.metaKey || e.shiftKey)} {...tip(tipMes(i))}>
              <rect x={X(i) - col / 2} y={pt - 10} width={col} height={vBot - pt + 12} rx="10" />
              <text x={X(i)} y={H - 6} textAnchor="middle">{mesC(p)}</text>
            </g>
          );
        })}
        <g className="tm-ejes">
          {ticks.map((t) => (
            <g key={t}>
              <line x1={pl - 6} x2={W - pr + 8} y1={Y(t)} y2={Y(t)} className={t === 0 ? 'cero' : ''} />
              <text x={pl - 10} y={Y(t) + 4} textAnchor="end">{fN(t, 0)}</text>
            </g>
          ))}
        </g>
        {vol && (
          <g className="tm-vol">
            {vol.map((v, i) => v > 0 && (
              <g key={per[i]} className={sel.indexOf(i) >= 0 ? 'on' : ''}>
                <motion.rect x={X(i) - bw / 2} width={bw} rx="4"
                  initial={{y: vBot, height: 0}} animate={{y: vBot - altoV(v), height: altoV(v)}} transition={{duration: 0.7, delay: i * 0.04, ease: [0.2, 0.8, 0.2, 1]}} />
                {col >= 34 && (
                  <motion.text x={X(i)} y={vBot - altoV(v) - 4} textAnchor="middle" initial={{opacity: 0}} animate={{opacity: 1}} transition={{delay: 0.5 + i * 0.03}}>
                    {f0(v)}{col >= 80 && varV(i) != null && <tspan className={varV(i) < 0 ? 'baja' : 'sube'} dx="4">{(varV(i) < 0 ? '▼' : '▲') + f0(Math.abs(varV(i))) + ' %'}</tspan>}
                  </motion.text>
                )}
              </g>
            ))}
          </g>
        )}
        {vis.map((s, j) => {
          const principal = j === 0, ts = tramos(s.pts);
          return (
            <g key={s.k + version} className="tm-s">
              {principal && ts.map((tr, q) => tr.length > 1 && (
                <motion.path key={'a' + q} d={curva(tr.map((p) => [X(p.i), Y(p.v)])) + 'L' + X(tr[tr.length - 1].i).toFixed(1) + ',' + yB + 'L' + X(tr[0].i).toFixed(1) + ',' + yB + 'Z'}
                  fill={`url(#${uid + s.k})`} initial={{opacity: 0}} animate={{opacity: 1}} transition={{duration: 0.9, delay: 0.3}} />
              ))}
              {ts.map((tr, q) => tr.length > 1 && (
                <motion.path key={'l' + q} d={curva(tr.map((p) => [X(p.i), Y(p.v)]))} fill="none" stroke={s.color} strokeWidth={2.6} strokeLinecap="round"
                  initial={{pathLength: 0}} animate={{pathLength: 1}} transition={{duration: 1, delay: j * 0.12, ease: 'easeOut'}} />
              ))}
              {ts.map((tr, q) => tr.length > 1 && (
                <motion.path key={'c' + q} className="cometa" d={curva(tr.map((p) => [X(p.i), Y(p.v)]))} fill="none" stroke={s.color} strokeWidth="5" strokeLinecap="round"
                  initial={{pathLength: 0.04, pathOffset: 0, opacity: 0.9}} animate={{pathOffset: 0.96, opacity: [0.9, 0.9, 0]}} transition={{duration: 1.3, ease: 'easeInOut', delay: 0.15 + j * 0.12}} />
              ))}
              {s.pts.map((p, k) => {
                const on = sel.indexOf(p.i) >= 0, u = k === s.pts.length - 1;
                return (
                  <g key={p.i}>
                    {u && <circle className="tm-halo" cx={X(p.i)} cy={Y(p.v)} r="9" fill={s.color} />}
                    <motion.circle cx={X(p.i)} cy={Y(p.v)} r={on || u ? 5 : 3.6} fill={p.n < nmin ? 'var(--panel)' : s.color} stroke={s.color} strokeWidth="2"
                      initial={{opacity: 0, scale: 0}} animate={{opacity: 1, scale: 1}} transition={{delay: 0.35 + j * 0.12 + k * 0.03}} />
                    {!u && (on || col >= 60) && (
                      <motion.text className={'tm-v' + (on ? ' on' : '')} x={X(p.i)} y={Y(p.v) - 11} textAnchor="middle" style={{fill: s.color}}
                        initial={{opacity: 0}} animate={{opacity: 1}} transition={{delay: 0.6 + k * 0.03}}>{fN(p.v, 1)}</motion.text>
                    )}
                  </g>
                );
              })}
            </g>
          );
        })}
        {fin.map(({s, u, y}) => {
          const w = ang ? 62 : 84;
          return (
            <g key={s.k} className="tm-fin">
              <rect x={X(u.i) + 14} y={y - 11} width={w} height="22" rx="11" fill={s.color} />
              <CuentaSvg v={u.v} suf={ang ? '' : s.suf === 'pts' ? ' pts' : ' %'} x={X(u.i) + 14 + w / 2} y={y + 4} textAnchor="middle" />
            </g>
          );
        })}
      </svg>
      <p className="pista">{vol ? 'Barras de abajo = encuestas del mes y su cambio frente al mes anterior · ' : ''}Punto hueco = menos de {nmin} respuestas{series.length > 1 ? ' · clic en la leyenda para ocultar una serie' : ''}</p>
    </div>
  );
}

// ------------------------------------------------------------ anillo con cometa en órbita: el arco llena la parte de la escala que
// alcanza el valor (NPS de −100 a 100; los % de 0 a 100), un aro tenue por fuera y un cometa que gira sin parar.
export function Anillo({v, min = 0, max = 100, suf, color = 'var(--rojo)', etq, tam = 92}) {
  const uid = 'an' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const R = tam / 2 - 7, c = tam / 2, sw = 8, C = 2 * Math.PI * R;
  const f = v == null ? 0 : Math.max(0, Math.min(1, (v - min) / (max - min)));
  const ro = R + 5.5, pto = (g) => [c + ro * Math.cos((g * Math.PI) / 180), c + ro * Math.sin((g * Math.PI) / 180)];
  const cola = pto(-75), cabeza = pto(35);
  const cometa = 'M' + cola[0].toFixed(1) + ' ' + cola[1].toFixed(1) + 'A' + ro + ' ' + ro + ' 0 0 1 ' + cabeza[0].toFixed(1) + ' ' + cabeza[1].toFixed(1);
  return (
    <div className="anillo" style={{width: tam, height: tam}}>
      <svg width={tam} height={tam} viewBox={`0 0 ${tam} ${tam}`} aria-hidden="true">
        <defs>
          <linearGradient id={uid} gradientUnits="userSpaceOnUse" x1={cola[0]} y1={cola[1]} x2={cabeza[0]} y2={cabeza[1]}>
            <stop offset="0" stopColor="var(--ink)" stopOpacity="0" /><stop offset="1" stopColor="var(--ink)" stopOpacity="0.75" />
          </linearGradient>
        </defs>
        <circle cx={c} cy={c} r={R} fill="none" stroke="var(--panel-3)" strokeWidth={sw} />
        {v != null && <motion.circle cx={c} cy={c} r={R} fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" transform={`rotate(-90 ${c} ${c})`}
          initial={{strokeDasharray: '0 ' + C.toFixed(1)}} animate={{strokeDasharray: (f * C).toFixed(1) + ' ' + C.toFixed(1)}} transition={{duration: 1.1, ease: [0.2, 0.8, 0.2, 1]}} />}
        <circle className="orb-aro" cx={c} cy={c} r={ro} fill="none" />
        <g className="orbita"><path d={cometa} fill="none" stroke={`url(#${uid})`} strokeWidth="2.5" strokeLinecap="round" /></g>
      </svg>
      <div className="an-c"><Cuenta v={v} d={1} /><span>{etq || suf}</span></div>
    </div>
  );
}

// ------------------------------------------------------------ iconos de línea
const ICO = {
  resumen: 'M4 4.5h7v7H4zM13 4.5h7v4h-7zM13 10.5h7v9h-7zM4 13.5h7v6H4z',
  factura: 'M6.5 3.5h8l3 3v14l-2-1.3-2 1.3-2-1.3-2 1.3-2-1.3-1 .7zM9 9h6M9 12.5h6M9 16h3.5',
  pago: 'M3.5 6.5h17v11h-17zM3.5 10h17M7 14.5h3',
  cobranza: 'M5 4.5h14a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5H10l-4.5 3.5V16.5H5A1.5 1.5 0 0 1 3.5 15V6A1.5 1.5 0 0 1 5 4.5zM8 9.5h8M8 12.5h5',
  voces: 'M7.5 17.5 4 20v-4A7.5 7.5 0 1 1 7.5 17.5zM8.5 10.5h.1M12 10.5h.1M15.5 10.5h.1',
  guia: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 1 0 0-17M9.6 9.3a2.5 2.5 0 1 1 3.3 2.4c-.6.2-.9.8-.9 1.4v.6M12 16.6v.2',
  sol: 'M12 8a4 4 0 1 0 0 8 4 4 0 1 0 0-8M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  luna: 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z',
  ir: 'M5 12h14M13 6l6 6-6 6',
  cerrar: 'M6 6l12 12M18 6L6 18',
  buscar: 'M11 4a7 7 0 1 0 0 14 7 7 0 1 0 0-14M20 20l-4-4',
  alerta: 'M12 4.5l8.5 14.5h-17zM12 10v4M12 16.6v.2',
  abrir: 'M8 10l4 4 4-4',
  descargar: 'M12 4v11M7 10.5l5 5 5-5M5 19.5h14',
  izq: 'M15 5l-7 7 7 7',
  der: 'M9 5l7 7-7 7',
  filtro: 'M4 5.5h16l-6.2 7.3v5.2l-3.6 1.8v-7z',
};
export const Ico = ({k}) => (
  <svg className="ico" viewBox="0 0 24 24" aria-hidden="true"><path d={ICO[k] || ICO.resumen} /></svg>
);

// ------------------------------------------------------------ rampa rojo → verde (t ∈ [0,1]: 0 = lo peor, 1 = lo mejor)
export const tono = (t) => 'var(--t' + Math.round(Math.max(0, Math.min(1, t)) * 8) + ')';
export const tinta = (t) => 'var(--ti' + Math.round(Math.max(0, Math.min(1, t)) * 8) + ')';
