import { NEGOCIOS, CATALOGO, PROBLEMAS, ACCIONES, DICTAMENES, OPERARIOS } from './datos.js';
import { muestra, loteDefecto } from './reglas.js';
import * as db from './db.js';
import { informePDF, fechaES } from './pdf.js';
import * as nube from './nube.js';

const $ = s => document.querySelector(s);
const vista = $('#vista');

// h('div', {class:'x', onclick}, hijos...) — el texto siempre entra como texto, nunca como HTML
function h(tag, props = {}, ...hijos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'value' || k === 'checked') continue;
    else if (v !== false && v != null) e.setAttribute(k, v);
  }
  e.append(...hijos.flat(Infinity).filter(x => x !== null && x !== false && x !== undefined));
  if ('value' in props) e.value = props.value;
  return e;
}

const hoy = () => new Date().toLocaleDateString('sv-SE'); // AAAA-MM-DD en hora local
const nueva = (negocio = 'HG') => ({
  negocio, producto: '', referencia: '', fecha: hoy(), lote: loteDefecto(negocio, hoy()), loteManual: false,
  cajas: '', nivel: 'II', controladas: '', operario: '', problemas: {}, acciones: '', dictamen: '', fotos: []
});

let d = nueva();          // inspección en curso
let propias = {};         // referencias añadidas a mano: { negocio: { producto: [ref] } }
let pantalla = 'form';

// el borrador se guarda solo: si el móvil cierra la app al abrir la cámara, no se pierde nada
const borrador = () => db.poner('borrador', d).catch(() => aviso('No se pudo guardar el borrador: revisa el espacio libre.'));
function cambiar(cambios, repintar = true) {
  Object.assign(d, cambios);
  borrador();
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
  const c = {};
  for (const origen of [CATALOGO[negocio], propias[negocio] || {}])
    for (const [p, refs] of Object.entries(origen)) c[p] = [...new Set([...(c[p] || []), ...refs])];
  return c;
}

const chips = (opciones, activa, alElegir, clase = '') =>
  h('div', { class: 'chips ' + clase }, opciones.map(([v, t]) =>
    h('button', { type: 'button', class: v === activa ? 'chip on' : 'chip', 'data-v': v, 'aria-pressed': String(v === activa), onclick: () => alElegir(v) }, t)));

const campo = (titulo, control) => h('label', { class: 'campo' }, h('span', {}, titulo), control);
const bloque = (titulo, ...hijos) => h('section', {}, h('h2', {}, titulo), hijos);

// ---------- formulario ----------

function cambiarNegocio(negocio) {
  cambiar({ negocio, producto: '', referencia: '', lote: loteDefecto(negocio, d.fecha), loteManual: false });
}

function anadirReferencia() {
  const producto = (d.producto || prompt('Producto (p. ej. Pera):') || '').trim();
  if (!producto) return;
  const ref = (prompt('Nombre de la referencia de ' + producto + ':') || '').trim().toUpperCase();
  if (!ref) return;
  const n = (propias[d.negocio] ||= {});
  (n[producto] ||= []).push(ref);
  db.poner('propias', propias);
  cambiar({ producto, referencia: ref });
}

function textoMuestra() {
  const m = muestra(d.cajas, d.nivel);
  if (!m) return h('p', { class: 'mut' }, 'Escribe las cajas de hoy para saber cuántas controlar.');
  return h('p', { class: 'muestra' }, 'Controla ', h('b', {}, String(m.cajas)), m.cajas === 1 ? ' caja' : ' cajas',
    h('small', {}, `MIL-STD-105E · nivel ${d.nivel} · letra ${m.letra}`));
}

function problema(p) {
  const marcado = p in d.problemas;
  const n = d.problemas[p] || 0;
  const poner = v => cambiar({ problemas: { ...d.problemas, [p]: Math.max(0, v) } });
  return h('div', { class: marcado ? 'problema on' : 'problema' },
    h('button', {
      type: 'button', class: 'nombre', 'aria-pressed': String(marcado),
      onclick: () => {
        const x = { ...d.problemas };
        if (marcado) delete x[p]; else x[p] = 1;
        cambiar({ problemas: x });
      }
    }, p),
    marcado && h('div', { class: 'cuenta' },
      h('button', { type: 'button', 'aria-label': 'Una caja menos', onclick: () => poner(n - 1) }, '−'),
      h('input', { type: 'number', inputmode: 'numeric', min: 0, 'aria-label': 'Cajas con ' + p, value: n, onchange: e => poner(Math.floor(+e.target.value) || 0) }),
      h('button', { type: 'button', 'aria-label': 'Una caja más', onclick: () => poner(n + 1) }, '+')));
}

