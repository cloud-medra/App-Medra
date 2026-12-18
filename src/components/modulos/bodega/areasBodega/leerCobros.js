import { collectionGroup, documentId, getDocs, query, where } from 'firebase/firestore';
import { db } from '../../../../firebaseConfig';
import { rangosRutaDias, diaDeRutaGestion, fechaEnRango } from './cobros';

// Gestiones de Implantes de los días desde..hasta ('YYYY-MM-DD'), para
// "Revisar cobros". Una consulta por mes del rango (collectionGroup
// 'detalles' con rango de documentId(), sin índice); se descartan las que
// por la ruta no caen en el rango. Lectura única (no escucha), al presionar
// "Revisar". Exige poder leer las gestiones de Implantes (reglas).
export const leerGestionesImplantes = async (desde, hasta) => {
  const resultados = await Promise.all(rangosRutaDias(desde, hasta).map(({ desde: d, hasta: h }) =>
    getDocs(query(collectionGroup(db, 'detalles'), where(documentId(), '>=', d), where(documentId(), '<', h)))));
  return resultados.flatMap((snap) => snap.docs)
    .filter((d) => fechaEnRango(diaDeRutaGestion(d.ref.path), desde, hasta))
    .map((d) => ({ ruta: d.ref.path, datos: d.data() }));
};
