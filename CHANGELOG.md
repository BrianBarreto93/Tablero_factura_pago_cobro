# Cambios

## 2026-12-16 · v6.3

- Voz del cliente: se quitan los filtros de grupo de NPS y de CSAT (los comentarios ya se eligen por tipo).
- Cobranza: hallazgo «la claridad decide la satisfacción» bajo información y trato (satisfacción con la información de
  quienes la vieron clara, neutra o no clara, encuesta por encuesta).
- Motivos: no se muestran los de Hogar en código hasta revisar su catálogo.

## 2026-12-16 · v6.2

- Menú de vistas sin números; «Voces» pasa a «Voz del cliente» y se quita la vista Guía (queda el recorrido guiado con ?).
- Voz del cliente: filtros de grupo de NPS (promotores, neutros, detractores) y de CSAT (satisfechos, insatisfechos).
- Gráficos de barras y de cuadritos de Factura, Pago y Cobranza: solo el total con los filtros del tablero y la cifra del
  indicador al lado del título.
- Factura: vuelven «Por qué no cuadran los valores» y «Qué cuesta entender de la factura».
- Dolores: la columna «En juego» pasa a ▲▼, el cambio del % que vive el dolor frente al periodo anterior (los puntos en
  juego quedan al pasar el cursor y siguen dando el orden).

## 2026-12-16 · v6.1

- «CES» pasa a «Facilidad» en todo el tablero (KPI, tendencia, tabla, guía y recorrido).
- Resumen: cada estudio (Factura y pago, Cobranza) sobre un sombreado propio que se mueve lento; dolores generales al
  final (Factura y pago junta los de Factura y Pago; o Cobranza), como en el tablero anterior.
- Tendencia: barras de encuestas más altas, desde cero, con la cifra y el cambio frente al mes anterior.
- Factura: se quitan «Por qué no cuadran los valores» y «Qué cuesta entender de la factura».
- Se quitan los filtros Casa de cobro y Canal (y sus alarmas por segmento); el ranking de Cobranza los sigue mostrando, sin filtrar.

## 2026-12-16 · v6.0

- Front nuevo en React (`tablero_react/`) con el estilo de Facilidad y Satisfacción, pensado para Tableau a 1350 × 750.
  Un solo HTML autocontenido: datos, comentarios y base descargable van adentro; `etl.publicar` sube solo
  `tablero_Factura.html` y borra del remoto los archivos del front anterior (app.js, datos.js, base/, vendor/…).
- Mes en calendario de un año (Ctrl suma, Mayús rango). Subtítulo «Dirección de experiencia a clientes».
- Resumen: KPI por estudio que llevan a su vista, tarjeta de Alertas, tendencia NPS · CES · CSAT y tabla mes a mes.
- Vistas Resumen, Factura, Pago, Cobranza, Voces y Guía. Se quita la vista Calidad (el contrato sigue en el ETL y pytest).
- Dolores definidos en el ETL con su estudio y su vista (`etl/dolores.py`): cada vista muestra solo los suyos y un dolor
  nuevo aparece sin tocar el front. «Pago por un servicio que falla» pasa a Pago. En factura y pago el segundo riel de
  los dolores es CSAT pago (antes CSAT trato de cobranza, vacío en ese estudio); sep–dic reprocesados con autorización.
- `npm run check`: 1.314 cifras de `logica.js` cuadran con el tablero v5.2. Prueba nueva: el HTML no pide archivos externos.

## 2026-12-02 · v5.2

- Cobranza llega desde BRM (`TBL_ENCUESTAS_BRM`), como factura y pago: aparece noviembre (Fijo 353, Móvil 353) y entran
  los estudios Cobranza Fijo Pyme y Móvil Pyme (segmento Corporativo) desde septiembre. Antes cobranza solo tenía el Excel
  de sep–oct. Las encuestas de sep–oct ya cargadas coinciden con BRM (notas, canal, motivos); no se reescriben.
- `etl/cargar_brm.py`: cada encuesta toma y compara solo las preguntas de su proceso (`CSAT_NUM` es «valor facturado»
  en factura e «información brindada» en cobranza). Las respuestas repetidas idénticas (doble carga del proveedor en
  noviembre) se toman una vez, con aviso; si difieren, se detiene como antes.
