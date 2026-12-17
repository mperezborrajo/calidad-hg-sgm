// Panel de estadísticas: lo que los compañeros han subido a la nube.
// Primera propuesta. Con ?demo se ve con datos de ejemplo, sin entrar en la nube.
import { t, idioma } from './i18n.js';
import { NEGOCIOS, TIPOS, tipoDe, PROBLEMAS } from './datos.js';
import { operariosDe } from './reglas.js';
import * as nube from './nube.js';

const $ = s => document.querySelector(s);
let vista;
let demo = false; // datos de ejemplo, para ver el aspecto sin datos reales

function h(tag, props = {}, ...hijos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'value') continue;
    else if (v !== false && v != null) e.setAttribute(k, v);
  }
  e.append(...hijos.flat(Infinity).filter(x => x !== null && x !== false && x !== undefined));
  if ('value' in props) e.value = props.value;
  return e;
}

const fmt = (n, dec = 0) => n.toLocaleString(idioma === 'pt' ? 'pt-PT' : 'es-ES', { maximumFractionDigits: dec, minimumFractionDigits: dec });
const pct = (a, b) => (b ? (100 * a) / b : 0);
const iso = d => d.toLocaleDateString('sv-SE');
const fechaCorta = f => f.slice(8, 10) + '/' + f.slice(5, 7);
const titulo = x => x.referencia || `${t(x.producto)} · ${t('sin referencia')}`;

let filas = [];
let filtro = { dias: 30, negocio: '', tipo: '', inspector: '' };

// ---------- datos ----------

// datos inventados, siempre los mismos, para ver el aspecto del panel
function ejemplo() {
  let semilla = 7;
  const azar = () => ((semilla = (semilla * 16807) % 2147483647) / 2147483647);
  const elige = l => l[Math.floor(azar() * l.length)];
  const refs = [['HG', 'Tomate', 'TOMATE G'], ['HG', 'Tomate', 'TOMATE GG'], ['HG', 'Pimiento', 'PIMIENTO ROJO'], ['HG', 'Pepino', 'PEPINO'],
    ['SGME', 'Pera', 'PERA CONF 1 MANTO'], ['SGME', 'Manzana', 'PINK LADY'], ['SGMP', 'Repollo', 'REPOLLO RIZO GRANEL'], ['SGMP', 'Naranja', 'NARANJA GRANEL'], ['SGMP', 'Pera', 'PERA ROCHA 1 MANTO']];
  const quien = ['Angel', 'Miguel', 'Noelia'];
  const pesos = { Podrido: 5, Calibre: 4, Peso: 2, Golpeado: 4, Deshidratado: 1, 'Mal etiquetado': 2, 'Defectos epidérmicos': 2, Quemado: 1 };
  const lista = [];
  for (let i = 0; i < 140; i++) {
    const d = new Date(); d.setDate(d.getDate() - Math.floor(azar() * azar() * 70));
    const [negocio, producto, referencia] = elige(refs);
    const tipo = azar() < 0.25 ? 'recepcion' : 'envio';
    const muestra = elige([3, 5, 8, 13, 20]);
    const sesgo = referencia === 'REPOLLO RIZO GRANEL' ? 0.35 : referencia === 'PIMIENTO ROJO' ? 0.05 : 0.15;
    const revisadas = {}, problemas = {};
    for (let n = 1; n <= muestra; n++) {
      const ps = azar() < sesgo ? [elige(Object.keys(pesos).flatMap(p => Array(pesos[p]).fill(p)))] : [];
      const sin = tipo === 'envio' && azar() < 0.06;
      revisadas[n] = { sinNumero: sin, operarios: tipo === 'envio' ? [String(1 + Math.floor(azar() * azar() * 14))] : [], problemas: ps, hora: '10:00' };
      ps.forEach(p => (problemas[p] = (problemas[p] || 0) + 1));
    }
    const malas = Object.values(revisadas).filter(r => r.problemas.length).length;
    lista.push({ id: 'ej' + i, tipo, negocio, producto, referencia: azar() < 0.1 && tipo === 'recepcion' ? '' : referencia, lote: '', inspector: elige(quien), fecha: iso(d), creada: d.toISOString(),
      cajas: muestra * 12, muestra, controladas: muestra, problemas, revisadas, dictamen: malas / muestra > 0.3 ? 'Rechazado' : malas / muestra > 0.12 ? 'Con reservas' : 'Aceptado' });
  }
  return lista.sort((a, b) => b.creada.localeCompare(a.creada));
}

