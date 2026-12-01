// Tema activo (claro o alto contraste) disponible en toda la app
import { createContext, ReactNode, useContext, useState } from 'react';
import { Colores, NombreTema, temas } from './tema';

type ValorTema = {
  nombre: NombreTema;
  colores: Colores;
  cambiarTema: (nombre: NombreTema) => void;
};

const TemaContexto = createContext<ValorTema>({
  nombre: 'claro',
  colores: temas.claro,
  cambiarTema: () => {},
});

export function TemaProveedor({ children }: { children: ReactNode }) {
  const [nombre, setNombre] = useState<NombreTema>('claro');
  return (
    <TemaContexto.Provider value={{ nombre, colores: temas[nombre], cambiarTema: setNombre }}>
      {children}
    </TemaContexto.Provider>
  );
}

export function useTema() {
  return useContext(TemaContexto);
}
