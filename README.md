# Tablero Factura, pago y cobro

Tablero HTML estático de la encuesta telefónica de experiencia de Factura y pago (Hogar y Móvil) y de Cobranza (Hogar y Móvil).
El tablero lee una tabla de Oracle, `INVITADO_15.TBL_ENC_FACTURA_PAGO_COBRO`. Desde el 2026-11-13, factura y pago llega a esa
tabla desde las dos tablas que el proveedor alimenta cada mes (fuente BRM, ver abajo); cobranza también, desde
2026-12-02 (antes solo tenía la carga inicial de Excel de sep–oct).

- Publicado: https://servidor.lan.qwertylab.dev/umm/FACTURACION-PAGOS-COBROS/tablero_Factura.html (reemplazó al tablero de NPS Factura de las encuestas 419/508).
- Para abrirlo en el equipo basta con doble clic en `tablero/tablero_Factura.html`. Es un solo HTML autocontenido (datos, comentarios, base descargable, JS, CSS, fuente y banner adentro): funciona sin servidor y sin internet, también la descarga de la base.

## Vistas

Capturas de octubre 2026 (último mes cerrado; el tablero abre en el último mes disponible). Modo claro por defecto, con botón para oscuro.
Se quitó de las capturas la sección «Lo que dicen los clientes» (comentarios literales); la pestaña **Voces** tampoco se muestra.

**Resumen.** KPI (NPS, CSAT factura, CSAT pago, CSAT información), NPS mes a mes, alarmas, la tabla *Indicadores mes a mes* y los dolores del cliente.

![Resumen](docs/img/resumen.png)

**Alarmas.** Caídas y mejoras fuera del margen de error al 95 %, segmentos por debajo del total y dolores que suben; «Filtrar» aplica el segmento a todo el tablero.

![Alarmas](docs/img/alarmas.png)

**Factura**, **Pago** y **Cobranza**:

![Factura](docs/img/factura.png)

![Pago](docs/img/pago.png)

![Cobranza](docs/img/cobranza.png)

**Calidad de datos.** Chequeos del contrato de cada mes; los errores bloquean la corrida y los avisos se muestran aquí.

![Calidad de datos](docs/img/calidad.png)

**Descarga de la base** (Excel, CSV o Parquet, con los filtros activos):

![Descargar base](docs/img/descarga.png)

**Modo oscuro** y **celular** (menú abajo, KPI en una columna):

![Modo oscuro](docs/img/resumen_oscuro.png)

<img src="docs/img/movil.png" alt="Vista en celular" width="280">

## Corrida mensual

```bash
cd /opt/apps/claro_tablero_focos/claro_tablero_facturacion
.venv/bin/python -m etl.construir          # BRM → tabla del tablero → data/periodos → tablero/tablero_Factura.html
.venv/bin/python -m pytest -q              # limpieza, contrato de calidad, datos personales, cifras contra Oracle
.venv/bin/python -m etl.publicar           # SFTP LAN + verificación HTTP
```

`--periodo 202611` procesa un solo mes, `--solo-ensamblar` rehace `data/salida/*.js` y el HTML con lo que ya está guardado, sin ir a Oracle,
y `--sin-brm` lee la tabla sin sincronizar antes la fuente BRM. `.venv/bin/python -m etl.cargar_brm` muestra qué cargaría
la sincronización sin escribir nada (`--escribir` la aplica sola).

La corrida no necesita Node: el front compilado (`tablero_react/compilado/tablero.html`, en git) es una plantilla y
`etl.construir` le mete los datos. Solo cuando cambia el front:

```bash
cd tablero_react && npm ci && npm run check && npm run build   # build = vite + embeber en tablero/tablero_Factura.html
```

## Fuente BRM (desde 2026-11-13)

| Tabla | Qué trae | Uso |
|---|---|---|
| `INVITADO_15.TBL_ENCUESTAS_BRM` | Una fila por encuesta (`UNIQUEID`) y pregunta (`AGRUPACION`): nota en `RESPUESTAS`, motivo o comentario en `PROFUNDIZACION` | Se filtra `ESTUDIO_ESCRITO` = «Factura y Pago Fijo», «Factura y Pago Móvil», «Factura y Pago Fijo PYME», «Factura y Pago Móvil PYME» |
| `INVITADO_15.TBL_CLIENTES_BRM` | Una fila por encuesta con los datos del cliente | Cruce por `UNIQUEID`. `FECHA_REGISTRADA` define el mes; además región, ciudad, documento (`REGISTROID`), teléfono, nombre, base y analista |

