// PDF apaisado con el formato de la hoja de elaboración RG-PR-07.01.
import { productosDe, codigoCC, loteDe, porLote, aumentoCajas, aumentoPalets, conPedido } from './elaboracion.js';
import { pdfDeLienzos, fechaES } from './pdf.js';

const W = 1754, H = 1240, M = 40; // A4 apaisado a 150 ppp
export const JEFE = [['podredumbre', 'Podredumbre'], ['frescura', 'Frescura'], ['calibre', 'Calibre'], ['rajado', 'Rajado'],
  ['golpes', 'Presencia de golpes'], ['secas', 'Presencia hojas secas'], ['otros', 'Otros'], ['conforme', 'Conforme jefe almacén']];

const COLS = [['PRODUCTO', 200], ['CÓDIGO CC', 125], ['INICIO', 68], ['FIN', 68], ['PED. CAJAS', 70], ['PED. PALET', 70],
  ['AUM. CAJAS', 70], ['AUM. PALET', 70], ['PALETS HECHOS', 72], ['LOTE, ORIGEN Y CAJAS ELABORADAS', 401], ['KG 2ª', 70],
  ['KG DESTRÍO', 80], ['ADELANTO', 90], ['SIN CUERPOS EXTRAÑOS', 110], ['CATEG. I', 110]];

export function hojaPDF(parte) {
  const ancho = COLS.reduce((a, c) => a + c[1], 0);
  const k = (W - 2 * M) / ancho;
  const hojas = [];
  let g, y;

  function caja(x, yy, w, h, texto, { tam = 17, negrita = false, izq = false, fondo } = {}) {
    if (fondo) { g.fillStyle = fondo; g.fillRect(x, yy, w, h); }
    g.strokeStyle = '#333'; g.strokeRect(x, yy, w, h);
    if (texto === '' || texto == null) return;
    g.fillStyle = '#111';
    g.textAlign = izq ? 'left' : 'center';
    g.textBaseline = 'middle';
    let lineas, t = tam;
    // parte en líneas y reduce la letra hasta que quepa en la casilla
    for (;; t--) {
      g.font = `${negrita ? 'bold ' : ''}${t}px sans-serif`;
      lineas = [];
      for (const parrafo of String(texto).split('\n')) {
        let l = '';
        for (const palabra of parrafo.split(' ')) {
          const junto = l ? l + ' ' + palabra : palabra;
          if (l && g.measureText(junto).width > w - 8) { lineas.push(l); l = palabra; } else l = junto;
        }
        lineas.push(l);
      }
      if (t <= 9 || (lineas.length * t * 1.2 <= h - 4 && lineas.every(l => g.measureText(l).width <= w - 6))) break;
    }
    lineas.forEach((l, i) => g.fillText(l, izq ? x + 6 : x + w / 2, yy + h / 2 + (i - (lineas.length - 1) / 2) * t * 1.2, w - 6));
  }

  function nueva() {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
    g.lineWidth = 1.5;
    hojas.push(c);
    caja(M, M, W - 2 * M, 44, 'HOJA DE ELABORACIÓN', { tam: 26, negrita: true });
    caja(M, M + 54, 260, 34, 'FECHA', { negrita: true });
    caja(M + 260, M + 54, 320, 34, fechaES(parte.fecha));
    caja(M, M + 88, 260, 34, 'OPERARIO QUE APUNTA', { negrita: true });
    caja(M + 260, M + 88, 320, 34, parte.operario);
    caja(M, M + 122, 260, 34, 'LOTE / PEDIDO', { negrita: true });
    caja(M + 260, M + 122, 320, 34, `${loteDe(parte.fecha)} · pedido ${fechaES(parte.pedido)}`);
    caja(W - M - 700, M + 54, 700, 28, 'RG-PR-07.01  REV 05', { negrita: true });
    caja(W - M - 700, M + 82, 700, 74, 'ANOTACIONES ADMINISTRACIÓN ALMACÉN: ' + (parte.nota || ''), { izq: true });
    y = M + 170;
    let x = M;
    for (const [nombre, w] of COLS) { caja(x, y, w * k, 50, nombre, { tam: 14, negrita: true, fondo: '#eee' }); x += w * k; }
    y += 50;
  }

  nueva();
  for (const p of productosDe(parte)) {
    const l = parte.lineas[p.id];
    const lleno = conPedido(l);
    const lotes = lleno ? porLote(l).map(e =>
      `${e.lote} ${e.origen}: ${e.usadas == null ? e.cajas + ' cajas cargadas' : `${e.usadas} cajas (de ${e.cajas}, quedan ${e.queda})`}`).join('\n') : '';
    const alto = Math.max(62, lotes ? lotes.split('\n').length * 22 + 12 : 0);
    if (y + alto > H - M - 110) nueva();
    const v = !lleno ? [p.nombre] : [p.nombre, codigoCC(parte.pedido, p.cod), l.inicio, l.fin, l.pedC, l.pedP,
      aumentoCajas(l) || '', aumentoPalets(l) || '', l.hechos.length || '', lotes, l.segunda, l.destrio, l.adelanto, l.cuerpos ? '✔' : '', l.cat1 ? '✔' : ''];
    let x = M;
    COLS.forEach(([, w], i) => { caja(x, y, w * k, alto, v[i] ?? '', { izq: i === 0 || i === 9, negrita: i === 0, tam: i === 13 || i === 14 ? 24 : 17 }); x += w * k; });
    y += alto;
  }

  const jefe = parte.jefe || {};
  const y0 = H - M - 100, primero = 220, w = (W - 2 * M - primero) / JEFE.length;
  caja(M, y0, primero, 100, 'A RELLENAR POR JEFE DE ALMACÉN', { negrita: true, fondo: '#eee' });
  JEFE.forEach(([campo, nombre], i) => {
    caja(M + primero + i * w, y0, w, 40, nombre.toUpperCase(), { tam: 14, fondo: '#eee' });
    caja(M + primero + i * w, y0 + 40, w, 60, jefe[campo] || '');
  });
  return pdfDeLienzos(hojas, 842, 595);
}