// ---------- cálculos ----------

function filtradas() {
  const desde = filtro.dias ? (() => { const d = new Date(); d.setDate(d.getDate() - filtro.dias + 1); return iso(d); })() : '';
  return filas.filter(x => (!desde || x.fecha >= desde) && (!filtro.negocio || x.negocio === filtro.negocio)
    && (!filtro.tipo || tipoDe(x) === filtro.tipo) && (!filtro.inspector || x.inspector === filtro.inspector));
}

function analizar(lista) {
  const cajas = [];
  for (const x of lista)
    for (const r of Object.values(x.revisadas || {}))
      cajas.push({ x, problemas: r.problemas || [], sinNumero: !!r.sinNumero, operarios: operariosDe(r) });
  return { cajas, conProblema: cajas.filter(c => c.problemas.length).length, sinNumero: cajas.filter(c => c.sinNumero).length };
}

function agrupar(cajas, clave) {
  const m = new Map();
  for (const c of cajas) {
    const k = clave(c);
    if (k == null) continue;
    const g = m.get(k) || { k, cajas: 0, mal: 0, controles: new Set() };
    g.cajas++; g.mal += c.problemas.length ? 1 : 0; g.controles.add(c.x.id);
    m.set(k, g);
  }
  return [...m.values()].map(g => ({ ...g, controles: g.controles.size, pct: pct(g.mal, g.cajas) }));
}

// ---------- piezas ----------

const tarjeta = (etq, val, sub) => h('section', {}, h('div', { class: 'etq' }, etq), h('div', { class: 'val' }, val), h('div', { class: 'sub' }, sub || ' '));

function tabla(cabeceras, datos) {
  return h('details', {}, h('summary', {}, t('Ver como tabla')),
    h('div', { class: 'tabla-scroll' }, h('table', {},
      h('thead', {}, h('tr', {}, cabeceras.map((c, i) => h('th', { class: i ? 'num' : '' }, c)))),
      h('tbody', {}, datos.map(f => h('tr', {}, f.map((v, i) => h('td', { class: i ? 'num' : '' }, v))))))));
}

const bloque = (titulo, sub, ...hijos) => h('section', {}, h('h2', {}, titulo, sub ? h('small', {}, sub) : null), hijos);
const vacio = () => h('p', { class: 'vacio' }, t('No hay datos con estos filtros.'));

// columnas: controles por día (o por mes si se mira todo)
function graficoDias(lista) {
  const meses = !filtro.dias;
  const cubo = f => (meses ? f.slice(0, 7) : f);
  const cuenta = new Map();
  for (const x of lista) cuenta.set(cubo(x.fecha), (cuenta.get(cubo(x.fecha)) || 0) + 1);
  if (!cuenta.size) return bloque(t('Controles por día'), null, vacio());
  const claves = [];
  if (meses) claves.push(...[...cuenta.keys()].sort());
  else for (let i = filtro.dias - 1; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); claves.push(iso(d)); }
  const max = Math.max(...claves.map(k => cuenta.get(k) || 0));
  const etiqueta = k => (meses ? k.slice(5) + '/' + k.slice(2, 4) : fechaCorta(k));
  return bloque(t(meses ? 'Controles por mes' : 'Controles por día'), t('{n} controles en total', { n: fmt(lista.length) }),
    h('div', { class: 'tope' }, fmt(max)),
    h('div', { class: 'cols' }, claves.map(k => {
      const n = cuenta.get(k) || 0;
      return h('div', { class: 'c', tabindex: 0, 'data-tip': `${etiqueta(k)}\n${t('{n} controles', { n })}` }, h('i', { style: `height:${max ? (100 * n) / max : 0}%` }));
    })),
    h('div', { class: 'ejex' }, h('span', {}, etiqueta(claves[0])), h('span', {}, etiqueta(claves.at(-1)))),
    tabla([t('Fecha'), t('Controles')], claves.filter(k => cuenta.get(k)).map(k => [etiqueta(k), fmt(cuenta.get(k))])));
}

