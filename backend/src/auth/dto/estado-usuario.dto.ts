import { IsBoolean } from 'class-validator';
export class EstadoUsuarioDto {
  @IsBoolean()
  estado!: boolean;
}
