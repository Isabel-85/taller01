import { useState } from 'react';
import type { FormEvent } from 'react';
import { api, ApiError, listarUsuarios } from './api';
import type { Persona, PersonaDatos, Rol, RolDatos, UsuarioAdmin } from './api';
import { useSesion } from './sesion';

const personaVacia: PersonaDatos = {nombres:'',apellidos:'',identificacion:'',correo:'',telefono:'',estado:true};
const rolVacio: RolDatos = {nombre:'',descripcion:'',estado:true};
const reservado = (nombre: string) => ['LECTOR','ADMINISTRADOR'].includes(nombre.trim().toUpperCase());
const errorTexto = (e: unknown) => e instanceof ApiError ? `HTTP ${e.status || 'sin conexión'}: ${e.message}` : e instanceof Error ? e.message : 'Error inesperado.';

export function AdminPage() {
  const {token, perfil} = useSesion();
  const esAdmin = Boolean(token && perfil?.roles.includes('ADMINISTRADOR'));
  // Al cambiar la cuenta o perder el JWT se desmontan formularios y resultados privados.
  return <AdminContenido key={esAdmin ? `admin-${perfil?.id_usuario ?? perfil?.username}` : token ? 'lector' : 'visitante'} esAdmin={esAdmin} />;
}
function AdminContenido({esAdmin}:{esAdmin:boolean}) {
  const [vista,setVista] = useState<'usuarios'|'personas'|'roles'>('usuarios');
  const [usuarios,setUsuarios] = useState<UsuarioAdmin[]>([]);
  const [personas,setPersonas] = useState<Persona[]>([]);
  const [roles,setRoles] = useState<Rol[]>([]);
  const [creadas,setCreadas] = useState<string[]>([]);
  const [ocupado,setOcupado] = useState(false);
  const [aviso,setAviso] = useState({texto:'',error:false});
  const [editorPersona,setEditorPersona] = useState<{id?:string; datos:PersonaDatos; original?:Persona; correoEditable:boolean}|null>(null);
  const [editorRol,setEditorRol] = useState<{id?:string; datos:RolDatos; original?:Rol}|null>(null);
  function bien(texto:string){setAviso({texto,error:false});}
  async function ejecutar(fn:()=>Promise<void>){setOcupado(true);setAviso({texto:'',error:false});try{await fn();}catch(e){setAviso({texto:errorTexto(e),error:true});}finally{setOcupado(false);}}
  async function cargarUsuarios(){await ejecutar(async()=>{setUsuarios(listarUsuarios(await api.usuarios()));setVista('usuarios');bien('HTTP 200: usuarios consultados.');});}
  async function cargarPersonas(){await ejecutar(async()=>{setPersonas(await api.personas());setVista('personas');setEditorPersona(null);bien('HTTP 200: personas consultadas.');});}
  async function cargarRoles(){await ejecutar(async()=>{setRoles(await api.roles());setVista('roles');setEditorRol(null);bien('HTTP 200: roles consultados.');});}
  async function editarPersona(id:string){await ejecutar(async()=>{
    const p=await api.persona(id);
    const cuentas=listarUsuarios(await api.usuarios());
    // El listado antiguo no devuelve id_persona. En ese caso no es posible distinguir cuentas vinculadas.
    const relacionConocida=cuentas.every(u=>typeof u.id_persona==='string' && u.id_persona.length>0);
    const posibleCuenta=cuentas.some(u=>u.id_persona===id || (!u.id_persona && (!u.nombres || !u.apellidos || (u.nombres===p.nombres && u.apellidos===p.apellidos))));
    const correoEditable=!posibleCuenta && (relacionConocida || creadas.includes(id));
    setEditorPersona({id,original:p,correoEditable,datos:{nombres:p.nombres,apellidos:p.apellidos,identificacion:p.identificacion,correo:p.correo,telefono:p.telefono??'',estado:p.estado}});
    bien('HTTP 200: persona recuperada para edición.');
  });}
  async function guardarPersona(e:FormEvent<HTMLFormElement>){e.preventDefault();if(!editorPersona)return;const {id,datos,original,correoEditable}=editorPersona;
    await ejecutar(async()=>{
      const d={...datos,nombres:datos.nombres.trim(),apellidos:datos.apellidos.trim(),identificacion:datos.identificacion.trim(),correo:datos.correo.trim(),telefono:datos.telefono?.trim()||null};
      if(!id){const nueva=await api.crearPersona(d);if(nueva?.id_persona)setCreadas(prev=>[...prev,nueva.id_persona]);}else if(original){
        const cambios:Partial<PersonaDatos>={};
        if(d.nombres!==original.nombres)cambios.nombres=d.nombres;
        if(d.apellidos!==original.apellidos)cambios.apellidos=d.apellidos;
        if(d.identificacion!==original.identificacion)cambios.identificacion=d.identificacion;
        if(correoEditable && d.correo!==original.correo)cambios.correo=d.correo;
        if(d.telefono!==(original.telefono??null))cambios.telefono=d.telefono;
        if(d.estado!==original.estado)cambios.estado=d.estado;
        if(!Object.keys(cambios).length){bien('No hay cambios para guardar.');return;}
        await api.actualizarPersona(id,cambios);
      }
      setEditorPersona(null);bien(id?'Persona actualizada (PATCH).':'Persona creada (POST). No se creó una cuenta.');
      setPersonas(await api.personas());
    });
  }
  async function eliminarPersona(p:Persona){if(!window.confirm(`¿Eliminar definitivamente la persona ${p.nombres} ${p.apellidos}? Use solo registros de prueba sin cuenta asociada.`))return;
    await ejecutar(async()=>{
      const cuentas=listarUsuarios(await api.usuarios());
      if(cuentas.some(u=>u.id_persona===p.id_persona || (!u.id_persona && (!u.nombres || !u.apellidos || (u.nombres===p.nombres && u.apellidos===p.apellidos)))))throw new Error('La persona tiene una cuenta asociada. No se puede eliminar desde esta práctica.');
      if(!creadas.includes(p.id_persona) && !cuentas.every(u=>typeof u.id_persona==='string' && u.id_persona.length>0))throw new Error('No se puede comprobar la relación Persona–Usuario. Para esta práctica elimine una persona creada aquí en esta sesión.');
      await api.eliminarPersona(p.id_persona);setEditorPersona(null);bien('Persona eliminada (DELETE).');setPersonas(await api.personas());
    });
  }
  async function editarRol(id:string){await ejecutar(async()=>{const r=await api.rol(id);setEditorRol({id,original:r,datos:{nombre:r.nombre,descripcion:r.descripcion??'',estado:r.estado}});bien('HTTP 200: rol recuperado.');});}
  async function guardarRol(e:FormEvent<HTMLFormElement>){e.preventDefault();if(!editorRol)return;const {id,datos,original}=editorRol;
    await ejecutar(async()=>{const d={...datos,nombre:datos.nombre.trim(),descripcion:datos.descripcion?.trim()||null};
      if(!id){if(reservado(d.nombre))throw new Error('Nombre reservado.');await api.crearRol(d);}
      else if(original){const cambios:Partial<RolDatos>={};if(!reservado(original.nombre)){if(reservado(d.nombre))throw new Error('Nombre reservado.');if(d.nombre!==original.nombre)cambios.nombre=d.nombre;if(d.estado!==original.estado)cambios.estado=d.estado;}if(d.descripcion!==(original.descripcion??null))cambios.descripcion=d.descripcion;if(!Object.keys(cambios).length){bien('No hay cambios para guardar.');return;}await api.actualizarRol(id,cambios);}
      setEditorRol(null);bien(id?'Rol actualizado (PATCH).':'Rol creado (POST).');setRoles(await api.roles());
    });
  }
  async function eliminarRol(r:Rol){if(reservado(r.nombre)||!window.confirm(`¿Eliminar definitivamente el rol ${r.nombre}? Use un rol de prueba no asignado.`))return;await ejecutar(async()=>{await api.eliminarRol(r.id_rol);setEditorRol(null);bien('Rol eliminado (DELETE).');setRoles(await api.roles());});}
  function cambiarPersona<K extends keyof PersonaDatos>(k:K,v:PersonaDatos[K]){setEditorPersona(a=>a?{...a,datos:{...a.datos,[k]:v}}:a);}
  function cambiarRol<K extends keyof RolDatos>(k:K,v:RolDatos[K]){setEditorRol(a=>a?{...a,datos:{...a.datos,[k]:v}}:a);}
  return <><div className="intro"><div><div className="etiqueta">CONTROL DE ACCESO</div><h1>Administración</h1></div><span className="estado">API REST</span></div>
    {aviso.texto && <div role={aviso.error?'alert':'status'} className={`mensaje ${aviso.error?'error':'correcto'}`}>{aviso.texto}</div>}
    <section className="tarjeta"><h2>Usuarios, personas y roles</h2>
      <p>{esAdmin?'Gestiona registros de prueba. El backend valida los permisos de cada petición.':'Consulta de diagnóstico: la API responde 401 sin JWT o 403 si el rol no autoriza.'}</p>
      <div className="acciones"><button className="principal" disabled={ocupado} onClick={()=>void cargarUsuarios()}>Consultar usuarios</button>{esAdmin && <><button className="secundario" disabled={ocupado} onClick={()=>void cargarPersonas()}>Consultar personas</button><button className="secundario" disabled={ocupado} onClick={()=>void cargarRoles()}>Consultar roles</button></>}</div>
      {esAdmin && vista==='usuarios' && <><h3>Usuarios</h3><p>Consulta de cuentas. Registro público en el formulario Registro; no hay API de edición, eliminación ni asignación de roles de usuarios.</p><div className="tabla-scroll"><table><thead><tr><th>Usuario</th><th>Nombre</th><th>Verificado</th></tr></thead><tbody>{usuarios.map((u,i)=><tr key={u.id_usuario??i}><td>{u.username??'—'}</td><td>{[u.nombres,u.apellidos].filter(Boolean).join(' ')||'—'}</td><td>{u.correo_verificado===true?'Sí':u.correo_verificado===false?'No':'—'}</td></tr>)}</tbody></table></div></>}
      {esAdmin && vista==='personas' && <><div className="acciones"><button className="principal" disabled={ocupado} onClick={()=>setEditorPersona({datos:{...personaVacia},correoEditable:true})}>+ Nueva persona</button></div><p>Crear una persona no crea un usuario. Estado de Persona no equivale al estado de su cuenta. Elimine solo personas sin cuenta vinculada.</p><div className="tabla-scroll"><table><thead><tr><th>Nombre</th><th>Identificación</th><th>Correo</th><th>Teléfono</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>{personas.map(p=><tr key={p.id_persona}><td>{p.nombres} {p.apellidos}</td><td>{p.identificacion}</td><td>{p.correo}</td><td>{p.telefono??'—'}</td><td>{p.estado?'Activo':'Inactivo'}</td><td><div className="acciones-fila"><button className="boton-tabla" disabled={ocupado} onClick={()=>void editarPersona(p.id_persona)}>Editar / ver</button><button className="boton-tabla peligro" disabled={ocupado} onClick={()=>void eliminarPersona(p)}>Eliminar</button></div></td></tr>)}</tbody></table></div>
        {editorPersona && <form className="formulario editor" onSubmit={e=>void guardarPersona(e)}><h3>{editorPersona.id?'Editar persona':'Nueva persona'}</h3><div className="rejilla-dos">
          <label>Nombres<input required maxLength={100} value={editorPersona.datos.nombres} onChange={e=>cambiarPersona('nombres',e.target.value)}/></label>
          <label>Apellidos<input required maxLength={100} value={editorPersona.datos.apellidos} onChange={e=>cambiarPersona('apellidos',e.target.value)}/></label>
          <label>Identificación<input required maxLength={20} value={editorPersona.datos.identificacion} onChange={e=>cambiarPersona('identificacion',e.target.value)}/></label>
          <label>Correo<input required type="email" maxLength={150} readOnly={!editorPersona.correoEditable} value={editorPersona.datos.correo} onChange={e=>cambiarPersona('correo',e.target.value)}/></label>
          <label>Teléfono<input maxLength={20} value={editorPersona.datos.telefono??''} onChange={e=>cambiarPersona('telefono',e.target.value)}/></label>
          <label>Estado<select value={String(editorPersona.datos.estado)} onChange={e=>cambiarPersona('estado',e.target.value==='true')}><option value="true">Activo</option><option value="false">Inactivo</option></select></label></div>
          {!editorPersona.correoEditable && <p className="nota">Correo protegido: existe una cuenta vinculada o la API no informa su relación. Cambiar un correo verificado requiere un flujo de reverificación.</p>}
          <div className="acciones"><button className="principal" disabled={ocupado}>Guardar</button><button type="button" className="secundario" disabled={ocupado} onClick={()=>setEditorPersona(null)}>Cancelar</button></div></form>}
      </>}
      {esAdmin && vista==='roles' && <><div className="acciones"><button className="principal" disabled={ocupado} onClick={()=>setEditorRol({datos:{...rolVacio}})}>+ Nuevo rol</button></div><p>LECTOR y ADMINISTRADOR son roles de seguridad reservados. Los roles asignados pueden estar protegidos por claves foráneas.</p><div className="tabla-scroll"><table><thead><tr><th>Nombre</th><th>Descripción</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>{roles.map(r=><tr key={r.id_rol}><td>{r.nombre}</td><td>{r.descripcion??'—'}</td><td>{r.estado?'Activo':'Inactivo'}</td><td><div className="acciones-fila"><button className="boton-tabla" disabled={ocupado} onClick={()=>void editarRol(r.id_rol)}>Editar / ver</button><button className="boton-tabla peligro" disabled={ocupado||reservado(r.nombre)} onClick={()=>void eliminarRol(r)}>Eliminar</button></div></td></tr>)}</tbody></table></div>
        {editorRol && <form className="formulario editor" onSubmit={e=>void guardarRol(e)}><h3>{editorRol.id?'Editar rol':'Nuevo rol'}</h3><label>Nombre<input required maxLength={50} readOnly={Boolean(editorRol.original&&reservado(editorRol.original.nombre))} value={editorRol.datos.nombre} onChange={e=>cambiarRol('nombre',e.target.value)}/></label><label>Descripción<input maxLength={255} value={editorRol.datos.descripcion??''} onChange={e=>cambiarRol('descripcion',e.target.value)}/></label><label>Estado<select disabled={Boolean(editorRol.original&&reservado(editorRol.original.nombre))} value={String(editorRol.datos.estado)} onChange={e=>cambiarRol('estado',e.target.value==='true')}><option value="true">Activo</option><option value="false">Inactivo</option></select></label><div className="acciones"><button className="principal" disabled={ocupado}>Guardar</button><button type="button" className="secundario" disabled={ocupado} onClick={()=>setEditorRol(null)}>Cancelar</button></div></form>}
      </>}
    </section></>;
}
