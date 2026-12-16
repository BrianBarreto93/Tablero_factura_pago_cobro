// comentarios.js · comentarios de las encuestas: nombres que el enmascarado de origen dejó a la vista se tapan, se quitan las
// plantillas del analista, «lentes» (qué comentarios ilustran cada lado de cada indicador), ejemplos variados y la
// configuración de la nube (temas, palabras vacías y sinónimos). Funciones puras: el DOM no se toca aquí.
import {norm} from './formato.js';

// Nombres que el enmascarado de origen dejó a la vista («Cliente victoria…», «YUBILU [nombre]», «[nombre] garcía»).
// Se tapan al cargar, así no salen en la nube, los carruseles ni el cajón.
const NOMBRES = {}, NOMBRES_AMB = {};
('alejandra alejandro andrea andres angela angelica ana adriana alberto alfredo alvaro amanda antonio arturo beatriz bernardo camila carlos carolina ' +
  'catalina cecilia cristian cristina daniel daniela david diana diego edgar eduardo edwin elizabeth elsa emilio enrique ernesto fabio fernando francisco ' +
  'gabriel gabriela german gerardo gilberto guillermo gustavo hector helena elena henry hernan hernando hugo humberto ignacio ines isabel jaime javier ' +
  'jairo jesus jhon john jorge jose josefa juan juana julian juliana luis luisa manuel marcela marcos margarita maria mariana marina mario martha ' +
  'mauricio milena monica nancy natalia nelson nestor nicolas nidia nohora olga oscar pablo patricia paula pedro rafael ramiro raul ricardo roberto ' +
  'rodrigo ruben ruth sandra sebastian sergio sofia sonia stella susana tatiana teresa valentina vanessa veronica victor viviana wilson william yolanda ' +
  'yesenia yaneth yenny jenny johana johanna ximena lorena dora aide marleny edith gladys omaira nubia miriam myriam nelly yamile yuli yuliana dario ' +
  'duvan yesid fredy freddy alexander alexandra jhonatan jonathan kevin brayan yeison stiven estefania paola lucy libia doris ofelia rubiela orlando ' +
  'alirio efrain ivan yesica jessica erika erica marisol jenifer jennifer deisy leidy mayra mireya nora irma betty esther ester eva lida ligia marlene sara')
  .split(' ').forEach(w => { NOMBRES[w] = 1; });
// Nombres que también son palabras o lugares («la luz», «Santa Marta», «julio»): solo se tapan junto a «cliente», «titular», [nombre]…
('luz norma victoria esperanza consuelo amparo pilar soledad mercedes dolores socorro blanca clara aurora flor paz cruz silvia florencia alba estrella ' +
  'sol rocio carmen gloria cesar santiago marco marta julio angel rosa armando salvador lucero piedad concepcion').split(' ').forEach(w => { NOMBRES_AMB[w] = 1; });
