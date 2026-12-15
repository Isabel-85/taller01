import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api, establecerToken } from './api';

function json(data: unknown, estado = 200) {
  return new Response(JSON.stringify(data), {
    status: estado, headers: { 'Content-Type': 'application/json' },
  });
}
const fetchSimulado = vi.fn<typeof fetch>();
beforeEach(() => {
  establecerToken(null);
  fetchSimulado.mockReset();
  vi.stubGlobal('fetch', fetchSimulado);
});
afterEach(() => {
  establecerToken(null);
  vi.unstubAllGlobals();
});

describe('Cliente HTTP React (sin servidor real)', () => {
  it('F01 login sin cookies y JWT en memoria', async () => {
    fetchSimulado.mockResolvedValueOnce(json({ access_token: 'jwt_prueba', token_type: 'Bearer', expires_in: '30m' }, 201))
      .mockResolvedValueOnce(json([]));
    await api.login('lector', 'clave');
    expect(fetchSimulado).toHaveBeenNthCalledWith(1, '/auth/login', expect.objectContaining({
      method: 'POST', credentials: 'omit', body: JSON.stringify({ username: 'lector', password: 'clave' }),
    }));
    await api.personas();
    expect(fetchSimulado).toHaveBeenNthCalledWith(2, '/persona', expect.objectContaining({
      headers: expect.objectContaining({ Authorization: 'Bearer jwt_prueba' }),
    }));
  });
  it('F02 GET Persona envia Authorization', async () => {
    establecerToken('jwt_prueba');
    fetchSimulado.mockResolvedValueOnce(json([]));
    await api.personas();
    expect(fetchSimulado).toHaveBeenCalledWith('/persona', expect.objectContaining({
      method: 'GET', headers: expect.objectContaining({ Authorization: 'Bearer jwt_prueba' }),
    }));
  });
  it('F03 POST, PATCH y DELETE Persona', async () => {
    establecerToken('jwt_prueba');
    fetchSimulado.mockResolvedValueOnce(json({}, 201)).mockResolvedValueOnce(json({}))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    const p = { nombres: 'Ana', apellidos: 'Perez', identificacion: 'TEST-01', correo: 'a@ejemplo.test', telefono: '', estado: true };
    await api.crearPersona(p);
    await api.actualizarPersona('p-1', { telefono: '0991234567' });
    await api.eliminarPersona('p-1');
    expect(fetchSimulado).toHaveBeenNthCalledWith(1, '/persona', expect.objectContaining({ method: 'POST', body: JSON.stringify(p) }));
    expect(fetchSimulado).toHaveBeenNthCalledWith(2, '/persona/p-1', expect.objectContaining({ method: 'PATCH', body: JSON.stringify({ telefono: '0991234567' }) }));
    expect(fetchSimulado).toHaveBeenNthCalledWith(3, '/persona/p-1', expect.objectContaining({ method: 'DELETE' }));
  });
  it('F04 CRUD Rol utiliza /rol', async () => {
    establecerToken('jwt_prueba');
    fetchSimulado.mockResolvedValueOnce(json([])).mockResolvedValueOnce(json({}, 201))
      .mockResolvedValueOnce(json({})).mockResolvedValueOnce(new Response(null, { status: 204 }));
    const rol = { nombre: 'ROL_TEMP', descripcion: 'Prueba', estado: true };
    await api.roles();
    await api.crearRol(rol);
    await api.actualizarRol('r-1', { descripcion: 'Editado' });
    await api.eliminarRol('r-1');
    expect(fetchSimulado).toHaveBeenNthCalledWith(1, '/rol', expect.objectContaining({ method: 'GET' }));
    expect(fetchSimulado).toHaveBeenNthCalledWith(2, '/rol', expect.objectContaining({ method: 'POST', body: JSON.stringify(rol) }));
    expect(fetchSimulado).toHaveBeenNthCalledWith(3, '/rol/r-1', expect.objectContaining({ method: 'PATCH', body: JSON.stringify({ descripcion: 'Editado' }) }));
    expect(fetchSimulado).toHaveBeenNthCalledWith(4, '/rol/r-1', expect.objectContaining({ method: 'DELETE' }));
  });
  it('F05 consulta administrativa de usuarios', async () => {
    establecerToken('jwt_admin');
    fetchSimulado.mockResolvedValueOnce(json([]));
    await api.usuarios();
    expect(fetchSimulado).toHaveBeenCalledWith('/auth/admin/usuarios', expect.objectContaining({
      method: 'GET', headers: expect.objectContaining({ Authorization: 'Bearer jwt_admin' }),
    }));
  });
  it('F06 conserva HTTP 403 y JWT', async () => {
    establecerToken('jwt_lector');
    fetchSimulado.mockResolvedValueOnce(json({ message: 'Permiso insuficiente' }, 403)).mockResolvedValueOnce(json([]));
    await expect(api.roles()).rejects.toMatchObject({ status: 403 });
    await api.roles();
    expect(fetchSimulado).toHaveBeenNthCalledWith(2, '/rol', expect.objectContaining({
      headers: expect.objectContaining({ Authorization: 'Bearer jwt_lector' }),
    }));
  });
  it('F07 HTTP 401 elimina JWT sin refresh', async () => {
    establecerToken('jwt_caducado');
    fetchSimulado.mockResolvedValueOnce(json({ message: 'Token caducado' }, 401)).mockResolvedValueOnce(json({ message: 'Unauthorized' }, 401));
    await expect(api.roles()).rejects.toMatchObject({ status: 401 });
    expect(fetchSimulado).toHaveBeenCalledTimes(1);
    await expect(api.roles()).rejects.toMatchObject({ status: 401 });
    expect(fetchSimulado.mock.calls[1]?.[1]?.headers).not.toHaveProperty('Authorization');
  });
  it('F08 logout local elimina JWT sin llamada HTTP', async () => {
    establecerToken('jwt_valido');
    api.logout();
    expect(fetchSimulado).not.toHaveBeenCalled();
    fetchSimulado.mockResolvedValueOnce(json({ message: 'Unauthorized' }, 401));
    await expect(api.roles()).rejects.toMatchObject({ status: 401 });
    expect(fetchSimulado).toHaveBeenCalledTimes(1);
    expect(fetchSimulado.mock.calls[0]?.[1]?.headers).not.toHaveProperty('Authorization');
  });
});
