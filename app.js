import { NEGOCIOS, CATALOGO, TIPOS, tipoDe, PROBLEMAS, ACCIONES, DICTAMENES, OPERARIOS } from './datos.js';
import { muestra, loteDefecto, completarLote,resumen, numCasillas, operariosDe } from './reglas.js';
import * as db from './db.js';
import { t, idioma, ponerIdioma } from './i18n.js';
import { informePDF, fechaES } from './pdf.js';
import * as nube from './nube.js';
import { USUARIOS } from './config.js';
import { montarPanel } from './panel.js';

const $ = s => document.querySelector(s);
const vista = $('#vista');

// h('div', {class:'x', onclick}, hijos...) — el texto siempre entra como texto, nunca como HTML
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

const hoy = () => new Date().toLocaleDateString('sv-SE'); // AAAA-MM-DD en hora local
const hora = () => new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
const nuevoBorrador = (negocio = 'HG') => ({
  tipo: '', negocio, producto: '', referencia: '', fecha: hoy(), lote: '', loteManual: false, cajas: '', nivel: 'II'
});

let d = nuevoBorrador();  // datos del control que se va a empezar
let c = null;             // control abierto en pantalla
let propias = {};         // referencias añadidas a mano: { negocio: { producto: [ref] } }
let nuevasRef = [];       // las mismas con quién y cuándo, hasta que se den de alta en la lista maestra: [{ negocio, producto, ref, por, fecha }]
let pantalla = 'nuevo';
let usuario = null;       // quién usa este móvil
let creados = [];         // usuarios añadidos en este móvil
let nuevoUsuario = false; // formulario de usuario nuevo abierto

const sinEspacio = () => aviso(t('No se pudo guardar: revisa el espacio libre del móvil.'));
const borrador = () => db.poner('borrador', d).catch(sinEspacio);
function cambiar(cambios, repintar = true) {
  Object.assign(d, cambios);
  borrador();
  if (repintar) pintar();
}
// cada toque se guarda al momento: el control se mantiene aunque se cierre la app
async function cambiarControl(cambios, repintar = true, control = c) {
  Object.assign(control, cambios);
  try { await db.guardar(control); } catch { sinEspacio(); }
  if (repintar) pintar();
}

function aviso(t) {
  const a = $('#aviso');
  a.textContent = t;
  a.hidden = false;
  clearTimeout(aviso.t);
  aviso.t = setTimeout(() => (a.hidden = true), 4000);
}

function catalogo(negocio) {
  const todo = {};
  for (const origen of [CATALOGO[negocio], propias[negocio] || {}])
    for (const [p, refs] of Object.entries(origen)) todo[p] = [...new Set([...(todo[p] || []), ...refs])];
  return todo;
}

const chips = (opciones, activa, alElegir, clase = '') =>
  h('div', { class: 'chips ' + clase }, opciones.map(([v, t]) =>
    h('button', { type: 'button', class: v === activa ? 'chip on' : 'chip', 'data-v': v, 'aria-pressed': String(v === activa), onclick: () => alElegir(v) }, t)));

// en recepción puede no haber referencia (mercancía a granel)
const titulo = x => x.referencia || `${t(x.producto)} · ${t('sin referencia')}`;

const campo = (titulo, control) => h('label', { class: 'campo' }, h('span', {}, titulo), control);
const bloque = (titulo, ...hijos) => h('section', {}, h('h2', {}, titulo), hijos);

// ---------- nuevo control ----------

function cambiarNegocio(negocio) {
  cambiar({ negocio, producto: '', referencia: '', lote: loteBorrador(d.tipo, negocio), loteManual: false });
}

// sin tipo elegido no hay lote: cada tipo usa uno distinto
function loteBorrador(tipo, negocio = d.negocio, fecha = d.fecha) {
  return tipo ? loteDefecto(negocio, fecha, tipo) : '';
}

function cambiarTipo(tipo) {
  if (tipo !== d.tipo) cambiar({ tipo, lote: loteBorrador(tipo), loteManual: false });
}

function anadirReferencia() {
  const producto = (d.producto || prompt(t('Producto (p. ej. Pera):')) || '').trim();
  if (!producto) return;
  const ref = (prompt(t('Nombre de la referencia de {producto}:', { producto: t(producto) })) || '').trim().toUpperCase();
  if (!ref) return;
  const existente = Object.entries(catalogo(d.negocio)).find(([, rs]) => rs.includes(ref));
  if (existente) { aviso(t('Esa referencia ya existe.')); return cambiar({ producto: existente[0], referencia: ref }); }
  const n = (propias[d.negocio] ||= {});
  (n[producto] ||= []).push(ref);
  nuevasRef.push({ negocio: d.negocio, producto, ref, por: usuario || '', fecha: hoy() });
  db.poner('propias', propias);
  db.poner('nuevasRef', nuevasRef);
  cambiar({ producto, referencia: ref });
}

