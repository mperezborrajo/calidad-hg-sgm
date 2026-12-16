// Negocios, productos y referencias.
// Origen: Horticolas/app/public/negocios.js (Forecast HG y SGM) y los artículos de la app de stocks.
// Para añadir o quitar referencias, editar estas listas y subir VERSION en sw.js.
export const NEGOCIOS = { HG: 'HG', SGME: 'SGM E', SGMP: 'SGM P' };

export const CATALOGO = {
  HG: {
    'Tomate': ['TOMATE AHORRO', 'TOMATE BARQUETA', 'TOMATE G', 'TOMATE G CASH', 'TOMATE GG', 'TOMATE GG CASH', 'TOMATE PERA', 'TOMATE RAMA', 'TOMATE RAMA 500GR', 'TOMATE ROSA'],
    'Pimiento': ['PIMIENTO BICOLOR 1KG', 'PIMIENTO ROJO', 'PIMIENTO ROJO CASH', 'PIMIENTO ROJO MALLA 1KG', 'PIMIENTO TRICOLOR', 'PIMIENTO VERDE', 'PIMIENTO VERDE CASH'],
    'Pepino': ['PEPINO'],
    'Calabacín': ['CALABACIN'],
    'Berenjena': ['BERENJENA'],
    'Manzana': ['GOLDEN 1 MANTO', 'GOLDEN 2KG', 'GOLDEN 80+', 'GOLDEN CASH', 'REINETA 1 MANTO', 'REINETA BOLSA 1KG', 'ROYAL GALA 1 MANTO', 'ROYAL GALA BOLSA']
  },
  SGME: {
    'Limón': ['LIMON GRANEL', 'LIMON MALLA'],
    'Mandarina': ['MANDARINA ENCAJADA', 'MANDARINA HOJA'],
    'Albaricoque': ['ALBARICOQUE'],
    'Melocotón': ['MELOCOTON ROJO 1 MANTO'],
    'Nectarina': ['NECTARINA AMARILLA 1 MANTO', 'NECTARINA BLANCA 1 MANTO'],
    'Paraguayo': ['PARAGUAYO'],
    'Manzana': ['AKANE', 'FUJI 1 MANTO', 'GRANNY SMITH 1 MANTO', 'JONAGORED', 'PINK LADY'],
    'Pera': ['BLANQUILLA 1 MANTO', 'CONFERENCIA CASH', 'CONFERENCIA DOP', 'FORELLE', 'PERA BARLET', 'PERA CONF 1 MANTO', 'PERA CONF TARRINA', 'PERA ERCOLINI', 'PERA LIMONERA 1 MANTO', 'PERA LIMONERA TARRINA', 'PERA PASSACRASSANA'],
    'Boniato': ['BONIATO'],
    'Melón': ['MELON CANTALUP', 'MELON GALIA'],
    'Uva': ['UVA BLANCA', 'UVA RED GLOBE']
  },
  // Tarifa semanal SGM Portugal a Vegalsa (S51, 12-18/12/2026) y pedidos de entrega Vego.
  SGMP: {
    'Pera': ['PERA ROCHA 1 MANTO', 'PERA ROCHA TARRINA 1KG', 'PERA MORETTINI 1 MANTO'],
    'Naranja': ['NARANJA GRANEL', 'NARANJA POSTRE BOLSA 2KG', 'NARANJA ZUMO BOLSA 2KG', 'NARANJA ZUMO BOLSA 3KG', 'NARANJA ZUMO BOLSA 5KG', 'NARANJA COLOCADA CASH', 'NARANJA HOSTELERIA CASH'],
    'Repollo': ['REPOLLO CORAZON GRANEL', 'REPOLLO RIZO GRANEL'],
    'Brócoli': ['BROCOLI GRANEL'],
    'Lechuga': ['LECHUGA LISA FLOWPACK', 'LECHUGA RIZA FLOWPACK', 'LECHUGA LISA MORADA FLOWPACK'],
    'Cebolleta': ['CEBOLLETA MANOJO FLOWPACK'],
    'Puerro': ['PUERRO FLOWPACK', 'PUERRO EXTRA BANDEJA 500G'],
    'Calabaza': ['CALABAZA CACAHUETE GRANEL']
  }
};

// envío: lote nuestro y operario por caja · recepción de materia prima: lote del proveedor, sin operario
export const TIPOS = { envio: 'Envío', recepcion: 'Recepción MP' };
export const tipoDe = x => x.tipo || 'envio'; // los controles anteriores eran todos de envío

export const PROBLEMAS = ['Podrido', 'Calibre', 'Peso', 'Golpeado', 'Deshidratado', 'Mal etiquetado', 'Defectos epidérmicos', 'Quemado'];
export const ACCIONES = ['Reclasificado', 'Reetiquetado', 'Reenvasado', 'Cajas retiradas', 'Aviso al operario', 'Lote retenido'];
export const DICTAMENES = ['Aceptado', 'Con reservas', 'Rechazado'];
export const OPERARIOS = 30;
