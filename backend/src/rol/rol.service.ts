import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { CreateRolDto } from './dto/create-rol.dto';
import { UpdateRolDto } from './dto/update-rol.dto';
import { Rol } from './entities/rol.entity';

@Injectable()
export class RolService {
  constructor(@InjectRepository(Rol) private readonly rolRepository: Repository<Rol>) {}

  private validar(dto: CreateRolDto | UpdateRolDto, nuevo: boolean): void {
    if (!dto || typeof dto !== 'object' || Array.isArray(dto)) {
      throw new BadRequestException('Datos de rol invalidos');
    }
    if (Object.keys(dto).some((campo) => !['nombre', 'descripcion', 'estado'].includes(campo))) {
      throw new BadRequestException('Campo no permitido');
    }
    if (nuevo || dto.nombre !== undefined) {
      if (typeof dto.nombre !== 'string' || !dto.nombre.trim() || dto.nombre.length > 50) {
        throw new BadRequestException('Nombre obligatorio: maximo 50 caracteres');
      }
    }
    if (dto.descripcion !== undefined && dto.descripcion !== null &&
        (typeof dto.descripcion !== 'string' || dto.descripcion.length > 255)) {
      throw new BadRequestException('Descripcion: maximo 255 caracteres');
    }
    if (dto.estado !== undefined && typeof dto.estado !== 'boolean') {
      throw new BadRequestException('Estado debe ser booleano');
    }
  }

  private traducirError(error: unknown): never {
    if (error instanceof QueryFailedError) {
      const codigo = (error.driverError as { code?: string }).code;
      if (codigo === '23505') throw new ConflictException('Nombre de rol duplicado');
      if (codigo === '23503') throw new ConflictException('Rol referenciado; desactivelo en lugar de eliminarlo');
    }
    throw error;
  }

  async create(dto: CreateRolDto): Promise<Rol> {
    this.validar(dto, true);
    const rol = this.rolRepository.create({
      nombre: dto.nombre, descripcion: dto.descripcion ?? null, estado: dto.estado ?? true,
    });
    try {
      return await this.rolRepository.save(rol);
    } catch (error) {
      return this.traducirError(error);
    }
  }

  findAll(): Promise<Rol[]> {
    return this.rolRepository.find();
  }

  async findOne(id: string): Promise<Rol> {
    const rol = await this.rolRepository.findOneBy({ id_rol: id });
    if (!rol) throw new NotFoundException('Registro no encontrado');
    return rol;
  }

  async update(id: string, dto: UpdateRolDto): Promise<Rol> {
    this.validar(dto, false);
    const rol = await this.findOne(id);
    if (dto.nombre !== undefined) rol.nombre = dto.nombre;
    if (dto.descripcion !== undefined) rol.descripcion = dto.descripcion;
    if (dto.estado !== undefined) rol.estado = dto.estado;
    try {
      return await this.rolRepository.save(rol);
    } catch (error) {
      return this.traducirError(error);
    }
  }

  async remove(id: string): Promise<void> {
    const rol = await this.findOne(id);
    try {
      await this.rolRepository.remove(rol);
    } catch (error) {
      return this.traducirError(error);
    }
  }
}
