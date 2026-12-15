import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { api, ApiError } from './api';
import type { Registro } from './api';
import { SesionProvider, useSesion } from './sesion';
import './index.css';
import { AdminPage } from './Administracion';

function describir(error: unknown): string {
  return error instanceof ApiError ? `HTTP ${error.status || 'sin conexión'}: ${error.message}` : 'Error inesperado.';
}
const inicial: Registro = { nombres:'', apellidos:'', identificacion:'', correo:'', username:'', password:'' };

type Vista = 'registro'|'verificar'|'login'|'perfil'|'admin';
type Navegar = (vista: Vista, username?: string) => void;
function Contenedor({ir,children}:{ir:Navegar;children:ReactNode}) {
  const { perfil, salir } = useSesion();
  return <div className="app">
    <header className="barra">
      <div className="marca"><span className="marca-icono">B</span><div><strong>Sistema Bibliotecario</strong><small>Lab 05 · React + NestJS · JWT</small></div></div>
      <div className="sesion">{perfil ? `Cuenta: ${perfil.username}` : 'Visitante'}
        {perfil && <button className="boton-texto" onClick={() => { salir(); ir('login'); }}>Cerrar sesión</button>}
      </div>
    </header>
    <div className="contenedor">
      <aside className="menu"><p className="menu-titulo">NAVEGACIÓN</p>
        <button type="button" className="menu-item" onClick={()=>ir('registro')}>Registro</button>
        <button type="button" className="menu-item" onClick={()=>ir('verificar')}>Verificar correo</button>
        <button type="button" className="menu-item" onClick={()=>ir('login')}>Iniciar sesión</button>
        <button type="button" className="menu-item" onClick={()=>ir('perfil')}>Mi perfil</button>
        <button type="button" className="menu-item" onClick={()=>ir('admin')}>Administración</button>
        <div className="menu-ayuda"><strong>Protección real</strong><p>React controla la navegación. NestJS verifica JWT y roles en cada API.</p></div>
      </aside>
      <main className="contenido">{children}<footer className="pie">Microservicio de Identidad · Evolución funcional y de seguridad</footer></main>
    </div>
  </div>;
}
function Titulo({etiqueta,children}:{etiqueta:string;children:ReactNode}){
  return <div className="intro"><div><div className="etiqueta">{etiqueta}</div><h1>{children}</h1></div><span className="estado">API /auth</span></div>;
}
function Aviso({texto,error=false}:{texto:string;error?:boolean}){
  return texto ? <div role={error?'alert':'status'} className={`mensaje ${error?'error':'correcto'}`}>{texto}</div> : null;
}

