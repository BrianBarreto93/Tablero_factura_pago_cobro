"""Dolores del cliente por encuesta.

Factura y pago: cuatro dolores salen de la respuesta cerrada de la propia encuesta (valores que no cuadran, factura
difícil de entender, pagar difícil, pago lento o inseguro) y tres de lo que el cliente cuenta (no le llega la factura,
la factura sube, el servicio falla). Cobranza: la claridad sale de la respuesta y el resto de los comentarios.
Las reglas de texto se calibraron leyendo los comentarios de sep–oct 2026; están aquí para revisarlas a la vista.
"""
import re

import pandas as pd

from etl.limpiar import texto_opcion

# Vistas del tablero que muestran dolores: el estudio (proceso) al que pertenecen y los dos indicadores de sus rieles.
# Cada riel dice de qué medidas de MEDIDAS_DOLOR (etl/agregar.py) sale: «nps» = prom/det/npsv, «a» = a_ok/a_val, «b» = b_ok/b_val.
# En factura y pago «a» es el CSAT factura y «b» el CSAT pago; en cobranza «a» es el CSAT información y «b» el CSAT trato.
VISTAS = {
    "factura": {"nombre": "Factura", "proceso": "Factura y pago", "rieles": [("nps", "nps"), ("fsat", "a")]},
    "pago": {"nombre": "Pago", "proceso": "Factura y pago", "rieles": [("nps", "nps"), ("psat", "b")]},
    "cobranza": {"nombre": "Cobranza", "proceso": "Cobranza", "rieles": [("cinf", "a"), ("ctra", "b")]},
}
# Un dolor por clave: su estudio, la vista donde se muestra, el momento del recorrido, cómo se lee y la regla que lo marca.
# Para agregar o quitar un dolor basta con tocar este dict (y RX o la marca de respuesta cerrada en marcar): el tablero lo
# ubica solo en su vista. tests/test_etl.py exige que la vista exista y sea del mismo estudio.
REGLAS = {
    "va_no": {"proceso": "Factura y pago", "vista": "factura", "momento": "Factura", "regla": "Valores acordes al plan = No",
              "titulo": "Lo que cobran no cuadra con mi plan", "ejemplo": "Le indican un valor y después resulta uno diferente."},
    "entender": {"proceso": "Factura y pago", "vista": "factura", "momento": "Factura", "regla": "Facilidad para entender la factura de 1 a 3",
                 "titulo": "No entiendo la factura", "ejemplo": "Es muy engorroso entender la factura cuando no se entienden los valores facturados."},
    "no_llega": {"proceso": "Factura y pago", "vista": "factura", "momento": "Factura", "regla": "Comentario: no le llega la factura",
                 "titulo": "La factura no me llega", "ejemplo": "No recibe factura, solo mensajes de pago."},
    "sube": {"proceso": "Factura y pago", "vista": "factura", "momento": "Factura", "regla": "Comentario: la factura sube o aumenta",
             "titulo": "La factura sube sin aviso", "ejemplo": "Le dicen un valor y a los 3 meses sube."},
    "pagar": {"proceso": "Factura y pago", "vista": "pago", "momento": "Pago", "regla": "Facilidad para pagar de 1 a 3",
              "titulo": "Pagar no es fácil", "ejemplo": "Para pagar por Nequi se le dificulta porque no le permite continuar con el proceso."},
    "lento": {"proceso": "Factura y pago", "vista": "pago", "momento": "Pago", "regla": "Rapidez al pagar = 1 (la peor)",
              "titulo": "El pago tarda o no se confirma", "ejemplo": "El sistema tarda en confirmar el pago."},
    "confianza": {"proceso": "Factura y pago", "vista": "pago", "momento": "Pago", "regla": "Seguridad al pagar = 1 (la peor)",
                  "titulo": "Pagar no me da confianza", "ejemplo": "El canal de pago no genera suficiente confianza."},
    "servicio": {"proceso": "Factura y pago", "vista": "pago", "momento": "Servicio", "regla": "Comentario: el servicio falla (señal, internet, caídas)",
                 "titulo": "Pago por un servicio que falla", "ejemplo": "El servicio de hogar, la señal es muy intermitente."},
    "insisten": {"proceso": "Cobranza", "vista": "cobranza", "momento": "Contacto", "regla": "Comentario: llamadas o mensajes de cobro excesivos",
                 "titulo": "Me llaman demasiado", "ejemplo": "Uno se pasa un día de la factura y lo bombardean con llamadas."},
    "maquina": {"proceso": "Cobranza", "vista": "cobranza", "momento": "Contacto", "regla": "Comentario: cobra una grabación o una máquina",
                "titulo": "Me cobra una máquina", "ejemplo": "Lo llaman y son bots; le gustaría que el contacto fuera más humano."},
    "ya_pague": {"proceso": "Cobranza", "vista": "cobranza", "momento": "Pago", "regla": "Comentario: le siguen cobrando aunque ya pagó",
                 "titulo": "Me cobran aunque ya pagué", "ejemplo": "Paga el servicio, pero le siguen cobrando así ya haya pagado."},
    "claridad": {"proceso": "Cobranza", "vista": "cobranza", "momento": "Información", "regla": "Claridad de la información de 1 a 3",
                 "titulo": "No me explican qué debo ni por qué", "ejemplo": "Le comentaron solo el saldo y no le aclararon a qué se deben las alzas en la factura."},
    "valor": {"proceso": "Cobranza", "vista": "cobranza", "momento": "Factura", "regla": "Comentario: cobran un valor que no reconoce o que subió",
              "titulo": "Me cobran un valor que no reconozco", "ejemplo": "Le ofrecieron un servicio y le están cobrando otro valor totalmente diferente."},
}
CLAVES = list(REGLAS)
POR_PROCESO = {p: [k for k, r in REGLAS.items() if r["proceso"] == p] for p in ("Factura y pago", "Cobranza")}
POR_VISTA = {v: [k for k, r in REGLAS.items() if r["vista"] == v] for v in VISTAS}
# «al menos un dolor de la vista» (techo «sin ningún dolor» de cada vista)
ALGUNO = {v: "alguno_" + v for v in VISTAS}

