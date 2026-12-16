// graficos.jsx · gráficos de las vistas de estudio: barras divergentes 1–5, waffle 10×10 (en vez de donas), barras apiladas 1–3,
// paletas de motivos, canales en arcos y ranking por región / canal / casa de cobro con clic para filtrar.
import {useMemo, useRef, useState} from 'react';
import {motion} from 'motion/react';
import {f0, fN} from './formato.js';
import {Marca, Selector, tinta, tono, useAncho, useTip} from './ui.jsx';

const pct = (c, t) => (t ? (c / t) * 100 : 0);
const Ley = ({items}) => (
  <div className="leyenda">{items.map(([t, c]) => <span key={t}><i style={{background: c}} />{t}</span>)}</div>
);

// ------------------------------------------------------------ 1–5 centrado en el 3: a la izquierda lo malo, a la derecha lo bueno
// grupos = [{nombre, cuentas: [c1..c5], fin}]
const T5 = [0, 0.22, 0.5, 0.78, 1];
export function Divergente({grupos, etiquetas = ['1 · la peor', '2', '3', '4', '5 · la mejor']}) {
  const tip = useTip();
  const filas = grupos.map((g) => { const t = g.cuentas.reduce((a, b) => a + b, 0); return Object.assign({}, g, {t}); }).filter((g) => g.t);
  if (!filas.length) return <p className="vacio">Sin respuestas con estos filtros</p>;
  const izq = Math.max.apply(null, filas.map((g) => pct(g.cuentas[0] + g.cuentas[1] + g.cuentas[2] / 2, g.t)));
  const der = Math.max.apply(null, filas.map((g) => pct(g.cuentas[3] + g.cuentas[4] + g.cuentas[2] / 2, g.t)));
  const span = izq + der, centro = (izq / span) * 100;
  return (
    <div className="dv">
      {filas.map((g, j) => {
        let x = centro - (pct(g.cuentas[0] + g.cuentas[1] + g.cuentas[2] / 2, g.t) / span) * 100;
        return (
          <div className="dv-f" key={g.nombre}>
            <span className="dv-n">{g.nombre}<small>n {f0(g.t)}</small></span>
            <div className="dv-b">
              <i className="dv-c" style={{left: centro + '%'}} />
              {g.cuentas.map((c, i) => {
                const w = (pct(c, g.t) / span) * 100, left = x;
                x += w;
                return c > 0 && (
                  <motion.b key={i} style={{background: tono(T5[i]), color: tinta(T5[i])}}
                    initial={{left: centro + '%', width: '0%', opacity: 0}} animate={{left: left + '%', width: w + '%', opacity: 1}} transition={{duration: 0.7, delay: j * 0.08 + 0.05 * i, ease: [0.2, 0.8, 0.2, 1]}}
                    {...tip(<><div className="t">{g.nombre} · {etiquetas[i]}</div>{fN(pct(c, g.t), 1)} % · {f0(c)} de {f0(g.t)}</>)}>
                    {w > 7 ? fN(pct(c, g.t), 0) : ''}
                  </motion.b>
                );
              })}
            </div>
            <span className="dv-fin">{g.fin}</span>
          </div>
        );
      })}
      <Ley items={etiquetas.map((t, i) => [t, tono(T5[i])])} />
    </div>
  );
}

