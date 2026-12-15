import { ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomBytes } from 'node:crypto';
import type { Request, Response } from 'express';
import { DataSource } from 'typeorm';

const COOKIE = 'biblioteca_refresh';
const VIDA_MS = 7 * 24 * 60 * 60 * 1000;
const COOKIE_RE = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.([a-f0-9]{64})$/i;

type Cuenta = { id_usuario: string; username: string; estado: boolean; correo_verificado: boolean };
const hash = (secreto: string) => createHash('sha256').update(secreto).digest('hex');

// Cookie opaca: UUID del usuario + secreto aleatorio. Jamás almacenar el secreto.
export function leerCookie(cabecera: string | undefined): { id: string; secreto: string } | null {
  const par = cabecera?.split(';').map(c => c.trim()).find(c => c.startsWith(`${COOKIE}=`));
  if (!par) return null;
  const match = COOKIE_RE.exec(par.slice(COOKIE.length + 1));
  return match ? { id: match[1], secreto: match[2] } : null;
}

@Injectable()
export class SesionService {
  constructor(
    private readonly db: DataSource,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  // El navegador utiliza Vite para enviar estas solicitudes desde el mismo origen.
  comprobarOrigen(req: Request): void {
    const esperado = this.config.get<string>('APP_ORIGIN') ?? 'http://127.0.0.1:5173';
    if (req.headers['x-requested-with'] !== 'XMLHttpRequest' || req.headers.origin !== esperado) {
      throw new ForbiddenException('Origen o tipo de solicitud no permitido');
    }
    const sitio = req.headers['sec-fetch-site'];
    if (sitio && sitio !== 'same-origin' && sitio !== 'none') {
      throw new ForbiddenException('Solicitud entre sitios no permitida');
    }
  }

  private opciones() {
    return {
      httpOnly: true,
      secure: this.config.get<string>('COOKIE_SECURE') === 'true',
      sameSite: 'strict' as const,
      path: '/auth',
    };
  }

  private guardarCookie(res: Response, id: string, secreto: string) {
    res.cookie(COOKIE, `${id}.${secreto}`, { ...this.opciones(), maxAge: VIDA_MS });
  }
  private borrarCookie(res: Response) { res.clearCookie(COOKIE, this.opciones()); }

  private async acceso(cuenta: Pick<Cuenta, 'id_usuario' | 'username'>, resumen: string) {
    // sref vincula los JWT emitidos por este frontend con la única sesión renovable.
    const access_token = await this.jwt.signAsync({
      sub: cuenta.id_usuario, username: cuenta.username, sref: resumen,
    });
    return { access_token, token_type: 'Bearer', expires_in: '30m' };
  }

  // Autenticación ya realizada por AuthService.login() del Lab. 04.
  async abrir(tokenValidado: string, res: Response) {
    const payload = await this.jwt.verifyAsync<{ sub: string; username: string }>(tokenValidado);
    const secreto = randomBytes(32).toString('hex');
    const resumen = hash(secreto);
    const cuentas: Cuenta[] = await this.db.query(
      `UPDATE usuario
       SET refresh_token_hash = $1, refresh_token_expira_en = NOW() + INTERVAL '7 days'
       WHERE id_usuario = $2 AND estado = TRUE AND correo_verificado = TRUE
       RETURNING id_usuario, username, estado, correo_verificado`,
      [resumen, payload.sub],
    );
    if (cuentas.length !== 1) throw new UnauthorizedException('Cuenta no disponible');
    this.guardarCookie(res, payload.sub, secreto);
    return this.acceso(cuentas[0], resumen);
  }

  async renovar(req: Request, res: Response) {
    const actual = leerCookie(req.headers.cookie);
    if (!actual) throw new UnauthorizedException('No hay sesión renovable');
    const secretoNuevo = randomBytes(32).toString('hex');
    const resumenNuevo = hash(secretoNuevo);
    // Rotación atómica: únicamente el refresh vigente puede obtener uno nuevo.
    const cuentas: Cuenta[] = await this.db.query(
      `UPDATE usuario
       SET refresh_token_hash = $1, refresh_token_expira_en = NOW() + INTERVAL '7 days'
       WHERE id_usuario = $2 AND refresh_token_hash = $3
         AND refresh_token_expira_en > NOW()
         AND estado = TRUE AND correo_verificado = TRUE
       RETURNING id_usuario, username, estado, correo_verificado`,
      [resumenNuevo, actual.id, hash(actual.secreto)],
    );
    if (cuentas.length !== 1) {
      // No revocar la sesión válida por un intento con cookie obsoleta;
      // así no se permite un cierre forzado desde otra pestaña o cliente.
      throw new UnauthorizedException('Refresh caducado, reemplazado o inválido');
    }
    this.guardarCookie(res, cuentas[0].id_usuario, secretoNuevo);
    return this.acceso(cuentas[0], resumenNuevo);
  }

  async cerrar(req: Request, res: Response) {
    const actual = leerCookie(req.headers.cookie);
    if (actual) {
      await this.db.query(
        `UPDATE usuario SET refresh_token_hash = NULL, refresh_token_expira_en = NULL
         WHERE id_usuario = $1 AND refresh_token_hash = $2`,
        [actual.id, hash(actual.secreto)],
      );
    }
    this.borrarCookie(res);
    return { message: 'Sesión finalizada' };
  }
}
