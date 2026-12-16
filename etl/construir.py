"""Orquesta el ETL: fuente BRM → tabla del tablero (etl/cargar_brm.py) → Oracle → limpieza → contrato de calidad → cubo + verbatims → data/periodos/AAAAMM.json
→ data/salida/ (datos.js, comentarios.js, base.js) → tablero/tablero_Factura.html (la plantilla React con los tres adentro).

Idempotente por periodo: cada corrida reemplaza solo los meses que encuentra en Oracle y conserva los demás
(si la tabla fuente se recarga por corte, la historia queda en data/periodos/). Si algún chequeo de nivel
«error» falla, no se escribe nada.

Uso:
    .venv/bin/python -m etl.construir                   # BRM → tabla, y todos los periodos que haya en la tabla
    .venv/bin/python -m etl.construir --sin-brm         # sin sincronizar BRM (solo lee la tabla)
    .venv/bin/python -m etl.construir --periodo 202610  # uno solo
    .venv/bin/python -m etl.construir --solo-ensamblar  # rehace los datos y el HTML con lo ya guardado (sin Oracle)
"""
import argparse
import json
import sys
from collections import Counter
from datetime import datetime

from etl import agregar, base, calidad, cargar_brm, dolores, extraer, verbatims
from etl.config import (ABIERTAS, DIR_PERIODOS, ESCALA_3, ESCALAS, MOTIVOS, N_MINIMO, NEGOCIOS, NO_APLICA, PROCESOS,
                        REACT_PLANTILLA, REGIONES, SALIDA_BASE, SALIDA_COMENTARIOS, SALIDA_HTML, SALIDA_JS, SEGMENTOS,
                        SIN_DATO, TABLA)
from etl.limpiar import limpiar

# Notas que viajan con cada comentario (para elegir ejemplos por indicador)
NOTAS = ["nps"] + list(ESCALAS) + ["va"] + list(ESCALA_3)


def _ahora():
    return datetime.now().strftime("%Y-%m-%d %H:%M")


def _anterior(p):
    a, m = int(p[:4]), int(p[4:])
    return f"{a - 1}12" if m == 1 else f"{a}{m - 1:02d}"