// ------------------------------------------------------------ barras apiladas de izquierda a derecha (escalas 1–3 y Sí/No)
export function Apiladas({grupos, etiquetas, tonos}) {
  const tip = useTip();
  const filas = grupos.map((g) => Object.assign({}, g, {t: g.cuentas.reduce((a, b) => a + b, 0)})).filter((g) => g.t);
  if (!filas.length) return <p className="vacio">Sin respuestas con estos filtros</p>;
  return (
    <div className="dv ap">
      {filas.map((g, j) => (
        <div className="dv-f" key={g.nombre}>
          <span className="dv-n">{g.nombre}<small>n {f0(g.t)}</small></span>
          <div className="dv-b ap-b2">
            {g.cuentas.map((c, i) => c > 0 && (
              <motion.b key={i} style={{position: 'relative', background: tono(tonos[i]), color: tinta(tonos[i])}} initial={{flexGrow: 0}} animate={{flexGrow: c}}
                transition={{duration: 0.7, delay: j * 0.08, ease: [0.2, 0.8, 0.2, 1]}}
                {...tip(<><div className="t">{g.nombre} · {etiquetas[i]}</div>{fN(pct(c, g.t), 1)} % · {f0(c)} de {f0(g.t)}</>)}>
                {pct(c, g.t) > 8 ? fN(pct(c, g.t), 0) + ' %' : ''}
              </motion.b>
            ))}
          </div>
          <span className="dv-fin">{g.fin}</span>
        </div>
      ))}
      <Ley items={etiquetas.map((t, i) => [t, tono(tonos[i])])} />
    </div>
  );
}

// ------------------------------------------------------------ waffle 10×10: cada cuadrito es 1 % (resto mayor para que sumen 100)
export function Waffle({grupos, etiquetas, tonos}) {
  const tip = useTip();
  const filas = grupos.map((g) => Object.assign({}, g, {t: g.cuentas.reduce((a, b) => a + b, 0)})).filter((g) => g.t);
  if (!filas.length) return <p className="vacio">Sin respuestas con estos filtros</p>;
  return (
    <>
      <div className="wf-g">
        {filas.map((g, j) => {
          const ex = g.cuentas.map((c) => (c / g.t) * 100), base = ex.map(Math.floor);
          let falta = 100 - base.reduce((a, b) => a + b, 0);
          ex.map((x, i) => [x - base[i], i]).sort((a, b) => b[0] - a[0]).forEach((x) => { if (falta > 0) { base[x[1]]++; falta--; } });
          const celdas = [];
          base.forEach((n, i) => { for (let k = 0; k < n; k++) celdas.push(i); });
          return (
            <figure className="wf" key={g.nombre}>
              <div className="wf-r" role="img" aria-label={g.nombre + ': ' + g.cuentas.map((c, i) => etiquetas[i] + ' ' + fN(pct(c, g.t), 1) + ' %').join(', ')}>
                {celdas.map((c, k) => (
                  <motion.i key={k} style={{background: tono(tonos[c])}} initial={{opacity: 0, scale: 0.4}} animate={{opacity: 1, scale: 1}}
                    transition={{delay: j * 0.1 + (k % 10) * 0.012 + Math.floor(k / 10) * 0.03, duration: 0.25}}
                    {...tip(<><div className="t">{g.nombre} · {etiquetas[c]}</div>{fN(pct(g.cuentas[c], g.t), 1)} % · {f0(g.cuentas[c])} de {f0(g.t)}</>)} />
                ))}
              </div>
              <figcaption><b>{g.nombre}</b>{g.fin}<small>n {f0(g.t)}</small></figcaption>
            </figure>
          );
        })}
      </div>
      <Ley items={etiquetas.map((t, i) => [t, tono(tonos[i])])} />
    </>
  );
}

// ------------------------------------------------------------ motivos en paletas: el más frecuente arriba; códigos sin catálogo al final
export function Paletas({items, base, tope = 7, gris}) {
  const tip = useTip(), [todos, setTodos] = useState(false);
  if (!items.length || !base) return <p className="vacio">Sin motivos con estos filtros</p>;
  const vis = todos ? items : items.slice(0, tope), mx = Math.max.apply(null, items.map((x) => x.c));
  return (
    <div className="pal">
      {vis.map((x, i) => (
        <div className={'pal-f' + (x.cod || gris ? ' cod' : '')} key={x.t} {...tip(<><div className="t">{x.nombre}</div>{f0(x.c)} de {f0(base)} encuestas con motivo ({fN(pct(x.c, base), 1)} %)</>)}>
          <span className="pal-n">{x.nombre}</span>
          <span className="pal-b"><motion.i initial={{width: 0}} animate={{width: (x.c / mx) * 100 + '%'}} transition={{duration: 0.6, delay: i * 0.04}} /><motion.b initial={{left: 0}} animate={{left: (x.c / mx) * 100 + '%'}} transition={{duration: 0.6, delay: i * 0.04}} /></span>
          <span className="pal-v">{fN(pct(x.c, base), 1)} %</span>
        </div>
      ))}
      {items.length > tope && <button type="button" className="btn-s mas" onClick={() => setTodos(!todos)}>{todos ? 'Ver menos' : 'Ver los ' + items.length}</button>}
    </div>
  );
}