`etl/cargar_brm.py` pasa las preguntas a columnas (`BRM_PREGUNTAS` en `etl/config.py`) y sincroniza la tabla del tablero:

- Encuesta nueva → `INSERT` con `ARCHIVO_ORIGEN = 'TBL_ENCUESTAS_BRM'` y un mismo `FECHA_CARGA` por lote. El registro del lote,
  con el `DELETE` para revertirlo, queda en `data/cargas/brm_AAAAMMDD_HHMMSS.json` (fuera de git).
- Encuesta que ya estaba → se comparan notas, motivos, comentarios, fecha, región, ciudad y documento. Si BRM cambió algo,
  manda BRM (`UPDATE` de esas columnas, con el valor viejo guardado en el registro). Las 1.620 encuestas de sep–oct que ya
  estaban coincidieron todas, celda por celda.
- `FECHA_GESTION` = fecha de `FECHA_REGISTRADA` y `HORA_GESTION` = su hora. En sep–oct coinciden con lo que ya traía la tabla.
- Lo que BRM no trae queda vacío en las filas nuevas: el texto que explica «Otro» o el código 94 de un motivo
  (`*_CLASIFICACION1`), el cierre de ciclo y el tipo de documento. `CUENTA` viene vacía en `TBL_CLIENTES_BRM`.
- Primera carga (2026-11-13 10:39:08): 891 encuestas nuevas, PYME de sep–oct (576) y noviembre hasta el corte (315).
  La tabla pasó de 2.854 a 3.745 filas.

**Segmento.** Fijo y Móvil van en «Masivo» y los estudios Fijo PYME y Móvil PYME en «Corporativo» (pedido del usuario
2026-11-13). El filtro va junto al mes, en violeta, para que no se olvide elegirlo. Hogar y Móvil los
incluyen salvo que se filtre, así que las cifras de sep–oct cambian frente a la v1.2: octubre NPS Hogar 29,7 → 31,9 y
Móvil 40,5 → 41,0 (Masivo sigue en 29,7 y 40,5).
Cada corrida reemplaza solo los meses que encuentra en Oracle. Si el proceso de origen vacía la tabla en un corte futuro,
el histórico sigue en `data/periodos/`, así que esa carpeta no se borra.
Un chequeo de calidad en «error» detiene la corrida sin escribir nada, y `etl.publicar` tampoco sube en ese caso.

### Cobranza desde BRM (2026-12-02)

Hasta el 2026-12-02 la sincronización solo leía los estudios de factura y pago, así que cobranza se quedó en la carga
inicial de Excel (sep–oct, Fijo y Móvil) y **noviembre no aparecía**. Ahora `BRM_ESTUDIOS` también tiene «Cobranza Fijo»,
«Cobranza Móvil», «Cobranza Fijo Pyme» y «Cobranza Móvil Pyme» (las Pyme van en Corporativo), con sus preguntas en
`BRM_PREGUNTAS_COBRANZA`: «CSAT - INFORMACION BRINDADA» → `CSAT_NUM`, «CSAT - TRATO Y RESPETO» → `CSAT1_NUM`,
«CLARIDAD» → `CLARIDAD_NUM`, más el canal, el recordatorio (1/2 → Si/No) y los porqués. Las 1.234 encuestas de
sep–oct que venían del Excel coinciden celda por celda con BRM. Cada encuesta se compara solo en las columnas de su proceso.

El proveedor cargó dos veces el lote de noviembre en `TBL_ENCUESTAS_BRM` (15.417 respuestas repetidas idénticas,
todos los estudios). Una copia idéntica se toma una vez y queda como aviso; si las dos copias difieren, la corrida se detiene.

## Cómo está hecho