const esNueva = (negocio, producto, ref) => nuevasRef.some(x => x.negocio === negocio && x.producto === producto && x.ref === ref);

// referencias creadas en el móvil que aún no están en la lista maestra: se ven marcadas para ajustarlas después
function panelNuevas() {
  if (!nuevasRef.length) return null;
  const copiar = () => {
    const txt = nuevasRef.map(x => [NEGOCIOS[x.negocio], x.producto, x.ref, x.por, x.fecha].join('\t')).join('\n');
    navigator.clipboard?.writeText(txt).then(() => aviso(t('Lista copiada.')), () => aviso(txt));
  };
  return h('section', { class: 'nuevas-ref' },
    h('h2', {}, '🆕 ' + t('Nuevas referencias creadas ({n})', { n: nuevasRef.length })),
    h('p', { class: 'mut' }, t('Pendientes de ajustar en la lista maestra y en costes. Cuando estén dadas de alta, desaparecen solas.')),
    nuevasRef.map(x => h('div', { class: 'nueva-fila' },
      h('span', {}, NEGOCIOS[x.negocio] + ' · ' + t(x.producto) + ' · ', h('b', {}, x.ref), (x.por || x.fecha) ? h('small', {}, [x.por, x.fecha].filter(Boolean).join(' · ')) : null),
      h('button', { type: 'button', class: 'enlace', onclick: () => { nuevasRef = nuevasRef.filter(y => y !== x); db.poner('nuevasRef', nuevasRef); pintar(); } }, t('Ya ajustada')))),
    h('button', { type: 'button', class: 'enlace', onclick: copiar }, t('Copiar la lista')));
}

function textoMuestra(cajas, nivel) {
  const m = muestra(cajas, nivel);
  if (!m) return h('p', { class: 'mut' }, t('Escribe las cajas de hoy para saber cuántas controlar.'));
  return h('p', { class: 'muestra' }, t('Controla') + ' ', h('b', {}, String(m.cajas)), ' ' + t(m.cajas === 1 ? 'caja' : 'cajas'),
    h('small', {}, 'MIL-STD-105E · ' + t('nivel {nivel} · letra {letra}', { nivel, letra: m.letra })));
}

const selectorNivel = (valor, alCambiar) =>
  h('select', { value: valor, onchange: e => alCambiar(e.target.value) },
    h('option', { value: 'I' }, t('I (reducido)')), h('option', { value: 'II' }, t('II (general)')), h('option', { value: 'III' }, t('III (estricto)')));

function formulario() {
  const cat = catalogo(d.negocio);
  const refs = cat[d.producto] || [];
  const zonaMuestra = h('div', {}, textoMuestra(d.cajas, d.nivel));
  return [
    h('section', { class: d.tipo ? null : 'falta' }, h('h2', {}, t('¿Qué vas a controlar?')),
      chips(Object.entries(TIPOS).map(([v, n]) => [v, t(n)]), d.tipo, cambiarTipo, 'dos-tipos'),
      d.tipo ? null : h('p', { class: 'sin-elegir' }, t('Sin seleccionar'))),
    bloque(t('1. Referencia'),
      chips(Object.entries(NEGOCIOS), d.negocio, cambiarNegocio, 'tres'),
      campo(t('Producto'), h('select', { id: 'producto', class: d.producto ? null : 'falta', value: d.producto, onchange: e => cambiar({ producto: e.target.value, referencia: cat[e.target.value]?.length === 1 ? cat[e.target.value][0] : '' }) },
        h('option', { value: '' }, '⚠ ' + t('Sin seleccionar')), Object.keys(cat).map(p => h('option', { value: p }, t(p))))),
      campo(t(d.tipo === 'recepcion' ? 'Referencia (opcional)' : 'Referencia'), h('select', { id: 'referencia', class: d.referencia ? null : d.tipo === 'recepcion' ? 'sin' : 'falta', value: d.referencia, disabled: !d.producto, onchange: e => cambiar({ referencia: e.target.value }) },
        h('option', { value: '' }, d.tipo === 'recepcion' ? t('Sin referencia (granel)') : '⚠ ' + t('Sin seleccionar')), refs.map(r => h('option', { value: r }, (esNueva(d.negocio, d.producto, r) ? '🆕 ' : '') + r)))),
      h('button', { type: 'button', class: 'enlace', onclick: anadirReferencia }, t('+ Añadir una referencia que no está')),
      h('div', { class: 'dos' },
        campo(t('Fecha'), h('input', { type: 'date', value: d.fecha, onchange: e => { const fecha = e.target.value || hoy(); cambiar(d.loteManual ? { fecha } : { fecha, lote: loteBorrador(d.tipo, d.negocio, fecha) }); } })),
        campo(t(d.tipo === 'recepcion' ? 'Lote del proveedor' : 'Lote'), h('input', {
          id: 'lote', value: d.lote, disabled: !d.tipo, inputmode: d.tipo === 'recepcion' ? 'text' : 'numeric',
          placeholder: !d.tipo ? t('Elige envío o recepción') : d.tipo === 'envio' && d.negocio === 'SGMP' ? t('Número: 1109 → G1109/26') : '',
          oninput: e => cambiar({ lote: e.target.value, loteManual: true }, false),
          onchange: e => { e.target.value = d.tipo === 'envio' ? completarLote(d.negocio, e.target.value, d.fecha) : e.target.value.trim(); cambiar({ lote: e.target.value }, false); }
        })))),
    bloque(t('2. Muestreo'),
      campo(t('Cajas de hoy'), h('input', {
        id: 'cajas', type: 'number', inputmode: 'numeric', min: 1, class: d.cajas ? null : 'falta', value: d.cajas,
        oninput: e => { e.target.classList.toggle('falta', !e.target.value); cambiar({ cajas: e.target.value }, false); zonaMuestra.replaceChildren(textoMuestra(d.cajas, d.nivel)); }
      })),
      zonaMuestra,
      campo(t('Nivel de inspección'), selectorNivel(d.nivel, nivel => cambiar({ nivel })))),
    h('button', { type: 'button', class: 'principal', onclick: empezar }, t('Empezar control')),
    panelNuevas()
  ];
}

