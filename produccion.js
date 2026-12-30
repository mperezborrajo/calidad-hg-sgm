// Apartado Producción: parte de elaboración (un parte por día de elaboración y día de pedido del cliente).
import * as db from './db.js';
import * as nube from './nube.js';
import { t } from './i18n.js';
import { fechaES } from './pdf.js';
import { PERSONAL } from './personal.js';
import * as E from './elaboracion.js';
import { hojaPDF, JEFE } from './hoja.js';

function h(tag, props = {}, ...hijos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'value') continue;
    else if (k === 'checked') e.checked = v;
    else if (v !== false && v != null) e.setAttribute(k, v);
  }
  e.append(...hijos.flat(Infinity).filter(x => x !== null && x !== false && x !== undefined));
  if ('value' in props) e.value = props.value;
  return e;
}
const hoy = () => new Date().toLocaleDateString('sv-SE');
// el pedido se prepara para el día siguiente
const manana = () => { const d = new Date(); d.setDate(d.getDate() + 1); return d.toLocaleDateString('sv-SE'); };
const hora = () => new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
const campo = (titulo, control) => h('label', { class: 'campo' }, h('span', {}, titulo), control);
const numero = (props = {}) => h('input', { type: 'number', inputmode: 'numeric', min: 0, ...props });
const decimal = (props = {}) => h('input', { type: 'number', inputmode: 'decimal', min: 0, step: 'any', ...props });

let partes = null;      // todos los partes del móvil
let abierto = null;     // id del parte en pantalla
let operario = '';      // elegido para el parte nuevo
let pedidoNuevo = '';
let verPedido = false;
let caja = null, avisar = null, visible = () => false;

let ajenos = [];        // partes subidos desde otros teléfonos (solo lectura)
let estadoNube = '';
let subiendo = null, espera = 0;

const vivos = () => partes.filter(p => !p.borrado);
const actual = () => vivos().find(p => p.id === abierto) || ajenos.find(p => p.id === abierto);
const escribir = async () => {
  try { await db.poner('partes', partes); } catch { avisar(t('No se pudo guardar: revisa el espacio libre del móvil.')); }
};
// se guarda primero en el móvil y, a los pocos segundos, se sube
async function guardar(p = actual()) {
  if (p && partes.includes(p)) p.rev = Date.now();
  await escribir();
  clearTimeout(espera);
  espera = setTimeout(subir, 1500);
}

function subir() {
  return (subiendo ||= (async () => {
    let texto = '';
    try {
      await nube.subirPartes(partes);
    } catch (e) {
      texto = e.sinUsuario ? 'Para subir a la nube, elige quién eres en el apartado Calidad.' : e.status ? e.message : 'Sin conexión';
    }
    await escribir();
    estadoNube = texto;
    pintarEstado();
  })().finally(() => (subiendo = null)));
}

async function traer() {
  await subir();
  try {
    const mios = new Set(partes.map(p => p.id));
    ajenos = (await nube.leerPartes()).filter(p => !mios.has(p.id));
    estadoNube = '';
    // no se repinta si se está escribiendo en un campo
    if (visible() && !abierto && !document.activeElement?.matches('input, select, textarea')) pintar();
  } catch (e) {
    if (!e.sinUsuario) estadoNube = e.status ? e.message : 'Sin conexión';
  }
  pintarEstado();
}

function pintarEstado() {
  const e = document.querySelector('#nube-partes');
  if (!e) return;
  const n = partes.filter(p => nube.parteSinSubir(p)).length;
  e.className = n ? 'nube no' : 'nube si';
  e.replaceChildren(...[
    h('b', {}, n ? t('⏳ {n} partes pendientes de subir', { n }) : t('✔ Todo subido a la nube.')),
    estadoNube ? h('small', {}, t(estadoNube)) : null
  ].filter(Boolean));
}

async function hecho(repintar = true) {
  await guardar();
  if (repintar) pintar();
}

export async function montarProduccion(contenedor, aviso, sigue) {
  caja = contenedor;
  avisar = aviso;
  visible = sigue;
  if (!partes) {
    partes = (await db.leer('partes')) || [];
    abierto = (await db.leer('parteActual')) || null;
    addEventListener('online', subir);
  }
  if (visible()) pintar();
  traer();
}

