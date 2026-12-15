// Cliente HTTP para la API del Lab 04. JWT solo en memoria; no hay refresh ni cookies.
export type Perfil = { id_usuario?: string; username: string; roles: string[] };
export type PersonaDatos = { nombres: string; apellidos: string; identificacion: string; correo: string; telefono?: string | null; estado: boolean };
export type Persona = PersonaDatos & { id_persona: string };
export type RolDatos = { nombre: string; descripcion?: string | null; estado: boolean };
export type Rol = RolDatos & { id_rol: string };
export type UsuarioAdmin = { id_usuario?: string; id_persona?: string; username?: string; nombres?: string; apellidos?: string; correo_verificado?: boolean };
export type Registro = { nombres: string; apellidos: string; identificacion: string; correo: string; username: string; password: string };
type SesionNueva = { access_token: string; token_type: string; expires_in: string };
export class ApiError extends Error {
  public readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}
let tokenEnMemoria: string | null = null;
const oyentes = new Set<(token: string | null) => void>();
export function observarToken(fn: (token: string | null) => void): () => void {
  oyentes.add(fn); fn(tokenEnMemoria); return () => { oyentes.delete(fn); };
}
export function establecerToken(valor: string | null) { tokenEnMemoria = valor; oyentes.forEach(fn => fn(valor)); }
function mensajeError(data: unknown, status: number): string {
  if (data && typeof data === 'object' && 'message' in data) {
    const m = data.message;
    if (typeof m === 'string') return m;
    if (Array.isArray(m)) return m.map(String).join('; ');
  }
  return `No se completó la operación (HTTP ${status}).`;
}
async function lectura<T>(ruta: string, metodo: 'GET'|'POST'|'PATCH'|'DELETE' = 'GET', datos?: object, protegido = false): Promise<T> {
  const cabeceras: Record<string, string> = {};
  const tokenSolicitud = tokenEnMemoria;
  if (datos) cabeceras['Content-Type'] = 'application/json';
  if (protegido && tokenSolicitud) cabeceras.Authorization = `Bearer ${tokenSolicitud}`;
  let respuesta: Response;
  try {
    respuesta = await fetch(ruta, { method: metodo, headers: cabeceras, credentials: 'omit', ...(datos ? {body: JSON.stringify(datos)} : {}) });
  } catch { throw new ApiError(0, 'No se pudo contactar NestJS. Compruebe localhost:3000.'); }
  if (respuesta.status === 401 && protegido && tokenSolicitud === tokenEnMemoria) establecerToken(null);
  // DELETE puede retornar 204 sin cuerpo. Leer primero texto evita un error de JSON vacío.
  const texto = await respuesta.text();
  let contenido: unknown = texto || undefined;
  if (texto && respuesta.headers.get('content-type')?.includes('application/json')) {
    try { contenido = JSON.parse(texto); } catch { throw new ApiError(respuesta.status, 'Respuesta JSON inválida.'); }
  }
  if (!respuesta.ok) throw new ApiError(respuesta.status, mensajeError(contenido, respuesta.status));
  return contenido as T;
}
const rutaId = (base: string, id: string) => `${base}/${encodeURIComponent(id)}`;
export const api = {
  registrar: (datos: Registro) => lectura('/auth/registro', 'POST', datos),
  verificar: (username: string, codigo: string) => lectura('/auth/verificar', 'POST', {username, codigo}),
  reenviar: (username: string) => lectura('/auth/reenviar', 'POST', {username}),
  login: async (username: string, password: string) => {
    const sesion = await lectura<SesionNueva>('/auth/login', 'POST', {username, password});
    if (!sesion?.access_token) throw new ApiError(200, 'La API no devolvió el JWT esperado.');
    establecerToken(sesion.access_token); return sesion;
  },
  perfil: () => lectura<Perfil>('/auth/perfil', 'GET', undefined, true),
  usuarios: () => lectura<unknown>('/auth/admin/usuarios', 'GET', undefined, true),
  personas: () => lectura<Persona[]>('/persona', 'GET', undefined, true),
  persona: (id: string) => lectura<Persona>(rutaId('/persona', id), 'GET', undefined, true),
  crearPersona: (datos: PersonaDatos) => lectura<Persona>('/persona', 'POST', datos, true),
  actualizarPersona: (id: string, datos: Partial<PersonaDatos>) => lectura<Persona>(rutaId('/persona', id), 'PATCH', datos, true),
  eliminarPersona: (id: string) => lectura<unknown>(rutaId('/persona', id), 'DELETE', undefined, true),
  roles: () => lectura<Rol[]>('/rol', 'GET', undefined, true),
  rol: (id: string) => lectura<Rol>(rutaId('/rol', id), 'GET', undefined, true),
  crearRol: (datos: RolDatos) => lectura<Rol>('/rol', 'POST', datos, true),
  actualizarRol: (id: string, datos: Partial<RolDatos>) => lectura<Rol>(rutaId('/rol', id), 'PATCH', datos, true),
  eliminarRol: (id: string) => lectura<unknown>(rutaId('/rol', id), 'DELETE', undefined, true),
  logout: () => establecerToken(null),
};
export function listarUsuarios(respuesta: unknown): UsuarioAdmin[] {
  if (Array.isArray(respuesta)) return respuesta as UsuarioAdmin[];
  if (respuesta && typeof respuesta === 'object' && 'usuarios' in respuesta && Array.isArray(respuesta.usuarios)) return respuesta.usuarios as UsuarioAdmin[];
  throw new Error('Formato inesperado en el listado de usuarios.');
}
