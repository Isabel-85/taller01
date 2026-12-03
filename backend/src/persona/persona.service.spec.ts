import { Test, TestingModule } from '@nestjs/testing';
import { PersonaService } from './persona.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Persona } from './entities/persona.entity';
import { jest, describe, beforeEach, it, expect } from '@jest/globals';
import { NotFoundException } from '@nestjs/common';
import { CreatePersonaDto } from './dto/create-persona.dto';

describe('PersonaService', () => {
  let service: PersonaService;

  let repo: {
    create: jest.Mock<(dto: CreatePersonaDto) => Persona>;
    save: jest.Mock<(p: Persona) => Promise<Persona>>;
    find: jest.Mock<() => Promise<Persona[]>>;
    findOneBy: jest.Mock<(id: { id_persona: string }) => Promise<Persona | null>>;
    remove: jest.Mock<(p: Persona) => Promise<Persona>>;
  }

  const ejemplo = (): Persona => ({
    id_persona: '550e8400-e29b-41d4-a716-446655440000',
    nombres: 'Isabelita',
    apellidos: 'Alvarez',
    identificacion: '1830986533',
    correo: 'isabel.ejemplo@gamil.com',
    telefono: '0987654321',
    estado: true,
  })


  beforeEach(async () => {

    repo = {
      create: jest.fn(),
      save: jest.fn(),
      find: jest.fn(),
      findOneBy: jest.fn(),
      remove: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [PersonaService,
        {
          provide: getRepositoryToken(Persona),
          useValue: repo,
        },
      ],
    }).compile();

    service = module.get<PersonaService>(PersonaService);
  });

  it('C01: crea y guarda persona', async () => {
    //ARRANGE
    const persona = ejemplo();

    const dto: CreatePersonaDto = {
      nombres: persona.nombres,
      apellidos: persona.apellidos,
      identificacion: persona.identificacion,
      correo: persona.correo,
      telefono: persona.telefono ?? undefined,
    };
    repo.create.mockReturnValue(persona);
    repo.save.mockResolvedValue(persona);

    // ACT
    const resultado = await service.create(dto);

    // ASSERT
    expect(repo.create).toHaveBeenCalledWith(dto);
    //expect(repo.save).toHaveBeenCalledWith(persona);
    expect(repo.save).toHaveBeenCalledTimes(2);
    expect(resultado).toEqual(persona);

  });

  it('C02: propaga el error de save', async () => {
    const persona = ejemplo();
    const dto: CreatePersonaDto = {
      nombres: persona.nombres,
      apellidos: persona.apellidos,
      identificacion: persona.identificacion,
      correo: persona.correo,
    };

    repo.create.mockReturnValue(persona);
    repo.save.mockRejectedValue(new Error('Error simulado de BD'));

    await expect(service.create(dto))
      .rejects.toThrow('Error simulado de BD');
    expect(repo.save).toHaveBeenCalledWith(persona);
  });

  it('C03: devuelve las personas registradas', async () => {
    const personas = [ejemplo()];
    repo.find.mockResolvedValue(personas);

    await expect(service.findAll()).resolves.toEqual(personas);
    expect(repo.find).toHaveBeenCalledTimes(1);
  });

  it('C04: devuelve un arreglo vacío', async () => {
    repo.find.mockResolvedValue([]);

    await expect(service.findAll()).resolves.toEqual([]);
    expect(repo.find).toHaveBeenCalledTimes(1);
  });

  it('C05: devuelve una persona encontrada', async () => {
    const persona = ejemplo();
    repo.findOneBy.mockResolvedValue(persona);

    await expect(service.findOne(persona.id_persona))
      .resolves.toEqual(persona);
    expect(repo.findOneBy).toHaveBeenCalledWith({
      id_persona: persona.id_persona,
    });
  });


  it('C06: error save', async () => {
    const persona = ejemplo();
    const dto: CreatePersonaDto = {
      nombres: persona.nombres,
      apellidos: persona.apellidos,
      identificacion: persona.identificacion,
      correo: persona.correo,
    };
    repo.create.mockReturnValue(persona);
    repo.save.mockRejectedValue(new Error('Error al guardar'),
    );
    //await expect(service.create(dto)).rejects.toThrow('Error al guardar');
    await expect(service.create(dto)).rejects.toThrow('Error de conexion');
  });

  it('C07: guarda cambios parciales', async () => {
    const persona = ejemplo();
    const cambio = { telefono: '0987654321', nombres: 'Ana' };
    repo.findOneBy.mockResolvedValue(persona);
    repo.save.mockImplementation(async (p) => p);

    const resultado = await service.update(persona.id_persona, cambio);

    expect(repo.findOneBy).toHaveBeenCalledWith({
      id_persona: persona.id_persona,
    });
    expect(repo.save).toHaveBeenCalledWith(
      expect.objectContaining(cambio),
    );
    expect(resultado.telefono).toBe(cambio.telefono);
    expect(resultado.nombres).toBe(cambio.nombres);
  });

  it('C08: no actualiza si no existe', async () => {
    const id = ejemplo().id_persona;
    repo.findOneBy.mockResolvedValue(null);

    await expect(service.update(id, { telefono: '0987654321' }))
      .rejects.toThrow(NotFoundException);
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('C09: elimina una persona existente', async () => {
    const persona = ejemplo();
    repo.findOneBy.mockResolvedValue(persona);
    repo.remove.mockResolvedValue(persona);

    await expect(service.remove(persona.id_persona))
      .resolves.toBeUndefined();
    expect(repo.remove).toHaveBeenCalledWith(persona);
  });

  it('C10: no elimina si no existe', async () => {
    const id = ejemplo().id_persona;
    repo.findOneBy.mockResolvedValue(null);

    await expect(service.remove(id))
      .rejects.toThrow(NotFoundException);
    expect(repo.remove).not.toHaveBeenCalled();
  });

  it('C11: inicializa el servicio con el repositorio simulado', () => {
    expect(service).toBeInstanceOf(PersonaService);
    expect(service['personaRepository']).toBe(repo);
  });

});