const PERSONA = /^(cliente|clienta|titular|tercero|tercera|senor|senora|sr|sra|don|dona|esposo|esposa|hijo|hija|mama|papa|hermano|hermana|asesor|asesora|evaluacion|usuario|usuaria|hablo|hable)$/;
const FAMILIA = /^(padre|madre|papa|mama|hijo|hija|esposo|esposa|sobrin[oa]|niet[oa]|abuel[oa]|ti[oa]|suegr[oa]|cunad[oa]|prim[oa]|herman[oa])$/;
const TOK_NOM = /\[nombre\]|[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+/g;
function taparNombres(textos) {
  const frec = {};
  textos.forEach(t => { (norm(t).match(/[a-zñ]+/g) || []).forEach(w => { frec[w] = (frec[w] || 0) + 1; }); });
  const raro = (w, k) => (frec[w] || 0) <= k;
  return textos.map(t => {
    const tk = []; let m; TOK_NOM.lastIndex = 0;
    while ((m = TOK_NOM.exec(t))) tk.push({s: m[0], i: m.index, w: norm(m[0]), nom: m[0] === '[nombre]'});
    if (!tk.length) return t;
    const mayus = t === t.toUpperCase();
    const pegado = (a, b) => /^[\s.,]*$/.test(t.slice(a.i + a.s.length, b.i));   // solo espacios, punto o coma entre los dos
    let cambio = false;
    tk.forEach((x, j) => {
      if (x.nom) return;
      const ant = j ? tk[j - 1] : null, sig = tk[j + 1], w = x.w;
      const santo = ant && /^(san|santa|santo)$/.test(ant.w);   // «santa maría», «San Vicente»: lugares
      const trasPersona = ant && !ant.nom && PERSONA.test(ant.w) && pegado(ant, x);
      const junto = (ant && (ant.nom || ant.tap) && pegado(ant, x)) || (sig && sig.nom && /^\s+$/.test(t.slice(x.i + x.s.length, sig.i)));
      const mayInicial = /^[A-ZÁÉÍÓÚÑ]/.test(x.s), capital = /^[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+$/.test(x.s);
      const apellido = ant && (ant.nom || ant.tap) && /^\s+$/.test(t.slice(ant.i + ant.s.length, x.i)) && w.length >= 2;
      if (santo || /^(san|santa|santo)$/.test(w)) return;
      if ((NOMBRES[w] && !NOMBRES_AMB[w]) ||
        (NOMBRES_AMB[w] && (trasPersona || junto)) ||
        (trasPersona && capital && !mayus && raro(w, 2)) ||                                  // «Tercero Deyli indica…»
        (sig && sig.nom && /^\s+$/.test(t.slice(x.i + x.s.length, sig.i)) && mayInicial && raro(w, 4)) ||   // «YUBILU [nombre]», «Dora [nombre]»
        (apellido && raro(w, 2) && !FAMILIA.test(w) && (ant.tap || /^[A-ZÁÉÍÓÚÑ]/.test(x.s) || !/(o|ar|er|ir)$/.test(w)))) {   // apellido: «jose suarez», «[nombre] garcía»
        x.tap = true; cambio = true;
      }
    });
    if (!cambio) return t;
    let out = '', p = 0;
    tk.forEach(x => { if (x.tap) { out += t.slice(p, x.i) + '[nombre]'; p = x.i + x.s.length; } });
    return (out + t.slice(p)).replace(/\[nombre\](\s*\[nombre\])+/g, '[nombre]');
  });
}
// Texto para la nube sin las plantillas del analista: «(Cobranza móvil)», «Factura y pago PYME (móvil PYME)», «Evaluación [nombre]»,
// «Su servicio funciona bien, comunicaciones normales», «Sugerencia: no»… Lo que queda vacío o en una sola palabra no entra.
function sinPlantilla(t) {
  const s0 = t.replace(/([a-záéíóúñ])(Sugerencia|SUGERENCIA)/g, '$1. $2');
  let s = s0.replace(/^[\s.,;:-]*(no\b[\s.,;:-]*)?(\(\s*cobranza[^)]{0,20}\)|cobranza (m[oó]vil|fijo)( pyme)?\b|factura y pago (fijo )?pyme\s*\(\s*(m[oó]vil )?pyme\s*\)|\(\s*pyme\s*\))[\s.,;:-]*(ón\b[\s.,;:-]*)?/i, '')
    .replace(/^[\s.,;:-]*evaluaci[oó]n( pyme)?(\s*\[nombre\])*[\s.,;:-]*/i, '')
    .replace(/[\s.,;:-]*factura y pago (fijo )?pyme\s*\(\s*(m[oó]vil )?pyme\s*\)[\s,;:-]*/gi, ' ')   // también al final («Aumento de la factura. Factura y pago PYME…»)
    .replace(/^[\s.,;:-]*ón\b[\s.,;:-]*/i, '')
    .replace(/^((el )?cliente menciona que )?Su servicio funciona (bien|estable)\b[\s,.]*((comunicaciones normales|su facturaci[oó]n bien|en (comunicaciones de )?factura(ci[oó]n)?( esta bien)?)[\s,.]*)?/i, m => /Su servicio/.test(m) ? '' : m)
    .replace(/[\s.,;:]*novedades:\s*se devuelve (la )?llamada y se contin[uú]a (con )?la gesti[oó]n[\s.]*/i, ' ');
  const pref = s !== s0;
  s = s.replace(/[\s.,;:]*\bsugerencias?\s*:\s*(no|n\/a|ninguna?|sin sugerencias?|no tiene|no aplica)?[\s.]*$/i, '')
    .replace(/[\s.,;:]*\bs?in sugerencias?[\s.]*$/i, m => pref || /[.,;:]/.test(m) ? '' : m)
    .replace(/^[\s.,;:-]*sugerencias?\s*:\s*/i, '')
    .trim();
  if (s === t.trim()) return t;
  // Vacío, una sola palabra o solo «el cliente menciona que»: no queda comentario
  return (s.match(/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+/g) || []).length >= 2 && !/^(el |la )?client[ea] \S+( que)?[\s.,]*$/i.test(s) ? s : '';
}
// Lentes: qué comentarios ilustran cada lado de cada indicador
const malo = (v, k) => v[k] >= 1 && v[k] <= 3, bueno = (v, k) => v[k] >= 4;
const P_NPS = 'NPS_PROFUNDIZACION1', P_SUG = 'SUGERENCIA';
const LENTES = {
  det: {t: 'Detractores', malo: true, pred: v => v.nps >= 0 && v.nps <= 6, preg: [P_NPS, P_SUG]},
  pro: {t: 'Promotores', pred: v => v.nps >= 9, preg: [P_NPS, P_SUG]},
  fmal: {t: 'Insatisfechos con la factura', malo: true, pred: v => malo(v, 'fsat'), preg: [P_NPS, 'VALORES_ACORDES_CLASIFICACION1', 'CES1_CLASIFICACION1', P_SUG]},
  fbien: {t: 'Satisfechos con la factura', pred: v => bueno(v, 'fsat'), preg: [P_NPS, P_SUG]},
  fdif: {t: 'No entienden la factura', malo: true, pred: v => malo(v, 'ces1'), preg: ['CES1_CLASIFICACION1', P_NPS, P_SUG]},
  ffac: {t: 'La entienden fácil', pred: v => bueno(v, 'ces1'), preg: [P_NPS, P_SUG]},
  vano: {t: 'Valores que no cuadran', malo: true, pred: v => v.va === 0, preg: ['VALORES_ACORDES_CLASIFICACION1', P_NPS, P_SUG]},
  vasi: {t: 'Valores que cuadran', pred: v => v.va === 1, preg: [P_NPS, P_SUG]},
  pmal: {t: 'Insatisfechos con el pago', malo: true, pred: v => malo(v, 'psat'), preg: ['CES2_CLASIFICACION1', 'SEGURIDAD_CLASIFICACION1', 'RAPIDEZ_CLASIFICACION1', P_NPS, P_SUG]},
  pbien: {t: 'Satisfechos con el pago', pred: v => bueno(v, 'psat'), preg: [P_NPS, P_SUG]},
  pdif: {t: 'Pagar es difícil', malo: true, pred: v => malo(v, 'ces2'), preg: ['CES2_CLASIFICACION1', P_NPS, P_SUG]},
  pfac: {t: 'Pagar es fácil', pred: v => bueno(v, 'ces2'), preg: [P_NPS, P_SUG]},
  seg1: {t: 'Pago inseguro', malo: true, pred: v => v.seg === 1, preg: ['SEGURIDAD_CLASIFICACION1', P_NPS, P_SUG]},
  seg23: {t: 'Pago seguro', pred: v => v.seg >= 2, preg: [P_NPS, P_SUG]},
  rap1: {t: 'Pago lento', malo: true, pred: v => v.rap === 1, preg: ['RAPIDEZ_CLASIFICACION1', P_NPS, P_SUG]},
  rap23: {t: 'Pago ágil', pred: v => v.rap >= 2, preg: [P_NPS, P_SUG]},
  cnoc: {t: 'Información poco clara', malo: true, pred: v => malo(v, 'clar'), preg: ['CLARIDAD_PROFUNDIZACION1', 'CSAT_PROFUNDIZACION1', P_SUG]},
  cclar: {t: 'Información clara', pred: v => bueno(v, 'clar'), preg: ['CSAT_PROFUNDIZACION1', P_SUG]},
  imal: {t: 'Insatisfechos con la información', malo: true, pred: v => malo(v, 'cinf'), preg: ['CSAT_PROFUNDIZACION1', 'CLARIDAD_PROFUNDIZACION1', P_SUG]},
  ibien: {t: 'Satisfechos con la información', pred: v => bueno(v, 'cinf'), preg: ['CSAT_PROFUNDIZACION1', P_SUG]},
  tmal: {t: 'Insatisfechos con el trato', malo: true, pred: v => malo(v, 'ctra'), preg: ['CSAT1_PROFUNDIZACION1', P_SUG]},
  tbien: {t: 'Satisfechos con el trato', pred: v => bueno(v, 'ctra'), preg: ['CSAT1_PROFUNDIZACION1', P_SUG]},
};
const PAR = {nps: ['det', 'pro'], fsat: ['fmal', 'fbien'], ces1: ['fdif', 'ffac'], va: ['vano', 'vasi'], psat: ['pmal', 'pbien'], ces2: ['pdif', 'pfac'],
  seg: ['seg1', 'seg23'], rap: ['rap1', 'rap23'], clar: ['cnoc', 'cclar'], cinf: ['imal', 'ibien'], ctra: ['tmal', 'tbien']};
const NB_CATS = [
  {k: 'servicio', nombre: 'Señal, internet y fallas', re: /senal|cobertura|internet|interm|\bse (le )?cae\b|\bse va (la senal|el internet|el servicio|la luz|la linea)|\bcaen?\b|\bfall(a|as|an|ando|ado|o)\b|\bfalencia|\bred\b|velocidad|\blent[oa]s?\b|\bconexion|conectiv|estab(le|ilidad)|inestab|\bmegas|\bwifi|\bwi fi|televis|\btv\b|\bcanales\b(?! de (atencion|comunicacion|pago))|parrilla|(los|sin|mis|sus|plan de|paquete de|consumo de) datos\b|\bdatos (moviles|se |no |muy |lent|ilimit)|sin servicio|no (le )?(funciona|sirve)|danad|\bdano|averia|\btecnic|\bvisita|navega|antena|repetidor|telefonia|fibra|servicio (es |esta )?(muy )?(malo|pesimo|regular|deficiente)|\bservcio|calidad|se cuelga (la linea|el internet|el servicio)|\bse (va|corta) (la luz|el servicio|la linea)/},
  {k: 'elogio', nombre: 'Satisfecho, sin quejas', re: /^(?!.*(\bno (lo )?(le )?(llega|funciona|sirve|gusta|esta|recomiend)|\bpero\b|\bmal[oa]?\b|\bpesim|aument|increment|\bsub(e|en|ieron)\b|fall|\bcae\b|interm|insatisf|inconform|molest|deberia|desea|quiere|solicita))(?:.*(todo (esta |muy |le parece |ha estado )?bien|todo le gusta|le gusta todo|satisf|conforme|excelente|buen(a|o)? (servicio|experiencia|atencion|senal|cobertura|funcionamiento)|funciona (muy )?bien|(esta|todo|muy) bien|si (lo )?recomiend|ningun (inconveniente|problema)|sin (inconvenientes|problemas|novedad|quejas)|no (ha tenido|tiene|presenta) (sugerencias?|quejas?|inconvenientes?|problemas?|novedad|recomendaciones)|sin sugerencias?|^ *(ninguna?|nada)\W*$|le gusta (el servicio|todo|claro|mucho)|siga[n]? asi|perfect|el mejor|\bcontent[oa]|\beficient|confiab|servicio (es|ha sido|le (a|ha) salido) (muy )?buen|se siente bien|de acuerdo)|\W*(es |muy |le parece (es )?)?buen[oa]\W*$|.*todo se encuentra bien|.*no (ha|a|ah) (tenido|presentado) (ningun |ninguna )?(inconvenientes?|inconformidad\w*|problemas?)|.*cumplimiento)/},
  {k: 'aumento', nombre: 'Aumentos y precio', re: /aument|increment|\bsub(e|en|io|ieron|ido|iendo|ir|irle|an|a|ida|idas)\b|\bcar[oa]s?\b|costos[oa]|elevad|excesiv|muy alt[oa]s?\b|\bcostos?\b|\bprecios?\b|\btarifas?\b|economic|\bbaj(e|en|ar|aran?|o|aron)\b.{0,25}(precio|plan|valor|tarifa|costo|factura)|rebaj|reajust|alza/},
  {k: 'gestion', nombre: 'Llamadas y avisos de cobro', re: /\b(lo|la|le|los|las|me|nos) (estan |siguen |vuelven a )?llam(an|en|aron|ando|a|aban)\b|\bllam(an|en|aron) (mucho|demasiado|tanto|cada|todos|a toda|varias|insistent|seguido|para cobrar)|llamadas? (de|del|para|por) (la )?(cobr|recordat|pago|mora|deuda)|(muchas|tantas|varias|demasiadas|constantes|reiterativ|insistent|seguidas|repetitiv|excesiv)\w* (las )?llamad|llamad\w* (automatic|grabad|de (una )?maquina|robot|todo el dia|a toda hora|diari|constant|seguid|insistent|reiterativ|repetitiv|excesiv|molest)|llamadera|mensaj|\bwhats|wasap|\bsms\b|\bmsm\b|recordat|recordacion|recordar|\bbot\b|grabac|(contesta|llama|habla|atiende|es|son)\w* (una |la )?maquina|maquina (que|contesta|llama)|robot|(llamad|mensaj)\w* automatic|amenaz|acos|insist|molest(?!\w* (mucho )?(la senal|el servicio|el internet))|fastidi|\bpresion|hostig|\bmora\b|centrales|datacredito|reportar|embarg|abogad|juridic|cobrador|horario|fin(es)? de semana|domingo|de noche|en la noche|madrugada|cada \d+ (minutos|horas)|spam|comunicaciones\b|notific|gestion de cobr|\bcobranzas?\b(?! (movil|fijo|hogar|pyme)\))|desesper|recuerd(e|en|an)\b|constantes|intens|llam\w* (tanto|demasiado|mucho)|llamando|recurrentes|veces al dia|canson|toleran|extorsi|\bllamas\b|contestador|\bia\b|inteligencia artificial|ser humano|maquina|llamad\w*.{0,30}(cobr|cada rato|seguid|frecuen|inoportun)|frecuencia de (las )?llamad|(cada rato|seguido).{0,20}llam/},
  {k: 'factura', nombre: 'Recibir y entender factura', re: /lleg\w* (la |su |las )?factur|factur\w* (no )?(le )?(lleg|ha llegado|ha sido enviad)|factura (fisica|electronica|digital|impresa)|factur.{0,40}correo|correo.{0,30}factur|fisic[ao]|factur\w* electronic|electronic\w* (de )?factur|entend|factur.{0,30}(clara|confus|legible|detall)|(clara|confus|legible)\w* .{0,30}factur|claridad|detall|desglos|\bciclo|fecha (de )?(corte|limite|vencim)|cambi\w* (de |la )?fecha|(lleg|envi|factur)\w* .{0,15}(puntual|a tiempo|oportun[ao]s?\b|oportunamente|tarde|atrasad|antes)|\bpdf|legible|confus|(no )?se entiende|(problema|inconvenient|falencia|error|insatisf|inconform)\w* (en|con) (la |el proceso de )?factur|factur\w* (alta|elevada|errad)|\brecibo|lleg\w* (al|por) correo|lleg\w* .{0,12}factura|fechas? limites?/},
  {k: 'plan', nombre: 'Planes, ofertas y cambios', re: /(cambi|baj|sub|mejor|nuev|otro|ofrec|contrat|adquir|vend|aument|increment|suspend|cancel)\w* (de |el |del |su |un |al |a |los |sus |mi )?(plan|paquete)|plan(es)? (mas )?(econom|barat|car[oa]|fijo|ofrecid|ofertad|acordad|contratad|aliado|ilimitad|de datos|con mas|que)|\bplanes\b|precio (del )?plan|valor del plan|benefic|descuent|promoc|oferta|ofrec|prometi|\bbono|paquete|cancel\w* (el |del |su |los |mi )?(servicio|plan|contrato|linea|cuenta)|cancelacion|quiere cancelar|retir|traslad|permanenc|antiguedad|fidelid|portab|otros? operador|competencia|\bgigas?\b|\bgb\b|ilimitad|contrat(o|ado|ar)\b|no (le )?cumpl\w* (con )?(lo|la|el|los) (ofrec|ofert|promet|acord|pact|descuent|plan|benefic)/},
  {k: 'atencion', nombre: 'Atención y solución', re: /(^|\. |la |buena |mala |mejor |excelente |pesima |su |poca |rapida |buen |en |y )atencion\b(?! (de )?(cobr|pag|factur))|servicio al cliente|asesor|\btrato\b|amabl|grose|\brespet(o|uos)|(no|sin) (le )?(dan |dieron |han dado |brindan )?(respuesta|solucion)|no (le )?(contestan|responden|solucionan|resuelven)|solucion|resolv|\bpqr|\bquejas?\b|reclam|tiempo de espera|a la espera|muy demorad|tramit|oficina|centro de atencion|\bcac\b|linea de atencion|cuelgan|\bcapacit|personal|mas atencion|atencion al cliente|informacion (no es |incomplet|errone|fals|equivoc)|mala informacion|mal informad|humaniz|evaden|empat/},
  {k: 'pago', nombre: 'Pagar: canales y facilidad', re: /\bpag(o|os|ar|a|an|ando|ado|ue|uen|arla|arlo)\b.{0,40}(facil|rapid|app|aplicac|en linea|virtual|pagina|nequi|pse|banco|punto|efecty|tarjeta|daviplata|bancolombia|portal|\bweb|domicili|debito|reflej|segur)|(facil|facilidad|rapidez|rapido|sencill|comod|agil|segur)\w* (de |del |para |en (el|los) |al )?(proceso de |realizar (el|los) )?pag|\bnequi|\bpse\b|daviplata|bancolombia|efecty|\bapp\b|(aplicacion|pagina|plataforma)s?.{0,30}(pag|factur|consult|ingres|bloque|cae|caen|colaps|sirve|funciona|arregl)|(pag|factur)\w*.{0,30}(aplicacion|pagina|plataforma)|mi claro|debito autom|medios? de pago|canales de pago|puntos? (de pago|fisico|autorizado)|sitios autorizados|referencia de pago|\bpaga(r)? (en|por) |\bfila|\bpag\w*.{0,20}(facil|instant|sencill|agil|\bcomod)|\bpag\w* (es |muy |mas )*rapid|(facil|facilita|rapid|sencill|agil|\bcomod)\w*.{0,20}\bpag|formas? de pago|metodos? de pago|presencial|en efectivo|\bcav\b|transacci/},
  {k: 'info', nombre: 'Información clara o confusa', re: /informacion (es |fue |muy |no es |no fue |le parece )?(clara|confus|complet|incomplet|concret|precis|oportun|correct|errone|buena|mala|deficiente)|(clara|completa|concreta|buena|mala|poca|falta de|mejor|mas clara) informacion|(brindan|dan|dar|brindar|brindaron|dieron|dio) (la |una )?informacion (errad|incomplet|clara|complet|equivoc|fals|concret|correct)|(no|poco|sean|ser|mas) (son |es |fue |muy )?clar[oa]s?\b|\b(todo|fue|es|esta) (muy )?clar[oa]\b|no (se le )?entiend|no (le )?(explic|especific|informa)|(no|mas) (se )?(le )?especific|especificar|especifique|le dicen una cosa|(no|sin) (le )?(avis|inform)|avisar|informar (antes|el|la|del|sobre|cuando)|desinform|confus|explic/},
  {k: 'cobro', nombre: 'Cobros que no cuadran', re: /cobr(o|os|an|ando|aron|ar|arle|e|en|ado|a)\b.{0,30}(de mas|demas\b|doble|indebid|no corresp|que no (contrat|adquir|acept|solicit|usa|utiliza|tiene|pidio)|adicional)|cobros? (indebido|doble|adicional|de mas)|valor(es)? (diferente|distinto|que no corresp|mas alto)|no cuadra|(valor|valores|cobros?|factura|facturados|pagos?|cartera|cobrado) (no )?(le )?(corresp|coincid|concuerd)\w*|no (corresp|coincid|concuerd)\w* (con )?(lo|el|la|los|al|a lo) ?(valor|cobr|factur|plan|contrat|acord|pag|que)|\bcargos?\b|no (le )?(aplic|reflej)|(diferente|distinto|otro) (al|a lo|del) (acordad|ofrecid|pactad)|mas de lo (acordado|pactado|ofrecido|esperado)|(valor|valores|cobros?|factura|monto|facturados)\w* no (son|es|esta|estan) (acorde|correct)|saldos? (pendiente|a favor|anterior|que no|adicional|erron)|devolucion (del|de su|de) (dinero|saldo|valor|plata|pago)|reembols|le cobran otro|un valor y (le )?(cobran|llega otro)|cobr\w* (mas|mucho|cosas|un servicio|servicios? que|cuando (ya|esta))|siguen cobrando|valor\w* .{0,30}(diferente|distint)|valor(es)? adicional|pagaba de mas|no (tiene|tenia) conocimiento|seguia?n? cobrando|cobros? repetid|mas de una vez|cobran cuando|no cobran lo que|lleg\w* otros? valor|otros valores|cobr\w*.{0,30}(al dia|ya pag)|ya (habia )?(pago|pagado|cancelado)|robad|terceros|(cambi|vari)\w* (el |los |de )?valor|valor\w* .{0,25}(cambi|vari|superior|otro)|otro valor|ponen un valor|le lleg\w* (con )?otro valor/},
];
// Palabras que no entran a la nube: plantillas y notas del analista, las que repiten la pregunta o el sentimiento
// (el color ya dice si es bueno o malo) y los nombres del estudio y del negocio
const NB_STOP = {};
('sugerencia sugerencias biensugerencia facturacionsugerencia facturasugerencia sugiere sugieren sugerir sugirio nombre evaluacion observacion ' +
  'observaciones observacionescliente novedad novedades remite presenta presentado presentando presente presento presentan presentaba realiza ' +
  'realizar realizado realizan realizaron realice realizo realizada encuentra encuentran parece siente sabe necesita desea pasa queda toca hacen ' +
  'maneja manejas brinda brindan brindar brindaron brindarle brindado dijeron indican indicando indicandole comentarios comentaron comentario ' +
  'comentan califica calificacion calificar menciono mencionan manifiestan manifesto manifestando refiere solicita solicitar solicito solicitado ' +
  'solicitan solicitud solicitudes mes meses momento momentos aveces avez ido manera respecto cuanto tema temas mucha muchas demasiado demasiada ' +
  'demasiadas demasiados experiencia recomienda recomiendo recomiendas recomieda recomendaria recomendar recomendaciones recomendacion ' +
  'recomendatoria recomendo recomendado gusta gustaria gustan gustado gusto gusten bien buena buenas buen malo malos mala malas excelente mejorar ' +
  'mejoren mejora mejoras mejorara mejoraria mejoraran mejorarian mejore mejor mejores satisfecho satisfecha satisfechos conforme conformes ' +
  'inconforme inconformes inconformidad inconformidades insatisfecho insatisfecha problema problemas inconveniente inconvenientes servicio servicios ' +
  'serviciio servcio servcios proceso procesos facturacion facturaciones facturados facturado general generales generalessin generalesse ' +
  'generalesla pyme pymes movil moviles hogar empresarial canal canales deja dejan dejar nota notas rr bloqueado temporal credenciales reset permite ' +
  'acceso soporte tyd tipificar tipifica aplicativos aplicativo aplicaticos registran registra cierre cuento tercero titular esposo esposa hija hijo ' +
  'mama familiar responde contestar usuarios clientes personas senor senora don dona recibe recibir cuenta falta estado normal normales varias ' +
  'varia atenido tenido ningun ninguno texto oportunidades oportunidad ocasiones').split(' ').forEach(w => { NB_STOP[w] = 1; });
