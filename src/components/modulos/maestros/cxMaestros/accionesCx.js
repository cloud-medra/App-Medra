import { deleteDoc, doc, runTransaction, serverTimestamp } from 'firebase/firestore';
import { db } from '../../../../firebaseConfig';
import { upsertLocal, removeLocal } from '../../../../stores/catalogosStore';
import { COLECCION_CX, errorNombreCx, idCx, nombreCx } from '../../../../../functions/cx/nucleo.mjs';

// Escrituras del Maestro CX (Maestros → Cirugías (CX) y el campo CX de una
// gestión). La auditoría va en el mismo documento.

const refCx = (id) => doc(db, COLECCION_CX, id);

// Agrega una CX y devuelve { nombre, nueva }. Si ya existía (aunque la haya
// agregado otro usuario recién), no escribe y devuelve el nombre guardado.
export const agregarCxMaestro = async (texto, userData) => {
  const error = errorNombreCx(texto);
  if (error) throw new Error(error);
  const id = await idCx(texto);
  const datos = {
    nombre: nombreCx(texto),
    registradoPor: userData?.nombreCompleto || 'Usuario',
    fechaRegistro: serverTimestamp(),
  };
  const { nueva, guardado } = await runTransaction(db, async (t) => {
    const snap = await t.get(refCx(id));
    if (snap.exists()) return { nueva: false, guardado: snap.data() };
    t.set(refCx(id), datos);
    return { nueva: true, guardado: datos };
  });
  upsertLocal('cx', id, guardado);
  return { nombre: guardado.nombre, nueva };
};

// El ID sale del nombre, así que renombrar mueve el documento (salvo que solo
// cambien tildes). Lo ya guardado en gestiones y códigos conserva el nombre anterior.
export const renombrarCxMaestro = async (registro, texto, userData) => {
  const error = errorNombreCx(texto);
  if (error) throw new Error(error);
  const id = await idCx(texto);
  const { id: idAnterior, ...anterior } = registro;
  const datos = {
    ...anterior,
    nombre: nombreCx(texto),
    nombreAnterior: registro.nombre,
    modificadoPor: userData?.nombreCompleto || 'Usuario',
    modificadoEl: serverTimestamp(),
  };
  await runTransaction(db, async (t) => {
    if (id !== idAnterior) {
      if ((await t.get(refCx(id))).exists()) throw new Error('Esa CX ya está en el listado.');
      t.delete(refCx(idAnterior));
    }
    t.set(refCx(id), datos);
  });
  if (id !== idAnterior) removeLocal('cx', idAnterior);
  upsertLocal('cx', id, datos);
};

export const eliminarCxMaestro = async (id) => {
  await deleteDoc(refCx(id));
  removeLocal('cx', id);
};