// barras horizontales: una sola serie, el valor al final de cada barra
function barras(titulo, sub, datos, { valor, texto, tip, cabeceras, max }) {
  if (!datos.length) return bloque(titulo, sub, vacio());
  const tope = max ?? Math.max(...datos.map(valor), 1);
  return bloque(titulo, sub,
    h('div', { class: 'barras' }, datos.map(d => h('div', { class: 'fila', tabindex: 0, 'data-tip': tip(d) },
      h('div', { class: 'nom' }, d.nombre),
      h('div', { class: 'pista' }, h('div', { class: 'b', style: `width:${(100 * valor(d)) / tope * 0.78}%` }), h('span', { class: 'n' }, texto(d)))))),
    tabla(cabeceras, datos.map(d => [d.nombre, ...d.fila])));
}

function graficoProblemas(a) {
  const cuenta = PROBLEMAS.map(p => ({ nombre: t(p), n: a.cajas.filter(c => c.problemas.includes(p)).length })).filter(d => d.n).sort((x, y) => y.n - x.n);
  return barras(t('Problemas más frecuentes'), t('{n} cajas con algún problema de {total} controladas', { n: fmt(a.conProblema), total: fmt(a.cajas.length) }), cuenta.map(d => ({ ...d, fila: [fmt(d.n), fmt(pct(d.n, a.cajas.length), 1) + ' %'] })), {
    valor: d => d.n, texto: d => fmt(d.n), tip: d => `${d.nombre}\n${t('{n} cajas', { n: d.n })} · ${fmt(pct(d.n, a.cajas.length), 1)} %`,
    cabeceras: [t('Problema'), t('Cajas'), '%']
  });
}

function graficoReferencias(a) {
  const g = agrupar(a.cajas, c => titulo(c.x)).filter(d => d.cajas >= 3).sort((x, y) => y.pct - x.pct || y.cajas - x.cajas).slice(0, 8)
    .map(d => ({ ...d, nombre: d.k, fila: [`${d.mal}/${d.cajas}`, fmt(d.pct, 1) + ' %'] }));
  return barras(t('Referencias con más cajas con problema'), t('% de cajas con problema · mínimo 3 cajas controladas'), g, {
    valor: d => d.pct, texto: d => fmt(d.pct) + ' %',
    tip: d => `${d.nombre}\n${t('{mal} de {cajas} cajas con problema', { mal: d.mal, cajas: d.cajas })}\n${t('{n} controles', { n: d.controles })}`,
    cabeceras: [t('Referencia'), t('Cajas con problema'), '%']
  });
}

function graficoOperarios(a) {
  const envio = a.cajas.filter(c => tipoDe(c.x) === 'envio');
  const g = agrupar(envio.flatMap(c => c.operarios.map(o => ({ ...c, op: o }))), c => c.op).filter(d => d.cajas >= 2)
    .sort((x, y) => y.pct - x.pct || y.cajas - x.cajas).slice(0, 8).map(d => ({ ...d, nombre: t('Operario {n}', { n: d.k }), fila: [`${d.mal}/${d.cajas}`, fmt(d.pct, 1) + ' %'] }));
  const sin = envio.filter(c => c.sinNumero).length;
  return barras(t('Por operario (envíos)'), t('% de cajas con problema · mínimo 2 cajas · {n} cajas sin número', { n: fmt(sin) }), g, {
    valor: d => d.pct, texto: d => fmt(d.pct) + ' %',
    tip: d => `${d.nombre}\n${t('{mal} de {cajas} cajas con problema', { mal: d.mal, cajas: d.cajas })}`,
    cabeceras: [t('Operario'), t('Cajas con problema'), '%']
  });
}

const COLOR = { Aceptado: ['var(--bien)', '✔', ''], 'Con reservas': ['var(--aviso)', '⚠', 'aviso'], Rechazado: ['var(--mal)', '✖', ''] };

