// Copia de las inspecciones en Supabase. El móvil manda: se guarda primero aquí y se sube cuando hay conexión.
import { SUPABASE_URL, SUPABASE_CLAVE, USUARIO } from './config.js';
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
  const s = { token: j.access_token, refresco: j.refresh_token, caduca: Date.now() + j.expires_in * 1000, uid: j.user.id, email: j.user.email };
  await db.poner('sesion', s);
  return s;
}

// nombre de persona -> correo interno de Supabase, sin acentos ni mayúsculas
export function correoDe(nombre) {
  const limpio = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '');
  if (nombre.includes('@')) return nombre.trim().toLowerCase();
  return limpio(nombre) === limpio(USUARIO.nombre) ? USUARIO.email : limpio(nombre) + '@example.com';
}

export const entrar = (nombre, password) => pedirSesion('password', { email: correoDe(nombre), password });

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

const COLUMNAS = ['id', 'creada', 'fecha', 'negocio', 'producto', 'referencia', 'lote', 'cajas', 'muestra', 'letra', 'nivel', 'controladas', 'problemas', 'acciones', 'dictamen'];

// solo se suben los controles cerrados
export const pendientes = async () => (await db.todas()).filter(x => !x.subida && x.estado !== 'abierto');

let enCurso = null;
// devuelve el texto del error, o '' si no queda nada por subir o no toca subir
export function sincronizar() {
  return (enCurso ||= (async () => {
    try {
      if (!activa()) return '';
      // se repite por si se guarda otra inspección mientras se sube
      for (let lista = await pendientes(); lista.length; lista = await pendientes()) {
        const s = await sesionViva();
        if (!s) return '';
        for (const x of lista) {
          await subirUna(x, s);
          // si mientras subía se ha borrado o reabierto, no se toca
          const actual = (await db.todas()).find(y => y.id === x.id);
          if (actual && actual.estado !== 'abierto' && actual.cerrada === x.cerrada) await db.guardar({ ...actual, subida: true });
        }
      }
      return '';
    } catch (e) {
      return e.status ? e.message : 'Sin conexión';
    }
  })().finally(() => (enCurso = null)));
}
