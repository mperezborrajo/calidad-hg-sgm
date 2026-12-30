// Informe en PDF sin librerías: se dibuja cada página en un canvas y se mete como imagen JPEG.
import { NEGOCIOS, TIPOS, tipoDe } from './datos.js';
import { resumen, operariosDe } from './reglas.js';
import { t } from './i18n.js';

const W = 1240, H = 1754, M = 70; // A4 a 150 ppp
const imagen = src => new Promise((ok, ko) => {
  const i = new Image();
  i.onload = () => ok(i);
  i.onerror = ko;
  i.src = src;
});

export const fechaES = iso => iso.split('-').reverse().join('/');

async function paginas(x) {
  const [hg, sgm] = await Promise.all([imagen('logo_hg.png'), imagen('logo_sgm.png')]);
  const hojas = [];
  let c, g, y;

  function nueva() {
    c = document.createElement('canvas');
    c.width = W; c.height = H;
    g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
    g.drawImage(hg, M, 40, 130 * hg.width / hg.height, 130);
    const ancho = 220;
    g.drawImage(sgm, W - M - ancho, 105 - ancho * sgm.height / sgm.width / 2, ancho, ancho * sgm.height / sgm.width);
    g.fillStyle = '#111'; g.textAlign = 'center'; g.font = 'bold 38px sans-serif';
    g.fillText(t('Inspección de calidad'), W / 2, 105);
    g.font = '28px sans-serif';
    g.fillText(t(tipoDe(x) === 'envio' ? 'Control de envío' : 'Recepción de materia prima'), W / 2, 150);
    g.font = 'bold 38px sans-serif';
    g.textAlign = 'left';
    g.fillRect(M, 190, W - 2 * M, 3);
    y = 250;
    hojas.push(c);
  }
  const hueco = alto => { if (y + alto > H - M) nueva(); };

  function texto(t, { negrita = false, tam = 28, color = '#111' } = {}) {
    const fuente = () => { g.font = `${negrita ? 'bold ' : ''}${tam}px sans-serif`; g.fillStyle = color; };
    for (const parrafo of String(t).split('\n')) {
      fuente();
      const lineas = [];
      let l = '';
      for (const ch of parrafo) {
        if (l && g.measureText(l + ch).width > W - 2 * M) {
          const corte = l.lastIndexOf(' ');
          lineas.push(corte > 0 ? l.slice(0, corte) : l);
          l = corte > 0 ? l.slice(corte + 1) : '';
        }
        l += ch;
      }
      lineas.push(l);
      for (const linea of lineas) {
        hueco(tam * 1.5);
        fuente();
        g.fillText(linea, M, y);
        y += tam * 1.5;
      }
    }
  }

  nueva();
  texto(x.referencia || `${t(x.producto)} · ${t('sin referencia')}`, { negrita: true, tam: 40 });
  texto(`${t('Negocio: {x}', { x: NEGOCIOS[x.negocio] })}   ·   ${t('Producto: {x}', { x: t(x.producto) })}`);
  const r = resumen(x);
  const conOperario = tipoDe(x) === 'envio';
  if (x.proveedor) texto(`${t('Proveedor')}: ${x.proveedor}`);
  texto(`${t('Fecha: {x}', { x: fechaES(x.fecha) })}   ·   ${t(conOperario ? 'Lote' : 'Lote del proveedor')}: ${x.lote || '—'}`);
  texto(`${t('Cajas del día: {cajas}', { cajas: x.cajas })}   ·   ${t('Muestra MIL-STD-105E: {muestra} (nivel {nivel}, letra {letra})', x)}`);
  texto(`${t('Cajas controladas: {n}', { n: r.hechas })}   ·   ${t('Con incidencia: {n}', { n: r.conIncidencia })}${conOperario ? `   ·   ${t('Sin número: {n}', { n: r.sinNumero })}` : ''}`);
  y += 20;
  texto(t('Problemas detectados'), { negrita: true, tam: 32 });
  const fallos = Object.entries(r.problemas);
  if (!fallos.length) texto(t('Ninguno'));
  for (const [p, n] of fallos) texto(`•  ${t(p)}: ${n} ${t(n === 1 ? 'caja' : 'cajas')}`);
  y += 20;
  const operarios = Object.entries(r.operarios).sort((a, b) => (+a[0] || 99) - (+b[0] || 99));
  if (operarios.length) {
    if (conOperario) texto(t('Por operario'), { negrita: true, tam: 32 });
    if (conOperario) for (const [o, v] of operarios)
      texto(`•  ${o === '?' ? t('No identificado') : t('Operario {n}', { n: o })}: ${t('{n} controladas, {i} con incidencia', { n: v.cajas, i: v.incidencias })}${v.sinNumero ? t(', {n} sin número', { n: v.sinNumero }) : ''}`);
    y += 20;
    texto(t('Detalle por caja'), { negrita: true, tam: 32 });
    for (const [n, caja] of Object.entries(x.revisadas))
      texto(`${t('Caja {n}', { n })}  ·  ${caja.hora}${conOperario ? `  ·  ${operariosDe(caja).length ? 'op ' + operariosDe(caja).join(', ') : t('operario ?')}${caja.sinNumero ? t(' (venía sin número)') : ''}` : ''}  ·  ${caja.problemas.map(p => t(p)).join(', ') || t('sin problemas')}`, { tam: 24 });
    y += 20;
  }
  if (x.inspector) texto(`Inspector: ${x.inspector}`);
  texto(t('Acciones tomadas'), { negrita: true, tam: 32 });
  texto(x.acciones || '—');
  y += 20;
  texto(t('Dictamen: {x}', { x: t(x.dictamen).toUpperCase() }), { negrita: true, tam: 38, color: { 'Aceptado': '#2e7d32', 'Con reservas': '#b26a00', 'Rechazado': '#c62828' }[x.dictamen] });

  if (x.fotos.length) {
    y += 20;
    const lado = (W - 2 * M - 30) / 2;
    hueco(lado + 60);
    texto(t('Fotos'), { negrita: true, tam: 32 });
    for (let i = 0; i < x.fotos.length; i += 2) {
      hueco(lado);
      for (let j = 0; j < 2 && x.fotos[i + j]; j++) {
        const f = await imagen(x.fotos[i + j]);
        const e = Math.min(lado / f.width, lado / f.height);
        g.drawImage(f, M + j * (lado + 30), y, f.width * e, f.height * e);
      }
      y += lado + 30;
    }
  }
  return hojas;
}

