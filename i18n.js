// Idioma de la app: español (por defecto) o portugués.
// Lo que se guarda (problemas, dictamen, producto…) queda siempre en español: solo se traduce al mostrarlo.
export let idioma = 'es';
export const ponerIdioma = x => { idioma = x === 'pt' ? 'pt' : 'es'; };

const PT = {
  'Inspección de calidad': 'Inspeção de qualidade',
  'Nuevo': 'Novo', 'En curso': 'Em curso', 'En curso ({n})': 'Em curso ({n})', 'Historial': 'Histórico',
  'Control de la caja': 'Controlo da caixa',

  '¿Qué vas a controlar?': 'O que vai controlar?',
  'Envío': 'Expedição', 'Recepción MP': 'Receção MP',
  'Control de envío': 'Controlo de expedição', 'Recepción de materia prima': 'Receção de matéria-prima',
  '1. Referencia': '1. Referência', 'Producto': 'Produto', 'Referencia': 'Referência', 'Elige…': 'Escolha…',
  '+ Añadir una referencia que no está': '+ Adicionar uma referência em falta',
  'Producto (p. ej. Pera):': 'Produto (p. ex. Pera):',
  'Nombre de la referencia de {producto}:': 'Nome da referência de {producto}:',
  'Fecha': 'Data', 'Lote': 'Lote', 'lote {lote}': 'lote {lote}', 'Lote del proveedor': 'Lote do fornecedor',
  'Elige envío o recepción': 'Escolha expedição ou receção', 'Número: 1109 → G1109/26': 'Número: 1109 → G1109/26',
  '2. Muestreo': '2. Amostragem', 'Cajas de hoy': 'Caixas de hoje',
  'Escribe las cajas de hoy para saber cuántas controlar.': 'Escreva as caixas de hoje para saber quantas controlar.',
  'Controla': 'Controle', 'caja': 'caixa', 'cajas': 'caixas',
  'nivel {nivel} · letra {letra}': 'nível {nivel} · letra {letra}',
  'Nivel de inspección': 'Nível de inspeção', 'Nivel': 'Nível',
  'I (reducido)': 'I (reduzido)', 'II (general)': 'II (geral)', 'III (estricto)': 'III (apertado)',
  'Empezar control': 'Iniciar controlo',
  'Falta elegir envío o recepción.': 'Falta escolher expedição ou receção.',
  'Falta la referencia.': 'Falta a referência.',
  'Faltan las cajas de hoy.': 'Faltam as caixas de hoje.',
  'Ese control ya estaba abierto.': 'Esse controlo já estava aberto.',

  'Caja {n}': 'Caixa {n}',
  '✔ La caja venía SIN número': '✔ A caixa vinha SEM número', 'La caja venía SIN número': 'A caixa vinha SEM número',
  '¿Quién pudo olvidarse de ponerlo?': 'Quem se pode ter esquecido de o pôr?', 'Número de operario': 'Número do operador',
  'Puedes marcar varios. Si no lo sabes, déjalos sin marcar.': 'Pode marcar vários. Se não souber, deixe sem marcar.',
  'Problemas (puedes marcar varios)': 'Problemas (pode marcar vários)',
  'Marca el número de operario, o que la caja venía sin número.': 'Marque o número do operador, ou que a caixa vinha sem número.',
  'Guardar sin problemas': 'Guardar sem problemas', 'Guardar con 1 problema': 'Guardar com 1 problema', 'Guardar con {n} problemas': 'Guardar com {n} problemas',
  'Cancelar': 'Cancelar', '¿Volver a dejar la caja {n} como pendiente?': 'Voltar a deixar a caixa {n} como pendente?', 'Dejar pendiente': 'Deixar pendente',
  'Caja {n}: pendiente': 'Caixa {n}: pendente', 'Caja {n}: con incidencia': 'Caixa {n}: com incidência', 'Caja {n}: sin problemas': 'Caixa {n}: sem problemas',

  'No se pudo leer la foto.': 'Não foi possível ler a foto.',
  'Cajas: {hechas} de {total} controladas': 'Caixas: {hechas} de {total} controladas',
  'Rojo: pendiente · Verde: bien · Naranja: con incidencia ({n})': 'Vermelho: pendente · Verde: bem · Laranja: com incidência ({n})',
  '+ Controlar una caja más': '+ Controlar mais uma caixa',
  'Fotos del control': 'Fotos do controlo', '📷 Hacer foto': '📷 Tirar foto', '🖼️ Galería': '🖼️ Galeria',
  'Foto {n}': 'Foto {n}', 'Quitar foto {n}': 'Remover foto {n}', '¿Quitar esta foto?': 'Remover esta foto?',
  'Acciones tomadas': 'Ações tomadas', 'Qué se ha hecho…': 'O que foi feito…',
  'Dictamen': 'Parecer', 'Cerrar control': 'Fechar controlo', 'Borrar control': 'Apagar controlo',
  '¿Borrar este control con sus cajas y fotos? No se puede recuperar.': 'Apagar este controlo com as caixas e fotos? Não se pode recuperar.',
  'Todavía no hay ninguna caja controlada.': 'Ainda não há nenhuma caixa controlada.',
  'Falta el dictamen.': 'Falta o parecer.',
  'Quedan {n} cajas sin controlar. ¿Cerrar el control de todas formas?': 'Faltam controlar {n} caixas. Fechar o controlo mesmo assim?',
  'Control cerrado y guardado.': 'Controlo fechado e guardado.',
  'No hay controles abiertos.': 'Não há controlos abertos.',
  '{hechas} de {total} cajas · {n} con incidencia': '{hechas} de {total} caixas · {n} com incidência',
  'No se pudo guardar: revisa el espacio libre del móvil.': 'Não foi possível guardar: verifique o espaço livre no telemóvel.',

  'Copia en la nube': 'Cópia na nuvem', 'Todo subido a la nube.': 'Tudo enviado para a nuvem.', '{n} sin subir': '{n} por enviar',
  'Sin conexión': 'Sem ligação', 'Sin conexión.': 'Sem ligação.', 'No se pudo entrar: ': 'Não foi possível entrar: ',
  'Subir ahora': 'Enviar agora', 'Cerrar sesión': 'Terminar sessão', 'Usuario': 'Utilizador', 'Contraseña': 'Palavra-passe', 'Entrar y subir': 'Entrar e enviar',
  'Sin seleccionar': 'Por selecionar', 'Referencia (opcional)': 'Referência (opcional)', 'Sin referencia (granel)': 'Sem referência (a granel)',
  'sin referencia': 'sem referência', 'Falta el producto.': 'Falta o produto.',
  '✔ Subido a la nube': '✔ Enviado para a nuvem', '⏳ Pendiente de subir': '⏳ Por enviar',
  '✔ Todo subido a la nube.': '✔ Tudo enviado para a nuvem.', '⏳ 1 control pendiente de subir': '⏳ 1 controlo por enviar',
  '⏳ {n} controles pendientes de subir': '⏳ {n} controlos por enviar', 'Se suben cuando entre: {quien}': 'São enviados quando entrar: {quien}',
  '¿Quién eres?': 'Quem é você?', 'Cambiar de usuario': 'Mudar de utilizador', '+ Nuevo usuario': '+ Novo utilizador',
  'Nombre': 'Nome', 'Crear usuario': 'Criar utilizador', 'Entrar': 'Entrar', 'Seguir sin subir a la nube': 'Continuar sem enviar para a nuvem',
  'Escribe tu nombre.': 'Escreva o seu nome.', 'ese usuario ya existe': 'esse utilizador já existe',
  'Sin conexión: se subirá cuando entres con internet.': 'Sem ligação: será enviado quando entrar com internet.',
  'Usuario creado, pero Supabase pide confirmar el correo. Hay que desactivar esa opción.': 'Utilizador criado, mas o Supabase pede a confirmação do e-mail. É preciso desativar essa opção.',
  'Inspector': 'Inspetor',
  'usuario o contraseña incorrectos': 'utilizador ou palavra-passe incorretos',

  'Inspección {referencia}': 'Inspeção {referencia}',
  'Preparando PDF…': 'A preparar PDF…', 'Compartir PDF': 'Partilhar PDF', 'No se pudo crear el PDF': 'Não foi possível criar o PDF',
  'Cajas del día: {cajas} · controladas {hechas} de {muestra} · con incidencia {n}': 'Caixas do dia: {cajas} · controladas {hechas} de {muestra} · com incidência {n}',
  'Problemas: ': 'Problemas: ', 'ninguno': 'nenhum', 'Acciones: ': 'Ações: ',
  'Reabrir control': 'Reabrir controlo', 'Borrar inspección': 'Apagar inspeção',
  '¿Borrar del móvil? La copia de la nube se conserva.': 'Apagar do telemóvel? A cópia na nuvem mantém-se.',
  '¿Borrar esta inspección? No se puede recuperar.': 'Apagar esta inspeção? Não se pode recuperar.',
  'Todavía no hay controles cerrados.': 'Ainda não há controlos fechados.',
  'Exportar todo a Excel (CSV)': 'Exportar tudo para Excel (CSV)',

  // Excel y PDF
  'Tipo': 'Tipo', 'Negocio': 'Negócio', 'Cajas día': 'Caixas do dia', 'Muestra': 'Amostra', 'Caja': 'Caixa', 'Hora': 'Hora',
  'Operario': 'Operador', 'Venía sin número': 'Vinha sem número', 'Acciones': 'Ações', 'Sí': 'Sim',
  'Negocio: {x}': 'Negócio: {x}', 'Producto: {x}': 'Produto: {x}', 'Fecha: {x}': 'Data: {x}',
  'Cajas del día: {cajas}': 'Caixas do dia: {cajas}',
  'Muestra MIL-STD-105E: {muestra} (nivel {nivel}, letra {letra})': 'Amostra MIL-STD-105E: {muestra} (nível {nivel}, letra {letra})',
  'Cajas controladas: {n}': 'Caixas controladas: {n}', 'Con incidencia: {n}': 'Com incidência: {n}', 'Sin número: {n}': 'Sem número: {n}',
  'Problemas detectados': 'Problemas detetados', 'Ninguno': 'Nenhum', 'Por operario': 'Por operador', 'No identificado': 'Não identificado',
  'Operario {n}': 'Operador {n}', '{n} controladas, {i} con incidencia': '{n} controladas, {i} com incidência', ', {n} sin número': ', {n} sem número',
  'Detalle por caja': 'Detalhe por caixa', 'operario ?': 'operador ?', ' (venía sin número)': ' (vinha sem número)', 'sin problemas': 'sem problemas',
  'Dictamen: {x}': 'Parecer: {x}', 'Fotos': 'Fotos',

  // problemas, acciones y dictamen
  'Podrido': 'Podre', 'Calibre': 'Calibre', 'Peso': 'Peso', 'Golpeado': 'Pisado', 'Deshidratado': 'Desidratado',
  'Mal etiquetado': 'Mal etiquetado', 'Defectos epidérmicos': 'Defeitos de epiderme', 'Quemado': 'Queimado',
  'Reclasificado': 'Reclassificado', 'Reetiquetado': 'Reetiquetado', 'Reenvasado': 'Reembalado', 'Cajas retiradas': 'Caixas retiradas',
  'Aviso al operario': 'Aviso ao operador', 'Lote retenido': 'Lote retido',
  'Aceptado': 'Aceite', 'Con reservas': 'Com reservas', 'Rechazado': 'Rejeitado',

  // productos (las referencias se dejan tal como vienen en los pedidos)
  'Pimiento': 'Pimento', 'Calabacín': 'Curgete', 'Berenjena': 'Beringela', 'Manzana': 'Maçã', 'Limón': 'Limão', 'Mandarina': 'Tangerina',
  'Albaricoque': 'Alperce', 'Melocotón': 'Pêssego', 'Paraguayo': 'Pêssego paraguaio', 'Boniato': 'Batata-doce', 'Melón': 'Melão',
  'Naranja': 'Laranja', 'Repollo': 'Repolho', 'Brócoli': 'Brócolos', 'Lechuga': 'Alface', 'Cebolleta': 'Cebolinha',
  'Puerro': 'Alho-francês', 'Calabaza': 'Abóbora'
};

// t('Caja {n}', { n: 3 }) · un texto sin traducción sale tal cual
export function t(texto, datos = {}) {
  const base = idioma === 'pt' ? PT[texto] ?? texto : texto;
  return base.replace(/\{(\w+)\}/g, (m, k) => datos[k] ?? m);
}
