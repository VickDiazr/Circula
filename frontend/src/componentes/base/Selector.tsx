// Selector desplegable: botón con flecha que abre una hoja con las opciones
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { espacio, radio, toque } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';
import Hoja from './Hoja';
import Icono from './Icono';
import Texto from './Texto';

type Opcion<T> = { valor: T; texto: string };

type Props<T> = {
  etiqueta: string; // para lectores de pantalla y título de la hoja
  opciones: Opcion<T>[];
  valor: T;
  onCambiar: (valor: T) => void;
  ancho?: boolean; // ocupa todo el ancho, como un campo de formulario
  error?: boolean;
};

export default function Selector<T>({ etiqueta, opciones, valor, onCambiar, ancho, error }: Props<T>) {
  const { colores } = useTema();
  const [abierto, setAbierto] = useState(false);
  const actual = opciones.find((o) => o.valor === valor);

  function elegir(v: T) {
    onCambiar(v);
    setAbierto(false);
  }

  return (
    <>
      <Pressable
        onPress={() => setAbierto(true)}
        accessibilityRole="button"
        accessibilityLabel={`${etiqueta}: ${actual?.texto ?? 'sin elegir'}`}
        style={[
          estilos.boton,
          ancho ? estilos.ancho : estilos.pildora,
          { backgroundColor: colores.surface, borderColor: error ? colores.alerta : colores.edge },
        ]}
      >
        <Texto variante={ancho ? 'cuerpo' : 'etiqueta-campo'} color={actual ? 'ink' : 'ink3'} style={ancho && estilos.flex}>
          {actual?.texto ?? 'Elige una opción'}
        </Texto>
        <Icono nombre="caret-down" tam={16} />
      </Pressable>
      <Hoja visible={abierto} titulo={etiqueta} onCerrar={() => setAbierto(false)}>
        {opciones.map((o) => {
          const elegida = o.valor === valor;
          return (
            <Pressable key={o.texto} onPress={() => elegir(o.valor)} accessibilityRole="radio"
              accessibilityState={{ checked: elegida }}
              style={[estilos.opcion, { borderColor: elegida ? colores.brand : colores.line, backgroundColor: elegida ? colores.tintSoft : colores.surface }]}>
              <Texto variante="titulo-3" style={estilos.flex}>{o.texto}</Texto>
              {elegida && <Icono nombre="checkmark" color="brandInk" />}
            </Pressable>
          );
        })}
      </Hoja>
    </>
  );
}

const estilos = StyleSheet.create({
  boton: { flexDirection: 'row', alignItems: 'center', gap: espacio[2], minHeight: toque.minimo, borderWidth: 1.5 },
  pildora: { alignSelf: 'flex-start', borderRadius: radio.pill, paddingHorizontal: espacio[4] },
  ancho: { borderRadius: radio.md, paddingHorizontal: espacio[3], minHeight: toque.minimo + 4, borderWidth: 2 },
  flex: { flex: 1 },
  opcion: {
    flexDirection: 'row', alignItems: 'center', minHeight: toque.principal, paddingHorizontal: espacio[4],
    borderWidth: 1.5, borderRadius: radio.lg,
  },
});
