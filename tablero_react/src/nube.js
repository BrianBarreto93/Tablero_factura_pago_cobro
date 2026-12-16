// nube.js · análisis de texto de la nube de comentarios (viene de nube.js de Factura / Soporte-FM / Digital), como módulo puro:
// palabras y pares por comentario (raíz singular/plural, sin palabras vacías), categorías por reglas, conteo por comentarios,
// grupos de comentarios casi iguales (Jaccard) y la disposición en espiral sin solapes. El dibujo va en voces.jsx.
var STOP = ('a al algo algun alguna algunas alguno algunos alla alli ante antes aqui asi aun aunque cada casi como con contra cual cuales cuando ' +
  'de del desde donde dos e el ella ellas ello ellos en entre era eran es esa esas ese eso esos esta estaba estaban estan estar este esto estos ' +
  'fue fueron ha haber habia han has hasta hay he la las le les lo los mas me mi mis mucho muchos muy nada ni nos o os otra otras otro otros ' +
  'para pero poco por porque pues que quien se sea ser si sido sin sobre son su sus tambien tan tanto te tener tiene tienen todo todos tu tus ' +
  'un una uno unos usted ustedes va van vez y ya yo q xq pq etc dia dias cosa cosas forma parte vez veces hace hacer hizo puede pueden ' +
  'tengo tenia tenido estoy esta estuvo sigue siguen solo bueno pues entonces ahi ahora luego despues siempre nunca mismo misma cual ' +
  'favor gracias hola senor senora señor señora dijo dice dicen decir manifiesta menciona indica comenta refiere informa expresa afirma ' +
  'cliente clienta usuario usuaria titular persona respuesta encuesta pregunta ninguna ninguno nadie ademas igual tal medio mientras ' +
  'claro claros ser sido seria estaria tuvo tuve han ha hemos habian hubo vamos voy da dan dar dio den esten este estas quiero quiere ' +
  'debe deben deberia deberian podria podrian fueran fuera sean sea').split(' ');
var STOPSET = {}; STOP.forEach(function (w) { STOPSET[w] = 1; });
// Palabras que solas no dicen nada pero sí como inicio de un par («sin servicio», «no llega», «mala atención»)
var CABEZA = {no: 1, sin: 1, mal: 1, mala: 1, malo: 1, buen: 1, buena: 1, bueno: 1, muy: 1, mas: 1, poca: 1, poco: 1, falta: 1, nunca: 1};

