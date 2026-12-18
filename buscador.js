// Desplegable en el que se puede escribir para filtrar la lista.
// opciones: [[valor, texto], ...]. La primera con valor '' es la de "sin seleccionar".
const norm = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function buscable({ id, valor = '', opciones = [], clase = null, disabled = false, alCambiar }) {
  const textoDe = v => (opciones.find(o => o[0] === v) || ['', ''])[1];
  const caja = document.createElement('div');
  caja.className = 'cb';
  const entrada = document.createElement('input');
  entrada.type = 'text';
  entrada.autocomplete = 'off';
  entrada.setAttribute('autocapitalize', 'none');
  entrada.spellcheck = false;
  if (id) entrada.id = id;
  if (clase) entrada.className = clase;
  entrada.disabled = disabled;
  entrada.value = textoDe(valor);
  const lista = document.createElement('ul');
  lista.className = 'cb-lista';
  lista.hidden = true;
  caja.append(entrada, lista);

  const pintar = filtro => {
    const q = norm(filtro || '');
    const vistas = opciones.filter(([v, n]) => !q || (v !== '' && norm(n).includes(q)));
    lista.replaceChildren();
    if (!vistas.length) {
      const li = document.createElement('li');
      li.className = 'cb-nada';
      li.textContent = '—';
      lista.append(li);
      return;
    }
    for (const [v, n] of vistas) {
      const li = document.createElement('li');
      li.textContent = n;
      if (v === valor) li.className = 'cb-sel';
      li.addEventListener('pointerdown', e => {
        e.preventDefault();
        lista.hidden = true;
        entrada.value = n;
        entrada.blur();
        if (v !== valor) alCambiar(v);
      });
      lista.append(li);
    }
  };
  const abrir = () => { pintar(''); lista.hidden = false; entrada.select(); };
  entrada.addEventListener('focus', abrir);
  entrada.addEventListener('click', () => { if (lista.hidden) abrir(); });
  entrada.addEventListener('input', () => { pintar(entrada.value); lista.hidden = false; });
  entrada.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const primera = [...lista.children].find(li => !li.classList.contains('cb-nada') && li.textContent !== textoDe(''));
      const q = norm(entrada.value);
      const hit = opciones.find(([v, n]) => v !== '' && norm(n).includes(q));
      if (hit && q) { lista.hidden = true; entrada.value = hit[1]; entrada.blur(); if (hit[0] !== valor) alCambiar(hit[0]); }
      else if (primera) primera.dispatchEvent(new Event('pointerdown'));
    } else if (e.key === 'Escape') entrada.blur();
  });
  entrada.addEventListener('blur', () => { lista.hidden = true; entrada.value = textoDe(valor); });
  return caja;
}
