import { describe, expect, it, jest } from '@jest/globals';
import { ConflictException, NotFoundException } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { AdminUsuariosService } from './admin-usuarios.service';

function entorno() {
  const query = jest.fn<(...args: unknown[]) => Promise<unknown>>();
  return { servicio:new AdminUsuariosService({query} as unknown as DataSource), query };
}

describe('Gestión administrativa usuario.estado', () => {
  it('A01 lista usuarios con datos de Persona', async () => {
    const t=entorno();t.query.mockResolvedValue([{username:'lector'}]);
    expect(await t.servicio.listar()).toHaveLength(1);
    expect(t.query).toHaveBeenCalledWith(expect.stringContaining('JOIN persona'));
  });
  it('A02 impide desactivar la propia cuenta', async () => {
    const t=entorno();
    await expect(t.servicio.cambiarEstado('uno',false,'uno')).rejects.toThrow(ConflictException);
    expect(t.query).not.toHaveBeenCalled();
  });
  it('A03 desactiva y borra refresh en la misma instrucción', async () => {
    const t=entorno(); t.query.mockResolvedValue([{id_usuario:'lector',username:'lector',estado:false}]);
    expect((await t.servicio.cambiarEstado('lector',false,'admin')).estado).toBe(false);
    expect(t.query).toHaveBeenCalledWith(expect.stringContaining('refresh_token_hash = CASE'),[false,'lector']);
  });
  it('A04 activar conserva la regla de sesión única', async () => {
    const t=entorno();t.query.mockResolvedValue([{id_usuario:'lector',username:'lector',estado:true}]);
    expect((await t.servicio.cambiarEstado('lector',true,'admin')).estado).toBe(true);
  });
  it('A05 id inexistente devuelve 404', async () => {
    const t=entorno();t.query.mockResolvedValue([]);
    await expect(t.servicio.cambiarEstado('inexistente',false,'admin')).rejects.toThrow(NotFoundException);
  });
});