// Sinónimos y formas que se cuentan como una sola palabra
const NB_UNIR = {};
[['llega', 'llegan llego llegue lleguen llegando llegar llegaron llegado llegara llegaba'],
  ['llamada', 'llaman llamar llamen llama llamando llamaron llamado llame llamara llamaran llamaban llamadera llamas'],
  ['cobro', 'cobran cobrando cobrar cobraron cobra cobren cobrado cobre cobrarle cobrarles cobrandoles cobradera'],
  ['aumento', 'aumenta aumentan aumentaron aumentar aumentando aumentado aumentada aumente incremento incrementos incrementa incrementan incrementado ' +
    'incrementando incrementaron incrementada incrementar incremente incrementen sube suben subiendo subido subieron subio subir suba suban subida subidas alza alzas'],
  ['pago', 'pagar paga pagando pagado pague paguen pagan pagaba pagarla pagarlo'],
  ['facil', 'facilidad facilidades facilmente'],
  ['rapido', 'rapida rapidas rapidez'],
  ['precio', 'costo costos tarifa tarifas'],
  ['caro', 'costoso costosa costosos costosas cara caras elevado elevada elevados elevadas'],
  ['cancela', 'cancelo cancelen cancele'],
  ['cae', 'caen caida caidas'],
  ['falla', 'fallando fallan fallado fallo'],
  ['asesor', 'asesora asesoras'],
  ['recorda', 'recuerdan recuerden recuerde recuerda'],
  ['molest', 'molesta molesto molestan molestando molesten molestoso molestos'],
  ['acoso', 'acosan acosada acosado acosar acosen acosador acosados'],
  ['maquina', 'bot bots robot robotizada robotizadas contestadora contestadoras grabacion grabaciones'],
  ['whatsap', 'whatsaap whatssap wasap wasapp watsap watsapp'],
  ['sms', 'msm'],
  ['app', 'apps aplicacion aplicaciones'],
  ['acord', 'acorde acordado acordada acordados acordadas pactado pactada'],
  ['estabil', 'estable estables'],
  ['dificil', 'dificulta dificultad dificultades dificultado complicado complicada complicadas complicados complica'],
  ['oferta', 'ofrecieron ofrecen ofrecido ofrecida ofrecio ofrecer ofrece ofrecimiento ofrecimientos ofrecieran ofreciendo ofreciendole ofertado ofertada'],
  ['funcionami', 'funcionamiento']].forEach(([k, ws]) => ws.split(' ').forEach(w => { NB_UNIR[w] = k; }));
