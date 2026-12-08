import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { QueryFailedError } from 'typeorm';
import { Rol } from './entities/rol.entity';
import { RolService } from './rol.service';

const id = 'a9731641-07bc-4603-910d-a7fe4817ec54';
const ejemplo = (): Rol => ({ id_rol: id, nombre: 'LECTOR', descripcion: null, estado: true });

const errorDb = (code: string) => new QueryFailedError('SQL de prueba', [], Object.assign(new Error('Simulado'), { code }));

const crearRepo = () => ({
  create: jest.fn<(dto: Partial<Rol>) => Rol>(),
  save: jest.fn<(rol: Rol) => Promise<Rol>>(),
  find: jest.fn<() => Promise<Rol[]>>(),
  findOneBy: jest.fn<(where: { id_rol: string }) => Promise<Rol | null>>(),
  remove: jest.fn<(rol: Rol) => Promise<Rol>>(),
});

describe('RolService - unitarias con mocks', () => {
  let repo: ReturnType<typeof crearRepo>;
  let service: RolService;
  beforeEach(async () => {
    repo = crearRepo();
    const modulo = await Test.createTestingModule({
      providers: [RolService, { provide: getRepositoryToken(Rol), useValue: repo }],
    }).compile();
    service = modulo.get(RolService);
  });

  it('R01: crea y guarda rol con valores por defecto', async () => {
    const rol = ejemplo();
    repo.create.mockReturnValue(rol);
    repo.save.mockResolvedValue(rol);
    expect(await service.create({ nombre: 'LECTOR' })).toEqual(rol);
    expect(repo.create).toHaveBeenCalledWith({ nombre: 'LECTOR', descripcion: null, estado: true });
    expect(repo.save).toHaveBeenCalledWith(rol);
    expect(repo.save).toHaveBeenCalledTimes(1);
  });
  it('R02: traduce nombre duplicado a ConflictException', async () => {
    repo.create.mockReturnValue(ejemplo());
    repo.save.mockRejectedValue(errorDb('23505'));
    await expect(service.create({ nombre: 'LECTOR' })).rejects.toThrow(ConflictException);
  });
  it('R03: lista los roles', async () => {
    repo.find.mockResolvedValue([ejemplo()]);
    expect(await service.findAll()).toEqual([ejemplo()]);
    expect(repo.find).toHaveBeenCalledTimes(1);
  });
  it('R04: devuelve lista vacia', async () => {
    repo.find.mockResolvedValue([]);
    expect(await service.findAll()).toEqual([]);
  });
  it('R05: busca por UUID', async () => {
    repo.findOneBy.mockResolvedValue(ejemplo());
    expect(await service.findOne(id)).toEqual(ejemplo());
    expect(repo.findOneBy).toHaveBeenCalledWith({ id_rol: id });
  });
  it('R06: rol inexistente', async () => {
    repo.findOneBy.mockResolvedValue(null);
    await expect(service.findOne(id)).rejects.toThrow(NotFoundException);
    expect(repo.findOneBy).toHaveBeenCalledWith({ id_rol: id });
  });
  it('R07: actualiza descripcion y desactiva el rol', async () => {
    repo.findOneBy.mockResolvedValue(ejemplo());
    repo.save.mockImplementation(async (rol) => rol);
    const resultado = await service.update(id, { descripcion: 'Lectura', estado: false });
    expect(resultado).toEqual({ ...ejemplo(), descripcion: 'Lectura', estado: false });
    expect(repo.save).toHaveBeenCalledWith(resultado);
  });
  it('R08: no actualiza un rol inexistente', async () => {
    repo.findOneBy.mockResolvedValue(null);
    await expect(service.update(id, { estado: false })).rejects.toThrow(NotFoundException);
    expect(repo.save).not.toHaveBeenCalled();
  });
  it('R09: elimina un rol existente', async () => {
    const rol = ejemplo();
    repo.findOneBy.mockResolvedValue(rol);
    repo.remove.mockResolvedValue(rol);
    await expect(service.remove(id)).resolves.toBeUndefined();
    expect(repo.remove).toHaveBeenCalledWith(rol);
  });
  it('R10: no elimina un rol inexistente', async () => {
    repo.findOneBy.mockResolvedValue(null);
    await expect(service.remove(id)).rejects.toThrow(NotFoundException);
    expect(repo.remove).not.toHaveBeenCalled();
  });
  it('R11: rechaza eliminar un rol referenciado', async () => {
    repo.findOneBy.mockResolvedValue(ejemplo());
    repo.remove.mockRejectedValue(errorDb('23503'));
    await expect(service.remove(id)).rejects.toThrow(ConflictException);
  });
  it('R12: rechaza nombre vacio o demasiado largo', async () => {
    await expect(service.create({ nombre: ' ' })).rejects.toThrow(BadRequestException);
    await expect(service.create({ nombre: 'x'.repeat(51) })).rejects.toThrow(BadRequestException);
    expect(repo.create).not.toHaveBeenCalled();
  });
  it('R13: rechaza descripcion demasiado larga', async () => {
    await expect(service.create({ nombre: 'LECTOR', descripcion: 'x'.repeat(256) })).rejects.toThrow(BadRequestException);
    expect(repo.save).not.toHaveBeenCalled();
  });
  it('R14: rechaza nombre duplicado al actualizar', async () => {
    repo.findOneBy.mockResolvedValue(ejemplo());
    repo.save.mockRejectedValue(errorDb('23505'));
    await expect(service.update(id, { nombre: 'ADMINISTRADOR' })).rejects.toThrow(ConflictException);
  });
  it('R15: propaga errores inesperados de persistencia', async () => {
    repo.create.mockReturnValue(ejemplo());
    repo.save.mockRejectedValue(new Error('Fallo de prueba'));
    await expect(service.create({ nombre: 'LECTOR' })).rejects.toThrow('Fallo de prueba');
  });
});
