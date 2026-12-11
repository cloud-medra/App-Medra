import { useToast } from '../../../../../../../context/ToastContext';
import { useUser } from '../../../../../../../context/UserContext';
import { leerCatalogo } from '../../../../../../../stores/catalogosStore';
import { faltaClase } from '../../../../../maestros/shared/codigos/clasesCodigo';
import { completarClaseCodigo } from '../../../../../maestros/codigosMaestrosV2/accionesCodigos';
import { codigoDeItem, cambiosDeClase } from './claseFaltante';

// Referencias sin clase en Cargas: aviso al ingresarlas y elección de la clase,
// que queda en la línea (se guarda con "Guardar Todo") y en Códigos (al instante).
export const useClaseFaltante = () => {
  const { showToast } = useToast();
  const { userData } = useUser();

  const avisarSiFaltaClase = (codigo) => {
    if (!faltaClase(codigo?.clase)) return;
    showToast(`La referencia "${codigo.referencia}" no tiene clase. Elígela con el ícono de etiqueta en Acciones.`, 'warning', 8000);
  };

  // `editarItem(id, campos)` cambia una línea; `items`: las de la cotización.
  const elegirClase = async ({ item, clase, items, editarItem }) => {
    const codigo = codigoDeItem(leerCatalogo('codigos'), item);
    // Alguien ya la completó en Códigos: vale esa, para que no queden distintas.
    const yaEnCodigos = codigo && !faltaClase(codigo.clase) ? codigo.clase : null;
    cambiosDeClase(items, item, yaEnCodigos || clase).forEach(({ id, campos }) => editarItem(id, campos));

    if (yaEnCodigos) {
      showToast(`En Códigos "${item.referencia}" ya tiene la clase ${yaEnCodigos}: se usó esa.`, 'info', 6000);
      return;
    }
    if (!codigo) {
      showToast(`Clase ${clase} en la línea. "${item.referencia}" no se encontró en Códigos: ahí no se cambió.`, 'warning', 8000);
      return;
    }
    try {
      await completarClaseCodigo(codigo.id, clase, userData);
      showToast(`Clase ${clase} guardada en Códigos para "${item.referencia}".`, 'success');
    } catch (error) {
      console.error('Error al guardar la clase en Códigos:', error);
      showToast(`La clase quedó en la línea, pero no se pudo guardar en Códigos: ${error.message}`, 'error', 8000);
    }
  };

  return { avisarSiFaltaClase, elegirClase };
};