- Ayudas de Segmento y Mes del tablero actualizadas.

## 2026-11-18 · v5.1

- Filtros de la barra de arriba con la selección resaltada, como los filtros de Voces: cada grupo es una cápsula con su
  nombre sobre el borde (Mes, Estudio/Segmento/Proceso/Negocio); la opción elegida se rellena con su color y, si el grupo
  filtra algo (no «Todos»), el borde y el nombre toman ese color y la cápsula brilla; al cambiar, late una vez. Los filtros
  de lista (+ Región…) con algo elegido pasan a cápsula roja con el nombre arriba y solo el valor adentro.
- Menú de vistas que se esconde: en pantalla ancha flota como una cápsula de vidrio (el contenido usa todo el ancho) y,
  si no se usa, se disuelve en un asa delgada con un punto por vista (la activa, alargada en rojo). Vuelve con un resorte
  al acercar el cursor al borde izquierdo, al pasar por el asa o con el teclado; los íconos entran en cascada, crecen
  como en un dock según la cercanía del cursor y una luz roja sigue a la vista activa. En el celular, la barra de abajo
  se esconde al bajar y vuelve al subir o al tocar el asa.
- Todo en `tablero/navegacion.js` + `navegacion.css` (misma copia en Factura, Soporte-FM y Digital): decora lo que pinta
  app.js, sin cambiar su lógica.

## 2026-11-18 · v5

- Dolores del cliente: clic en un dolor para **resaltarlo** (los demás se apagan y en el recuadro de arriba aparece hasta
  dónde llegaría el NPS sin ese dolor). El **globo** junto a cada dolor abre «Lo que más repiten»: las palabras más
  frecuentes y los comentarios agrupados (los casi iguales juntos, con ×n), con los filtros y el periodo de la caja.
- Encabezado de la lista: el indicador en grande y debajo la clave (con el dolor, sin el dolor, total), todo centrado;
  «NPS que recupera» (en cobranza, «CSAT información que recupera») también centrado.
- `comentarios.js` trae la columna `dl` (máscara de dolores de cada comentario, `etl/dolores.py::marcar_comentario`) y
  `dl_claves`. Se rehízo con `--solo-ensamblar` (sin Oracle): las cifras no cambian.
  En factura y pago, los dolores de respuesta cerrada toman el «otro motivo» de su pregunta y el porqué/sugerencia de
  quien no es promotor (en cobranza, de quien calificó la información de 1 a 3); pesan doble los de la pregunta propia.
- Incluye lo que estaba sin commit de v4 y v4.1 (tabla Indicadores mes a mes, Alarmas junto a la serie, Tabla copiable)
  y `nube.js`/`nube.css`.
- Gráficos de líneas nuevos (`GRAF.lineas` en `graficos.js`, la misma copia en Factura, Soporte-FM y Digital): curva suave
  que no inventa picos entre meses, área en degradado y resplandor del color de la serie. Al entrar en pantalla la línea se
  traza con un cometa, cada punto aparece cuando la línea llega a él y la cifra final, en píldora, cuenta hasta su valor; el
  último punto late unos segundos. Mes elegido en píldora oscura. Redibujar con los mismos datos (tamaño, tema) no repite la
  animación; al imprimir o con «reducir movimiento» se ve quieto.
- Sparks de los KPI con curva suave, más color en el área y un punto final que late.

## 2026-11-13 · v3

- Gráficos animados con Motion (`tablero/vendor/motion.js`, copia local: funciona sin internet). La librería
  `tablero/graficos.js` + `graficos.css` es la misma en los tableros Factura y Soporte-FM; si se cambia una copia, copiar a la otra.
- Escala evaluativa de 9 tonos: rojo intenso (lo peor) → verde sobrio (lo mejor), en claro y oscuro. Los colores de serie
  (Hogar/Móvil) no cambian. Los tonos intermedios van en rosa/coral para no confundirse con el naranja de serie.