| Paso | Archivo | Qué hace |
|---|---|---|
| Fuente BRM | `etl/cargar_brm.py` | Pivotea `TBL_ENCUESTAS_BRM`, cruza con `TBL_CLIENTES_BRM` y deja factura y pago en la tabla del tablero (arriba). |
| Extraer | `etl/extraer.py` | `SELECT` con lista blanca de columnas (`etl/config.py`), nunca `SELECT *`. Los clientes repetidos se cuentan en SQL y la cédula no sale de Oracle. |
| Limpiar | `etl/limpiar.py` | Periodo = mes de `FECHA_GESTION`. Separa proceso (Factura y pago / Cobranza) y negocio (Fijo = Hogar). Arregla mojibake y `_x000D_`, quita «REGION», limpia `<` `>` del canal y parte los motivos de opción múltiple. |
| Calidad | `etl/calidad.py` | Contrato de datos. Bloquean: ID repetido, estudio desconocido, notas fuera de escala, grupo de la fuente distinto a la nota y datos personales en la salida. El resto son avisos (quedan en `datos.js`; el tablero ya no tiene vista Calidad). |
| Comentarios | `etl/verbatims.py` | Tapa correos, cifras de 5 o más dígitos y el nombre del cliente y del analista (se leen solo para eso), además de nombres de cualquier encuesta del corte en mayúsculas o en pares tipo «Nombre Apellido». Quita las plantillas de los analistas («Nos comunicamos con…», «No se dejan notas en RR») y los comentarios vacíos («ninguna», «no tiene sugerencias»). |
| Dolores | `etl/dolores.py` | Catálogo de dolores: cada uno dice su estudio (`proceso`), su vista (Factura · Pago · Cobranza), momento, título, ejemplo y regla. Unos salen de la respuesta a la encuesta y otros de reglas de texto sobre los comentarios. El front no tiene lista fija: un dolor nuevo aparece solo en su vista y uno que se quita desaparece; pytest detiene la corrida si un dolor no tiene vista válida. |
| Agregar | `etl/agregar.py` | Cubo de conteos sumables por periodo × semana × proceso × negocio × segmento × región × casa de cobro × canal, con motivos y dolores en tablas dispersas. |
| Salida | `etl/construir.py` | Escribe `data/salida/datos.js`, `comentarios.js` y `base.js` (fuera de git) y `embeber_react()` los mete en la plantilla → `tablero/tablero_Factura.html`. |
| Tablero | `tablero_react/src/logica.js` | Suma las filas que pasan los filtros y calcula ahí cada indicador, así cualquier combinación da el valor ponderado correcto. `npm run check` compara 1.314 cifras contra el tablero v5.2. |
| Base | `etl/base.py` → `data/salida/base.js` | Una fila por encuesta, sin nombre, cédula, teléfono ni analista. El botón «Descargar» la filtra y la baja en Excel, CSV o Parquet (`tablero_react/src/exportar.js`). |

### Diseño (v6.0, 2026-12-16)

React 18 + Vite 5 + motion 11, compilado a un solo HTML (`vite-plugin-singlefile`, `target: 'es2017'` por el Chromium viejo
de Tableau). Sigue el estilo del tablero de Facilidad y Satisfacción (Tablero_Indicadores_CX): banner de Claro con
«Dirección de experiencia a clientes», dock de vistas flotante a la izquierda (barra abajo en el celular), barra de filtros
de vidrio con el mes en calendario de un año (Ctrl suma un mes, Mayús elige un rango; Último · Últimos 3 · año · Todo),
negocio en segmento y cápsulas Segmento y Región con el nombre sobre el borde (casa de cobro y canal
no son filtros desde v6.1; se ven en el ranking de Cobranza). El tablero dice «Facilidad» donde la encuesta dice CES. Pensado para Tableau a **1350 × 750**: la barra va en una fila
y los KPI caben enteros en la primera pantalla. También se revisa a 1100 (Avanza), 1000 × 800 y celular.

- **Resumen**: KPI por estudio (Factura y pago: NPS, CSAT y Facilidad de factura, CSAT y Facilidad de pago · Cobranza: CSAT
  información y trato), cada estudio sobre su sombreado animado (rojo y azul), que llevan a su vista, tarjeta de **Alertas** (late con críticas y abre el cajón con Filtrar),
  tendencia de NPS, Facilidad y CSAT con las encuestas del mes en barras (cifra y cambio frente al mes anterior), tabla
  de indicadores mes a mes (bandas por estudio, +/−, dos meses anteriores, variación en píldora, orden por columna,
  resumen al pasar el cursor; clic en una fila lleva a su vista) y dolores generales: Factura y pago (los de las vistas
  Factura y Pago juntos, con NPS y CSAT factura) o Cobranza.
- **Factura · Pago · Cobranza**: encabezado con la cifra clave, KPI con anillo, gráficos de cada estudio (solo el total con
  los filtros, la cifra de su indicador al lado del título) y **Dolores del
  cliente de esa vista** (sale del catálogo del ETL), con resaltado «X sin este dolor» y «Lo que más repiten».