// reduce la foto a 1280 px para que ocupe poco
async function reducir(archivo) {
  const img = await createImageBitmap(archivo, { imageOrientation: 'from-image' });
  const e = Math.min(1, 1280 / Math.max(img.width, img.height));
  const c = h('canvas', { width: Math.round(img.width * e), height: Math.round(img.height * e) });
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.75);
}

function botonFoto(texto, camara) {
  const input = h('input', {
    type: 'file', accept: 'image/*', capture: camara ? 'environment' : null, multiple: !camara, hidden: true,
    onchange: async e => {
      try {
        const nuevas = [];
        for (const f of e.target.files) nuevas.push(await reducir(f));
        cambiar({ fotos: [...d.fotos, ...nuevas] });
      } catch {
        aviso('No se pudo leer la foto.');
      }
    }
  });
  return h('label', { class: 'boton' }, texto, input);
}

function formulario() {
  const c = catalogo(d.negocio);
  const refs = c[d.producto] || [];
  const m = muestra(d.cajas, d.nivel);
  const zonaMuestra = h('div', {}, textoMuestra());
  const controladas = h('input', {
    type: 'number', inputmode: 'numeric', min: 0, value: d.controladas, placeholder: m ? m.cajas : '',
    oninput: e => cambiar({ controladas: e.target.value }, false)
  });

  return [
    bloque('1. Referencia',
      chips(Object.entries(NEGOCIOS), d.negocio, cambiarNegocio, 'tres'),
      campo('Producto', h('select', { id: 'producto', value: d.producto, onchange: e => cambiar({ producto: e.target.value, referencia: c[e.target.value]?.length === 1 ? c[e.target.value][0] : '' }) },
        h('option', { value: '' }, 'Elige…'), Object.keys(c).map(p => h('option', { value: p }, p)))),
      campo('Referencia', h('select', { id: 'referencia', value: d.referencia, disabled: !d.producto, onchange: e => cambiar({ referencia: e.target.value }) },
        h('option', { value: '' }, 'Elige…'), refs.map(r => h('option', { value: r }, r)))),
      h('button', { type: 'button', class: 'enlace', onclick: anadirReferencia }, '+ Añadir una referencia que no está'),
      h('div', { class: 'dos' },
        campo('Fecha', h('input', { type: 'date', value: d.fecha, onchange: e => { const fecha = e.target.value || hoy(); cambiar(d.loteManual ? { fecha } : { fecha, lote: loteDefecto(d.negocio, fecha) }); } })),
        campo('Lote', h('input', { id: 'lote', value: d.lote, inputmode: 'numeric', oninput: e => cambiar({ lote: e.target.value, loteManual: true }, false) })))),

    bloque('2. Muestreo',
      campo('Cajas de hoy', h('input', {
        id: 'cajas', type: 'number', inputmode: 'numeric', min: 1, value: d.cajas,
        oninput: e => {
          cambiar({ cajas: e.target.value }, false);
          zonaMuestra.replaceChildren(textoMuestra());
          controladas.placeholder = muestra(d.cajas, d.nivel)?.cajas ?? '';
        }
      })),
      zonaMuestra,
      h('div', { class: 'dos' },
        campo('Nivel de inspección', h('select', { value: d.nivel, onchange: e => cambiar({ nivel: e.target.value }) },
          h('option', { value: 'I' }, 'I (reducido)'), h('option', { value: 'II' }, 'II (general)'), h('option', { value: 'III' }, 'III (estricto)'))),
        campo('Cajas controladas', controladas)),
      campo('Nº de operario', h('select', { id: 'operario', value: d.operario, onchange: e => cambiar({ operario: e.target.value }, false) },
        h('option', { value: '' }, 'Sin número'), Array.from({ length: OPERARIOS }, (_, i) => h('option', { value: String(i + 1) }, String(i + 1)))))),

    bloque('3. Problemas', h('p', { class: 'mut' }, 'Toca el problema y pon las cajas afectadas.'), PROBLEMAS.map(problema)),

    bloque('4. Fotos',
      h('div', { class: 'dos' }, botonFoto('📷 Hacer foto', true), botonFoto('🖼️ Galería', false)),
      h('div', { class: 'fotos' }, d.fotos.map((f, i) => h('figure', {},
        h('img', { src: f, alt: 'Foto ' + (i + 1) }),
        h('button', { type: 'button', 'aria-label': 'Quitar foto ' + (i + 1), onclick: () => cambiar({ fotos: d.fotos.filter((_, j) => j !== i) }) }, '✕'))))),

    bloque('5. Acciones tomadas',
      h('div', { class: 'chips' }, ACCIONES.map(a => h('button', { type: 'button', class: 'chip', onclick: () => cambiar({ acciones: d.acciones ? d.acciones.trimEnd() + '. ' + a : a }) }, a))),
      h('textarea', { id: 'acciones', rows: 3, 'aria-label': 'Acciones tomadas', placeholder: 'Qué se ha hecho…', value: d.acciones, oninput: e => cambiar({ acciones: e.target.value }, false) })),

    bloque('6. Dictamen', chips(DICTAMENES.map(x => [x, x]), d.dictamen, v => cambiar({ dictamen: v }), 'tres dictamen')),

    h('button', { type: 'button', class: 'principal', id: 'guardar', onclick: guardar }, 'Guardar inspección'),
    h('button', { type: 'button', class: 'enlace', onclick: () => { if (confirm('¿Borrar lo escrito y empezar de cero?')) cambiar(nueva(d.negocio)); } }, 'Vaciar formulario')
  ];
}