TEXTOS = {
    "Factura y pago": ["NPS_PROFUNDIZACION1", "CES1_CLASIFICACION1", "VALORES_ACORDES_CLASIFICACION1", "CES2_CLASIFICACION1",
                       "SEGURIDAD_CLASIFICACION1", "RAPIDEZ_CLASIFICACION1", "SUGERENCIA"],
    "Cobranza": ["CSAT_PROFUNDIZACION1", "CSAT1_PROFUNDIZACION1", "CLARIDAD_PROFUNDIZACION1", "SUGERENCIA"],
}
# Frases de plantilla de los analistas que no son quejas («el cliente menciona que no ha presentado fallas…»)
_NEGADO = re.compile(r"no (ha )?(presentado|presenta|tiene|ha tenido|tuvo|reporta)( ning[uú]n[ao]?s?)? "
                     r"(falla|inconveniente|problema|novedad)e?s?|sin (falla|inconveniente|problema)s?", re.I)
RX = {
    "no_llega": re.compile(r"no (le |me |les )?(est[aá] )?(llega|lleg[oó]|ha llegado|llegando|recibe|ha recibido)|nunca (le )?llega|"
                           r"llega (muy )?(tarde|encima|despu[eé]s)|no (le |me )?(envían|env[ií]an|mandan)", re.I),
    "sube": re.compile(r"\baument|\bsub(e|i[oó]|ieron|iendo|ido)\b|\bincrement|\balza\b|m[aá]s car[ao]|cada vez (m[aá]s|sube)", re.I),
    "servicio": re.compile(r"(mala|p[eé]sima|poca|sin|no hay|no tiene|no (le )?(llega|entra) la|falla la|deficiente|intermitente) se[ñn]al|"
                           r"se[ñn]al (es |esta |está |muy )?(mala|p[eé]sima|deficiente|intermitente|no )|intermiten|"
                           r"\bfallas?\b (en|del|de|con) (el |la )?(servicio|internet|se[ñn]al|red)|presenta(n)? (muchas |varias )?fallas|"
                           r"se cae|se caen|se va (la se[ñn]al|el internet|el servicio)|no funciona|lentitud|"
                           r"internet (es |esta |está |muy )?(malo|lento|deficiente|p[eé]simo)|"
                           r"servicio (es |ha sido |muy |est[aá] )?(malo|p[eé]simo|deficiente|intermitente)|mal servicio|servcio malo|"
                           r"(mala|sin|poca) cobertura", re.I),
    "insisten": re.compile(r"llamad|\bllam(an|aban|en|ando)\b|insist|acos|bombarde|cansones|intens|reiterativ|persecuci|persigu|"
                           r"(muchos|demasiados|excesivos) mensajes|cada rato|todo el d[ií]a|fastidi|hostig|cada \d+ minutos|"
                           r"veces (al|en el) d[ií]a", re.I),
    "maquina": re.compile(r"m[aá]quina|robot|\bbot\b|grabaci[oó]n|\bivr\b|autom[aá]tic|no se escucha|no hablan|nadie habla", re.I),
    "ya_pague": re.compile(r"ya (hab[ií]a )?(pag|realiz|cancel)|despu[eé]s de (pagar|realizar|hacer) (el )?pago|"
                           r"(pag[oó]|pagu[eé]|pagaba|paga) (y|pero|a tiempo)|aunque (pag|ya)|a pesar de (pagar|estar al d[ií]a)|"
                           r"(estoy|est[aá]|estar|estaba|ponerse|ponga) al d[ií]a|no (fueron|fue|se ven|se vio|se ve|se reflej)\w* reflejad|sigue(n)? (cobrando|llegando|apareciendo)", re.I),
    "valor": re.compile(r"cobr\w* (de )?m[aá]s|valor(es)? (diferente|distint|que no)|no (es|son) el mismo valor|no corresponde|"
                        r"\baument|\bsub(e|i[oó]|ieron)\b|\bincrement|\balza\b|no reconoc|no acept|tercer|suscripci|"
                        r"ofrec\w+ .{0,40}(otro|diferente|distint)", re.I),
}


