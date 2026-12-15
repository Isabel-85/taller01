import { Body, Controller, Post, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { SesionService } from './sesion.service';

// Nuevo controlador: no modifica los endpoints originales del Laboratorio 04.
@Controller('auth')
export class SesionController {
  constructor(
    private readonly auth: AuthService,
    private readonly sesiones: SesionService,
  ) {}

  @Post('sesion/login')
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    this.sesiones.comprobarOrigen(req);
    const validada = await this.auth.login(dto);
    return this.sesiones.abrir(validada.access_token, res);
  }

  @Post('refresh')
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    this.sesiones.comprobarOrigen(req);
    return this.sesiones.renovar(req, res);
  }

  @Post('logout')
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    this.sesiones.comprobarOrigen(req);
    return this.sesiones.cerrar(req, res);
  }
}
