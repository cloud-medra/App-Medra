// Filtro de año y mes de Registros y Cargas de Consignación.
//
// Antes las dos pantallas armaban el selector con lo cargado (los 150 ítems
// más recientes, compartidos además con Implantes, que usa una subcolección
// "detalles" con el mismo nombre): cuando el mes actual llenaba esa ventana,
// los meses anteriores desaparecían del filtro. Ahora los meses salen de
// conteos por rango de ruta (usePeriodosConDatos.js) y, al elegir uno, se lee
// ese mes completo. Sin mes elegido siguen las más recientes con "Cargar más".
import { useEffect, useMemo, useState } from 'react';
import { collectionGroup, documentId, getDocs, orderBy, query, where } from 'firebase/firestore';
import { ordenarMeses } from '../../../../../utils/ordenarMeses';
import { useConteosPeriodosGestiones } from '../../shared/gestion/usePeriodosConDatos';
import { MESES_DEL_ANIO, mesMasRecienteConDatos, rangoRutaMesGestiones } from '../../shared/gestion/consultaGestiones';
import { COL_BASE, NOMBRE_SUBCOL_DETALLES, carpetaDeMes } from './registroConsignacionService';

export const obtenerAnioActual = () => String(new Date().getFullYear());
export const obtenerMesActual = () => String(new Date().getMonth() + 1).padStart(2, '0');

// Todos los registros de un mes (en cada año de `anios`). `estados` vacío =
// todos; con estados usa el índice estado + __name__ (descendente).
export const leerRegistrosDelMes = async (db, { anios, mes, estados = [] }) => {
  const snaps = await Promise.all(anios.map((anio) => {
    const { desde, hasta } = rangoRutaMesGestiones(COL_BASE, { anio, mes: carpetaDeMes(mes) });
    const filtroEstado = estados.length === 0 ? []
      : [estados.length === 1 ? where('estado', '==', estados[0]) : where('estado', 'in', estados)];
    return getDocs(query(
      collectionGroup(db, NOMBRE_SUBCOL_DETALLES),
      ...filtroEstado,
      where(documentId(), '>=', desde),
      where(documentId(), '<', hasta),
      orderBy(documentId(), 'desc')
    ));
  }));
  return snaps.flatMap((snap) => snap.docs);
};

// Opciones de los selectores. `conteoMeses` null (cargando o falló): los 12
// meses, para no esconder uno con datos. Los registros cargados también
// suman, así un mes recién registrado aparece sin volver a contar.
export const opcionesPeriodoRegistros = (registros, { filtroAnio, filtroMes, conteoAnios, conteoMeses }) => {
  const anios = new Set([obtenerAnioActual(), ...(filtroAnio ? [filtroAnio] : [])]);
  Object.entries(conteoAnios || {}).forEach(([a, n]) => { if (n > 0) anios.add(a); });
  const meses = new Set(MESES_DEL_ANIO.filter((m) => !conteoMeses || conteoMeses[m] > 0));
  const dias = new Set();

  registros.forEach(({ fecha }) => {
    const [yyyy, mm, dd] = String(fecha || '').split('-');
    if (!yyyy || !mm || !dd) return;
    anios.add(yyyy);
    if (filtroAnio && yyyy !== filtroAnio) return;
    meses.add(mm);
    if (!filtroMes || mm === filtroMes) dias.add(dd);
  });

  return {
    anios: [...anios].sort((a, b) => b.localeCompare(a)),
    meses: ordenarMeses(meses),
    dias: [...dias].sort((a, b) => a.localeCompare(b))
  };
};

// Parte en el año y mes actuales. `clavePeriodo`: 'anio,anio|mes' que se debe
// leer completo, o null sin mes elegido (texto, para usarlo en dependencias).
export const usePeriodoRegistros = (registros) => {
  const [filtroAnio, setFiltroAnio] = useState(obtenerAnioActual);
  const [filtroMes, setFiltroMes] = useState(obtenerMesActual);
  const [conteo, setConteo] = useState({ clave: null, meses: null });

  const { conteoAnios, mesesDe } = useConteosPeriodosGestiones(COL_BASE, '', { carpetaMes: carpetaDeMes });

  // "Año (Todos)": todos los años con registros.
  const claveAnios = useMemo(() => {
    if (filtroAnio) return filtroAnio;
    const conDatos = Object.keys(conteoAnios || {}).filter((a) => conteoAnios[a] > 0);
    return conDatos.length ? conDatos.join(',') : obtenerAnioActual();
  }, [filtroAnio, conteoAnios]);

  useEffect(() => {
    let vigente = true;
    Promise.all(claveAnios.split(',').map((a) => mesesDe(a)))
      .then((porAnio) => {
        if (!vigente) return;
        setConteo({
          clave: claveAnios,
          meses: Object.fromEntries(MESES_DEL_ANIO.map((m) => [m, porAnio.reduce((suma, c) => suma + (c[m] || 0), 0)]))
        });
      })
      .catch((error) => console.error('No se pudieron contar los registros por mes:', error));
    return () => { vigente = false; };
  }, [claveAnios, mesesDe]);

  const conteoMeses = conteo.clave === claveAnios ? conteo.meses : null;

  const opcionesFechas = useMemo(
    () => opcionesPeriodoRegistros(registros, { filtroAnio, filtroMes, conteoAnios, conteoMeses }),
    [registros, filtroAnio, filtroMes, conteoAnios, conteoMeses]
  );

  // Si el mes elegido no tiene registros (mes nuevo o cambio de año), pasa al
  // más reciente que sí tenga; sin ninguno, a "Mes (Todos)".
  const mesSinRegistros = Boolean(conteoMeses && filtroMes && !opcionesFechas.meses.includes(filtroMes));
  if (mesSinRegistros) setFiltroMes(mesMasRecienteConDatos(conteoMeses, filtroMes) || '');

  return {
    filtroAnio, setFiltroAnio,
    filtroMes, setFiltroMes,
    opcionesFechas,
    clavePeriodo: filtroMes ? `${claveAnios}|${filtroMes}` : null
  };
};

// 'anio,anio|mes' -> { anios, mes }
export const periodoDeClave = (clave) => {
  const [anios, mes] = clave.split('|');
  return { anios: anios.split(','), mes };
};