async function guardar() {
  const m = muestra(d.cajas, d.nivel);
  const falta = !d.referencia ? 'la referencia' : !m ? 'las cajas de hoy' : !d.dictamen ? 'el dictamen' : '';
  if (falta) return aviso('Falta ' + falta + '.');
  const { loteManual, ...datos } = d;
  const x = {
    ...datos, id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), creada: new Date().toISOString(),
    cajas: Math.floor(+d.cajas), muestra: m.cajas, letra: m.letra,
    controladas: d.controladas === '' ? m.cajas : Math.floor(+d.controladas)
  };
  try {
    await db.guardar(x);
  } catch {
    return aviso('No se pudo guardar: revisa el espacio libre del móvil.');
  }
  cambiar(nueva(d.negocio), false);
  ir('historial');
  aviso('Inspección guardada.');
  subir();
}

// ---------- copia en la nube ----------

let errorNube = '';

async function textoNube() {
  const n = (await nube.pendientes()).length;
  if (!n) return 'Todo subido a la nube.';
  return `${n} sin subir${errorNube ? ': ' + errorNube : ''}.`;
}

async function subir() {
  if (!nube.activa()) return;
  errorNube = await nube.sincronizar();
  // solo se cambia la línea de estado: repintar cerraría la ficha abierta
  const estado = $('#estado-nube');
  if (estado) estado.textContent = await textoNube();
}

async function panelNube() {
  if (!nube.activa()) return null;
  const s = await nube.sesion();
  if (s) return bloque('Copia en la nube',
    h('p', { class: 'mut' }, s.email),
    h('p', { id: 'estado-nube' }, await textoNube()),
    h('button', { type: 'button', class: 'boton', onclick: subir }, 'Subir ahora'),
    h('button', { type: 'button', class: 'enlace', onclick: async () => { await nube.salir(); pintar(); } }, 'Cerrar sesión'));
  return bloque('Copia en la nube',
    h('form', {
      onsubmit: async e => {
        e.preventDefault();
        const { email, clave } = e.target.elements;
        try {
          await nube.entrar(email.value.trim(), clave.value);
        } catch (err) {
          return aviso(err.status ? 'No se pudo entrar: ' + err.message : 'Sin conexión.');
        }
        await pintar();
        subir();
      }
    },
      campo('Correo', h('input', { name: 'email', type: 'email', autocomplete: 'username', required: true })),
      campo('Contraseña', h('input', { name: 'clave', type: 'password', autocomplete: 'current-password', required: true })),
      h('button', { type: 'submit', class: 'boton' }, 'Entrar y subir')));
}

// ---------- historial ----------