async function empezar() {
  const m = muestra(d.cajas, d.nivel);
  const falta = !d.tipo ? 'Falta elegir envío o recepción.' : !d.producto ? 'Falta el producto.' : !d.referencia && d.tipo === 'envio' ? 'Falta la referencia.' : !m ? 'Faltan las cajas de hoy.' : '';
  if (falta) {
    $('.falta')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    return aviso(t(falta));
  }
  const lista = await db.todas();
  const igual = lista.find(x => x.estado === 'abierto' && tipoDe(x) === d.tipo && x.negocio === d.negocio && x.producto === d.producto && x.referencia === d.referencia && x.lote === d.lote && x.fecha === d.fecha);
  if (igual) {
    aviso(t('Ese control ya estaba abierto.'));
    return abrir(igual);
  }
  const { loteManual, ...datos } = d;
  const nuevo = {
    ...datos, inspector: usuario, id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), creada: new Date().toISOString(), estado: 'abierto',
    cajas: Math.floor(+d.cajas), muestra: m.cajas, letra: m.letra, extra: 0, revisadas: {}, fotos: [], acciones: '', dictamen: ''
  };
  try { await db.guardar(nuevo); } catch { return sinEspacio(); }
  d = nuevoBorrador(d.negocio);
  borrador();
  abrir(nuevo);
}

// ---------- ficha de una caja ----------