function abrirParte(id) {
  abierto = id;
  verPedido = false;
  db.poner('parteActual', id);
  pintar();
  scrollTo(0, 0);
}

function pintar() {
  if (!visible()) return;
  const y = scrollY;
  const p = actual();
  caja.replaceChildren(...(p ? pantallaParte(p) : pantallaLista()).flat(Infinity).filter(Boolean));
  scrollTo(0, y);
  pintarEstado();
}

// ---------- lista y parte nuevo ----------

function pantallaLista() {
  pedidoNuevo ||= manana();
  const selector = h('select', { id: 'operario-parte', class: operario ? null : 'falta', value: operario, onchange: e => { operario = e.target.value; pintar(); } },
    h('option', { value: '' }, '⚠ ' + t('Sin seleccionar')),
    Object.entries(PERSONAL).map(([grupo, nombres]) => h('optgroup', { label: t(grupo) }, nombres.map(n => h('option', { value: n }, n)))));
  const tarjeta = x => h('button', { type: 'button', class: 'tarjeta ' + (x.estado === 'abierto' ? 'abierta' : 'parte-cerrado'), onclick: () => abrirParte(x.id) },
    h('b', {}, `${t('Lote {lote}', { lote: E.loteDe(x.fecha) })} · ${t('pedido {fecha}', { fecha: fechaES(x.pedido) })}`),
    h('small', {}, x.operario),
    h('span', {}, resumenParte(x)));
  const orden = [...vivos()].sort((a, b) => b.creada.localeCompare(a.creada));
  const lista = (titulo, l) => l.length ? [h('h2', { class: 'suelto' }, t(titulo)), l.map(tarjeta)] : null;
  return [
    h('section', {},
      h('h2', {}, t('Nuevo parte de elaboración')),
      campo(t('Operario que apunta'), selector),
      h('div', { class: 'dos' },
        campo(t('Fecha de elaboración'), h('input', { type: 'text', value: fechaES(hoy()), disabled: true })),
        campo(t('Día del pedido (CC)'), h('input', { id: 'pedido-fecha', type: 'date', value: pedidoNuevo, onchange: e => { pedidoNuevo = e.target.value || manana(); } }))),
      h('button', { type: 'button', class: 'principal separado', id: 'crear-parte', onclick: crear }, t('Crear parte'))),
    lista('Partes abiertos', orden.filter(x => x.estado === 'abierto')),
    lista('Partes cerrados', orden.filter(x => x.estado !== 'abierto')),
    lista('De otros teléfonos', ajenos),
    h('div', { id: 'nube-partes' }),
    h('button', { type: 'button', class: 'boton', id: 'traer-partes', onclick: traer }, t('Actualizar'))
  ];
}

function resumenParte(x) {
  const ls = Object.values(x.lineas).filter(E.conPedido);
  return t('{n} productos · {hechos} de {total} palets', { n: ls.length, hechos: ls.reduce((a, l) => a + l.hechos.length, 0), total: ls.reduce((a, l) => a + E.objetivo(l), 0) });
}

async function crear() {
  if (!operario) return avisar(t('Falta el operario.'));
  const fecha = hoy(), pedido = pedidoNuevo || manana();
  const igual = vivos().find(x => x.estado === 'abierto' && x.fecha === fecha && x.pedido === pedido);
  if (igual) {
    avisar(t('Ese parte ya estaba abierto.'));
    return abrirParte(igual.id);
  }
  const p = { id: Date.now().toString(36), creada: new Date().toISOString(), fecha, pedido, operario, estado: 'abierto', nota: '', jefe: {}, otros: [], lineas: {} };
  partes.push(p);
  operario = '';
  pedidoNuevo = '';
  await guardar(p);
  abrirParte(p.id);
}

// ---------- el parte ----------

const linea = (p, id) => (p.lineas[id] ||= E.lineaNueva());

