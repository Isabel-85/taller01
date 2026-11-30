import { Test, TestingModule } from '@nestjs/testing';
import { PersonaService } from './persona.service';
import { jest, describe, beforeEach, it, expect } from '@jest/globals';
import { NotFoundException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Persona } from './entities/persona.entity';
import { CreatePersonaDto } from './dto/create-persona.dto';


describe('PersonaService', () => {
  let service: PersonaService;

  let repo: {
    create: jest.Mock<(dto: CreatePersonaDto) => Persona>;
    save: jest.Mock<(p: Persona) => Promise<Persona>>;
    find: jest.Mock<() => Promise<Persona[]>>;
    findOneBy: jest.Mock<(id: { id_persona: string }) => Promise<Persona | null>>;
    remove: jest.Mock<(p: Persona) => Promise<Persona>>;
  };

  const ejemplo = (): Persona => ({
    id_persona: '550e8400-e29b-41d4-a716-446655440000',
    nombres: 'Ana',
    apellidos: 'Perez',
    identificacion: '1730985741',
    correo: 'ana.prueba@example.com',
    telefono: '0991234567',
    estado: true,
  });



  beforeEach(async () => {

    repo = {
      create: jest.fn(),
      save: jest.fn(),
      find: jest.fn(),
      findOneBy: jest.fn(),
      remove: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [PersonaService,{
        provide: getRepositoryToken(Persona),
        useValue: repo,
      }],
    }).compile();

    service = module.get<PersonaService>(PersonaService);
  });

  //CASO 01
  it('C01: crea y guarda una persona', async() => {
    // ARRANGE: Preparar los datos de entrada y comportamiento/configurar de los mocks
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
 
    // ACT: Ejecutar el método que se desea probar (método real del servicio)
    const resultado = await service.create(dto);
 
   // ASSERT: Verificar el comportamiento real vs el esperado
    expect(repo.create).toHaveBeenCalledWith(dto);
    expect(repo.save).toHaveBeenCalledWith(persona);
    expect(resultado).toEqual(persona);

  });

  it('C06: rechaza un ID que no existe', async () => {
    const id = ejemplo().id_persona;
    repo.findOneBy.mockResolvedValue(null);
 
    await expect(service.findOne(id))
      .rejects.toThrow(NotFoundException);
    expect(repo.findOneBy).toHaveBeenCalledWith({ id_persona: id });
  });

  
});