function abrirCaja(n) {
  const control = c;
  const conOperario = tipoDe(control) === 'envio';
  const previa = control.revisadas[n];
  const caja = previa
    ? { sinNumero: previa.sinNumero, operarios: [...operariosDe(previa)], problemas: [...previa.problemas] }
    : { sinNumero: false, operarios: [], problemas: [] };
  const dlg = $('#caja');

  function pintarCaja(error = '') {
    const boton = (marcado, texto, alPulsar, clase = '') =>
      h('button', { type: 'button', class: (marcado ? 'op on ' : 'op ') + clase, 'aria-pressed': String(marcado), onclick: () => { alPulsar(); pintarCaja(); } }, texto);
    const y = dlg.scrollTop;
    dlg.replaceChildren(
      h('h2', {}, t('Caja {n}', { n })),
      !conOperario ? '' : h('div', {},
      boton(caja.sinNumero, t(caja.sinNumero ? '✔ La caja venía SIN número' : 'La caja venía SIN número'), () => {
        caja.sinNumero = !caja.sinNumero;
        if (!caja.sinNumero && caja.operarios.length > 1) caja.operarios = []; // con numero solo puede ser uno
      }, 'ancho aviso-num'),
      h('p', { class: 'rotulo' }, t(caja.sinNumero ? '¿Quién pudo olvidarse de ponerlo?' : 'Número de operario')),
      caja.sinNumero && h('p', { class: 'mut' }, t('Puedes marcar varios. Si no lo sabes, déjalos sin marcar.')),
      h('div', { class: 'numeros' }, Array.from({ length: OPERARIOS }, (_, i) => String(i + 1)).map(o =>
        boton(caja.operarios.includes(o), o, () => {
          if (caja.operarios.includes(o)) caja.operarios = caja.operarios.filter(x => x !== o);
          else caja.operarios = caja.sinNumero ? [...caja.operarios, o].sort((a, b) => a - b) : [o];
        })))),
      h('p', { class: 'rotulo' }, t('Problemas (puedes marcar varios)')),
      h('div', { class: 'problemas' }, PROBLEMAS.map(p => boton(caja.problemas.includes(p), t(p),
        () => (caja.problemas = caja.problemas.includes(p) ? caja.problemas.filter(x => x !== p) : [...caja.problemas, p]), 'mal'))),
      h('p', { class: 'error', role: 'alert' }, error),
      h('button', {
        type: 'button', class: 'principal', id: 'guardar-caja', onclick: async () => {
          if (conOperario && !caja.operarios.length && !caja.sinNumero) return pintarCaja(t('Marca el número de operario, o que la caja venía sin número.'));
          dlg.close();
          await cambiarControl({ revisadas: { ...control.revisadas, [n]: { ...caja, hora: previa?.hora || hora() } } }, true, control);
        }
      }, t(!caja.problemas.length ? 'Guardar sin problemas' : caja.problemas.length === 1 ? 'Guardar con 1 problema' : 'Guardar con {n} problemas', { n: caja.problemas.length })),
      h('button', { type: 'button', class: 'enlace', onclick: () => dlg.close() }, t('Cancelar')),
      previa ? h('button', {
        type: 'button', class: 'enlace peligro', onclick: async () => {
          if (!confirm(t('¿Volver a dejar la caja {n} como pendiente?', { n }))) return;
          const revisadas = { ...control.revisadas };
          delete revisadas[n];
          dlg.close();
          await cambiarControl({ revisadas }, true, control);
        }
      }, t('Dejar pendiente')) : '');
    dlg.scrollTop = y;
  }
  pintarCaja();
  dlg.showModal();
  dlg.scrollTop = 0;
}

// ---------- control abierto ----------

function textoCasilla(x) {
  const ops = operariosDe(x);
  const quien = !ops.length ? 'op ?' : ops.length > 2 ? ops.length + ' op.' : 'op ' + ops.join(',');
  return quien + (x.sinNumero ? ' · s/n' : '');
}

function casillas() {
  return h('div', { class: 'casillas' }, Array.from({ length: numCasillas(c) }, (_, i) => {
    const n = i + 1;
    const x = c.revisadas[n];
    const incidencia = x && (x.problemas.length || x.sinNumero);
    const estado = !x ? 'pendiente' : incidencia ? 'incidencia' : 'bien';
    return h('button', {
      type: 'button', class: 'casilla ' + estado, 'data-n': n,
      'aria-label': t(!x ? 'Caja {n}: pendiente' : incidencia ? 'Caja {n}: con incidencia' : 'Caja {n}: sin problemas', { n }),
      onclick: () => abrirCaja(n)
    },
      h('b', {}, (!x ? '' : incidencia ? '⚠ ' : '✔ ') + n),
      x && tipoDe(c) === 'envio' && h('small', {}, textoCasilla(x)));
  }));
}

// reduce la foto a 1280 px para que ocupe poco
async function reducir(archivo) {
  const img = await createImageBitmap(archivo, { imageOrientation: 'from-image' });
  const e = Math.min(1, 1280 / Math.max(img.width, img.height));
  const lienzo = h('canvas', { width: Math.round(img.width * e), height: Math.round(img.height * e) });
  lienzo.getContext('2d').drawImage(img, 0, 0, lienzo.width, lienzo.height);
  return lienzo.toDataURL('image/jpeg', 0.75);
}

function botonFoto(texto, camara) {
  const control = c;
  const input = h('input', {
    type: 'file', accept: 'image/*', capture: camara ? 'environment' : null, multiple: !camara, hidden: true,
    onchange: async e => {
      try {
        const nuevas = [];
        for (const f of e.target.files) nuevas.push(await reducir(f));
        await cambiarControl({ fotos: [...control.fotos, ...nuevas] }, true, control);
      } catch {
        aviso(t('No se pudo leer la foto.'));
      }
    }
  });
  return h('label', { class: 'boton' }, texto, input);
}

function cambiarCajas(cajas, nivel) {
  const m = muestra(cajas, nivel);
  if (!m) return pintar();
  cambiarControl({ cajas: Math.floor(+cajas), nivel, muestra: m.cajas, letra: m.letra });
}