// ------------------------------------------------------------ canales en arcos concéntricos (hasta 7; el resto en una línea)
export function Radial({items, base}) {
  const tip = useTip(), ref = useRef(null), W = useAncho(ref, 320);
  if (!items.length || !base) return <p className="vacio">Sin datos</p>;
  const vis = items.slice(0, 7), resto = items.slice(7), mx = Math.max.apply(null, vis.map((x) => x.c));
  const S = Math.min(W, 320), c = S / 2, paso = Math.min(17, (c - 26) / vis.length), r0 = c - 8;
  const arco = (r, f) => {
    const a = (-90 + 270 * f) * (Math.PI / 180), x = c + r * Math.cos(a), y = c + r * Math.sin(a);
    return 'M' + c + ' ' + (c - r) + 'A' + r + ' ' + r + ' 0 ' + (f > 2 / 3 ? 1 : 0) + ' 1 ' + x.toFixed(1) + ' ' + y.toFixed(1);
  };
  return (
    <div className="rad" ref={ref}>
      <svg width={S} height={S} viewBox={`0 0 ${S} ${S}`} role="img" aria-label={'Canales: ' + vis.map((x) => x.nombre + ' ' + fN(pct(x.c, base), 1) + ' %').join(', ')}>
        {vis.map((x, i) => {
          const r = r0 - i * paso, f = Math.max(0.004, x.c / mx) * 0.999;
          return (
            <g key={x.nombre} {...tip(<><div className="t">{x.nombre}</div>{f0(x.c)} de {f0(base)} encuestas ({fN(pct(x.c, base), 1)} %)</>)}>
              <path d={arco(r, 0.999)} fill="none" stroke="var(--panel-3)" strokeWidth={paso - 5} strokeLinecap="round" />
              <motion.path d={arco(r, f)} fill="none" stroke={i ? 'var(--cat)' : 'var(--rojo)'} strokeOpacity={1 - i * 0.09} strokeWidth={paso - 5} strokeLinecap="round"
                initial={{pathLength: 0}} animate={{pathLength: 1}} transition={{duration: 0.9, delay: i * 0.07, ease: [0.2, 0.8, 0.2, 1]}} />
              <text x={c - 8} y={c - r + 4} textAnchor="end" className="rad-t">{x.nombre} <tspan>{fN(pct(x.c, base), 0)} %</tspan></text>
            </g>
          );
        })}
      </svg>
      {resto.length > 0 && <p className="nota">Además: {resto.map((x) => x.nombre + ' ' + fN(pct(x.c, base), 1) + ' %').join(' · ')}</p>}
    </div>
  );
}

