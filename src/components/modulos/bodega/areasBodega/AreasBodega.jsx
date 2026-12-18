import { useState } from 'react';
import { MapPin, SearchCheck } from 'lucide-react';
import { useGranularPermission } from '../../../../hooks/useGranularPermission';
import { MAX_CENTRO_IMPLANTES } from '../../../../../functions/bodega/destinosStock.mjs';
import CajasBodega from '../cajasBodega/CajasBodega';
import { DESTINO_VISTA_AREA } from '../cajasBodega/destinos';
import RevisarCobrosModal from './RevisarCobrosModal';

const PATH_VISTA = '/bodega/areasBodega';

// Stock por área (Bodega): lo que se deja en un área (ej. agujas, 5 de cada
// medida) con su stock objetivo, inventarios y reposiciones desde la Bodega
// General. Usa las pantallas de Cajas con el destino del área (destinos.js;
// colección bodega_areas y Functions bodegaXxxArea). Lo propio del área:
// - `centroImplantes`: el centro de las gestiones de Implantes de esa área
//   (ej. PABELLON), para filtrar las cirugías al revisar cobros.
// - "Revisar cobros" (RevisarCobrosModal): consumo vs. lo cobrado en
//   Implantes desde la última vez que el área quedó completa.

const CamposArea = ({ valores, onCambio, deshabilitado, clase }) => (
  <label className="flex flex-col sm:col-span-3">
    <span className="text-pequeno uppercase text-tinta-secundaria">Centro en Implantes (opcional)</span>
    <input
      value={valores.centroImplantes || ''}
      onChange={(e) => onCambio({ centroImplantes: e.target.value.toUpperCase() })}
      maxLength={MAX_CENTRO_IMPLANTES}
      disabled={deshabilitado}
      className={clase}
      placeholder="Ej. PABELLON"
    />
    <span className="text-pequeno text-tinta-atenuada">Tal como aparece en el campo Centro de las gestiones. Vacío: Revisar cobros considera las gestiones de todos los centros.</span>
  </label>
);

const EXTRAS_AREA = { iniciales: (area) => ({ centroImplantes: area?.centroImplantes || '' }), Campos: CamposArea };

const AreasBodega = () => {
  const { hasPermission } = useGranularPermission();
  const [revisando, setRevisando] = useState(null);
  const puedeRevisar = hasPermission(PATH_VISTA, 'caja', 'btn_revisar_cobros');

  const accionesDetalle = (area) => (
    <>
      {area.centroImplantes && <span className="text-secundario text-tinta-secundaria">Centro Implantes: {area.centroImplantes}</span>}
      {puedeRevisar && (
        <button type="button" onClick={() => setRevisando(area)} title="Comparar el consumo del área con lo cobrado en Implantes" className="h-7 px-2 rounded border border-[#2383C2] text-[#2383C2] text-etiqueta flex items-center gap-1"><SearchCheck size={12} /> Revisar cobros</button>
      )}
    </>
  );

  return (
    <>
      <CajasBodega destino={DESTINO_VISTA_AREA} accionesDetalle={accionesDetalle} extrasFormulario={EXTRAS_AREA} icono={MapPin} />
      {revisando && <RevisarCobrosModal area={revisando} onCerrar={() => setRevisando(null)} />}
    </>
  );
};

export default AreasBodega;