export async function informePDF(x) {
  return pdfDeLienzos(await paginas(x));
}

// cada lienzo es una página; ancho y alto de la página en puntos (A4 vertical por defecto)
export function pdfDeLienzos(hojas, anchoPt = 595, altoPt = 842) {
  const trozos = [], posiciones = [];
  let largo = 0;
  const enc = new TextEncoder();
  const meter = d => { const b = typeof d === 'string' ? enc.encode(d) : d; trozos.push(b); largo += b.length; };
  const objeto = (n, cuerpo, flujo) => {
    posiciones[n] = largo;
    meter(`${n} 0 obj\n${cuerpo}\n`);
    if (flujo) { meter('stream\n'); meter(flujo); meter('\nendstream\n'); }
    meter('endobj\n');
  };
  meter('%PDF-1.4\n');
  objeto(1, '<< /Type /Catalog /Pages 2 0 R >>');
  objeto(2, `<< /Type /Pages /Count ${hojas.length} /Kids [${hojas.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] >>`);
  hojas.forEach((c, i) => {
    const n = 3 + i * 3;
    const jpg = Uint8Array.from(atob(c.toDataURL('image/jpeg', 0.85).split(',')[1]), ch => ch.charCodeAt(0));
    const dibujo = `q ${anchoPt} 0 0 ${altoPt} 0 0 cm /I Do Q`;
    objeto(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${anchoPt} ${altoPt}] /Contents ${n + 1} 0 R /Resources << /XObject << /I ${n + 2} 0 R >> >> >>`);
    objeto(n + 1, `<< /Length ${dibujo.length} >>`, dibujo);
    objeto(n + 2, `<< /Type /XObject /Subtype /Image /Width ${c.width} /Height ${c.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>`, jpg);
  });
  const xref = largo, total = 3 + hojas.length * 3;
  meter(`xref\n0 ${total}\n0000000000 65535 f \n`);
  for (let n = 1; n < total; n++) meter(String(posiciones[n]).padStart(10, '0') + ' 00000 n \n');
  meter(`trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(trozos, { type: 'application/pdf' });
}