function pantallaParte(p) {
  const ajeno = !partes.includes(p); // subido desde otro teléfono: solo se mira
  const cerrado = ajeno || p.estado !== 'abierto';
  const prods = E.productosDe(p);
  const pedidos = prods.filter(x => E.conPedido(p.lineas[x.id]));
  return [
    h('button', { type: 'button', class: 'enlace volver', onclick: () => abrirParte(null) }, '‹ ' + t('Todos los partes')),
    h('section', {},
      h('h2', {}, t('Lote {lote}', { lote: E.loteDe(p.fecha) })),
      h('p', { class: 'mut' }, `👤 ${p.operario}`),
      h('p', { class: 'mut' }, `${t('Elaboración {fecha}', { fecha: fechaES(p.fecha) })} · ${t('pedido {fecha}', { fecha: fechaES(p.pedido) })}`),
      ajeno ? h('p', { class: 'marca no' }, t('De otro teléfono: solo lectura')) : cerrado ? h('p', { class: 'marca si' }, t('Parte cerrado')) : null),
    cerrado ? null : seccionPedido(p, prods, !pedidos.length),
    pedidos.map(x => tarjetaProducto(p, x, cerrado)),
    pedidos.length ? seccionFinal(p, cerrado, ajeno) : null,
    ajeno ? null : h('button', {
      type: 'button', class: 'enlace peligro', onclick: () => {
        if (!confirm(t('¿Borrar este parte? No se puede recuperar.'))) return;
        p.borrado = true; // en la nube no se borra: se marca y deja de verse
        guardar(p).then(() => abrirParte(null));
      }
    }, t('Borrar parte'))
  ];
}

function seccionPedido(p, prods, vacio) {
  const entrada = (x, clave, nombre) => numero({
    'aria-label': `${x.nombre}: ${t(nombre)}`, 'data-pedido': `${x.id}-${clave}`, value: p.lineas[x.id]?.[clave] ?? '',
    oninput: e => { linea(p, x.id)[clave] = e.target.value; guardar(); }
  });
  return h('details', { class: 'tarjeta pedido', open: vacio || verPedido ? '' : null, ontoggle: e => { verPedido = e.target.open; } },
    h('summary', {}, h('b', {}, t('Pedido del día'))),
    h('div', { class: 'fila-pedido cab' }, h('span', {}, t('Producto')), h('span', {}, t('Palets')), h('span', {}, t('Cajas'))),
    prods.map(x => h('div', { class: 'fila-pedido' }, h('span', {}, t(x.nombre)), entrada(x, 'pedP', 'Palets'), entrada(x, 'pedC', 'Cajas'))),
    h('button', { type: 'button', class: 'enlace', onclick: () => otroProducto(p) }, t('+ Otro producto')),
    h('button', { type: 'button', class: 'principal separado', id: 'anotar-pedido', onclick: () => { verPedido = false; pintar(); } }, t('Anotar pedido')));
}

