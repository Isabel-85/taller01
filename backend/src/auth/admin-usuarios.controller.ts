import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import type { Request } from 'express';
import { Roles } from './roles.decorator';
import { RolesGuard } from './roles.guard';
import { AdminUsuariosService } from './admin-usuarios.service';
import { EstadoUsuarioDto } from './dto/estado-usuario.dto';

// No sustituye GET /auth/admin/usuarios del Laboratorio 04.
@Controller('auth/admin/usuarios')
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Roles('ADMINISTRADOR')
export class AdminUsuariosController {
  constructor(private readonly servicio: AdminUsuariosService) {}

  @Get('gestion')
  listar() { return this.servicio.listar(); }

  @Patch(':id/estado')
  cambiar(@Param('id', ParseUUIDPipe) id: string,
          @Body() dto: EstadoUsuarioDto,
          @Req() req: Request) {
    const autenticado = req.user as { id_usuario: string };
    return this.servicio.cambiarEstado(id, dto.estado, autenticado.id_usuario);
  }
}