def _texto(crudo, i, cols):
    partes = [texto_opcion(crudo.at[i, c]) for c in cols]
    return _NEGADO.sub(" ", " | ".join(p for p in partes if p))


def marcar(crudo, d):
    """DataFrame booleano (encuesta × dolor) + 'alguno_<vista>' (al menos un dolor de esa vista)."""
    m = pd.DataFrame(False, index=d.index, columns=CLAVES)
    fp, cob = d.proceso == "Factura y pago", d.proceso == "Cobranza"
    m["va_no"] = fp & (d.va == 0)
    m["entender"] = fp & d.ces1.between(1, 3)
    m["pagar"] = fp & d.ces2.between(1, 3)
    m["lento"] = fp & (d.rap == 1)
    m["confianza"] = fp & (d.seg == 1)
    m["claridad"] = cob & d.clar.between(1, 3)
    for i in d.index:
        proc = d.at[i, "proceso"]
        if proc not in TEXTOS:
            continue
        t = _texto(crudo, i, TEXTOS[proc])
        if not t:
            continue
        for k in POR_PROCESO[proc]:
            if k in RX and RX[k].search(t):
                m.at[i, k] = True
    for v, k in ALGUNO.items():
        m[k] = m[POR_VISTA[v]].any(axis=1) if POR_VISTA[v] else False
    return m


# --------------------------------------------------------------------------- comentarios de cada dolor
# Para el ícono de comentarios de cada dolor en el tablero: cada comentario lleva una máscara de bits (bit i = CLAVES[i])
# con los dolores de los que habla. Dolores de texto: las mismas expresiones, sobre ese comentario solo. Dolores de la
# respuesta cerrada: el «otro motivo» de su propia pregunta y, de quien vive el dolor sin ser promotor (en cobranza, con
# la información calificada de 1 a 3), su porqué y su sugerencia.
PROPIA = {"va_no": "VALORES_ACORDES_CLASIFICACION1", "entender": "CES1_CLASIFICACION1", "pagar": "CES2_CLASIFICACION1",
          "lento": "RAPIDEZ_CLASIFICACION1", "confianza": "SEGURIDAD_CLASIFICACION1", "claridad": "CLARIDAD_PROFUNDIZACION1"}
_CERRADA = {
    "va_no": lambda v: v.get("va") == 0,
    "entender": lambda v: v.get("ces1") in (1, 2, 3),
    "pagar": lambda v: v.get("ces2") in (1, 2, 3),
    "lento": lambda v: v.get("rap") == 1,
    "confianza": lambda v: v.get("seg") == 1,
    "claridad": lambda v: v.get("clar") in (1, 2, 3),
}
_OTRAS = {"Factura y pago": ("NPS_PROFUNDIZACION1", "SUGERENCIA"),
          "Cobranza": ("CSAT_PROFUNDIZACION1", "CSAT1_PROFUNDIZACION1", "SUGERENCIA")}


def _no_satisfecho(v):
    if v["proceso"] == "Factura y pago":
        return v.get("nps") is not None and v["nps"] <= 8
    return v.get("cinf") is not None and v["cinf"] <= 3


def marcar_comentario(v):
    """v = comentario de data/periodos (dims + notas + pregunta + texto) → máscara de bits de sus dolores."""
    proc = v.get("proceso")
    if proc not in POR_PROCESO:
        return 0
    t, m = _NEGADO.sub(" ", v.get("texto") or ""), 0
    for k in POR_PROCESO[proc]:
        if k in RX:
            ok = bool(RX[k].search(t))
        else:
            ok = _CERRADA[k](v) and (v["pregunta"] == PROPIA[k] or (v["pregunta"] in _OTRAS[proc] and _no_satisfecho(v)))
        if ok:
            m |= 1 << CLAVES.index(k)
    return m
