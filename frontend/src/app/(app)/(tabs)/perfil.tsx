// Perfil: datos de la cuenta y menú (planes, configuraciones, privacidad, créditos, cerrar sesión)
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import * as auth from '@/api/auth';
import * as planes from '@/api/planes';
import * as publicaciones from '@/api/publicaciones';
import * as solicitudes from '@/api/solicitudes';
import Avatar from '@/componentes/base/Avatar';
import FilaMenu from '@/componentes/base/FilaMenu';
import Icono from '@/componentes/base/Icono';
import Tarjeta from '@/componentes/base/Tarjeta';
import Texto from '@/componentes/base/Texto';
import Contenedor from '@/componentes/estructura/Contenedor';
import { useSesion } from '@/sesion/SesionContexto';
import { espacio } from '@/tema/tema';
import { useCarga } from '@/utilidades/useCarga';

// Números del perfil con las rutas que ya existen
async function cargarResumen() {
  const [mias, enviadas, suscripcion] = await Promise.all([
    publicaciones.mias(),
    solicitudes.mias('renter'),
    planes.miSuscripcion().catch(() => null),
  ]);
  return {
    activas: mias.filter((p) => p.status === 'ACTIVE').length,
    completados: enviadas.filter((s) => s.status === 'COMPLETED').length,
    suscripcion,
  };
}

function Dato({ nombre, valor, onPress }: { nombre: string; valor: string; onPress?: () => void }) {
  const contenido = (
    <>
      <Texto color="ink2">{nombre}</Texto>
      <Texto variante="titulo-3" color={onPress ? 'brandInk' : 'ink'}>{valor}</Texto>
    </>
  );
  if (!onPress) return <View style={estilos.dato}>{contenido}</View>;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${nombre}: ${valor}. Ver en Solicitudes`} style={estilos.dato}>
      {contenido}
    </Pressable>
  );
}

export default function Perfil() {
  const { perfil } = useSesion();
  const { datos } = useCarga(cargarResumen, true);
  if (!perfil) return null;
  const persona = perfil.role === 'PERSON';
  const nombre = persona ? `${perfil.name} ${perfil.lastName ?? ''}`.trim() : perfil.name;
  const limite = datos?.suscripcion?.plan.maxActiveListings;

  return (
    <Contenedor enPestana titulo="Perfil" volver={false}>
      <View style={estilos.cabecera}>
        <Avatar nombre={nombre} negocio={!persona} tam={88} />
        <Texto variante="titulo-1" accessibilityRole="header" style={estilos.centro}>{nombre}</Texto>
        <View style={estilos.verificado}>
          <Icono nombre="shield-checkmark-outline" color="brandInk" tam={16} />
          <Texto variante="etiqueta-campo" color="brandInk">Correo verificado</Texto>
        </View>
      </View>

      <Tarjeta>
        <Dato nombre="Tipo de cuenta" valor={persona ? 'Persona' : 'Empresa'} />
        {!persona && datos?.suscripcion && <Dato nombre="Plan" valor={datos.suscripcion.plan.name} />}
        {persona && <Dato nombre="Alquileres completados" valor={datos ? String(datos.completados) : '…'}
          onPress={() => router.navigate({ pathname: '/solicitudes', params: { filtro: 'historial' } })} />}
        <Dato nombre="Publicaciones activas"
          valor={!datos ? '…' : limite ? `${datos.activas} de ${limite}` : String(datos.activas)} />
        <Dato nombre="Correo" valor={perfil.email} />
      </Tarjeta>
      <Texto variante="pista" color="ink2">Tu correo y tu dirección de recogida no se muestran en tus publicaciones.</Texto>

      <Tarjeta style={estilos.menu}>
        {!persona && <FilaMenu texto="Planes" icono="card-outline" onPress={() => router.push('/plan')} />}
        <FilaMenu texto="Configuraciones" icono="settings-outline" onPress={() => router.push('/configuraciones')} />
        <FilaMenu texto="Privacidad y datos" icono="lock-closed-outline" onPress={() => router.push('/privacidad')} />
        <FilaMenu texto="Créditos de las fotos" icono="images-outline" onPress={() => router.push('/creditos')} />
        <FilaMenu texto="Cerrar sesión" icono="log-out-outline" onPress={auth.salir} ultima />
      </Tarjeta>
    </Contenedor>
  );
}

const estilos = StyleSheet.create({
  cabecera: { alignItems: 'center', gap: espacio[2], paddingTop: espacio[2] },
  centro: { textAlign: 'center' },
  verificado: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  dato: { flexDirection: 'row', justifyContent: 'space-between', gap: espacio[3], flexWrap: 'wrap' },
  menu: { padding: 0, gap: 0, overflow: 'hidden' },
});