def procesar(periodos_pedidos=None, brm=True):
    conn = extraer.conectar()
    if brm:  # primero la fuente BRM → tabla del tablero (factura y pago); después se lee la tabla como siempre
        cargar_brm.sincronizar(conn, escribir=True)
    calidad.esquema(extraer.columnas_tabla(conn))
    crudo = extraer.encuestas(conn)
    repetidas = extraer.cuentas_repetidas(conn)
    conn.close()

    d = limpiar(crudo)
    # Nombres de todo el corte para el tapado de comentarios (en PYME el NOMBRE es la empresa, no la persona)
    pyme = d.segmento == "Corporativo"
    verbatims.fijar_nombres_globales(list(crudo.NOMBRE_CLIENTE[~pyme]) + list(crudo.NOMBRE_ANALISTA),
                                     list(crudo.NOMBRE_CLIENTE[pyme]))
    if d.periodo.isna().any():
        raise calidad.ErrorCalidad(f"{int(d.periodo.isna().sum())} encuestas sin FECHA_GESTION")
    carga = crudo.FECHA_CARGA.max()

    periodos = sorted(d.periodo.unique())
    if periodos_pedidos:
        faltan = set(periodos_pedidos) - set(periodos)
        if faltan:
            raise SystemExit(f"Oracle no tiene los periodos {sorted(faltan)}; tiene {periodos}")
        periodos = sorted(periodos_pedidos)

    DIR_PERIODOS.mkdir(parents=True, exist_ok=True)
    salidas, errores = {}, []
    for p in periodos:
        sel = d.periodo == p
        sub, crudo_p = d[sel], crudo[sel]
        prev = DIR_PERIODOS / f"{_anterior(p)}.json"
        n_ant = json.loads(prev.read_text(encoding="utf-8"))["n"] if prev.exists() else None
        rep = repetidas[repetidas.PERIODO == p]
        chk = calidad.evaluar(crudo_p, sub, rep, n_ant)

        actual = DIR_PERIODOS / f"{p}.json"
        if actual.exists():
            n_viejo = json.loads(actual.read_text(encoding="utf-8"))["n"]
            if n_viejo != len(sub):
                chk.append(calidad._chk("reemplazo", "aviso", "El corte reemplaza uno ya guardado",
                                        f"Antes {calidad.num(n_viejo)} encuestas, ahora {calidad.num(len(sub))}", len(sub)))

        vb, escaneo = verbatims.construir(crudo_p, sub, NOTAS)
        bf, esc_base = base.construir(crudo_p, sub)
        hall = calidad.escanear_pii(escaneo + esc_base)
        chk.append(calidad._chk("pii", "error" if hall else "ok", "Sin datos personales en los comentarios",
                                f"{len(hall)} hallazgos: {hall[:3]}" if hall else
                                f"{calidad.num(len(vb))} comentarios revisados: sin correos, cifras largas ni el nombre del cliente",
                                len(hall)))
        errores += [f"{p} · {c['titulo']}: {c['detalle']}" for c in chk if c["nivel"] == "error"]
        salidas[p] = {
            "periodo": p, "n": int(len(sub)), "generado": _ahora(),
            "fecha_carga": str(carga)[:16], "tabla": TABLA,
            "filas": agregar.cubo(sub, dolores.marcar(crudo_p, sub)), "verbatims": vb, "base": bf, "calidad": chk,
        }

    if errores:
        print("CORRIDA DETENIDA: el contrato de calidad falló. No se escribió nada.", file=sys.stderr)
        for e in errores:
            print("  ✗", e, file=sys.stderr)
        raise SystemExit(1)

    for p, s in salidas.items():
        (DIR_PERIODOS / f"{p}.json").write_text(json.dumps(s, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        avisos = [c["titulo"] for c in s["calidad"] if c["nivel"] == "aviso"]
        print(f"{p}: {s['n']} encuestas, {len(s['verbatims'])} comentarios, {len(avisos)} avisos")
    return list(salidas)


# --------------------------------------------------------------------------- ensamblado
def _orden(valores, peso, fijo=None):
    cola = [v for v in (SIN_DATO, NO_APLICA) if v in valores]
    vals = [v for v in valores if v not in cola]
    if fijo:
        vals = [v for v in fijo if v in vals] + sorted(v for v in vals if v not in fijo)
    else:
        vals = sorted(vals, key=lambda v: (-peso[v], v))
    return vals + cola


def ensamblar():
    archivos = sorted(DIR_PERIODOS.glob("*.json"))
    if not archivos:
        raise SystemExit("No hay periodos guardados en data/periodos/")
    per = [json.loads(a.read_text(encoding="utf-8")) for a in archivos]
    dims = agregar.DIMS

    peso = {k: Counter() for k in dims}
    for s in per:
        for f in s["filas"]:
            for k in dims:
                peso[k][f["d"][k]] += f["m"][0]
    fijos = {"proceso": PROCESOS, "negocio": NEGOCIOS, "segmento": SEGMENTOS, "region": REGIONES}
    dic = {}
    for k in dims:
        vals = list(peso[k])
        dic[k] = sorted(vals) if k in ("periodo", "semana") else _orden(vals, peso[k], fijos.get(k))
    idx = {k: {v: i for i, v in enumerate(dic[k])} for k in dims}

    # Motivos: «clave|texto», ordenados por frecuencia dentro de cada pregunta; los «Código n» y «Otro» al final
    pm = Counter()
    for s in per:
        for f in s["filas"]:
            for t, c in f.get("mt", {}).items():
                pm[t] += c
    mots = sorted(pm, key=lambda t: (list(MOTIVOS).index(t.split("|")[0]), t.split("|")[1].startswith("Código"),
                                     t.split("|")[1] == "Otro", -pm[t], t))
    midx = {t: i for i, t in enumerate(mots)}
    preguntas = list(ABIERTAS)

    cubo, mt, vb, dl = [], [], [], []
    dl_idx = {k: i for i, k in enumerate(dolores.CLAVES + list(dolores.ALGUNO.values()))}
    for s in per:
        for f in s["filas"]:
            r = len(cubo)
            cubo.append([idx[k][f["d"][k]] for k in dims] + f["m"])
            for t, c in f.get("mt", {}).items():
                mt.append([r, midx[t], c])
            for k, c in f.get("dl", {}).items():
                if k in dl_idx:   # un dolor que ya no existe (o un «alguno» viejo) no entra
                    dl.append([r, dl_idx[k]] + c)
        for v in s["verbatims"]:
            vb.append([idx[k][v[k]] for k in dims] + [-1 if v[k] is None else v[k] for k in NOTAS]
                      + [preguntas.index(v["pregunta"]), v["texto"], dolores.marcar_comentario(v)])

    datos = {
        "generado": _ahora(), "tabla": per[-1]["tabla"], "n_minimo": N_MINIMO,
        "dims": dims, "valores": dic, "medidas": agregar.MEDIDAS,
        "escalas": {k: v[2] for k, v in ESCALAS.items()} | {k: v[1] for k, v in ESCALA_3.items()},
        "motivos": {"etiquetas": mots, "filas": mt},
        "preguntas": [ABIERTAS[q] for q in preguntas], "cod_preguntas": preguntas,
        "base": {"columnas": base.COLUMNAS, "filtro": base.FILTRO, "periodos": [s["periodo"] for s in per if s.get("base")]},
        # Catálogo de dolores: cada uno dice su estudio y su vista; el tablero los ubica con esto (nada fijo en el front)
        "dolores": {"claves": list(dl_idx), "catalogo": dolores.REGLAS, "alguno": dolores.ALGUNO,
                    "vistas": {v: {"nombre": x["nombre"], "proceso": x["proceso"], "rieles": [list(r) for r in x["rieles"]]}
                               for v, x in dolores.VISTAS.items()},
                    "medidas": agregar.MEDIDAS_DOLOR, "filas": dl},
        "cubo": cubo, "n_comentarios": len(vb),
        "periodos": {s["periodo"]: {"n": s["n"], "fecha_carga": s["fecha_carga"], "generado": s["generado"],
                                    "calidad": s["calidad"]} for s in per},
    }
    js = "window.DATOS=" + json.dumps(datos, ensure_ascii=False, separators=(",", ":")) + ";\n"
    SALIDA_JS.parent.mkdir(parents=True, exist_ok=True)
    SALIDA_JS.write_text(js, encoding="utf-8")
    # «dl» = máscara de dolores del comentario (bit i = dl_claves[i]); dl_propia = pregunta propia de cada dolor cerrado
    vjs = ("window.COMENTARIOS={\"campos\":" + json.dumps(dims + NOTAS + ["pregunta", "texto", "dl"])
           + ",\"dl_claves\":" + json.dumps(dolores.CLAVES) + ",\"dl_propia\":" + json.dumps(dolores.PROPIA)
           + ",\"filas\":" + json.dumps(vb, ensure_ascii=False, separators=(",", ":")) + "};\n")
    SALIDA_COMENTARIOS.write_text(vjs, encoding="utf-8")
    # Base descargable: una fila por encuesta y mes, sin datos personales
    bjs = "window.BASE=" + json.dumps({s["periodo"]: s.get("base", []) for s in per}, ensure_ascii=False, separators=(",", ":")) + ";\n"
    SALIDA_BASE.write_text(bjs, encoding="utf-8")
    print(f"datos.js: {len(cubo)} filas de cubo, {len(js) / 1024:.0f} KB · comentarios.js: {len(vb)} comentarios, "
          f"{len(vjs) / 1024:.0f} KB · base.js: {len(bjs) / 1024:.0f} KB → {SALIDA_JS.parent}")
    embeber_react()
    return datos


ETIQUETAS = {'<script src="datos.js"></script>': SALIDA_JS, '<script src="comentarios.js"></script>': SALIDA_COMENTARIOS,
             '<script src="base.js"></script>': SALIDA_BASE}


def embeber_react():
    """Un solo HTML para Avanza: la plantilla compilada por Vite con datos, comentarios y base adentro."""
    if not REACT_PLANTILLA.exists():
        print("Falta la plantilla compilada (cd tablero_react && npm run build); no se escribe el HTML", file=sys.stderr)
        return
    html = REACT_PLANTILLA.read_text(encoding="utf-8")
    for etq, ruta in ETIQUETAS.items():
        assert html.count(etq) == 1, f"la plantilla debe traer {etq} una vez"
        js = ruta.read_text(encoding="utf-8").replace("<", "\\u003c")   # ningún comentario puede cerrar el <script>
        html = html.replace(etq, "<script>" + js + "</script>")
    SALIDA_HTML.parent.mkdir(parents=True, exist_ok=True)
    SALIDA_HTML.write_text(html, encoding="utf-8")
    print(f"{SALIDA_HTML.name}: {SALIDA_HTML.stat().st_size / 1024 / 1024:.1f} MB")


def resumen(datos):
    """Indicadores por periodo y estudio, para cuadrar contra la fuente en consola."""
    M = {m: i + len(datos["dims"]) for i, m in enumerate(datos["medidas"])}
    D = {k: datos["dims"].index(k) for k in ("periodo", "proceso", "negocio")}
    acc = {}
    for r in datos["cubo"]:
        k = tuple(datos["valores"][d][r[i]] for d, i in D.items())
        a = acc.setdefault(k, Counter())
        for m, i in M.items():
            a[m] += r[i]
    t2 = lambda a, k: (a[f"{k}_4"] + a[f"{k}_5"]) / max(1, sum(a[f"{k}_{i}"] for i in range(1, 6))) * 100
    for (p, pr, ne), a in sorted(acc.items()):
        if pr == "Factura y pago":
            print(f"  {p} {pr} {ne:6s} n={a['n']:4d}  NPS={(a['prom'] - a['det']) / a['nps_val'] * 100:6.1f}  "
                  f"CSAT fact={t2(a, 'fsat'):5.1f}  CSAT pago={t2(a, 'psat'):5.1f}  CES fact={t2(a, 'ces1'):5.1f}  "
                  f"CES pago={t2(a, 'ces2'):5.1f}  Valores ok={a['va_si'] / (a['va_si'] + a['va_no']) * 100:5.1f}")
        else:
            print(f"  {p} {pr:14s} {ne:6s} n={a['n']:4d}  CSAT info={t2(a, 'cinf'):5.1f}  CSAT trato={t2(a, 'ctra'):5.1f}  "
                  f"Claridad={t2(a, 'clar'):5.1f}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--periodo", action="append", help="AAAAMM; se puede repetir")
    ap.add_argument("--solo-ensamblar", action="store_true")
    ap.add_argument("--sin-brm", action="store_true", help="no sincroniza la fuente BRM antes de leer la tabla")
    a = ap.parse_args()
    if not a.solo_ensamblar:
        try:
            procesar(a.periodo, brm=not a.sin_brm)
        except calidad.ErrorCalidad as e:
            print(f"CORRIDA DETENIDA: {e}", file=sys.stderr)
            raise SystemExit(1)
    resumen(ensamblar())


if __name__ == "__main__":
    main()
