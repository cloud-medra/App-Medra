// Versión visible de la app (pie del sidebar, ventana "Novedades" y contexto
// técnico de los tickets de soporte).
//
// Cada deploy de hosting agrega una entrada AL INICIO de HISTORIAL_VERSIONES,
// subiendo en 1 el último número (1.0.1 → 1.0.2) y anotando en `cambios` lo
// que verá el usuario, en lenguaje simple. VERSION_APP sale de la primera
// entrada: no se escribe a mano en otro lado. versionApp.test.js exige el
// formato y que cada versión sea la anterior + 1.
//   { version: 'X.Y.Z', fecha: 'AAAA-MM-DD', cambios: ['…'] }

export const HISTORIAL_VERSIONES = [
  {
    version: '1.0.15',
    fecha: '2026-12-28',
    cambios: [
      'Decoración de Año Nuevo: las esferas y estrellas de la pantalla de inicio de sesión ahora son más grandes y se distinguen mejor.',
    ],
  },
  {
    version: '1.0.14',
    fecha: '2026-12-28',
    cambios: [
      'Decoración de Año Nuevo: las luces de arriba se cambiaron por una cinta dorada con destellos y, en la pantalla de inicio de sesión, estrellas y esferas colgantes.',
    ],
  },
  {
    version: '1.0.13',
    fecha: '2026-12-28',
    cambios: [
      '¡Feliz Año Nuevo! La decoración navideña se reemplazó por una de Año Nuevo, visible hasta el 6 de enero: luces doradas en el encabezado, un saludo en el menú lateral, y confeti y fuegos artificiales en la pantalla de inicio de sesión.',
    ],
  },
  {
    version: '1.0.12',
    fecha: '2026-12-24',
    cambios: [
      'Implantes y Hemodinamia → Respaldo de documentos: al subir documentos, los PDF elegidos con “Agregar PDF” ahora aparecen en el formulario y se pueden guardar (antes no pasaba nada).',
    ],
  },
  {
    version: '1.0.11',
    fecha: '2026-12-21',
    cambios: [
      'Consignación → Registros y Cargas: el filtro de mes ahora muestra todos los meses que tienen registros (antes podía aparecer solo el mes actual) y, al elegir uno, se carga completo.',
    ],
  },
  {
    version: '1.0.10',
    fecha: '2026-12-18',
    cambios: [
      'Bodega → Stock por área (nuevo): registra lo que dejas en un área (por ejemplo, agujas de cada medida) con su stock objetivo, inventarios y reposiciones desde la Bodega General, con historial por fecha.',
      'Stock por área → Revisar cobros: desde la última vez que el área quedó completa, compara lo consumido con lo cobrado en las gestiones de Implantes y marca las cirugías que no informaron esos productos. Se puede exportar a Excel.',
      'App para el celular (nuevo): entra a medra en el navegador del teléfono con /movil e instálala como app (“Medra Bodega”). Escanea con la cámara para hacer ingresos, egresos, inventarios y reposiciones de áreas y cajas.',
    ],
  },
  {
    version: '1.0.9',
    fecha: '2026-12-18',
    cambios: [
      '¡Felices fiestas! Hasta el 6 de enero la app luce decoración navideña: luces en el encabezado, un saludo en el menú lateral y nieve en la pantalla de inicio de sesión.',
    ],
  },
  {
    version: '1.0.8',
    fecha: '2026-12-11',
    cambios: [
      'Implantes → Gestiones: el campo Observación ahora se llama CX y se elige de un listado; si la cirugía no existe, puedes ingresarla ahí mismo. Se agregó un nuevo campo Observación, opcional.',
      'Maestros → Cirugías (CX): nuevo listado de cirugías.',
      'Códigos: la CX de cada gestión de Implantes se agrega sola al campo CX de las referencias cargadas.',
      'Implantes → Cargas: si una referencia no tiene clase, se avisa al ingresarla y puedes elegirla con el ícono de etiqueta en Acciones; también queda guardada en Códigos.',
      'Implantes → Cargas: al buscar una referencia solo aparecen las de la empresa del registro.',
    ],
  },
  {
    version: '1.0.7',
    fecha: '2026-12-11',
    cambios: [
      'Hemodinamia → Gestiones: al ingresar el ID de una admisión pendiente (P), la pestaña Documentos muestra "Guardar y continuar", que guarda y deja subir los documentos sin salir del detalle.',
    ],
  },
  {
    version: '1.0.6',
    fecha: '2026-12-11',
    cambios: [
      'Implantes → Gestiones: al ingresar el ID de una admisión pendiente (P), la pestaña Documentos muestra "Guardar y continuar", que guarda y deja subir los documentos sin salir del detalle.',
    ],
  },
  {
    version: '1.0.5',
    fecha: '2026-12-07',
    cambios: [
      'Bodega → Cajas → Corregir: lo que devuelves a la Bodega General se cuenta como que ya estaba en la caja (el contado real sube solo), así no queda como faltante. Puedes cambiar el contado a mano si hace falta.',
    ],
  },
  {
    version: '1.0.4',
    fecha: '2026-12-07',
    cambios: [
      'Bodega → Cajas: nuevo botón "Corregir" en el detalle de la caja. Permite cambiar lo contado en el último inventario y, en las reposiciones hechas después, indicar por lote cuánto se repuso de verdad: el resto vuelve a la Bodega General, al mismo lote.',
    ],
  },
  {
    version: '1.0.3',
    fecha: '2026-12-01',
    cambios: [
      'Implantes y Hemodinamia → Cargas: el lote (también el del contenido de un PAD y los lotes adicionales) se escribe y se guarda siempre en mayúscula.',
    ],
  },
  {
    version: '1.0.2',
    fecha: '2026-11-30',
    cambios: [
      'Hemodinamia → Gestión: el formulario de registro trae elegida la empresa ITMED (se puede cambiar).',
      'Implantes y Hemodinamia → Información: Convenio, Previsión y Médico Tratante muestran sugerencias de Maestros al escribir.',
    ],
  },
  {
    version: '1.0.1',
    fecha: '2026-11-26',
    cambios: [
      'Laboratorio → Documentos listos: al finalizar el acta, el documento deja de aparecer en la tabla.',
      'Número de versión en el menú lateral, con un ícono de información que muestra los cambios de la última versión.',
    ],
  },
  {
    version: '1.0.0',
    fecha: '2026-06-01',
    cambios: ['Versión inicial.'],
  },
];

export const VERSION_APP = HISTORIAL_VERSIONES[0].version;
export const ULTIMA_VERSION = HISTORIAL_VERSIONES[0];
