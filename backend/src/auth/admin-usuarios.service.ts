import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';

export type EstadoActualizado = { id_usuario: string; username: string; estado: boolean };

@Injectable()
export class AdminUsuariosService {
  constructor(private readonly db: DataSource) {}

  async listar() {
    return this.db.query(`SELECT u.id_usuario, u.username, u.estado, u.correo_verificado,
           p.nombres, p.apellidos, p.correo
         FROM usuario u JOIN persona p ON p.id_persona = u.id_persona
         ORDER BY u.username`);
  }

  async cambiarEstado(id: string, estado: boolean, idActor: string): Promise<EstadoActualizado> {
    if (!estado && id === idActor) {
      throw new ConflictException('No puede desactivar su propia cuenta administrativa');
    }
    // Una instrucción SQL actualiza el estado e invalida la sesión renovable.
    const filas: EstadoActualizado[] = await this.db.query(
      `UPDATE usuario SET estado = $1,
          refresh_token_hash = CASE WHEN $1 = FALSE THEN NULL ELSE refresh_token_hash END,
          refresh_token_expira_en = CASE WHEN $1 = FALSE THEN NULL ELSE refresh_token_expira_en END
       WHERE id_usuario = $2
       RETURNING id_usuario, username, estado`, [estado, id],
    );
    if (filas.length !== 1) throw new NotFoundException('Usuario no encontrado');
    return filas[0];
  }
}
