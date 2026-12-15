import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { api, observarToken } from './api';
import type { Perfil } from './api';
type Sesion = { token: string | null; perfil: Perfil | null; ingresar: (usuario: string, clave: string) => Promise<void>; salir: () => void };
const Contexto = createContext<Sesion | null>(null);
export function SesionProvider({children}: {children: ReactNode}) {
  const [token, setToken] = useState<string | null>(null);
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  useEffect(() => observarToken(valor => {setToken(valor); if (!valor) setPerfil(null);}), []);
  async function ingresar(usuario: string, clave: string) {
    api.logout();
    try { await api.login(usuario, clave); setPerfil(await api.perfil()); }
    catch (e) { api.logout(); throw e; }
  }
  function salir() { api.logout(); setPerfil(null); }
  return <Contexto.Provider value={{token, perfil, ingresar, salir}}>{children}</Contexto.Provider>;
}
// El contexto se comparte entre las vistas; este hook no es un componente.
// eslint-disable-next-line react-refresh/only-export-components
export function useSesion(): Sesion {
  const contexto = useContext(Contexto);
  if (!contexto) throw new Error('SesionProvider no configurado');
  return contexto;
}
