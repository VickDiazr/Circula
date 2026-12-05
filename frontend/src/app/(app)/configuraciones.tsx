// Configuraciones: tema de alto contraste (accesibilidad del Hito 2)
import { StyleSheet, Switch, View } from 'react-native';
import Tarjeta from '@/componentes/base/Tarjeta';
import Texto from '@/componentes/base/Texto';
import Contenedor from '@/componentes/estructura/Contenedor';
import { espacio } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';

export default function Configuraciones() {
  const { nombre, cambiarTema, colores } = useTema();
  const altoContraste = nombre === 'contraste-claro';
  return (
    <Contenedor titulo="Configuraciones">
      <Texto variante="titulo-2" accessibilityRole="header">Accesibilidad</Texto>
      <Tarjeta>
        <View style={estilos.fila}>
          <View style={estilos.flex}>
            <Texto variante="titulo-3">Alto contraste</Texto>
            <Texto variante="pista" color="ink2">Colores más fuertes, fondo blanco y bordes negros.</Texto>
          </View>
          <Switch
            value={altoContraste}
            onValueChange={(v) => cambiarTema(v ? 'contraste-claro' : 'claro')}
            accessibilityLabel="Alto contraste"
            trackColor={{ false: colores.track, true: colores.brand }}
            thumbColor={colores.thumb}
          />
        </View>
      </Tarjeta>
    </Contenedor>
  );
}

const estilos = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', gap: espacio[3] },
  flex: { flex: 1, gap: 2 },
});