function pantallaControl() {
  const r = resumen(c);
  const total = numCasillas(c);
  return [
    h('section', {},
      h('h2', { class: c.referencia ? null : 'sin-ref' }, titulo(c)),
      c.inspector ? h('p', { class: 'mut' }, '👤 ' + c.inspector) : null,
      h('p', { class: 'mut' }, `${t(TIPOS[tipoDe(c)])} · ${NEGOCIOS[c.negocio]} · ${fechaES(c.fecha)} · ${t('lote {lote}', { lote: c.lote || '—' })}`),
      h('div', { class: 'dos' },
        campo(t('Cajas de hoy'), h('input', { id: 'cajas-control', type: 'number', inputmode: 'numeric', min: 1, value: c.cajas, onchange: e => cambiarCajas(e.target.value, c.nivel) })),
        campo(t('Nivel'), selectorNivel(c.nivel, nivel => cambiarCajas(c.cajas, nivel)))),
      textoMuestra(c.cajas, c.nivel)),
    h('section', {},
      h('h2', {}, t('Cajas: {hechas} de {total} controladas', { hechas: r.hechas, total })),
      h('p', { class: 'mut' }, t('Rojo: pendiente · Verde: bien · Naranja: con incidencia ({n})', { n: r.conIncidencia })),
      casillas(),
      h('button', { type: 'button', class: 'enlace', onclick: () => cambiarControl({ extra: (c.extra || 0) + 1 }) }, t('+ Controlar una caja más'))),
    bloque(t('Fotos del control'),
      h('div', { class: 'dos' }, botonFoto(t('📷 Hacer foto'), true), botonFoto(t('🖼️ Galería'), false)),
      h('div', { class: 'fotos' }, c.fotos.map((f, i) => h('figure', {},
        h('img', { src: f, alt: t('Foto {n}', { n: i + 1 }) }),
        h('button', { type: 'button', 'aria-label': t('Quitar foto {n}', { n: i + 1 }), onclick: () => { if (confirm(t('¿Quitar esta foto?'))) cambiarControl({ fotos: c.fotos.filter((_, j) => j !== i) }); } }, '✕'))))),
    bloque(t('Acciones tomadas'),
      h('div', { class: 'chips' }, ACCIONES.map(a => h('button', { type: 'button', class: 'chip', onclick: () => cambiarControl({ acciones: c.acciones ? c.acciones.trimEnd() + '. ' + t(a) : t(a) }) }, t(a)))),
      h('textarea', { id: 'acciones', rows: 3, 'aria-label': t('Acciones tomadas'), placeholder: t('Qué se ha hecho…'), value: c.acciones, oninput: e => cambiarControl({ acciones: e.target.value }, false) })),
    bloque(t('Dictamen'), chips(DICTAMENES.map(x => [x, t(x)]), c.dictamen, v => cambiarControl({ dictamen: v }), 'tres dictamen')),
    h('button', { type: 'button', class: 'principal', id: 'cerrar', onclick: cerrar }, t('Cerrar control')),
    h('button', {
      type: 'button', class: 'enlace peligro', onclick: async () => {
        if (!confirm(t('¿Borrar este control con sus cajas y fotos? No se puede recuperar.'))) return;
        await db.borrar(c.id);
        ir('curso');
      }
    }, t('Borrar control'))
  ];
}

async function cerrar() {
  const r = resumen(c);
  if (!r.hechas) return aviso(t('Todavía no hay ninguna caja controlada.'));
  if (!c.dictamen) return aviso(t('Falta el dictamen.'));
  const faltan = numCasillas(c) - r.hechas;
  if (faltan > 0 && !confirm(t('Quedan {n} cajas sin controlar. ¿Cerrar el control de todas formas?', { n: faltan }))) return;
  await cambiarControl({ estado: 'cerrado', cerrada: new Date().toISOString(), problemas: r.problemas, controladas: r.hechas, subida: false }, false);
  ir('historial');
  aviso(t('Control cerrado y guardado.'));
  subir();
}

async function enCurso() {
  const lista = (await db.todas()).filter(x => x.estado === 'abierto').sort((a, b) => b.creada.localeCompare(a.creada));
  if (!lista.length) return [h('p', { class: 'mut' }, t('No hay controles abiertos.'))];
  return lista.map(x => {
    const r = resumen(x);
    return h('button', { type: 'button', class: 'tarjeta abierta', onclick: () => abrir(x) },
      h('b', {}, titulo(x)),
      h('small', {}, `${t(TIPOS[tipoDe(x)])} · ${fechaES(x.fecha)} · ${NEGOCIOS[x.negocio]} · ${t('lote {lote}', { lote: x.lote || '—' })}`),
      h('span', {}, t('{hechas} de {total} cajas · {n} con incidencia', { hechas: r.hechas, total: numCasillas(x), n: r.conIncidencia })));
  });
}

// ---------- copia en la nube ----------

let errorNube = '';

const marcaSubida = subida => t(subida ? '✔ Subido a la nube' : '⏳ Pendiente de subir');

