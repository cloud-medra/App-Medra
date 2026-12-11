import { normalizarTexto } from '../../../../shared/gestion/sugerenciasMaestro';

// "STRYKER S.A." y "Stryker SA" son la misma empresa: los nombres no siempre
// están escritos igual en Gestiones y en Códigos.
const claveEmpresa = (empresa) => normalizarTexto(empresa).replace(/[^A-Z0-9]/g, '');

// Códigos de la empresa del registro. Sin empresa (o en P) devuelve todos, y
// también si NINGÚN código tiene esa empresa: lo más probable es un nombre escrito
// distinto, y filtrar dejaría sin poder cargar.
export const codigosDeEmpresa = (codigos, empresa) => {
  const clave = claveEmpresa(empresa);
  if (clave === '' || clave === 'P') return codigos;
  const propios = codigos.filter((c) => claveEmpresa(c.empresa) === clave);
  return propios.length ? propios : codigos;
};