function tarjetaProducto(p, x, cerrado) {
  const l = p.lineas[x.id];
  const total = E.objetivo(l);
  const aum = [E.aumentoPalets(l) && `+${E.aumentoPalets(l)} ${t('palets')}`, E.aumentoCajas(l) && `+${E.aumentoCajas(l)} ${t('cajas')}`].filter(Boolean).join(' · ');
  const estado = l.cerrada ? 'Terminado' : E.enMarcha(l) ? 'En marcha' : l.fin ? 'Falta cerrar' : l.inicio ? 'Parado' : 'Sin empezar';
  const horaEditable = (clave, nombre) => campo(t(nombre), h('input', {
    type: 'time', value: l[clave], disabled: cerrado, onchange: e => { l[clave] = e.target.value; hecho(); }
  }));
  return h('section', { class: 'producto' + (E.enMarcha(l) ? ' marcha' : l.cerrada ? ' acabado' : ''), 'data-prod': x.id },
    h('h2', {}, t(x.nombre), h('small', {}, E.codigoCC(p.pedido, x.cod))),
    h('p', { class: 'mut' }, h('b', {}, t(estado)), ' · ',
      t('Pedido: {p} palets, {c} cajas', { p: Number(l.pedP) || 0, c: Number(l.pedC) || 0 }), aum ? ` · ${t('Aumento')}: ${aum}` : ''),
    h('p', { class: 'contador' }, h('b', {}, total ? `${l.hechos.length} / ${total}` : String(l.hechos.length)), ' ' + t('palets')),
    cerrado || l.cerrada ? null : h('div', { class: 'palets' },
      h('button', {
        type: 'button', class: 'principal mas', onclick: () => {
          if (!l.lotes.length) return avisar(t('Antes carga el lote de cajas con el que vas a elaborar.'));
          if (total && l.hechos.length >= total && !confirm(t('El pedido ya está completo. ¿Sumar un palet más?'))) return;
          E.sumarPalet(l, hora());
          if (total && l.hechos.length === total) avisar(t('Pedido completo. Pulsa «Terminar» y apunta lo que queda.'));
          hecho();
        }
      }, t('+1 palet terminado')),
      h('button', { type: 'button', class: 'boton menos', disabled: !l.hechos.length, 'aria-label': t('Quitar un palet'), onclick: () => { E.quitarPalet(l); hecho(); } }, '−1')),
    l.lotes.length ? h('ul', { class: 'entregas' }, l.lotes.map((e, i) => h('li', {},
      h('span', {}, `${e.hora} · ${t('lote {lote}', { lote: e.lote })} · ${e.origen} · ${e.palets || 0} ${t('palets')}${e.sueltas ? ` + ${e.sueltas}` : ''} = ${E.cajasDe(e)} ${t('cajas')}`),
      cerrado || l.cerrada ? null : h('button', {
        type: 'button', 'aria-label': t('Quitar lote'), onclick: () => {
          if (!confirm(t('¿Quitar esta entrada del lote?'))) return;
          l.lotes.splice(i, 1);
          if (!l.lotes.length) { l.inicio = ''; l.fin = ''; }
          hecho();
        }
      }, '✕')))) : null,
    l.cerrada ? resumenCierre(l) : null,
    l.inicio ? h('div', { class: 'dos' }, horaEditable('inicio', 'Inicio'), horaEditable('fin', 'Fin')) : null,
    cerrado ? null : h('div', { class: 'dos' },
      h('button', { type: 'button', class: 'boton cargar', onclick: () => dialogoLote(p, x) }, t('+ Lote de cajas')),
      h('button', { type: 'button', class: 'boton aumento', onclick: () => dialogoAumento(l, x) }, t('+ Aumento'))),
    cerrado || !l.lotes.length ? null : h('button', { type: 'button', class: 'boton terminar', onclick: () => dialogoCierre(l, x) }, t(l.cerrada ? 'Corregir cierre' : 'Terminar {producto}', { producto: t(x.nombre) })));
}

const resumenCierre = l => h('div', { class: 'cierre' },
  E.porLote(l).map(e => h('p', {}, t('Lote {lote}', { lote: e.lote }) + ` (${e.origen}): `, h('b', {}, t('consumidas {n} cajas', { n: e.usadas ?? '—' })), ' ' + t('de {total}, quedan {queda}', { total: e.cajas, queda: e.queda ?? '—' }))),
  h('p', {}, `${t('Kg de 2ª')}: ${l.segunda || 0} · ${t('Kg destrío')}: ${l.destrio || 0}${l.adelanto ? ` · ${t('Adelanto')}: ${l.adelanto}` : ''}`),
  h('p', {}, `✔ ${t('Sin cuerpos extraños')} · ✔ ${t('Categoría I')}`));

