// Reglas de la hoja de elaboración (sin pantalla): productos, código CC, pedido, palets y consumo de lotes.

// filas de la hoja RG-PR-07.01. cod = días a temperatura ambiente + refrigerado (tabla de vidas útiles)
export const PRODUCTOS = [
  ['pim-rojo', 'Pimiento rojo', '0710'], ['pim-verde', 'Pimiento verde', '0710'], ['calabacin', 'Calabacín', '1111'],
  ['berenjena', 'Berenjena', '0709'], ['pepino', 'Pepino', '0608'], ['tom-rama', 'Tomate rama GR', '0710'],
  ['tom-pera', 'Tomate pera GR', '0710'], ['tom-manto', 'Tomate G manto', '0710'], ['tom-gcash', 'Tomate G cash', '0710'],
  ['tom-ggcash', 'Tomate GG cash', '0710']
].map(([id, nombre, cod]) => ({ id, nombre, cod }));

export const productosDe = parte => [...PRODUCTOS, ...(parte.otros || [])];

// CC-01E0710: día y primera letra del mes del pedido del cliente + días de la tabla
export function codigoCC(fechaPedido, cod) {
  const [, mes, dia] = fechaPedido.split('-');
  return `CC-${dia}${'EFMAMJJASOND'[+mes - 1]}${cod}`;
}
// lote de elaboración: AAMMDD
export const loteDe = fecha => fecha.slice(2).replaceAll('-', '');

export const lineaNueva = () => ({
  pedP: '', pedC: '', aumentos: [], hechos: [], lotes: [], queda: {}, inicio: '', fin: '',
  adelanto: '', destrio: '', segunda: '', cuerpos: false, cat1: false, cerrada: false
});

const n = v => Number(v) || 0;
const suma = (lista, campo) => lista.reduce((a, x) => a + n(x[campo]), 0);
export const aumentoPalets = l => suma(l.aumentos, 'p');
export const aumentoCajas = l => suma(l.aumentos, 'c');
export const objetivo = l => n(l.pedP) + aumentoPalets(l);
export const conPedido = l => Boolean(l && (n(l.pedP) || n(l.pedC) || l.aumentos.length || l.lotes.length || l.hechos.length));
export const enMarcha = l => Boolean(l.inicio && !l.fin && !l.cerrada);

export const cajasDe = e => n(e.palets) * n(e.cxp) + n(e.sueltas);

// las entregas del mismo lote y origen se juntan: lo que queda se pregunta una vez por lote
export function porLote(l) {
  const m = new Map();
  for (const e of l.lotes) {
    const clave = `${e.lote}|${e.origen}`.toLowerCase();
    const x = m.get(clave) || { clave, lote: e.lote, origen: e.origen, palets: 0, cajas: 0 };
    x.palets += n(e.palets);
    x.cajas += cajasDe(e);
    m.set(clave, x);
  }
  return [...m.values()].map(x => {
    const q = l.queda[x.clave];
    const sabido = q !== undefined && q !== '';
    return { ...x, queda: sabido ? n(q) : null, usadas: sabido ? x.cajas - n(q) : null };
  });
}

// cargar un lote es empezar ese producto: el que estuviera en marcha termina en ese momento
export function cargarLote(parte, id, entrada, hora) {
  for (const [otro, l] of Object.entries(parte.lineas)) if (otro !== id && enMarcha(l)) l.fin = hora;
  const l = parte.lineas[id];
  l.lotes.push({ ...entrada, hora });
  l.inicio ||= hora;
  l.fin = '';
  l.cerrada = false;
}

export function sumarPalet(l, hora) {
  l.hechos.push(hora);
  if (objetivo(l) && l.hechos.length >= objetivo(l)) l.fin = hora; // era el último del pedido
}

export function quitarPalet(l) {
  l.hechos.pop();
  if (l.hechos.length < objetivo(l)) l.fin = '';
}

export function sumarAumento(l, p, c, hora) {
  l.aumentos.push({ p: n(p), c: n(c), hora });
  l.fin = '';
  l.cerrada = false;
}
