// CX (cirugía) de las gestiones de Implantes: maestro `maestros_cx` y campo `cx`
// de Códigos. Lo usan la app y el trigger de gestiones. Sin dependencias de Firebase.
//
// Decisiones:
// - La CX de una gestión se guarda en su campo `observacion` (el de siempre: solo
//   cambió la etiqueta, así lo escrito antes se ve como CX). La Observación nueva
//   va en `observacionAdicional`.
// - El ID en el maestro es un hash del nombre normalizado: dos personas que agregan
//   la misma CX, o con y sin tilde, no la duplican.
// - Sin comas en el nombre: la coma separa las CX de un código.
import { normalizarDescripcion, esDescripcionValida } from '../bodymap/nucleo.mjs';

export const COLECCION_CX = 'maestros_cx';
export const LARGO_MAXIMO_CX = 80;

// Como se guarda: mayúsculas y espacios simples (conserva tildes).
export const nombreCx = (texto) => String(texto ?? '').toUpperCase().replace(/\s+/g, ' ').trim();

export const mismaCx = (a, b) => normalizarDescripcion(a) === normalizarDescripcion(b);

// Mensaje de error, o null si se puede agregar al maestro.
export const errorNombreCx = (texto) => {
  const nombre = nombreCx(texto);
  if (nombre.includes(',')) return 'Escribe una sola CX, sin comas.';
  if (nombre.length < 2 || !esDescripcionValida(nombre)) return 'Escribe el nombre de la CX.';
  if (nombre.length > LARGO_MAXIMO_CX) return `La CX puede tener hasta ${LARGO_MAXIMO_CX} caracteres.`;
  return null;
};

export const idCx = async (texto) => {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(normalizarDescripcion(texto)));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
};

const RELLENOS = new Set(['', 'P', '-', 'N/A']);

// Agrega una CX al campo `cx` de un código ("LCA" + "MENISCECTOMIA" → "LCA, MENISCECTOMIA").
// → el texto nuevo, o null si ya estaba.
export const agregarCx = (actual, nombre) => {
  // Lo escrito a mano antes también usa punto y coma: queda todo con coma.
  const partes = String(actual ?? '').split(/[,;]/).map(nombreCx).filter((p) => !RELLENOS.has(p));
  if (partes.some((p) => mismaCx(p, nombre))) return null;
  return [...partes, nombreCx(nombre)].join(', ');
};

// CX y referencias (sin repetir) de una gestión, o null si no hay nada que copiar.
// Solo cotizaciones[0]: es la única "oficial" (ver aplicarNuevoItemABloque).
export const cxDeGestion = (gestion) => {
  if (!gestion || !esDescripcionValida(gestion.observacion)) return null;
  const referencias = new Map();
  (gestion.cotizaciones?.[0]?.items || []).forEach((it) => {
    const referencia = String(it?.referencia ?? '').trim();
    if (!esDescripcionValida(referencia)) return;
    const empresa = normalizarDescripcion(it.empresaVinculada || gestion.empresa);
    const clave = `${referencia}|${empresa}`;
    if (!referencias.has(clave)) referencias.set(clave, { clave, referencia, empresa });
  });
  return referencias.size ? { cx: nombreCx(gestion.observacion), referencias: [...referencias.values()] } : null;
};

// Referencias a revisar tras un cambio: todas si cambió la CX; si no, solo las nuevas.
export const referenciasPorRevisar = (antes, despues) => {
  const ahora = cxDeGestion(despues);
  if (!ahora) return [];
  const previo = cxDeGestion(antes);
  if (!previo || !mismaCx(previo.cx, ahora.cx)) return ahora.referencias;
  const yaEstaban = new Set(previo.referencias.map((r) => r.clave));
  return ahora.referencias.filter((r) => !yaEstaban.has(r.clave));
};

// Códigos que corresponden a la referencia de una línea: los de su empresa; si
// ninguno coincide, el único que haya. Ambiguo = ninguno (no se adivina).
export const codigosDeReferencia = (codigos, empresa) => {
  const deEmpresa = codigos.filter((c) => normalizarDescripcion(c.empresa) === normalizarDescripcion(empresa));
  if (deEmpresa.length) return deEmpresa;
  return codigos.length === 1 ? codigos : [];
};