function seccionFinal(p, cerrado, ajeno) {
  const texto = (valor, alEscribir, etiqueta) => h('textarea', { rows: 2, value: valor, placeholder: t(etiqueta), 'aria-label': t(etiqueta), disabled: cerrado, oninput: e => { alEscribir(e.target.value); guardar(); } });
  let pdf = null;
  const compartir = async () => {
    pdf ||= hojaPDF(p);
    const nombre = `elaboracion_${E.loteDe(p.fecha)}_pedido_${E.loteDe(p.pedido)}.pdf`;
    const archivo = new File([pdf], nombre, { type: 'application/pdf' });
    if (navigator.canShare?.({ files: [archivo] })) {
      try { return await navigator.share({ files: [archivo], title: nombre }); } catch (e) { if (e.name === 'AbortError') return; }
    }
    const a = h('a', { href: URL.createObjectURL(pdf), download: nombre });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  };
  return [
    h('section', {},
      h('h2', {}, t('Anotaciones')),
      texto(p.nota, v => { p.nota = v; pdf = null; }, 'Anotaciones administración almacén'),
      h('details', {}, h('summary', {}, t('A rellenar por jefe de almacén')),
        JEFE.map(([clave, nombre]) => campo(t(nombre), h('input', { type: 'text', value: p.jefe[clave] || '', disabled: cerrado, oninput: e => { p.jefe[clave] = e.target.value; pdf = null; guardar(); } }))))),
    h('button', { type: 'button', class: 'boton', id: 'hoja-pdf', onclick: compartir }, t('Hoja de elaboración en PDF')),
    ajeno ? null : cerrado
      ? h('button', { type: 'button', class: 'enlace', onclick: () => { p.estado = 'abierto'; hecho(); } }, t('Reabrir parte'))
      : h('button', {
        type: 'button', class: 'principal separado', id: 'cerrar-parte', onclick: () => {
          const faltan = Object.values(p.lineas).filter(l => E.conPedido(l) && !l.cerrada).length;
          if (faltan && !confirm(t('Quedan {n} productos sin terminar. ¿Cerrar el parte de todas formas?', { n: faltan }))) return;
          p.estado = 'cerrado';
          hecho().then(() => scrollTo(0, 0));
        }
      }, t('Cerrar parte'))
  ];
}

// ---------- fichas emergentes ----------

function ficha(titulo, hijos, alGuardar, textoBoton) {
  const dlg = document.querySelector('#caja');
  const error = h('p', { class: 'error', role: 'alert' });
  dlg.setAttribute('aria-label', titulo);
  dlg.replaceChildren(h('form', {
    novalidate: '', onsubmit: async e => {
      e.preventDefault();
      const mal = alGuardar();
      if (mal) { error.textContent = mal; return; }
      dlg.close();
      await hecho();
    }
  },
    h('h2', {}, titulo), hijos, error,
    h('button', { type: 'submit', class: 'principal' }, t(textoBoton)),
    h('button', { type: 'button', class: 'enlace', onclick: () => dlg.close() }, t('Cancelar'))));
  dlg.showModal();
  dlg.scrollTop = 0;
}

const guardado = clave => { try { return JSON.parse(localStorage.getItem(clave)) || {}; } catch { return {}; } };

function dialogoLote(p, x) {
  const l = linea(p, x.id);
  const previo = l.lotes.at(-1);
  const cxpGuardadas = guardado('cajas_palet');
  const origenes = [...new Set(vivos().flatMap(q => Object.values(q.lineas).flatMap(q2 => q2.lotes.map(e => e.origen))))];
  const lote = h('input', { id: 'f-lote', type: 'text', autocomplete: 'off', value: previo?.lote || '' });
  const origen = h('input', { id: 'f-origen', type: 'text', autocomplete: 'off', list: 'origenes', value: previo?.origen || '' });
  const palets = numero({ id: 'f-palets' });
  const cxp = numero({ id: 'f-cxp', value: previo?.cxp || cxpGuardadas[x.id] || '' });
  const sueltas = numero({ id: 'f-sueltas' });
  ficha(`${t(x.nombre)}: ${t('lote de cajas')}`, [
    campo(t('Lote'), lote), campo(t('Origen'), origen),
    h('datalist', { id: 'origenes' }, origenes.map(o => h('option', { value: o }))),
    h('div', { class: 'dos' }, campo(t('Palets'), palets), campo(t('Cajas por palet'), cxp)),
    campo(t('Cajas sueltas'), sueltas)
  ], () => {
    const e = { lote: lote.value.trim(), origen: origen.value.trim(), palets: +palets.value || 0, cxp: +cxp.value || 0, sueltas: +sueltas.value || 0 };
    if (!e.lote) return t('Falta el lote.');
    if (!e.origen) return t('Falta el origen.');
    if (e.palets && !e.cxp) return t('Faltan las cajas por palet.');
    if (!E.cajasDe(e)) return t('Faltan los palets o las cajas.');
    if (e.cxp) localStorage.setItem('cajas_palet', JSON.stringify({ ...cxpGuardadas, [x.id]: e.cxp }));
    E.cargarLote(p, x.id, e, hora());
  }, 'Cargar lote');
}