- Los dolores muestran a la derecha el cambio del % que los vive frente al periodo anterior (▲ rojo = sube fuera del margen).
- Cobranza lleva el hallazgo «la claridad decide la satisfacción»: satisfacción con la información según la claridad,
  cruzada encuesta por encuesta desde la base embebida (`porClaridad` en `logica.js`; el cubo no cruza escalas).
- **Voz del cliente**: nube de palabras y comentarios, con filtros de estudio y tipo de comentario. El recorrido guiado se
  abre con el botón ? o la tecla ?.
- Teclas 1–5, `#vista` en la URL, tema claro/oscuro guardado, `prefers-reduced-motion`. Hogar en azul, Móvil en naranja.

### Definiciones

- NPS (solo factura y pago) = % promotores (9 y 10) − % detractores (0 a 6). Se lee en puntos.
- CSAT, CES y claridad = % que califica 4 o 5 en la escala de 1 a 5. Más alto = mejor.
- Valores acordes al plan = % que responde Sí sobre Sí + No.
- Seguridad y rapidez al pagar = % que responde 2 o 3 en la escala de 1 a 3. El 1 es la respuesta mala.
- Unidad = encuesta (`ID_GESTION`). Una muestra se marca baja cuando n < 30.
- r NPS (en el recorrido, junto al n) = correlación de Pearson entre la nota del indicador y la recomendación de 0 a 10,
  encuesta por encuesta, con los filtros activos. El cubo guarda n, Σx, Σy, Σx², Σy² y Σxy para poder calcularla con cualquier filtro.
  Se muestra solo el valor, con color: verde si es fuerte (0,50 o más), amarillo si es moderada (0,30 a 0,49) y rojo si es baja
  (menos de 0,30). La explicación sale al pasar el cursor. Cobranza no pregunta NPS, así que ahí aparece «—».
- Meses: el filtro deja marcar uno o varios. Con varios, las cifras suman todas sus encuestas y la variación se compara contra
  los mismos N meses justo antes (si la selección es continua y existen esos meses).

Qué es cada campo:

| Campo | Factura y pago | Cobranza |
|---|---|---|
| `CSAT_NUM` | Satisfacción con el valor facturado | Satisfacción con la información del cobro |
| `CSAT1_NUM` | Satisfacción con el pago | Satisfacción con el trato en la gestión |
| `CES1_NUM` / `CES2_NUM` | Facilidad para entender la factura / para pagar | (no aplica) |
| `CLARIDAD_NUM` | (no aplica) | Claridad de la información |

En factura y pago, BRM trae el nombre de cada pregunta (`AGRUPACION`): «CSAT - VALOR FACTURADO», «CSAT - PROCESO PAGO DE
FACTURA», «CES – ENTENDER EL CONTENIDO DE LA FACTURA», «CES – REALIZAR EL PAGO DE LA FACTURA». Con eso quedan confirmadas las
etiquetas de factura y pago. Las de cobranza siguen deducidas de los motivos (aceptadas como supuesto el 2026-11-12).

### Trampas conocidas de la fuente (sep–oct 2026)

1. Hogar entrega los motivos cerrados en código (1 a 7 y 94) y Móvil en texto. Sin el catálogo, el tablero no muestra los de Hogar
   (en revisión); solo los de Móvil.
2. Factura y pago Móvil usa cuatro regiones: Bogotá y Cundinamarca vienen en Oriente y no hay Centro.
3. `ENCUESTA` (casa de cobro) solo viene llena en las bases de cobranza de septiembre.
4. `MES` trae solo el mes (SEP, OCT), sin año. El tablero usa `FECHA_GESTION`.
5. `SUGERENCIA` mezcla la voz del cliente con notas del analista (nombre del titular, «AC BLOQUEADO», «No se dejan notas en RR»).
   El ETL las quita, y si se escapa una cifra larga o un nombre del cliente, la corrida se detiene.

### Supuestos sin confirmar

- Las etiquetas de cobranza (CSAT = información del cobro, CSAT1 = trato) y el umbral 2–3 de seguridad y rapidez.
- Que Corporativo (PYME) se sume a Hogar y Móvil por defecto.
- El catálogo de códigos de los motivos de Hogar.
- Las reglas de texto de los dolores: «me llaman demasiado», «me cobran aunque ya pagué», «pago por un servicio que falla», etc.
