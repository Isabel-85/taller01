import { describe, expect, it, jest } from '@jest/globals';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { JwtService } from '@nestjs/jwt';
import type { Request, Response } from 'express';
import type { DataSource } from 'typeorm';
import { leerCookie, SesionService } from './sesion.service';

const id = '00000000-0000-4000-8000-000000000001';
const valor = `${id}.${'a'.repeat(64)}`;

function entorno() {
  const query = jest.fn<(...args: unknown[]) => Promise<unknown>>();
  const verifyAsync = jest.fn<(...args: unknown[]) => Promise<unknown>>();
  const signAsync = jest.fn<(...args: unknown[]) => Promise<string>>();
  const get = jest.fn<(clave: string) => string | undefined>();
  get.mockImplementation((clave: string) => clave === 'APP_ORIGIN' ? 'http://127.0.0.1:5173' : 'false');
  const cookie = jest.fn(); const clearCookie = jest.fn();
  const servicio = new SesionService(
    { query } as unknown as DataSource,
    { verifyAsync, signAsync } as unknown as JwtService,
    { get } as unknown as ConfigService,
  );
  const res = { cookie, clearCookie } as unknown as Response;
  return { servicio, query, verifyAsync, signAsync, cookie, clearCookie, res };
}

describe('Sesiones en usuario (sin tabla adicional)', () => {
  it('B01: encuentra cookie válida', () => {
    expect(leerCookie(`idioma=es; biblioteca_refresh=${valor}; tema=claro`)).toEqual({ id, secreto: 'a'.repeat(64) });
  });
  it('B02: no acepta cookie ausente', () => {
    expect(leerCookie('idioma=es')).toBeNull();
  });
  it('B03: rechaza cookie mal formada', () => {
    expect(leerCookie('biblioteca_refresh=abc')).toBeNull();
  });
  it('B04: requiere origen y encabezado AJAX', () => {
    const t = entorno();
    const malo = { headers:{ origin:'https://otro.test', 'x-requested-with':'XMLHttpRequest' } } as unknown as Request;
    expect(() => t.servicio.comprobarOrigen(malo)).toThrow(ForbiddenException);
    const bueno = { headers:{ origin:'http://127.0.0.1:5173', 'x-requested-with':'XMLHttpRequest' } } as unknown as Request;
    expect(() => t.servicio.comprobarOrigen(bueno)).not.toThrow();
  });
  it('B05: login almacena resumen y crea cookie HttpOnly', async () => {
    const t = entorno();
    t.verifyAsync.mockResolvedValue({ sub:id, username:'ana' });
    t.query.mockResolvedValue([{id_usuario:id,username:'ana',estado:true,correo_verificado:true}]);
    t.signAsync.mockResolvedValue('jwt_prueba');
    const r = await t.servicio.abrir('jwt_del_login_original', t.res);
    expect(r.access_token).toBe('jwt_prueba');
    expect(t.query).toHaveBeenCalledWith(expect.stringContaining('UPDATE usuario'), expect.any(Array));
    expect(t.cookie).toHaveBeenCalledWith('biblioteca_refresh', expect.any(String), expect.objectContaining({httpOnly:true,sameSite:'strict'}));
    expect(t.signAsync).toHaveBeenCalledWith(expect.objectContaining({sref:expect.any(String)}));
  });
  it('B06: rechaza refresh sin cookie', async () => {
    const t = entorno();
    await expect(t.servicio.renovar({headers:{}} as unknown as Request,t.res)).rejects.toThrow(UnauthorizedException);
  });
  it('B07: rotación actualiza usuario y emite JWT nuevo', async () => {
    const t = entorno();
    t.query.mockResolvedValue([{id_usuario:id,username:'ana',estado:true,correo_verificado:true}]);
    t.signAsync.mockResolvedValue('jwt_nuevo');
    const r = await t.servicio.renovar({headers:{cookie:`biblioteca_refresh=${valor}`}} as unknown as Request,t.res);
    expect(r.access_token).toBe('jwt_nuevo');
    expect(t.query).toHaveBeenCalledWith(expect.stringContaining('refresh_token_expira_en > NOW()'), expect.any(Array));
    expect(t.cookie).toHaveBeenCalled();
  });
  it('B08: logout pone ambos campos en NULL', async () => {
    const t = entorno(); t.query.mockResolvedValue([]);
    await t.servicio.cerrar({headers:{cookie:`biblioteca_refresh=${valor}`}} as unknown as Request,t.res);
    expect(t.query).toHaveBeenCalledWith(expect.stringContaining('refresh_token_hash = NULL'), expect.any(Array));
    expect(t.clearCookie).toHaveBeenCalledWith('biblioteca_refresh',expect.any(Object));
  });
  it('B09: refresh obsoleto devuelve 401 sin revocar otro refresh válido', async () => {
    const t = entorno(); t.query.mockResolvedValue([]);
    await expect(t.servicio.renovar({headers:{cookie:`biblioteca_refresh=${valor}`}} as unknown as Request,t.res)).rejects.toThrow(UnauthorizedException);
    expect(t.query).toHaveBeenCalledTimes(1);
  });
});
