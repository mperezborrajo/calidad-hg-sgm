// Muestreo MIL-STD-105E (equivalente a ISO 2859-1), muestreo simple, inspección normal.
// Cada fila: [tamaño máximo del lote, letra nivel I, letra nivel II, letra nivel III]
const LETRAS = [
  [8, 'A', 'A', 'B'], [15, 'A', 'B', 'C'], [25, 'B', 'C', 'D'], [50, 'C', 'D', 'E'], [90, 'C', 'E', 'F'],
  [150, 'D', 'F', 'G'], [280, 'E', 'G', 'H'], [500, 'F', 'H', 'J'], [1200, 'G', 'J', 'K'], [3200, 'H', 'K', 'L'],
  [10000, 'J', 'L', 'M'], [35000, 'K', 'M', 'N'], [150000, 'L', 'N', 'P'], [500000, 'M', 'P', 'Q'], [Infinity, 'N', 'Q', 'R']
];
const TAMANO = { A: 2, B: 3, C: 5, D: 8, E: 13, F: 20, G: 32, H: 50, J: 80, K: 125, L: 200, M: 315, N: 500, P: 800, Q: 1250, R: 2000 };

export function muestra(cajas, nivel = 'II') {
  const n = Math.floor(Number(cajas));
  if (!(n >= 1)) return null;
  const fila = LETRAS.find(f => n <= f[0]);
  const letra = fila[{ I: 1, II: 2, III: 3 }[nivel]];
  return { letra, cajas: Math.min(TAMANO[letra], n) };
}

// casillas a mostrar: la muestra más las extra, sin esconder nunca una caja ya controlada
export const numCasillas = x => Math.max(x.muestra + (x.extra || 0), ...Object.keys(x.revisadas || {}).map(Number));

// operarios de una caja: uno solo si venia numerada; varios posibles si venia sin numero
export const operariosDe = caja => caja.operarios ?? (caja.operario ? [caja.operario] : []);

export function resumen(x) {
  // inspecciones guardadas con la primera versión: no tenían detalle por caja
  if (!x.revisadas) return { hechas: x.controladas, conIncidencia: 0, sinNumero: 0, problemas: x.problemas || {}, operarios: {} };
  const r = { hechas: 0, conIncidencia: 0, sinNumero: 0, problemas: {}, operarios: {} };
  for (const caja of Object.values(x.revisadas)) {
    const incidencia = caja.problemas.length > 0 || caja.sinNumero;
    r.hechas++;
    if (incidencia) r.conIncidencia++;
    if (caja.sinNumero) r.sinNumero++;
    for (const p of caja.problemas) r.problemas[p] = (r.problemas[p] || 0) + 1;
    const ops = operariosDe(caja);
    for (const n of ops.length ? ops : ['?']) {
      const o = (r.operarios[n] ||= { cajas: 0, incidencias: 0, sinNumero: 0 });
      o.cajas++;
      if (incidencia) o.incidencias++;
      if (caja.sinNumero) o.sinNumero++;
    }
  }
  return r;
}

// semana ISO (la del calendario laboral europeo)
export function semana(iso) {
  const d = new Date(iso + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const inicio = Date.UTC(d.getUTCFullYear(), 0, 1);
  return Math.ceil(((d - inicio) / 86400000 + 1) / 7);
}

// SGM P: el número cambia en cada carga; con «1109» o «g1109» escrito queda G1109/26 (año de la fecha)
export function completarLote(negocio, texto, iso) {
  const n = negocio === 'SGMP' && /^\s*g?\s*(\d+)\s*$/i.exec(texto);
  return n ? `G${n[1]}/${iso.slice(2, 4)}` : texto.trim();
}

// HG: AAMMDD · SGM E: DD + semana + 00 · SGM P: G + número de carga / año (se escribe el número)
export function loteDefecto(negocio, iso, tipo = 'envio') {
  if (tipo !== 'envio') return ''; // en recepción se escribe el del proveedor
  const [a, m, d] = iso.split('-');
  if (negocio === 'HG') return a.slice(2) + m + d;
  if (negocio === 'SGME') return d + String(semana(iso)).padStart(2, '0') + '00';
  return '';
}