function RegistroPage({ir}:{ir:Navegar}) {
  const [datos,setDatos] = useState<Registro>(inicial);
  const [mensaje,setMensaje] = useState('');
  const [ocupado,setOcupado] = useState(false);
  const guardar = async (e:FormEvent<HTMLFormElement>) => {
    e.preventDefault();setOcupado(true);setMensaje('');
    try {
      await api.registrar(datos);
      ir('verificar', datos.username);
    } catch (err) { setMensaje(describir(err)); }
    finally { setOcupado(false); }
  };
  return <><Titulo etiqueta="REGISTRO INTEGRADO">Registro de lector</Titulo>
    <Aviso texto={mensaje} error/>
    <section className="tarjeta"><h2>Datos personales y de acceso</h2>
      <p>NestJS creará Persona, Usuario y UsuarioRol con rol LECTOR en una transacción.</p>
      <form className="formulario" onSubmit={e=>void guardar(e)}>
        <div className="rejilla-dos">
          <label>Nombres<input required maxLength={100} value={datos.nombres} onChange={e=>setDatos({...datos,nombres:e.target.value})}/></label>
          <label>Apellidos<input required maxLength={100} value={datos.apellidos} onChange={e=>setDatos({...datos,apellidos:e.target.value})}/></label>
          <label>Identificación<input required maxLength={20} value={datos.identificacion} onChange={e=>setDatos({...datos,identificacion:e.target.value})}/></label>
          <label>Correo<input type="email" required maxLength={150} value={datos.correo} onChange={e=>setDatos({...datos,correo:e.target.value})}/></label>
          <label>Usuario<input required maxLength={50} value={datos.username} onChange={e=>setDatos({...datos,username:e.target.value})}/></label>
        </div>
        <label>Contraseña<input type="password" required minLength={8} value={datos.password} onChange={e=>setDatos({...datos,password:e.target.value})}/></label>
        <button className="principal" type="submit" disabled={ocupado}>{ocupado?'Registrando…':'Registrar lector'}</button>
      </form>
    </section></>;
}
function VerificarPage({ir,usuario}:{ir:Navegar;usuario:string}) {
  const [username,setUsername] = useState(usuario);
  const [codigo,setCodigo] = useState('');
  const [mensaje,setMensaje] = useState('');const [ocupado,setOcupado] = useState(false);
  const verificar = async (e:FormEvent<HTMLFormElement>)=>{
    e.preventDefault();setMensaje('');setOcupado(true);
    try { await api.verificar(username.trim(),codigo.trim()); ir('login', username); }
    catch(err){setMensaje(describir(err));} finally{setOcupado(false);}
  };
  const reenviar = async ()=>{setOcupado(true);try{await api.reenviar(username);setMensaje('Consulte el mensaje más reciente en Mailpit.');}catch(e){setMensaje(describir(e));}finally{setOcupado(false);}};
  return <><Titulo etiqueta="VERIFICACIÓN OTP">Verificar correo</Titulo>
    <Aviso texto={mensaje}/><section className="tarjeta estrecha"><p>El código de seis dígitos llega a Mailpit, no a Internet.</p>
      <form className="formulario" onSubmit={e=>void verificar(e)}>
        <label>Usuario<input required value={username} onChange={e=>setUsername(e.target.value)}/></label>
        <label>Código<input required inputMode="numeric" maxLength={6} pattern="[0-9]{6}" value={codigo} onChange={e=>setCodigo(e.target.value.replace(/\D/g,'').slice(0,6))}/></label>
        <button className="principal" disabled={ocupado} type="submit">Validar código</button>
        <button className="secundario" disabled={ocupado||!username.trim()} type="button" onClick={()=>void reenviar()}>Reenviar código</button>
        <a className="enlace" href="http://localhost:8025" target="_blank" rel="noreferrer">Abrir Mailpit</a>
      </form></section></>;
}
function LoginPage({ir,usuario}:{ir:Navegar;usuario:string}){
  const {ingresar} = useSesion();
  const [username,setUsername] = useState(usuario);
  const [password,setPassword] = useState('');const [error,setError] = useState('');const [ocupado,setOcupado]=useState(false);
  async function hacerLogin(e:FormEvent<HTMLFormElement>){
    e.preventDefault();setError('');setOcupado(true);
    try {await ingresar(username.trim(),password);setPassword('');ir('perfil');}
    catch(err){setError(describir(err));}finally{setOcupado(false);}
  }
  return <><Titulo etiqueta="AUTENTICACIÓN JWT">Iniciar sesión</Titulo><Aviso texto={error} error/>
    <section className="tarjeta estrecha"><p>El backend valida la contraseña y el correo. React conserva el JWT solo en memoria.</p>
      <form className="formulario" onSubmit={e=>void hacerLogin(e)}>
        <label>Usuario<input required autoComplete="username" value={username} onChange={e=>setUsername(e.target.value)}/></label>
        <label>Contraseña<input type="password" required autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)}/></label>
        <button className="principal" disabled={ocupado} type="submit">{ocupado?'Validando…':'Ingresar'}</button>
      </form>
    </section></>;
}

function PerfilPage(){
  const {perfil}=useSesion();
  const [mensaje,setMensaje]=useState('');
  async function comprobar(){try{await api.usuarios();setMensaje('HTTP 200: permiso administrativo.');}catch(e){setMensaje(describir(e));}}
  return <><Titulo etiqueta="SESIÓN VERIFICADA">Mi perfil</Titulo><section className="tarjeta estrecha"><h2>Usuario autenticado</h2>
    <dl className="perfil"><dt>Usuario</dt><dd>{perfil?.username}</dd><dt>Identificador</dt><dd>{perfil?.id_usuario??'—'}</dd><dt>Roles</dt><dd>{perfil?.roles.join(', ')}</dd></dl>
    <p className="nota">El JWT se conserva en memoria. Al recargar F5 o cerrar sesión debes volver a ingresar.</p>
    <button className="secundario" onClick={()=>void comprobar()}>Comprobar autorización del backend</button>
    <Aviso texto={mensaje}/>
  </section></>;
}
function Pantallas(){
  const [vista,setVista]=useState<Vista>('registro');
  const [usuario,setUsuario]=useState('');
  const {token,perfil}=useSesion();
  const ir:Navegar=(siguiente,nombre)=>{if(nombre!==undefined)setUsuario(nombre);setVista(siguiente);};
  const actual=vista==='perfil'&&(!token||!perfil)?'login':vista;
  return <Contenedor ir={ir}>{actual==='registro'?<RegistroPage ir={ir}/>:
    actual==='verificar'?<VerificarPage ir={ir} usuario={usuario}/>:
    actual==='login'?<LoginPage ir={ir} usuario={usuario}/>:
    actual==='perfil'?<PerfilPage/>:<AdminPage/>}</Contenedor>;
}
export default function App(){return <SesionProvider><Pantallas/></SesionProvider>;}