function norm(s) { return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }
// Raíz simple: une singular y plural (facturas → factura, valores → valor, señales → señal, veces → vez)
function raiz(w) {
  if (w.length > 5 && /ciones$/.test(w)) return w.slice(0, -2);
  if (w.length > 4 && /[rlnd]es$/.test(w)) return w.slice(0, -2);
  if (w.length > 4 && /ces$/.test(w)) return w.slice(0, -3) + 'z';
  if (w.length > 3 && /[aeiou]s$/.test(w)) return w.slice(0, -1);
  return w;
}
// Clave de agrupación: raíz y, si es larga, sus 7 primeras letras (solución, solucionan, solucionaron → «solucio»)
function clave(w) { var r = raiz(w); return r.length >= 8 ? r.slice(0, 7) : r; }
var TOKEN = /[a-zñ]+/g, TOKEN_O = /[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+/g;

// Prepara (una sola vez) un comentario: tokens con raíz, forma original de cada raíz, texto normalizado y categorías
function preparar(v, cfg) {
  if (v._nb && v._nb.cfg === cfg) return v._nb;
  var n = norm(v.texto), orig = v.texto.match(TOKEN_O) || [], toks = n.match(TOKEN) || [];
  var r = [], formas = {};
  for (var i = 0; i < toks.length; i++) {
    var w = toks[i], st = STOPSET[w] || (cfg.stop && cfg.stop[w]) || w.length < 3;
    var k = (cfg.unir && cfg.unir[w]) || clave(w);
    r.push({k: k, stop: !!st, cab: !!CABEZA[w], w: w});
    if (!st && orig[i] && norm(orig[i]) === w) { var f = orig[i].toLowerCase(); formas[k] = formas[k] || {}; formas[k][f] = (formas[k][f] || 0) + 1; }
  }
  var cats = [];
  (cfg.categorias || []).forEach(function (c) { if (c.re.test(n)) cats.push(c.k); });
  var set = {};
  r.forEach(function (t, j) {
    if (!t.stop) set[t.k] = 1;
    if (j && !t.stop && (!r[j - 1].stop || r[j - 1].cab) && r[j - 1].w.length > 1) set[(r[j - 1].cab ? r[j - 1].w : r[j - 1].k) + ' ' + t.k] = 1;
  });
  v._nb = {cfg: cfg, n: n, t: r, set: set, formas: formas, cats: cats.length ? cats : ['_otros']};
  return v._nb;
}

// ------------------------------------------------------------------ análisis
// items = comentarios ya filtrados. cfg = {categorias:[{k, nombre, re}], stop:{palabra:1}, nota: v => 0..1|null, max: 60, min: 3}
function analizar(items, cfg) {
  var df = {}, formas = {}, catN = {}, catS = {}, catNs = {}, notaT = {}, notaN = {}, catDe = {}, sT = 0, sN = 0;
  items.forEach(function (v) {
    var p = preparar(v, cfg), nota = cfg.nota ? cfg.nota(v) : null;
    if (nota != null) { sT += nota; sN++; }
    p.cats.forEach(function (c) { catN[c] = (catN[c] || 0) + 1; if (nota != null) { catS[c] = (catS[c] || 0) + nota; catNs[c] = (catNs[c] || 0) + 1; } });
    for (var k in p.set) {
      df[k] = (df[k] || 0) + 1;
      if (nota != null) { notaT[k] = (notaT[k] || 0) + nota; notaN[k] = (notaN[k] || 0) + 1; }
      var cd = catDe[k] || (catDe[k] = {}); p.cats.forEach(function (c) { cd[c] = (cd[c] || 0) + 1; });
    }
    for (var f in p.formas) { var fo = formas[f] || (formas[f] = {}); for (var s in p.formas[f]) fo[s] = (fo[s] || 0) + p.formas[f][s]; }
  });
  var min = cfg.min || Math.max(3, Math.round(items.length * .004)), max = cfg.max || 60;
  // Candidatas: palabras sueltas y pares frecuentes
  var cand = [];
  for (var k in df) {
    if (df[k] < min) continue;
    var par = k.indexOf(' ') > 0;
    if (par) {
      var ps = k.split(' '), a = ps[0], b = ps[1];
      // Un par entra si es casi siempre el contexto de su palabra principal (o si empieza con «no», «sin», «mala»…)
      var base = Math.min(df[a] || 1e9, df[b] || 1e9);
      if (!CABEZA[a] && df[k] / base < .35) continue;
      if (CABEZA[a] && df[k] < min + 1) continue;
    } else if (cfg.stop && cfg.stop[k]) continue;
    cand.push(k);
  }
  // Una palabra sola sobra si un par la cubre casi entera («servicio» dentro de «sin servicio»)
  var pares = cand.filter(function (k) { return k.indexOf(' ') > 0; });
  cand = cand.filter(function (k) {
    if (k.indexOf(' ') > 0) return true;
    return !pares.some(function (p) { var s = p.split(' '); return (s[1] === k || s[0] === k) && df[p] >= df[k] * .7; });
  });
  cand.sort(function (a, b) { return df[b] - df[a] || (a < b ? -1 : 1); });
  cand = cand.slice(0, max);
  var mostrar = function (k) {
    return k.split(' ').map(function (p) {
      var fo = formas[p]; if (!fo) return p;
      var best = null; for (var s in fo) if (!best || fo[s] > fo[best]) best = s; return best;
    }).join(' ');
  };
  var palabras = cand.map(function (k) {
    var cd = catDe[k], cat = null, cm = 0;
    for (var c in cd) if (c !== '_otros' && cd[c] > cm) { cm = cd[c]; cat = c; }
    return {key: k, t: mostrar(k), n: df[k], nota: notaN[k] ? notaT[k] / notaN[k] : null, nNota: notaN[k] || 0, cat: cat || '_otros', catDe: cd};
  });
  var cats = (cfg.categorias || []).concat([{k: '_otros', nombre: cfg.otros || 'Otros temas'}]).map(function (c) {
    return {k: c.k, nombre: c.nombre, n: catN[c.k] || 0, nota: catNs[c.k] ? catS[c.k] / catNs[c.k] : null, pct: items.length ? (catN[c.k] || 0) / items.length * 100 : 0};
  }).filter(function (c) { return c.n; });
  return {total: items.length, palabras: palabras, cats: cats, df: df, prom: sN ? sT / sN : null};
}

// ------------------------------------------------------------------ comentarios parecidos
function jaccard(a, b) {
  var i = 0, u = 0, k;
  for (k in a) { u++; if (b[k]) i++; }
  for (k in b) if (!a[k]) u++;
  return u ? i / u : 0;
}
// Devuelve grupos de comentarios casi iguales que mencionan la palabra (key = null: todos), del más repetido al menos.
// o = {cat: filtra por categoría, max: grupos, umbral: parecido mínimo para juntar (Jaccard)}
function similares(items, key, cfg, o) {
  o = o || {};
  var con = items.filter(function (v) { var p = preparar(v, cfg); return (!key || p.set[key]) && (!o.cat || p.cats.indexOf(o.cat) >= 0); });
  if (!con.length) return {n: 0, grupos: []};
  // Centro: cuántos de estos comentarios usan cada palabra (pesada por rareza en todo el conjunto)
  var N = items.length, df = o.df || {}, cen = {};
  con.forEach(function (v) { for (var k in v._nb.set) if (k.indexOf(' ') < 0) cen[k] = (cen[k] || 0) + 1; });
  var peso = function (k) { return Math.log(1 + N / (1 + (df[k] || 1))); };
  var tipico = function (v) {
    var s = 0, n = 0; for (var k in v._nb.set) if (k.indexOf(' ') < 0) { n++; if (k !== key) s += (cen[k] - 1) * peso(k); }
    return n ? s / Math.sqrt(n) : 0;
  };
  var cand = con.map(function (v) { return {v: v, s: tipico(v), set: v._nb.set}; });
  cand.sort(function (a, b) { return b.s - a.s; });
  var grupos = [], umbral = o.umbral || .5;
  cand.forEach(function (c) {
    for (var i = 0; i < grupos.length; i++) {
      var g = grupos[i];
      if (g.rep.v._nb.n === c.v._nb.n || jaccard(g.rep.set, c.set) >= umbral) { g.miembros.push(c.v); return; }
    }
    if (grupos.length < 400) grupos.push({rep: c, miembros: [c.v]});
  });
  grupos.forEach(function (g) {
    var s = 0, n = 0; g.miembros.forEach(function (v) { var x = cfg.nota ? cfg.nota(v) : null; if (x != null) { s += x; n++; } });
    g.nota = n ? s / n : null;
  });
  // Primero los que más se repiten; a igual repetición, el más típico. Comentarios muy cortos al final.
  grupos.sort(function (a, b) { return (b.miembros.length - a.miembros.length) || ((b.rep.v.texto.length >= 25) - (a.rep.v.texto.length >= 25)) || (b.rep.s - a.rep.s); });
  return {n: con.length, grupos: grupos.slice(0, o.max || 8)};
}

// ------------------------------------------------------------------ dibujo de la nube (espiral, sin solapes)
var lienzo = null;
function medir(txt, px, peso) {
  if (!lienzo) lienzo = document.createElement('canvas').getContext('2d');
  lienzo.font = peso + ' ' + px + 'px "Jakarta", system-ui, sans-serif';
  return lienzo.measureText(txt).width;
}
function choca(r, ocup) {
  for (var i = 0; i < ocup.length; i++) { var o = ocup[i]; if (r.x < o.x + o.w && r.x + r.w > o.x && r.y < o.y + o.h && r.y + r.h > o.y) return true; }
  return false;
}
// Coloca las palabras en espiral desde el centro (la más mencionada en el centro). Devuelve el HTML y el alto usado.
function disponer(palabras, ancho, o) {
  o = o || {};
  if (!palabras.length) return {html: '', alto: 0};
  var maxN = palabras[0].n, minN = palabras[palabras.length - 1].n, pxMin = o.pxMin || 13, pxMax = Math.min(o.pxMax || 54, Math.max(26, ancho / 9));
  var esc = function (n) { return maxN === minN ? (pxMin + pxMax) / 2 : pxMin + (pxMax - pxMin) * Math.sqrt((n - minN) / (maxN - minN)); };
  var alto = o.alto || Math.max(260, Math.min(520, ancho * .55)), cx = ancho / 2, cy = alto / 2, ocup = [], out = [];
  palabras.forEach(function (p, i) {
    var px = Math.round(esc(p.n)), peso = px > 30 ? 900 : px > 20 ? 800 : 700, w = medir(p.t, px, peso) + 14, h = px * 1.18 + 6;
    var ok = null;
    for (var t = 0; t < 2400 && !ok; t += 1) {
      var ang = t * .21, rad = 2.2 * ang;
      var x = cx + rad * Math.cos(ang) * (ancho / alto) * .9 - w / 2, y = cy + rad * Math.sin(ang) - h / 2;
      if (x < 2 || y < 2 || x + w > ancho - 2 || y + h > alto - 2) continue;
      var r = {x: x, y: y, w: w, h: h};
      if (!choca(r, ocup)) ok = r;
    }
    if (!ok) return;   // no cupo: se avisa con el contador de ocultas
    ocup.push(ok); out.push({p: p, r: ok, px: px, peso: peso, i: i});
  });
  return {cajas: out, alto: alto, ocultas: palabras.length - out.length};
}

function escH(s) { return String(s).replace(/[&<>"']/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]; }); }
// Resalta la palabra (o su raíz) dentro del texto ya escapado
function marcar(texto, key) {
  var partes = key.split(' ');
  var t = escH(texto);
  partes.forEach(function (p) {
    if (CABEZA[p]) return;
    var re = new RegExp('(^|[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ])(' + p.split('').map(function (ch) {
      var m = {a: '[aáAÁ]', e: '[eéEÉ]', i: '[iíIÍ]', o: '[oóOÓ]', u: '[uúüUÚÜ]', n: '[nN]'}; return m[ch] || '[' + ch + ch.toUpperCase() + ']';
    }).join('') + '[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]{0,6})', 'g');
    t = t.replace(re, '$1<mark>$2</mark>');
  });
  return t;
}

export {norm, raiz, clave, preparar, analizar, similares, disponer, marcar, escH};