function graficoDictamen(lista) {
  const cuenta = ['Aceptado', 'Con reservas', 'Rechazado'].map(d => ({ d, n: lista.filter(x => x.dictamen === d).length }));
  const total = lista.length;
  if (!total) return bloque(t('Dictamen'), null, vacio());
  return bloque(t('Dictamen'), t('{n} controles', { n: fmt(total) }),
    h('div', { class: 'seg', role: 'img', 'aria-label': cuenta.map(c => `${t(c.d)}: ${c.n}`).join(', ') },
      cuenta.filter(c => c.n).map(c => h('div', { class: COLOR[c.d][2], tabindex: 0, style: `flex:${c.n};background:${COLOR[c.d][0]}`, 'data-tip': `${t(c.d)}\n${t('{n} controles', { n: c.n })} · ${fmt(pct(c.n, total))} %` },
        `${fmt(pct(c.n, total))} %`))),
    h('div', { class: 'leyenda' }, cuenta.map(c => h('span', {}, h('i', { style: `background:${COLOR[c.d][0]}` }), `${COLOR[c.d][1]} ${t(c.d)}`))),
    tabla([t('Dictamen'), t('Controles'), '%'], cuenta.map(c => [t(c.d), fmt(c.n), fmt(pct(c.n, total), 1) + ' %'])));
}

function tablaInspectores(lista, a) {
  const nombres = [...new Set(lista.map(x => x.inspector || '—'))].sort();
  const filas = nombres.map(n => {
    const ls = lista.filter(x => (x.inspector || '—') === n);
    const cs = a.cajas.filter(c => (c.x.inspector || '—') === n);
    const mal = cs.filter(c => c.problemas.length).length;
    return [n, fmt(ls.length), fmt(cs.length), fmt(pct(mal, cs.length), 1) + ' %'];
  });
  return h('section', {}, h('h2', {}, t('Por inspector')),
    filas.length ? h('div', { class: 'tabla-scroll' }, h('table', {}, h('thead', {}, h('tr', {}, [t('Inspector'), t('Controles'), t('Cajas'), t('% problema')].map((c, i) => h('th', { class: i ? 'num' : '' }, c)))),
      h('tbody', {}, filas.map(f => h('tr', {}, f.map((v, i) => h('td', { class: i ? 'num' : '' }, v))))))) : vacio());
}

function tablaUltimos(lista) {
  const ult = lista.slice(0, 12);
  return h('section', { class: 'ancha' }, h('h2', {}, t('Últimos controles')),
    ult.length ? h('div', { class: 'tabla-scroll' }, h('table', {},
      h('thead', {}, h('tr', {}, [t('Fecha'), t('Tipo'), t('Referencia'), t('Lote'), t('Inspector'), t('Cajas'), t('Dictamen')].map(c => h('th', {}, c)))),
      h('tbody', {}, ult.map(x => {
        const r = Object.values(x.revisadas || {});
        return h('tr', {}, [fechaCorta(x.fecha), t(TIPOS[tipoDe(x)]), titulo(x), x.lote || '—', x.inspector || '—', `${r.filter(c => (c.problemas || []).length).length}/${r.length}`, `${COLOR[x.dictamen]?.[1] || ''} ${t(x.dictamen)}`].map(v => h('td', {}, v)));
      })))) : vacio());
}

// ---------- pantalla ----------

function selector(etiqueta, valor, opciones, alCambiar) {
  return h('label', { class: 'campo' }, h('span', {}, etiqueta),
    h('select', { value: valor, onchange: e => alCambiar(e.target.value) }, opciones.map(([v, n]) => h('option', { value: v }, n))));
}