// pestaña, línea de estado y marca de cada control. Se cambia solo el texto: repintar cerraría las fichas abiertas
async function pintarNube() {
  if (!nube.activa()) return;
  const pendientes = await nube.pendientes();
  const n = pendientes.length;
  const pestana = $('nav [data-p="historial"]');
  pestana.textContent = t('Historial') + (n ? ` ⏳${n}` : '');
  pestana.classList.toggle('pendiente', n > 0);
  const estado = $('#estado-nube');
  if (estado) {
    // los de otra persona los sube ella: la nube no deja hacerlo por otro
    const otros = [...new Set(pendientes.map(x => x.inspector).filter(q => q && (!usuario || nube.correoDe(q) !== nube.correoDe(usuario))))];
    estado.className = n ? 'nube no' : 'nube si';
    estado.replaceChildren(...[
      h('b', {}, !n ? t('✔ Todo subido a la nube.') : n === 1 ? t('⏳ 1 control pendiente de subir') : t('⏳ {n} controles pendientes de subir', { n })),
      n && errorNube ? h('small', {}, t(errorNube)) : null,
      otros.length ? h('small', {}, t('Se suben cuando entre: {quien}', { quien: otros.join(', ') })) : null
    ].filter(Boolean));
  }
  const faltan = new Set(pendientes.map(x => x.id));
  for (const e of document.querySelectorAll('[data-subida]')) {
    const subida = !faltan.has(e.dataset.subida);
    e.textContent = marcaSubida(subida);
    e.className = subida ? 'marca si' : 'marca no';
  }
}

async function subir() {
  if (!nube.activa()) return;
  errorNube = await nube.sincronizar();
  await pintarNube();
}

async function panelNube() {
  if (!nube.activa()) return null;
  return bloque(t('Copia en la nube'),
    h('div', { id: 'estado-nube' }),
    h('button', { type: 'button', class: 'boton', onclick: subir }, t('Subir ahora')));
}

// ---------- quién usa el móvil ----------

async function ponerUsuario(nombre) {
  // una sesión de otra persona no vale para este usuario
  const s = await nube.sesion();
  if (s && s.email !== nube.correoDe(nombre)) await nube.salir();
  usuario = nombre;
  errorNube = '';
  await db.poner('usuario', nombre);
  if (![...USUARIOS, ...creados].includes(nombre)) {
    creados = [...creados, nombre];
    await db.poner('usuarios', creados);
  }
  nuevoUsuario = false;
  textosFijos();
  ir('nuevo');
  // entra ya en la nube para que luego solo haya que enviar; sin conexión se hará al subir
  if (nube.activa() && !await nube.sesion()) nube.conectar(nombre).catch(() => {});
  subir();
}

async function cerrarSesion() {
  await nube.salir();
  usuario = null;
  await db.poner('usuario', null);
  nuevoUsuario = false;
  textosFijos();
  ir('quien');
}

function crearUsuario(e) {
  e.preventDefault();
  const nombre = e.target.elements.nombre.value.trim();
  if (nube.correoDe(nombre) === '@example.com') return aviso(t('Escribe tu nombre.'));
  // «angel» y «Angel» son la misma persona
  ponerUsuario([...USUARIOS, ...creados].find(n => nube.correoDe(n) === nube.correoDe(nombre)) || nombre);
}

function pantallaQuien() {
  return [
    usuario ? bloque('👤 ' + usuario, h('button', { type: 'button', class: 'boton', onclick: cerrarSesion }, t('Cerrar sesión'))) : null,
    bloque(t(usuario ? 'Cambiar de usuario' : '¿Quién eres?'),
      chips([...USUARIOS, ...creados].map(n => [n, n]), usuario, ponerUsuario, 'tres'),
      h('button', { type: 'button', class: 'enlace', onclick: () => { nuevoUsuario = true; pintar(); } }, t('+ Nuevo usuario'))),
    nuevoUsuario ? h('section', {},
      h('form', { onsubmit: crearUsuario },
        campo(t('Nombre'), h('input', { name: 'nombre', required: true, autocomplete: 'off' })),
        h('button', { type: 'submit', class: 'principal' }, t('Crear usuario')))) : null,
    usuario ? h('button', { type: 'button', class: 'enlace', onclick: () => ir('nuevo') }, t('Cancelar')) : null
  ];
}

// ---------- historial ----------

