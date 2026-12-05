// Privacidad y datos: qué datos tiene la cuenta y la opción de eliminarla (HU 4)
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import Boton from '@/componentes/base/Boton';
import Tarjeta from '@/componentes/base/Tarjeta';
import Texto from '@/componentes/base/Texto';
import Contenedor from '@/componentes/estructura/Contenedor';
import { useSesion } from '@/sesion/SesionContexto';

function Dato({ nombre, valor }: { nombre: string; valor?: string }) {
  if (!valor) return null;
  return (
    <View style={estilos.dato}>
      <Texto variante="pista" color="ink2">{nombre}</Texto>
      <Texto>{valor}</Texto>
    </View>
  );
}

export default function Privacidad() {
  const { perfil } = useSesion();
  if (!perfil) return null;
  return (
    <Contenedor titulo="Privacidad y datos">
      <Texto color="ink2">Estos son los datos de tu cuenta. Solo los usamos para operar Circula (Ley 1581 de 2012).</Texto>
      <Tarjeta>
        <Texto variante="titulo-3">Tus datos</Texto>
        <Dato nombre={perfil.role === 'PERSON' ? 'Nombre' : 'Nombre del negocio'}
          valor={`${perfil.name} ${perfil.lastName ?? ''}`.trim()} />
        <Dato nombre="Correo" valor={perfil.email} />
        <Dato nombre="Cédula" valor={perfil.personalId} />
        <Dato nombre="NIT" valor={perfil.nit} />
      </Tarjeta>
      <Tarjeta>
        <Texto variante="titulo-3">Eliminar tu cuenta</Texto>
        <Texto color="ink2">Tu perfil y tus publicaciones dejan de verse. Antes te mostramos qué cambia.</Texto>
        <Boton texto="Eliminar mi cuenta" variante="destructivo" onPress={() => router.push('/eliminar-cuenta')} />
      </Tarjeta>
    </Contenedor>
  );
}

const estilos = StyleSheet.create({
  dato: { gap: 2 },
});