function pintar(recargar) {
  const lista = filtradas();
  const a = analizar(lista);
  const inspectores = [...new Set(filas.map(x => x.inspector).filter(Boolean))].sort();
  const rechazados = lista.filter(x => x.dictamen === 'Rechazado').length;
  vista.replaceChildren(...[
    demo ? h('p', { class: 'aviso-demo' }, t('DATOS DE EJEMPLO: no son controles reales.')) : null,
    h('div', { class: 'barra' },
      h('button', { type: 'button', class: 'boton', onclick: recargar }, '↻ ' + t('Actualizar')),
      h('button', { type: 'button', class: 'enlace', onclick: () => { demo = !demo; filas = demo ? ejemplo() : real; filtro.inspector = ''; pintar(recargar); } }, t(demo ? 'Salir del ejemplo' : 'Ver con datos de ejemplo'))),
    !filas.length ? h('p', { class: 'vacio' }, t('Todavía no hay controles subidos a la nube.')) : null,
    h('section', {}, h('div', { class: 'filtros' },
      selector(t('Periodo'), filtro.dias, [[7, t('Últimos 7 días')], [30, t('Últimos 30 días')], [90, t('Últimos 90 días')], [0, t('Todo')]], v => { filtro.dias = +v; pintar(recargar); }),
      selector(t('Negocio'), filtro.negocio, [['', t('Todos')], ...Object.entries(NEGOCIOS)], v => { filtro.negocio = v; pintar(recargar); }),
      selector(t('Tipo'), filtro.tipo, [['', t('Todos')], ...Object.entries(TIPOS).map(([k, n]) => [k, t(n)])], v => { filtro.tipo = v; pintar(recargar); }),
      selector(t('Inspector'), filtro.inspector, [['', t('Todos')], ...inspectores.map(n => [n, n])], v => { filtro.inspector = v; pintar(recargar); }))),
    h('div', { class: 'tarjetas' },
      tarjeta(t('Controles'), fmt(lista.length), t('{n} rechazados', { n: rechazados })),
      tarjeta(t('Cajas controladas'), fmt(a.cajas.length)),
      tarjeta(t('Cajas con problema'), fmt(pct(a.conProblema, a.cajas.length), 1) + ' %', `${fmt(a.conProblema)} ${t('cajas')}`),
      tarjeta(t('Cajas sin número'), fmt(a.sinNumero), t('solo envíos'))),
    h('div', { class: 'rejilla' }, graficoDias(lista), graficoDictamen(lista), graficoProblemas(a), graficoReferencias(a), graficoOperarios(a), tablaInspectores(lista, a), tablaUltimos(lista))
  ].filter(Boolean));
}

// ---------- ayuda al pasar el dedo o el ratón ----------

const tip = $('#tip');
function mostrar(e) {
  const m = e.target.closest?.('[data-tip]');
  if (!m) { tip.hidden = true; return; }
  tip.textContent = m.dataset.tip;
  tip.hidden = false;
  const r = m.getBoundingClientRect();
  const x = e.clientX || r.left + r.width / 2, y = e.clientY || r.top;
  tip.style.left = Math.max(4, Math.min(innerWidth - tip.offsetWidth - 4, x + 12)) + 'px';
  tip.style.top = Math.max(4, y - tip.offsetHeight - 10) + 'px';
}
let escuchando = false;
function escuchar() {
  if (escuchando) return;
  escuchando = true;
  vista.addEventListener('pointerover', mostrar);
  vista.addEventListener('pointermove', mostrar);
  vista.addEventListener('pointerleave', () => (tip.hidden = true));
  vista.addEventListener('focusin', mostrar);
  vista.addEventListener('focusout', () => (tip.hidden = true));
}

// ---------- entrada desde la app ----------

let real = null; // lo que hay en la nube, ya descargado

// sigue(): la app dice si el panel todavía está en pantalla cuando llegan los datos
export async function montarPanel(contenedor, sigue = () => true, recargar = false) {
  vista = contenedor;
  escuchar();
  tip.hidden = true;
  if (!demo && (recargar || !real)) {
    vista.replaceChildren(h('p', { class: 'vacio' }, t('Cargando…')));
    try {
      real = await nube.leerTodo();
    } catch (e) {
      if (!sigue()) return;
      return vista.replaceChildren(h('section', {}, h('h2', {}, t('No se pudo cargar')),
        h('p', {}, e.sinUsuario ? t('Primero elige quién eres en la app.') : e.status ? e.message : t('Sin conexión.')),
        h('button', { type: 'button', class: 'boton', onclick: () => montarPanel(contenedor, sigue, true) }, t('Actualizar'))));
    }
  }
  if (!sigue()) return;
  filas = demo ? ejemplo() : real;
  pintar(() => montarPanel(contenedor, sigue, true));
}