// Nota de 0 a 1: recomendación (0–10) en factura y pago; cobranza no la pregunta, así que va la satisfacción con la información (1–5) y, si falta, con el trato
const notaCom = v => v.nps >= 0 ? v.nps / 10 : v.cinf >= 1 ? (v.cinf - 1) / 4 : v.ctra >= 1 ? (v.ctra - 1) / 4 : null;
const P_TODAS = null;
export {LENTES, PAR, P_NPS, P_SUG, P_TODAS, notaCom};

// Nube: con factura y pago y cobranza juntos, cada nota se mide frente a la media de su proceso (las escalas no se comparan)
export function cfgNube(items, iProc) {
  const s = {}, n = {};
  let sT = 0, nT = 0;
  items.forEach((v) => { const x = notaCom(v), p = v.r[iProc]; if (x == null) return; s[p] = (s[p] || 0) + x; n[p] = (n[p] || 0) + 1; sT += x; nT++; });
  const ps = Object.keys(n), proc = {};
  ps.forEach((p) => { proc[p] = s[p] / n[p]; });
  const aj = ps.length > 1 ? {base: sT / nT, proc} : null;
  return {aj, cfg: {categorias: NB_CATS, stop: NB_STOP, unir: NB_UNIR, otros: 'Otros temas',
    nota: (v) => { const x = notaCom(v); return x == null || !aj ? x : x - aj.proc[v.r[iProc]] + aj.base; }}};
}

