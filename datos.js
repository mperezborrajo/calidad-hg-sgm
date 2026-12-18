// Negocios, familias y referencias: salen de la LISTA MAESTRA (Datos/catalogo.json), copiada aquí en catalogo-datos.js.
// Para añadir, quitar o renombrar una referencia NO se edita este archivo: se cambia la lista maestra y se ejecuta
// `node Datos/publicar.js` (ver Datos/LEEME.txt). Después, subir VERSION en sw.js.
import { MAESTRO } from './catalogo-datos.js';

export const NEGOCIOS = MAESTRO.negocios;

// { HG: { 'Tomate': ['TOMATE G', ...], ... }, SGME: {...}, SGMP: {...} }: solo referencias activas y no ocultas en esta app
export const CATALOGO = Object.fromEntries(Object.keys(MAESTRO.negocios).map(n => {
  const porFamilia = {};
  for (const r of MAESTRO.referencias)
    if (r.activo && r.negocios.includes(n) && !(r.ocultoEn || []).includes('calidad')) (porFamilia[r.familia] = porFamilia[r.familia] || []).push(r.ref);
  const ordenadas = MAESTRO.familias.filter(f => porFamilia[f]).map(f => [f, porFamilia[f].sort((a, b) => a.localeCompare(b, 'es'))]);
  return [n, Object.fromEntries(ordenadas)];
}));
// envío: lote nuestro y operario por caja · recepción de materia prima: lote del proveedor, sin operario
export const TIPOS = { envio: 'Envío', recepcion: 'Recepción MP' };
export const tipoDe = x => x.tipo || 'envio'; // los controles anteriores eran todos de envío

export const PROBLEMAS = ['Podrido', 'Calibre', 'Peso', 'Golpeado', 'Deshidratado', 'Mal etiquetado', 'Defectos epidérmicos', 'Quemado'];
export const ACCIONES = ['Reclasificado', 'Reetiquetado', 'Reenvasado', 'Cajas retiradas', 'Aviso al operario', 'Lote retenido'];
export const DICTAMENES = ['Aceptado', 'Con reservas', 'Rechazado'];
export const OPERARIOS = 30;
// proveedores de materia prima (los de la hoja de cotizaciones de SGM de la app de stock); los nuevos se dan de alta aquí
export const PROVEEDORES = ['A. Bernah', 'Agropaco', 'Agrovega', 'Arilfrut', 'Big Bang', 'Buendía', 'C. Burgo', 'Dasben', 'El Limonar', 'Espolegumes', 'Eurofruit', 'Fruiver', 'Fruilar',
  'Gustavo Ferrada', 'Hortiberia', 'Hortoverin', 'Hurtos', 'Juan Rubert', 'La Coma', 'Linato', 'Norfrut', 'Nufresco', 'PAC', 'Pipin', 'Planice', 'Roque', 'Sayca', 'Torero', 'Torres'];