function dialogoAumento(l, x) {
  const palets = numero({ id: 'f-aum-p' }), cajas = numero({ id: 'f-aum-c' });
  ficha(`${t(x.nombre)}: ${t('Aumento')}`, [h('div', { class: 'dos' }, campo(t('Palets'), palets), campo(t('Cajas'), cajas))], () => {
    if (!(+palets.value > 0) && !(+cajas.value > 0)) return t('Faltan los palets o las cajas.');
    E.sumarAumento(l, palets.value, cajas.value, hora());
  }, 'Anotar aumento');
}

function dialogoCierre(l, x) {
  const lotes = E.porLote(l).map(e => ({ ...e, campo: numero({ 'data-queda': e.clave, value: e.queda ?? '' }) }));
  const destrio = decimal({ id: 'f-destrio', value: l.destrio });
  const segunda = decimal({ id: 'f-segunda', value: l.segunda });
  const adelanto = h('input', { id: 'f-adelanto', type: 'text', value: l.adelanto });
  const cuerpos = h('input', { id: 'f-cuerpos', type: 'checkbox', checked: l.cuerpos });
  const cat1 = h('input', { id: 'f-cat1', type: 'checkbox', checked: l.cat1 });
  const total = E.objetivo(l);
  ficha(t('Terminar {producto}', { producto: t(x.nombre) }), [
    total && l.hechos.length < total ? h('p', { class: 'error' }, t('Ojo: llevas {n} de {total} palets.', { n: l.hechos.length, total })) : null,
    lotes.map(e => campo(t('¿Cuántas cajas quedan del lote {lote} ({origen})? Cargadas: {total}', { lote: e.lote, origen: e.origen, total: e.cajas }), e.campo)),
    h('div', { class: 'dos' }, campo(t('Kg destrío'), destrio), campo(t('Kg de 2ª'), segunda)),
    campo(t('Adelanto'), adelanto),
    h('label', { class: 'check' }, cuerpos, h('span', {}, t('Ausencia de cuerpos extraños'))),
    h('label', { class: 'check' }, cat1, h('span', {}, t('Categoría I')))
  ], () => {
    for (const e of lotes) {
      if (e.campo.value === '') return t('Apunta cuántas cajas quedan de cada lote (0 si no queda).');
      if (+e.campo.value < 0 || +e.campo.value > e.cajas) return t('Del lote {lote} no pueden quedar más de {total} cajas.', { lote: e.lote, total: e.cajas });
    }
    if (!cuerpos.checked || !cat1.checked) return t('Marca las dos comprobaciones para terminar.');
    l.queda = Object.fromEntries(lotes.map(e => [e.clave, +e.campo.value]));
    Object.assign(l, { destrio: destrio.value, segunda: segunda.value, adelanto: adelanto.value.trim(), cuerpos: true, cat1: true, cerrada: true });
    l.fin ||= hora();
  }, 'Terminar producto');
}

function otroProducto(p) {
  const nombre = h('input', { id: 'f-nombre', type: 'text', autocomplete: 'off' });
  const cod = h('input', { id: 'f-cod', type: 'text', inputmode: 'numeric', maxlength: 4 });
  ficha(t('Otro producto'), [campo(t('Nombre'), nombre), campo(t('Números del CC (días de la tabla, ej. 0710)'), cod)], () => {
    if (!nombre.value.trim()) return t('Escribe el nombre del producto.');
    if (!/^(\d\d){1,2}$/.test(cod.value.trim())) return t('Los números del CC son 2 o 4 cifras.');
    const id = 'otro-' + Date.now().toString(36);
    p.otros.push({ id, nombre: nombre.value.trim(), cod: cod.value.trim() });
    verPedido = true;
  }, 'Añadir');
}