- Más variedad: anillo en cada KPI, cifras que cuentan, tendencias de área, barras divergentes 1–5 que crecen desde el centro,
  cuadrícula de 100 cuadritos para el NPS, donas sí/no, columnas apiladas, motivos como paletas, relojes, brecha en columnas
  y rankings coloreados según la diferencia contra el total.
- Cada panel se anima al entrar en pantalla; al imprimir, con «reducir movimiento» o sin motion.js todo se ve en su estado final.
- Ninguna cifra cambia: se comprobaron todos los números de tooltips y textos contra la versión anterior.

## 2026-11-13 · v2.1

- El filtro de segmento sale de las pastillas y queda junto al mes, como botones «Todos · Masivo · Corporativo» en violeta
  (un color que no usa ningún dato). Mientras está en «Todos» late suave tres veces al abrir, para recordar que las cifras
  mezclan los dos segmentos.
- Entre 1300 y 1500 px el botón «Descargar base» queda solo con el ícono, para que la barra quepa en una línea.

## 2026-11-13 · v2

- Factura y pago cambia de fuente: ahora llega cada mes desde `TBL_ENCUESTAS_BRM` (estudios Factura y Pago Fijo, Móvil,
  Fijo PYME y Móvil PYME) cruzada con `TBL_CLIENTES_BRM`, y se guarda en la misma tabla del tablero
  (`etl/cargar_brm.py`, que `etl.construir` corre primero). El mes sale de `FECHA_REGISTRADA`.
- Primera carga: 891 encuestas nuevas (PYME sep–oct y noviembre hasta el corte); las 1.620 de sep–oct que ya estaban
  coinciden con BRM en todas las notas, motivos, comentarios, fechas y regiones.
- Nuevo filtro «Segmento»: Masivo (Fijo y Móvil) y Corporativo (Fijo PYME y Móvil PYME), también en la base descargable.
- La pregunta CSAT de factura se llama «Satisfacción con el valor facturado», como viene en BRM.
- Tapado de nombres más estricto: separa los renglones que BRM pega («móvilANGELA») y tapa nombres de cualquier encuesta
  del corte, no solo los del propio cliente (en PYME el NOMBRE es la empresa y el comentario nombra a la persona).
  Esto quitó tres nombres de comentarios PYME de septiembre y uno que ya venía de la v1.
- La sincronización valida el contrato de calidad antes de escribir en Oracle: si BRM trae una nota fuera de escala,
  no se escribe nada.

## 2026-11-12 · v1.2

- La correlación con el NPS muestra solo el valor, en verde (fuerte), amarillo (moderada) o rojo (baja); la explicación va en el globo al pasar el cursor.

## 2026-11-12 · v1.1

- El recorrido del cliente muestra, junto al n, la correlación de cada indicador con el NPS (Pearson, encuesta por encuesta).
  En octubre la más alta es la satisfacción con la factura (0,63) y la más baja la seguridad al pagar (0,10).
- El filtro de mes pasa a casillas: se pueden elegir varios meses, con atajos «Solo el último» y «Todos». La URL guarda la selección.
- La página se llama `tablero_Factura.html` (antes `index.html`).

## 2026-11-12 · v1

- ETL desde Oracle `INVITADO_15.TBL_ENC_FACTURA_PAGO_COBRO` (sep y oct 2026, 2.854 encuestas) con contrato de calidad,
  tapado de datos personales y prueba que cuadra n, NPS, CSAT y CES por estudio y mes con un SQL directo a la tabla.
- Tablero con seis pestañas: Resumen (KPI, recorrido del cliente, tendencia, dolores y comentarios), Factura, Pago, Cobranza,
  Voces y Calidad. Tiene filtros de mes, proceso, negocio, región, casa de cobro y canal, que quedan en la URL.
- Descarga de la base filtrada en Excel, CSV o Parquet.
- Publicado en la carpeta del tablero de NPS Factura (419/508), que reemplaza; la página se llama tablero_Factura.html. El remoto anterior quedó respaldado en `data/respaldo_publicado/`.
- Octubre: NPS 35,1 (Hogar 29,7 y Móvil 40,5), CSAT factura 70,1 %, CSAT pago 86,5 %, CSAT información de cobranza 73,4 %.
