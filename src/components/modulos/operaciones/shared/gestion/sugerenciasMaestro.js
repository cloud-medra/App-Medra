// Lógica pura de las sugerencias de los campos Convenio, Previsión y Médico
// Tratante (pestaña Información de Implantes y Hemodinamia) y de la empresa
// por defecto del formulario de Gestión. Los datos salen de los maestros
// (catalogosStore): convenios, previsiones, prestadores y empresas.

// Mayúsculas, sin tildes y con espacios simples: "José  Pérez" → "JOSE PEREZ".
export const normalizarTexto = (texto) => String(texto ?? '')
  .normalize('NFD')
  .replace(/[̀-ͯ]/g, '')
  .toUpperCase()
  .replace(/\s+/g, ' ')
  .trim();

const esActivo = (registro) => registro?.nombre && registro.estado !== 'INACTIVO';

// Sugerencias para lo escrito: registros activos cuyo nombre contiene todas
// las palabras buscadas, en cualquier orden ("jose perez" encuentra
// "PEREZ SOTO JOSE"). Primero los que empiezan con lo escrito; luego en orden
// alfabético. 'P' (pendiente) o vacío muestran todos. Sin nombres repetidos.
export const filtrarSugerencias = (registros, texto, limite = 50) => {
  const buscado = normalizarTexto(texto);
  const palabras = buscado === '' || buscado === 'P' ? [] : buscado.split(' ');
  const vistos = new Set();
  const coincidencias = [];

  for (const registro of registros || []) {
    if (!esActivo(registro)) continue;
    const nombre = normalizarTexto(registro.nombre);
    if (vistos.has(nombre)) continue;
    if (!palabras.every((p) => nombre.includes(p))) continue;
    vistos.add(nombre);
    coincidencias.push({ registro, nombre });
  }

  coincidencias.sort((a, b) => {
    if (palabras.length > 0) {
      const ia = a.nombre.startsWith(buscado) ? 0 : 1;
      const ib = b.nombre.startsWith(buscado) ? 0 : 1;
      if (ia !== ib) return ia - ib;
    }
    return a.nombre.localeCompare(b.nombre, 'es');
  });

  return coincidencias.slice(0, limite).map((c) => c.registro);
};

// Empresa activa del maestro cuyo nombre empieza con `buscada` (ej. 'ITMED'
// encuentra "ITMED SPA"), o null. Se busca por el comienzo del nombre y no por
// el nombre exacto para no depender de cómo está escrita la razón social.
// Si hay varias, la de nombre más corto (la más parecida a lo buscado).
export const buscarEmpresaPorDefecto = (empresas, buscada) => {
  const objetivo = normalizarTexto(buscada);
  if (!objetivo) return null;
  const candidatas = (empresas || [])
    .filter((e) => esActivo(e) && normalizarTexto(e.nombre).startsWith(objetivo))
    .sort((a, b) => a.nombre.length - b.nombre.length || a.nombre.localeCompare(b.nombre, 'es'));
  return candidatas[0] || null;
};
