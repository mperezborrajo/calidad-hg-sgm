// Copia de las inspecciones en Supabase. El móvil manda: se guarda primero aquí y se sube cuando hay conexión.
import { SUPABASE_URL, SUPABASE_CLAVE, CLAVE_USUARIOS } from './config.js';
import * as db from './db.js';

export const config = { url: SUPABASE_URL, clave: SUPABASE_CLAVE };
export const activa = () => Boolean(config.url && config.clave);
export const sesion = () => db.leer('sesion');
export const salir = () => db.poner('sesion', null);

async function pedir(ruta, { token, cuerpo, tipo = 'application/json', cabeceras = {} }) {
  const r = await fetch(config.url + ruta, {
    method: 'POST',
    headers: { apikey: config.clave, 'Content-Type': tipo, ...(token && { Authorization: 'Bearer ' + token }), ...cabeceras },
    body: cuerpo
  });
  if (!r.ok) {
    const e = await r.json().catch(() => ({}));
    throw Object.assign(new Error(e.msg || e.message || e.error_description || 'Error ' + r.status), { status: r.status });
  }
}

async function pedirSesion(tipo, datos) {
  const r = await fetch(`${config.url}/auth/v1/token?grant_type=${tipo}`, {
    method: 'POST', headers: { apikey: config.clave, 'Content-Type': 'application/json' }, body: JSON.stringify(datos)
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.msg || j.error_description || 'Error ' + r.status), { status: r.status });
  return guardarSesion(j);
}

async function guardarSesion(j) {
  const s = { token: j.access_token, refresco: j.refresh_token, caduca: Date.now() + j.expires_in * 1000, uid: j.user.id, email: j.user.email };
  await db.poner('sesion', s);
  return s;
}

// nombre de persona -> correo interno de Supabase, sin acentos ni mayúsculas
export function correoDe(nombre) {
  if (nombre.includes('@')) return nombre.trim().toLowerCase();
  return nombre.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '') + '@example.com';
}

export const entrar = (nombre, password) => pedirSesion('password', { email: correoDe(nombre), password });

// crea el usuario y deja la sesión abierta. Si Supabase pide confirmar el correo no hay sesión: devuelve null
export async function registrar(nombre, password) {
  const r = await fetch(config.url + '/auth/v1/signup', {
    method: 'POST', headers: { apikey: config.clave, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: correoDe(nombre), password })
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.msg || j.error_description || 'Error ' + r.status), { status: r.status });
  return j.access_token ? guardarSesion(j) : null;
}

// entra con el usuario del móvil sin pedir nada; si no existe y Supabase no exige confirmar el correo, lo crea
export async function conectar(nombre) {
  try {
    return await entrar(nombre, CLAVE_USUARIOS);
  } catch (e) {
    if (e.message !== 'Invalid login credentials') throw e;
    const r = await fetch(config.url + '/auth/v1/settings', { headers: { apikey: config.clave } });
    // sin autoconfirmación, registrarse dejaría un usuario a medias: hay que darlo de alta en Supabase
    if (!(await r.json()).mailer_autoconfirm) throw e;
    return registrar(nombre, CLAVE_USUARIOS);
  }
}

async function sesionViva() {
  const s = await sesion();
  if (!s || s.caduca - Date.now() > 60000) return s;
  try {
    return await pedirSesion('refresh_token', { refresh_token: s.refresco });
  } catch (e) {
    if (e.status === 400 || e.status === 401) await salir(); // sesión anulada: hay que volver a entrar
    throw e;
  }
}

// todos los controles que la nube deja ver a este usuario (para el panel de estadísticas)
export async function leerTodo() {
  let s = await sesionViva();
  if (!s) {
    const nombre = await db.leer('usuario');
    if (!nombre) throw Object.assign(new Error('Sin usuario'), { sinUsuario: true });
    s = await conectar(nombre);
  }
  const r = await fetch(config.url + '/rest/v1/inspecciones?select=*&order=creada.desc&limit=5000', {
    headers: { apikey: config.clave, Authorization: 'Bearer ' + s.token }
  });
  if (!r.ok) throw Object.assign(new Error((await r.json().catch(() => ({}))).message || 'Error ' + r.status), { status: r.status });
  return r.json();
}