async function descargar(blob, nombre) {
  const a = h('a', { href: URL.createObjectURL(blob), download: nombre });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

async function compartir(x, pdf) {
  const nombre = `calidad_${x.fecha}_${x.referencia || x.producto}_${x.lote}.pdf`.replace(/[^\w.+-]+/g, '-');
  const archivo = new File([pdf], nombre, { type: 'application/pdf' });
  if (navigator.canShare?.({ files: [archivo] })) {
    try {
      return await navigator.share({ files: [archivo], title: t('Inspección {referencia}', { referencia: titulo(x) }) });
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
  }
  descargar(pdf, nombre);
}

// una línea por caja controlada: así se puede filtrar en Excel por operario o por problema
function exportarCSV(lista) {
  const cab = ['Fecha', 'Tipo', 'Negocio', 'Producto', 'Referencia', 'Lote', 'Cajas día', 'Muestra', 'Caja', 'Hora', 'Operario', 'Venía sin número', ...PROBLEMAS, 'Acciones', 'Dictamen', 'Inspector'].map(v => t(v));
  const filas = lista.flatMap(x => Object.entries(x.revisadas || {}).map(([n, r]) => [
    fechaES(x.fecha), t(TIPOS[tipoDe(x)]), NEGOCIOS[x.negocio], t(x.producto), x.referencia, x.lote, x.cajas, x.muestra, n, r.hora, operariosDe(r).join(', '), r.sinNumero ? t('Sí') : '',
    ...PROBLEMAS.map(p => r.problemas.includes(p) ? 1 : ''), x.acciones, t(x.dictamen), x.inspector]));
  // las comillas evitan romper columnas; el apóstrofo, que Excel ejecute un texto como fórmula
  const celda = v => '"' + String(v ?? '').replace(/^[=+\-@]/, "'$&").replace(/"/g, '""') + '"';
  descargar(new Blob(['﻿' + [cab, ...filas].map(f => f.map(celda).join(';')).join('\r\n')], { type: 'text/csv' }), `inspecciones_${hoy()}.csv`);
}

function tarjeta(x) {
  // el PDF se prepara al abrir la ficha: compartir exige responder al toque sin esperas
  let pdf = null;
  const boton = h('button', { type: 'button', class: 'boton', disabled: true, onclick: () => compartir(x, pdf) }, t('Preparando PDF…'));
  const r = resumen(x);
  const fallos = Object.entries(r.problemas).map(([p, n]) => `${t(p)} (${n})`).join(', ');
  return h('details', {
    class: 'tarjeta',
    ontoggle: async e => {
      if (!e.target.open || pdf) return;
      try {
        pdf = await informePDF(x);
        boton.textContent = t('Compartir PDF');
        boton.disabled = false;
      } catch {
        boton.textContent = t('No se pudo crear el PDF');
      }
    }
  },
    h('summary', {}, h('b', {}, titulo(x)), h('span', { class: 'etiqueta ' + x.dictamen.replace(' ', '-') }, t(x.dictamen)),
      h('small', {}, `${t(TIPOS[tipoDe(x)])} · ${fechaES(x.fecha)} · ${NEGOCIOS[x.negocio]} · ${t('lote {lote}', { lote: x.lote || '—' })}`),
      nube.activa() ? h('span', { 'data-subida': x.id }) : null),
    h('p', {}, t('Cajas del día: {cajas} · controladas {hechas} de {muestra} · con incidencia {n}', { cajas: x.cajas, hechas: r.hechas, muestra: x.muestra, n: r.conIncidencia })),
    x.inspector ? h('p', {}, '👤 ' + x.inspector) : '',
    h('p', {}, t('Problemas: ') + (fallos || t('ninguno'))),
    h('p', {}, t('Acciones: ') + (x.acciones || '—')),
    h('div', { class: 'fotos' }, x.fotos.map((f, i) => h('img', { src: f, alt: t('Foto {n}', { n: i + 1 }) }))),
    boton,
    x.revisadas ? h('button', {
      type: 'button', class: 'enlace', onclick: async () => {
        const actual = (await db.todas()).find(y => y.id === x.id);
        await db.guardar({ ...actual, estado: 'abierto', subida: false });
        abrir({ ...actual, estado: 'abierto', subida: false });
      }
    }, t('Reabrir control')) : '',
    h('button', {
      type: 'button', class: 'enlace peligro', onclick: async () => {
        const actual = (await db.todas()).find(y => y.id === x.id);
        const pregunta = actual?.subida ? '¿Borrar del móvil? La copia de la nube se conserva.' : '¿Borrar esta inspección? No se puede recuperar.';
        if (confirm(t(pregunta))) { await db.borrar(x.id); pintar(); }
      }
    }, t('Borrar inspección')));
}

async function historial() {
  const lista = (await db.todas()).filter(x => x.estado !== 'abierto').sort((a, b) => b.creada.localeCompare(a.creada));
  const panel = await panelNube();
  if (!lista.length) return [panel, h('p', { class: 'mut' }, t('Todavía no hay controles cerrados.'))];
  return [panel, h('button', { type: 'button', class: 'boton', onclick: () => exportarCSV(lista) }, t('Exportar todo a Excel (CSV)')), ...lista.map(tarjeta)];
}

// ---------- idioma ----------

// textos fijos de index.html y la bandera marcada
function textosFijos() {
  document.documentElement.lang = idioma;
  $('h1').textContent = t('Inspección de calidad');
  $('nav [data-p="nuevo"]').textContent = t('Nuevo');
  $('nav [data-p="panel"]').textContent = t('Panel');
  pintarNube();
  $('#caja').setAttribute('aria-label', t('Control de la caja'));
  const yo = $('#usuario');
  yo.textContent = usuario ? '👤 ' + usuario : '';
  yo.hidden = !usuario;
  for (const b of document.querySelectorAll('#idiomas button')) {
    b.classList.toggle('on', b.dataset.idioma === idioma);
    b.setAttribute('aria-pressed', String(b.dataset.idioma === idioma));
  }
}

for (const b of document.querySelectorAll('#idiomas button'))
  b.addEventListener('click', () => {
    ponerIdioma(b.dataset.idioma);
    db.poner('idioma', idioma);
    textosFijos();
    pintar();
  });

// ---------- navegación ----------

async function pintar() {
  vista.classList.toggle('ancho', pantalla === 'panel');
  if (pantalla === 'panel') {
    const y = scrollY;
    await montarPanel(vista, () => pantalla === 'panel');
    scrollTo(0, y);
    const abiertos = (await db.todas()).filter(x => x.estado === 'abierto').length;
    $('nav [data-p="curso"]').textContent = abiertos ? t('En curso ({n})', { n: abiertos }) : t('En curso');
    return pintarNube();
  }
  const contenido = pantalla === 'quien' ? pantallaQuien() : pantalla === 'control' ? pantallaControl() : pantalla === 'curso' ? await enCurso() : pantalla === 'historial' ? await historial() : formulario();
  const y = scrollY;
  vista.replaceChildren(...contenido.filter(Boolean));
  scrollTo(0, y);
  const abiertos = (await db.todas()).filter(x => x.estado === 'abierto').length;
  $('nav [data-p="curso"]').textContent = abiertos ? t('En curso ({n})', { n: abiertos }) : t('En curso');
  await pintarNube();
}
function ir(p) {
  pantalla = p;
  if (p !== 'control') { c = null; db.poner('actual', null); }
  const pestana = p === 'control' ? 'curso' : p;
  $('nav').hidden = !usuario; // sin saber quién es no se empieza
  for (const b of document.querySelectorAll('nav button')) b.classList.toggle('on', b.dataset.p === pestana);
  pintar().then(() => scrollTo(0, 0));
}
function abrir(control) {
  c = control;
  db.poner('actual', control.id); // si el móvil cierra la app al usar la cámara, se vuelve aquí
  ir('control');
}
for (const b of document.querySelectorAll('nav button')) b.addEventListener('click', () => ir(b.dataset.p));
$('#usuario').addEventListener('click', () => { nuevoUsuario = false; ir('quien'); });

ponerIdioma(await db.leer('idioma'));
creados = (await db.leer('usuarios')) || [];
usuario = (await db.leer('usuario')) || null;
if (usuario === 'Control de calidad') usuario = null; // el usuario genérico de antes: ahora cada persona dice quién es
textosFijos();
propias = (await db.leer('propias')) || {};
nuevasRef = (await db.leer('nuevasRef')) || [];
// las referencias añadidas antes de existir este aviso también se marcan; las que ya están en la lista maestra dejan de ser nuevas
for (const [negocio, porProducto] of Object.entries(propias)) for (const [producto, rs] of Object.entries(porProducto)) for (const ref of rs)
  if (!nuevasRef.some(x => x.negocio === negocio && x.ref === ref)) nuevasRef.push({ negocio, producto, ref, por: '', fecha: '' });
nuevasRef = nuevasRef.filter(x => !Object.values(CATALOGO[x.negocio] || {}).some(rs => rs.includes(x.ref)));
db.poner('nuevasRef', nuevasRef);
const previo = await db.leer('borrador');
if (previo) {
  // un borrador vacío de otro día empieza con la fecha y el lote de hoy
  d = !previo.referencia && !previo.cajas ? nuevoBorrador(previo.negocio) : { tipo: '', ...previo };
}
const lista = await db.todas();
const actual = await db.leer('actual');
const seguir = lista.find(x => x.id === actual && x.estado === 'abierto');
if (!usuario) ir('quien');
else if (seguir) abrir(seguir);
else ir(lista.some(x => x.estado === 'abierto') ? 'curso' : 'nuevo');
navigator.storage?.persist?.(); // pide al móvil que no borre los datos
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
addEventListener('online', subir);
subir();