async function descargar(blob, nombre) {
  const a = h('a', { href: URL.createObjectURL(blob), download: nombre });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

async function compartir(x, pdf) {
  const nombre = `calidad_${x.fecha}_${x.referencia}_${x.lote}.pdf`.replace(/[^\w.+-]+/g, '-');
  const archivo = new File([pdf], nombre, { type: 'application/pdf' });
  if (navigator.canShare?.({ files: [archivo] })) {
    try {
      return await navigator.share({ files: [archivo], title: 'Inspección ' + x.referencia });
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
  }
  descargar(pdf, nombre);
}

function exportarCSV(lista) {
  const cab = ['Fecha', 'Negocio', 'Producto', 'Referencia', 'Lote', 'Operario', 'Cajas día', 'Muestra', 'Controladas', ...PROBLEMAS, 'Acciones', 'Dictamen', 'Fotos'];
  const filas = lista.map(x => [fechaES(x.fecha), NEGOCIOS[x.negocio], x.producto, x.referencia, x.lote, x.operario, x.cajas, x.muestra, x.controladas,
    ...PROBLEMAS.map(p => x.problemas[p] ?? ''), x.acciones, x.dictamen, x.fotos.length]);
  // las comillas evitan romper columnas; el apóstrofo, que Excel ejecute un texto como fórmula
  const celda = v => '"' + String(v ?? '').replace(/^[=+\-@]/, "'$&").replace(/"/g, '""') + '"';
  descargar(new Blob(['﻿' + [cab, ...filas].map(f => f.map(celda).join(';')).join('\r\n')], { type: 'text/csv' }), `inspecciones_${hoy()}.csv`);
}

function tarjeta(x) {
  // el PDF se prepara al abrir la ficha: compartir exige responder al toque sin esperas
  let pdf = null;
  const boton = h('button', { type: 'button', class: 'boton', disabled: true, onclick: () => compartir(x, pdf) }, 'Preparando PDF…');
  const fallos = Object.entries(x.problemas).map(([p, n]) => `${p} (${n})`).join(', ');
  return h('details', {
    class: 'tarjeta',
    ontoggle: async e => {
      if (!e.target.open || pdf) return;
      try {
        pdf = await informePDF(x);
        boton.textContent = 'Compartir PDF';
        boton.disabled = false;
      } catch {
        boton.textContent = 'No se pudo crear el PDF';
      }
    }
  },
    h('summary', {}, h('b', {}, x.referencia), h('span', { class: 'etiqueta ' + x.dictamen.replace(' ', '-') }, x.dictamen),
      h('small', {}, `${fechaES(x.fecha)} · ${NEGOCIOS[x.negocio]} · lote ${x.lote || '—'}`)),
    h('p', {}, `Cajas: ${x.cajas} · controladas ${x.controladas} de ${x.muestra} · operario ${x.operario || 'sin número'}`),
    h('p', {}, 'Problemas: ' + (fallos || 'ninguno')),
    h('p', {}, 'Acciones: ' + (x.acciones || '—')),
    h('div', { class: 'fotos' }, x.fotos.map((f, i) => h('img', { src: f, alt: 'Foto ' + (i + 1) }))),
    boton,
    h('button', {
      type: 'button', class: 'enlace peligro', onclick: async () => {
        const actual = (await db.todas()).find(y => y.id === x.id);
        const pregunta = actual?.subida ? '¿Borrar del móvil? La copia de la nube se conserva.' : '¿Borrar esta inspección? No se puede recuperar.';
        if (confirm(pregunta)) { await db.borrar(x.id); pintar(); }
      }
    }, 'Borrar inspección'));
}

async function historial() {
  const lista = (await db.todas()).sort((a, b) => b.creada.localeCompare(a.creada));
  const panel = await panelNube();
  if (!lista.length) return [panel, h('p', { class: 'mut' }, 'Todavía no hay inspecciones guardadas.')];
  return [panel, h('button', { type: 'button', class: 'boton', onclick: () => exportarCSV(lista) }, 'Exportar todo a Excel (CSV)'), ...lista.map(tarjeta)];
}

// ---------- navegación ----------

async function pintar() {
  const contenido = pantalla === 'form' ? formulario() : await historial();
  const y = scrollY;
  vista.replaceChildren(...contenido.filter(Boolean));
  scrollTo(0, y);
}
function ir(p) {
  pantalla = p;
  for (const b of document.querySelectorAll('nav button')) b.classList.toggle('on', b.dataset.p === p);
  pintar().then(() => scrollTo(0, 0));
}
for (const b of document.querySelectorAll('nav button')) b.addEventListener('click', () => ir(b.dataset.p));

propias = (await db.leer('propias')) || {};
const previo = await db.leer('borrador');
if (previo) {
  // un borrador vacío de otro día empieza con la fecha y el lote de hoy
  d = !previo.referencia && !previo.cajas && !previo.fotos.length ? nueva(previo.negocio) : previo;
}
pintar();
navigator.storage?.persist?.(); // pide al móvil que no borre los datos
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
addEventListener('online', subir);
subir();
