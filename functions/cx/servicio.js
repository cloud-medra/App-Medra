// Copia la CX de una gestión de Implantes al campo `cx` de los Códigos de sus
// referencias. Lo llama el trigger de gestiones (functions/bodymap/index.js).
//
// Solo agrega, nunca quita: un código acumula las CX en que se ha usado. Por eso un
// evento repetido no cambia nada. Uno atrasado tampoco agrega una CX ya corregida:
// lo que se copia sale de la gestión leída ahora, no del evento.

const { FieldValue, Timestamp } = require('firebase-admin/firestore');
const {
  COLECCION_CX, idCx, agregarCx, cxDeGestion, referenciasPorRevisar, codigosDeReferencia,
} = require('./nucleo.mjs');

const COLECCION_CODIGOS = 'maestros_codigos';

const aplicarCx = async (db, refGestion, antes, despues) => {
  // La mayoría de los guardados termina aquí, sin leer nada.
  const porRevisar = new Set(referenciasPorRevisar(antes, despues).map((r) => r.clave));
  if (!porRevisar.size) return { cambio: false };

  const snap = await refGestion.get();
  const actual = cxDeGestion(snap.exists ? snap.data() : null);
  if (!actual) return { cambio: false };

  // Solo CX del maestro: un texto libre antiguo no llega a Códigos.
  const maestro = await db.collection(COLECCION_CX).doc(await idCx(actual.cx)).get();
  if (!maestro.exists) return { cambio: false };
  const nombre = maestro.data().nombre || actual.cx;

  let escritos = 0;
  for (const { clave, referencia, empresa } of actual.referencias) {
    if (!porRevisar.has(clave)) continue;
    const encontrados = await db.collection(COLECCION_CODIGOS).where('referencia', '==', referencia).get();
    const candidatos = encontrados.docs.map((d) => ({ ...d.data(), refDoc: d.ref }));
    for (const { refDoc } of codigosDeReferencia(candidatos, empresa)) {
      // Transacción: dos gestiones a la vez no se pisan la lista.
      const escrito = await db.runTransaction(async (t) => {
        const doc = await t.get(refDoc);
        if (!doc.exists) return false;
        const cx = agregarCx(doc.data().cx, nombre);
        if (cx === null) return false;
        t.update(refDoc, { cx });
        t.set(refDoc.collection('logs').doc(), {
          accion: 'EDICION',
          detalles: { cx },
          usuario: 'Automático (CX de la gestión)',
          usuarioEmail: '',
          fecha: Timestamp.now(),
          timestamp: FieldValue.serverTimestamp(),
        });
        return true;
      });
      if (escrito) escritos += 1;
    }
  }
  return { cambio: escritos > 0, escritos };
};

module.exports = { aplicarCx };