// ------------------------------------------------------------ ranking: valor de un indicador por región, canal, casa de cobro o negocio
// Clic en una fila = filtra todo el tablero a ese valor (otra vez = lo quita). Gris = menos de NMIN respuestas (no se ordena por valor).
export function Ranking({M, st, idx, k, dims, onFiltrar, tope = 8}) {
  const tip = useTip(), [dim, setDim] = useState(dims[0][0]), [orden, setOrden] = useState('n'), [todos, setTodos] = useState(false);
  const I = M.IND[k], tot = I.calc(M.sumar(idx));
  const g = useMemo(() => M.porDim(idx, dim).map((x) => Object.assign({}, x, {r: I.calc(x.a)})).filter((x) => x.r && x.nombre !== 'No aplica'), [idx, dim, k]);
  const val = (x) => (x.r.n < M.NMIN ? (orden === 'peor' ? 1e9 : -1e9) : x.r.v);
  g.sort(orden === 'n' ? (a, b) => b.r.n - a.r.n : orden === 'peor' ? (a, b) => val(a) - val(b) : (a, b) => val(b) - val(a));
  const vis = todos ? g : g.slice(0, tope), X = (v) => ((v - I.min) / (I.max - I.min)) * 100;
  const nomDim = dims.filter((d) => d[0] === dim)[0][1], u = M.unidad(k);
  // casa de cobro y canal ya no son filtros del tablero: esas filas solo se leen
  const filtra = dim === 'negocio' || dim === 'segmento' || Array.isArray(st[dim]);
  const elegido = (x) => (dim === 'negocio' ? st.negocio === x.v : dim === 'segmento' ? st.segmento === x.v : filtra && st[dim].indexOf(x.v) >= 0);
  return (
    <div className="rk">
      <div className="rk-herr">
        {dims.length > 1 && <Selector id={'rk-d' + k} aria="Abrir por" val={dim} set={(v) => { setDim(v); setTodos(false); }} ops={dims.map((d) => [d[0], d[1]])} />}
        <Selector id={'rk-o' + k} aria="Ordenar" val={orden} set={setOrden} ops={[['n', 'Volumen'], ['peor', 'Peor'], ['mejor', 'Mejor']]} />
      </div>
      <table className="tabla rk-t">
        <caption className="sr">{I.nombre} por {nomDim}</caption>
        <thead><tr><th>{nomDim}</th><th className="num">n</th><th className="num">{I.corto}</th><th className="rk-bar"><span className="nota">│ total {M.fmt(k, tot)}</span></th><th className="num">vs total</th></tr></thead>
        <tbody>
          {vis.map((x, i) => {
            const d = tot ? x.r.v - tot.v : 0, poca = x.r.n < M.NMIN, sig = tot && !poca && Math.abs(d) > Math.sqrt(x.r.ic * x.r.ic + tot.ic * tot.ic) / 2;
            const l = I.min < 0 ? Math.min(X(0), X(x.r.v)) : 0, w = I.min < 0 ? Math.abs(X(x.r.v) - X(0)) : X(x.r.v);
            return (
              <tr key={x.v} className={(poca ? 'poca ' : '') + (elegido(x) ? 'sel' : '')} tabIndex={filtra ? 0 : undefined} onClick={filtra ? () => onFiltrar(dim, x.v) : undefined}
                onKeyDown={(e) => { if (filtra && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onFiltrar(dim, x.v); } }}
                {...tip(<><div className="t">{x.nombre}</div>{I.corto}: <b>{M.fmt(k, x.r)}</b> ± {fN(x.r.ic, 1)} · n {f0(x.r.n)}<br />{poca ? 'Menos de ' + M.NMIN + ' respuestas: se mueve mucho.' : filtra ? 'Clic: filtrar el tablero a ' + x.nombre : ''}</>)}>
                <td className="rk-n">{x.nombre}{poca && <Marca tipo="ojo">base baja</Marca>}</td>
                <td className="num">{f0(x.r.n)}</td>
                <td className="num"><b>{M.fmt(k, x.r)}</b></td>
                <td className="rk-bar"><span className="mini"><motion.b style={{left: l + '%', background: poca ? 'var(--ink-3)' : tono(0.5 + d / 30)}} initial={{width: 0}} animate={{width: w + '%'}} transition={{duration: 0.6, delay: i * 0.03}} />{tot && <i style={{left: X(tot.v) + '%'}} />}</span></td>
                <td className="num"><span className={'dif ' + (sig ? (d > 0 ? 'mejora' : 'empeora') : '')}>{(d > 0 ? '+' : '') + fN(d, 1)} {u}</span></td>
              </tr>
            );
          })}
          {!vis.length && <tr><td colSpan={5} className="vacio">Sin datos</td></tr>}
        </tbody>
      </table>
      {g.length > tope && <button type="button" className="btn-s mas" onClick={() => setTodos(!todos)}>{todos ? '− Ver menos' : '+ Ver los ' + g.length}</button>}
    </div>
  );
}
