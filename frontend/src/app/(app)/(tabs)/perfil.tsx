// Perfil: datos de la cuenta, tema de alto contraste, cerrar sesión y eliminar cuenta (HU 4)
import { router } from 'expo-router';
import { StyleSheet, Switch, View } from 'react-native';
import * as auth from '@/api/auth';
import Boton from '@/componentes/base/Boton';
import Tarjeta from '@/componentes/base/Tarjeta';
import Texto from '@/componentes/base/Texto';
import Contenedor from '@/componentes/estructura/Contenedor';
import { useSesion } from '@/sesion/SesionContexto';
import { espacio } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';

function Dato({ nombre, valor }: { nombre: string; valor?: string }) {
  if (!valor) return null;
  return (
    <View style={estilos.dato}>
      <Texto variante="pista" color="ink2">{nombre}</Texto>
      <Texto>{valor}</Texto>
    </View>
  );
}

export default function Perfil() {
  const { perfil } = useSesion();
  const { nombre, cambiarTema, colores } = useTema();
  if (!perfil) return null;
  const persona = perfil.role === 'PERSON';
  const altoContraste = nombre === 'contraste-claro';

  return (
    <Contenedor enPestana>
      <Texto variante="titulo-1" accessibilityRole="header">
        {persona ? `${perfil.name} ${perfil.lastName ?? ''}` : perfil.name}
      </Texto>

      <Tarjeta>
        <Texto variante="titulo-3">Tus datos</Texto>
        <Dato nombre="Tipo de cuenta" valor={persona ? 'Persona' : 'Empresa'} />
        <Dato nombre="Correo" valor={perfil.email} />
        <Dato nombre="Cédula" valor={perfil.personalId} />
        <Dato nombre="NIT" valor={perfil.nit} />
      </Tarjeta>

      <Tarjeta>
        <View style={estilos.fila}>
          <View style={estilos.flex}>
            <Texto variante="titulo-3">Alto contraste</Texto>
            <Texto variante="pista" color="ink2">Colores más fuertes y bordes negros.</Texto>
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

      {!persona && <Boton texto="Mi plan" variante="secundario" onPress={() => router.push('/plan')} />}
      <Boton texto="Cerrar sesión" variante="secundario" onPress={auth.salir} />
      <Boton texto="Eliminar mi cuenta" variante="destructivo" onPress={() => router.push('/eliminar-cuenta')} />
    </Contenedor>
  );
}

const estilos = StyleSheet.create({
  dato: { gap: 2 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: espacio[3] },
  flex: { flex: 1, gap: 2 },
});
