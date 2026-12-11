// @vitest-environment jsdom
// Campo CX: solo valores del listado; lo que no existe se avisa y se puede ingresar.
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { useState } from 'react';
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';

const agregarCxMaestro = vi.fn(async (texto) => ({ nombre: texto, nueva: true }));
vi.mock('../../../maestros/cxMaestros/accionesCx', () => ({ agregarCxMaestro: (...a) => agregarCxMaestro(...a) }));
const DATOS = [{ id: '1', nombre: 'LCA' }, { id: '2', nombre: 'MENISCECTOMIA' }];
vi.mock('../../../../../hooks/useCatalogo', () => ({ useCatalogo: () => ({ datos: DATOS, cargando: false, error: null }) }));
vi.mock('../../../../../context/UserContext', () => ({ useUser: () => ({ userData: { nombreCompleto: 'Ana' } }) }));
vi.mock('../../../../../context/ToastContext', () => ({ useToast: () => ({ showToast: vi.fn() }) }));

const { default: CampoCx } = await import('./CampoCx.jsx');

const onChange = vi.fn();
const onPendiente = vi.fn();
const onSubmit = vi.fn((e) => e.preventDefault());
const Prueba = ({ inicial = '' }) => {
  const [valor, setValor] = useState(inicial);
  return (
    <form onSubmit={onSubmit}>
      <CampoCx value={valor} onChange={(v) => { onChange(v); setValor(v); }} onPendiente={onPendiente} />
    </form>
  );
};
const campo = () => screen.getByLabelText('CX');
const escribir = (texto) => { fireEvent.focus(campo()); fireEvent.change(campo(), { target: { value: texto } }); };

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

describe('CampoCx', () => {
  it('al enfocar muestra el listado y al elegir emite el valor', () => {
    render(<Prueba />);
    fireEvent.focus(campo());
    expect(screen.getAllByRole('option')).toHaveLength(2);
    fireEvent.mouseDown(screen.getByText('MENISCECTOMIA'));
    expect(onChange).toHaveBeenCalledWith('MENISCECTOMIA');
    expect(campo().value).toBe('MENISCECTOMIA');
  });

  it('lo que no existe: avisa, no se emite y queda pendiente', () => {
    render(<Prueba />);
    escribir('hombro');
    expect(campo().value).toBe('HOMBRO');
    expect(screen.getByText('No existe en el listado')).toBeTruthy();
    expect(onPendiente).toHaveBeenLastCalledWith('HOMBRO');
    fireEvent.blur(campo());
    expect(screen.getByRole('alert').textContent).toMatch(/No existe en el listado/);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('"Ingresarla" la agrega al listado y la deja elegida', async () => {
    render(<Prueba />);
    escribir('hombro');
    fireEvent.blur(campo());
    fireEvent.click(screen.getByText('Ingresarla'));
    await waitFor(() => expect(onChange).toHaveBeenCalledWith('HOMBRO'));
    expect(agregarCxMaestro.mock.calls[0][0]).toBe('HOMBRO');
    await waitFor(() => expect(onPendiente).toHaveBeenLastCalledWith(''));
  });

  it('"Descartar" vuelve al valor anterior', () => {
    render(<Prueba inicial="LCA" />);
    escribir('hombro');
    fireEvent.blur(campo());
    fireEvent.click(screen.getByText('Descartar'));
    expect(campo().value).toBe('LCA');
    expect(onPendiente).toHaveBeenLastCalledWith('');
  });

  it('escrita completa y salir del campo: queda elegida', () => {
    render(<Prueba />);
    escribir('lca');
    fireEvent.blur(campo());
    expect(onChange).toHaveBeenCalledWith('LCA');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('Enter elige la sugerencia y no envía el formulario', () => {
    render(<Prueba />);
    escribir('menis');
    fireEvent.keyDown(campo(), { key: 'Enter' });
    expect(onChange).toHaveBeenCalledWith('MENISCECTOMIA');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('un texto antiguo que no está en el listado se conserva si no se edita', () => {
    render(<Prueba inicial="NOTA ANTIGUA" />);
    fireEvent.focus(campo());
    fireEvent.blur(campo());
    expect(campo().value).toBe('NOTA ANTIGUA');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('se puede vaciar', () => {
    render(<Prueba inicial="LCA" />);
    escribir('');
    expect(onChange).toHaveBeenCalledWith('');
  });
});
