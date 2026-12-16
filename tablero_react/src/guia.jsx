// guia.jsx · vista Guía: cómo se usa, qué mide cada indicador (por estudio), cómo se marcan alarmas y dolores (el catálogo viene
// del ETL), supuestos y de dónde salen los datos. Reemplaza a la vieja vista «Calidad de datos»: el contrato de calidad sigue en el
// ETL y en pytest, y una corrida con errores no se publica.
import {f0, mesL} from './formato.js';
import {Hero, Panel} from './vistas.jsx';
import {Ico} from './ui.jsx';

export function Guia({c}) {
  const {M, verGuia} = c, D = M.D;
  const porEst = [[M.FP, 'Factura y pago'], [M.COB, 'Cobranza']].map(([p, t]) => [t, M.KS.filter((k) => M.IND[k].proc === p)]);
  const vistas = Object.keys(M.vistas);
  return (
    <>
      <Hero paso="Guía" titulo={<>Cómo leer este tablero</>}>
        Encuesta telefónica de experiencia de Hogar y Móvil sobre la factura, el pago y la gestión de cobro. Cada cifra es real (nunca un índice) y dice a qué estudio pertenece.
      </Hero>
      <div className="g g-2">
        <Panel titulo="Cómo se usa">
          <ul className="lista-g">
            <li><b>Menú a la izquierda</b> (abajo en el celular): Resumen, Factura, Pago, Cobranza, Voces y Guía. Teclas <kbd>1</kbd> a <kbd>6</kbd>.</li>
            <li><b>Mes</b>: clic en un mes; <kbd>Ctrl</kbd> + clic suma meses y <kbd>Mayús</kbd> + clic elige un rango. La variación compara contra el periodo anterior del mismo largo.</li>
            <li><b>Filtros</b>: negocio, segmento, región, casa de cobro y canal filtran todo el tablero, también los comentarios y la descarga.</li>
            <li><b>Tarjetas del Resumen</b>: clic para abrir la vista de su estudio. La tarjeta de <b>Alarmas</b> abre el cajón con lo que se movió.</li>
            <li><b>Descarga</b> (botón de la flecha): la base de encuestas en Excel, CSV o Parquet con los filtros activos, sin datos personales.</li>
          </ul>
          <button type="button" className="tour-btn prim" onClick={verGuia}>Ver el recorrido guiado</button>
        </Panel>
        <Panel titulo="Alarmas y dolores">
          <ul className="lista-g">
            <li>Una diferencia cuenta solo si sale del <b>margen de error al 95 %</b> de las dos cifras juntas (√(ic₁² + ic₂²)).</li>
            <li><b>Crítica</b>: un indicador o un segmento (n ≥ {M.NMIN}) cae frente al periodo anterior. <b>A vigilar</b>: tres meses bajando, el mínimo de la serie, un segmento bajo el total, un dolor en alza o un volumen raro. <b>Mejora</b>: sube.</li>
            <li>Cada alarma dice si es <b>Dato</b> (cifra medida), <b>Hipótesis</b> (posible causa) o <b>Contexto</b> (volumen).</li>
            <li><b>Dolores</b>: cada uno trae del ETL su estudio y su vista, así que aparecen solo donde corresponden y un dolor nuevo se suma sin tocar el tablero. «En juego» = parte de quienes lo viven × (cifra sin el dolor − cifra con él).</li>
          </ul>
        </Panel>
      </div>
      <Panel titulo="Qué mide cada indicador">
        <div className="g g-2 sin-g">
          {porEst.map(([t, ks]) => (
            <div key={t}>
              <h4 className="sub-t">{t}</h4>
              <dl className="defs">{ks.map((k) => <div key={k}><dt>{M.IND[k].corto}<small>{M.IND[k].nombre}</small></dt><dd>{M.IND[k].def}</dd></div>)}</dl>
            </div>
          ))}
        </div>
        <p className="nota">CES y CSAT del Resumen combinan sus preguntas: aciertos sumados ÷ respuestas sumadas. Cobranza no pregunta NPS ni CES.</p>
      </Panel>
      <Panel titulo="Dolores del catálogo" sub="Lo que el ETL marca hoy, por vista (si el catálogo cambia, esta lista cambia sola)">
        <div className="g g-3 sin-g">
          {vistas.map((v) => (
            <div key={v}>
              <h4 className="sub-t">{M.vistas[v].nombre} <small>· estudio {M.vistas[v].proceso}</small></h4>
              <ul className="lista-g">{Object.keys(M.catalogo).filter((k) => M.catalogo[k].vista === v).map((k) => <li key={k}><b>{M.catalogo[k].titulo}</b><br /><small>{M.catalogo[k].regla}</small></li>)}</ul>
            </div>
          ))}
        </div>
      </Panel>
      <div className="g g-2">
        <Panel titulo="Supuestos">
          <ul className="lista-g">
            <li>Rapidez y seguridad al pagar: escala de 1 a 3 donde el 1 es la respuesta mala; el indicador es el % que da 2 o 3 (supuesto sin confirmar con negocio).</li>
            <li>Menos de {M.NMIN} respuestas = base baja: la cifra se muestra con aviso y no dispara alarmas.</li>
            <li>Hogar entrega los motivos cerrados como código sin catálogo: se muestran aparte de los de Móvil.</li>
            <li>Los comentarios los transcribe el analista durante la llamada; se quitan sus plantillas y los nombres que quedaron a la vista se tapan.</li>
            <li>El mes en curso se compara completo solo en el volumen: se proyecta al mes entero según los días transcurridos.</li>
          </ul>
        </Panel>
        <Panel titulo="Fuente">
          <ul className="lista-g">
            <li>Tabla <code>{D.tabla}</code> (Oracle). Actualizado el {D.generado}.</li>
            {M.PER.map((p) => <li key={p}>{mesL(p)}: <b>{f0(D.periodos[p].n)}</b> encuestas · cargado {String(D.periodos[p].fecha_carga || '').slice(0, 10)}</li>)}
            <li>La base descargable va dentro de este mismo archivo: no consulta ningún servidor.</li>
          </ul>
          <p className="nota"><Ico k="alerta" /> Antes de publicar, el ETL revisa el contrato de calidad de cada mes; si encuentra errores, no se publica.</p>
        </Panel>
      </div>
    </>
  );
}