// Una sola vez, después del primer dibujo: comentarios con nombres tapados, texto sin plantilla (para la nube) y sus notas
export function cargar(D) {
  const cm = window.COMENTARIOS;
  if (!cm) return [];
  const ix = {};
  cm.campos.forEach((c, i) => { ix[c] = i; });
  const notas = cm.campos.slice(D.dims.length, cm.campos.indexOf('pregunta'));
  const tx = taparNombres(cm.filas.map((f) => f[ix.texto]));
  const C = cm.filas.map((f, i) => {
    const v = {r: f, preg: D.cod_preguntas[f[ix.pregunta]], texto: tx[i], dl: f[ix.dl] || 0};
    notas.forEach((k) => { v[k] = f[ix[k]]; });
    const s = sinPlantilla(v.texto);
    v.nube = s === v.texto ? v.texto : s;            // '' = solo era plantilla: no entra a la nube
    return v;
  });
  C.dlClaves = cm.dl_claves || [];
  C.dlPropia = cm.dl_propia || {};
  delete window.COMENTARIOS;
  return C;
}

// Ejemplos representativos: lente + filtro del tablero, largo legible, variados por proceso × negocio y pregunta
export function ejemplos(C, lente, pasa, iProc, iNeg, k = 12, q = '') {
  const L = lente ? LENTES[lente] : null, qn = norm(q);
  const cand = C.filter((v) => (!L || (L.pred(v) && L.preg.indexOf(v.preg) >= 0)) && pasa(v.r) && v.texto.length >= 25 && (!qn || norm(v.texto).indexOf(qn) >= 0));
  const total = cand.length;
  cand.sort((a, b) => Math.abs(a.texto.length - 150) - Math.abs(b.texto.length - 150));
  const porG = new Map();
  cand.forEach((v) => { const g = v.r[iProc] * 10 + v.r[iNeg] + '|' + v.preg; if (!porG.has(g)) porG.set(g, []); porG.get(g).push(v); });
  const colas = [];
  porG.forEach((c) => colas.push(c));
  colas.sort((a, b) => b.length - a.length);
  const out = [], vistos = {};
  for (let i = 0; out.length < k && colas.some((c) => c.length > i); i++) {
    colas.forEach((c) => { const v = c[i]; if (v && !vistos[v.texto] && out.length < k) { vistos[v.texto] = 1; out.push(v); } });
  }
  return {total, items: out};
}