async function subirUna(x, s) {
  const fotos = [];
  for (const [i, f] of x.fotos.entries()) {
    const ruta = `${s.uid}/${x.id}/${i + 1}.jpg`;
    await pedir('/storage/v1/object/calidad-fotos/' + ruta, {
      token: s.token, tipo: 'image/jpeg', cabeceras: { 'x-upsert': 'true' }, cuerpo: await (await fetch(f)).blob()
    });
    fotos.push(ruta);
  }
  const fila = Object.fromEntries(COLUMNAS.map(k => [k, x[k]]));
  await pedir('/rest/v1/inspecciones', {
    token: s.token, cabeceras: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    cuerpo: JSON.stringify({ ...fila, tipo: x.tipo || 'envio', revisadas: x.revisadas || {}, fotos })
  });
}

const COLUMNAS = ['id', 'inspector', 'creada', 'fecha', 'negocio', 'producto', 'referencia', 'proveedor', 'lote', 'cajas', 'muestra', 'letra', 'nivel', 'controladas', 'problemas', 'acciones', 'dictamen'];

// solo se suben los controles cerrados
export const pendientes = async () => (await db.todas()).filter(x => !x.subida && x.estado !== 'abierto');

let enCurso = null;
// devuelve el texto del error, o '' si no queda nada por subir o no toca subir
export function sincronizar() {
  return (enCurso ||= (async () => {
    try {
      if (!activa()) return '';
      // se repite por si se guarda otra inspección mientras se sube
      // cada usuario sube solo sus controles: la nube no deja tocar los de otro
      for (;;) {
        let s = await sesionViva();
        if (!s) {
          const nombre = await db.leer('usuario');
          if (!nombre) return '';
          s = await conectar(nombre);
        }
        const lista = (await pendientes()).filter(x => !x.inspector || correoDe(x.inspector) === s.email);
        if (!lista.length) return '';
        for (const x of lista) {
          await subirUna(x, s);
          // si mientras subía se ha borrado o reabierto, no se toca
          const actual = (await db.todas()).find(y => y.id === x.id);
          if (actual && actual.estado !== 'abierto' && actual.cerrada === x.cerrada) await db.guardar({ ...actual, subida: true });
        }
      }
    } catch (e) {
      return e.status ? e.message : 'Sin conexión';
    }
  })().finally(() => (enCurso = null)));
}

// ---------- partes de producción ----------

async function sesionDelMovil() {
  let s = await sesionViva();
  if (s) return s;
  const nombre = await db.leer('usuario');
  if (!nombre) throw Object.assign(new Error('Sin usuario'), { sinUsuario: true });
  return conectar(nombre);
}

// cada parte lo sube solo la cuenta que lo subió la primera vez: la nube no deja tocar los de otra
export const parteSinSubir = p => !p.subidaRev || p.subidaRev !== p.rev;

export async function subirPartes(partes) {
  if (!activa() || !partes.some(parteSinSubir)) return;
  const s = await sesionDelMovil();
  for (const p of partes.filter(x => parteSinSubir(x) && (!x.cuenta || x.cuenta === s.email))) {
    const rev = (p.rev ||= Date.now());
    const { rev: _r, subidaRev: _s, cuenta: _c, ...datos } = p;
    await pedir('/rest/v1/partes', {
      token: s.token, cabeceras: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      cuerpo: JSON.stringify({ id: p.id, operario: p.operario, fecha: p.fecha, pedido: p.pedido, estado: p.borrado ? 'borrado' : p.estado, datos, actualizado: new Date().toISOString() })
    });
    p.cuenta = s.email;
    p.subidaRev = rev;
  }
}

export async function leerPartes() {
  const s = await sesionDelMovil();
  const r = await fetch(config.url + '/rest/v1/partes?select=datos&estado=neq.borrado&order=actualizado.desc&limit=200', {
    headers: { apikey: config.clave, Authorization: 'Bearer ' + s.token }
  });
  if (!r.ok) throw Object.assign(new Error((await r.json().catch(() => ({}))).message || 'Error ' + r.status), { status: r.status });
  return (await r.json()).map(x => x.datos);
}