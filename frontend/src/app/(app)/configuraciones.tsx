// Configuraciones: tema de alto contraste (accesibilidad del Hito 2)
import { Pressable, StyleSheet, Switch, View } from 'react-native';
import Tarjeta from '@/componentes/base/Tarjeta';
import Texto from '@/componentes/base/Texto';
import Contenedor from '@/componentes/estructura/Contenedor';
import { espacio } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';

export default function Configuraciones() {
  const { nombre, cambiarTema, colores } = useTema();
  const altoContraste = nombre === 'contraste-claro';
  const cambiar = () => cambiarTema(altoContraste ? 'claro' : 'contraste-claro');
  return (
    <Contenedor titulo="Configuraciones">
      <Texto variante="titulo-2" accessibilityRole="header">Accesibilidad</Texto>
      <Tarjeta>
        {/* Toda la fila se puede tocar, así el área de toque es grande */}
        <Pressable onPress={cambiar} style={estilos.fila} accessibilityRole="switch"
          accessibilityLabel="Alto contraste" accessibilityState={{ checked: altoContraste }}>
          <View style={estilos.flex}>
            <Texto variante="titulo-3">Alto contraste</Texto>
            <Texto variante="pista" color="ink2">Colores más fuertes, fondo blanco y bordes negros.</Texto>
          </View>
          {/* El toque lo recibe la fila; el interruptor solo se muestra */}
          <View pointerEvents="none">
            <Switch
              value={altoContraste}
              onValueChange={cambiar}
              accessibilityLabel="Alto contraste"
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              trackColor={{ false: colores.track, true: colores.brand }}
              thumbColor={colores.thumb}
            />
          </View>
        </Pressable>
      </Tarjeta>
    </Contenedor>
  );
}

const estilos = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', gap: espacio[3], minHeight: 44 },
  flex: { flex: 1, gap: 2 },
});
