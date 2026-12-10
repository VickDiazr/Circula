// Panel de la empresa: resumen con lo que ya dan las rutas existentes
// (solicitudes por responder, uso del plan y alquileres en curso)
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import * as planes from '@/api/planes';
import * as solicitudes from '@/api/solicitudes';
import Avatar from '@/componentes/base/Avatar';
import BarraUso from '@/componentes/base/BarraUso';
import Boton from '@/componentes/base/Boton';
import EstadoPantalla from '@/componentes/base/EstadoPantalla';
import Icono from '@/componentes/base/Icono';
import Insignia from '@/componentes/base/Insignia';
import Tarjeta from '@/componentes/base/Tarjeta';
import Texto from '@/componentes/base/Texto';
import Contenedor from '@/componentes/estructura/Contenedor';
import { useLetraGrande } from '@/componentes/estructura/useTamano';
import TarjetaSolicitud from '@/componentes/solicitudes/TarjetaSolicitud';
import { useSesion } from '@/sesion/SesionContexto';
import { espacio } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';
import { contarPorLado, enHistorial } from '@/utilidades/estadosSolicitud';
import { useCarga } from '@/utilidades/useCarga';

async function cargarTodo() {
  const [recibidas, suscripcion, lista] = await Promise.all([solicitudes.mias('owner'), planes.miSuscripcion(), planes.ver()]);
  return { recibidas, suscripcion, lista };
}

export default function Panel() {
  const { perfil } = useSesion();
  const { colores } = useTema();
  const grande = useLetraGrande();
  const { datos, cargando, error, recargar } = useCarga(cargarTodo, true);

  let contenido;
  if (cargando && !datos) contenido = <EstadoPantalla tipo="cargando" mensaje="Cargando tu panel…" />;
  else if (error && !datos) contenido = <EstadoPantalla tipo="error" mensaje={error} onReintentar={recargar} />;
  else if (datos && perfil) {
    const { recibidas, suscripcion, lista } = datos;
    const porResponder = contarPorLado(recibidas, 'recibida');
    const enCurso = recibidas.filter((s) => s.status !== 'PENDING' && !enHistorial(s.status));
    const limite = suscripcion.plan.maxActiveListings;
    // Siguiente plan con más publicaciones, para invitar a mejorar
    const mejor = lista.find((p) => p.maxActiveListings === null || (limite !== null && p.maxActiveListings > limite));

    contenido = (
      <>
        <Boton texto="Actualizar" variante="texto" pequeno onPress={recargar} cargando={cargando} style={estilos.actualizar} />
        <Tarjeta style={estilos.fila}>
          <Avatar nombre={perfil.name} negocio />
          <View style={estilos.flex}>
            <Texto variante="titulo-tarjeta">{perfil.name}</Texto>
            <View style={estilos.verificado}>
              <Icono nombre="shield-checkmark-outline" color="brandInk" tam={16} />
              <Texto variante="etiqueta" color="brandInk">Correo verificado</Texto>
            </View>
            {grande && <Insignia texto={`Plan ${suscripcion.plan.name}`} tipo="suave" />}
          </View>
          {!grande && <Insignia texto={`Plan ${suscripcion.plan.name}`} tipo="suave" />}
        </Tarjeta>

        <Tarjeta>
          <View style={estilos.titulo}>
            <Icono nombre="file-tray-outline" tam={24} />
            <Texto variante="titulo-2">
              {porResponder === 0 ? 'Sin solicitudes por responder' : porResponder === 1 ? '1 solicitud espera una acción tuya' : `${porResponder} solicitudes esperan una acción tuya`}
            </Texto>
          </View>
          <Texto color="ink2">
            {porResponder ? 'Responde a tiempo: si no aceptas, las fechas quedan libres.' : 'Cuando alguien quiera alquilar algo tuyo, aparecerá aquí.'}
          </Texto>
          {porResponder > 0 && <Boton texto="Ver solicitudes" onPress={() => router.navigate('/solicitudes')} />}
        </Tarjeta>

        <Tarjeta>
          <View style={[estilos.titulo, grande && estilos.envolver]}>
            <Texto variante="titulo-2" style={estilos.flex}>Publicaciones activas</Texto>
            <Texto variante="titulo-3">
              {limite === null ? `${suscripcion.activeListings} activas` : `${suscripcion.activeListings} de ${limite} activas`}
            </Texto>
          </View>
          <BarraUso usadas={suscripcion.activeListings} limite={limite} />
          <Boton texto="Nueva publicación" variante="secundario" onPress={() => router.push('/publicacion/nueva')} />
        </Tarjeta>

        {mejor && (
          <Tarjeta style={{ backgroundColor: colores.tintSoft, borderColor: colores.brand }}>
            <View style={estilos.titulo}>
              <Icono nombre="star-outline" color="brandInk" />
              <Texto variante="titulo-3">Publica más con el plan {mejor.name}</Texto>
            </View>
            <Texto>
              {mejor.maxActiveListings === null ? 'Publicaciones activas sin límite.' : `Hasta ${mejor.maxActiveListings} publicaciones activas.`}
            </Texto>
            <Boton texto="Ver planes" onPress={() => router.push('/plan')} />
          </Tarjeta>
        )}

        <Texto variante="titulo-2" accessibilityRole="header">En curso</Texto>
        {enCurso.length === 0 ? (
          <Texto color="ink2">No tienes alquileres en curso.</Texto>
        ) : (
          enCurso.map((s) => (
            <TarjetaSolicitud key={s.id} solicitud={s} lado="recibida"
              onPress={() => router.push({ pathname: '/solicitud/[id]', params: { id: s.id, lado: 'recibida' } })} />
          ))
        )}
      </>
    );
  }

  return <Contenedor enPestana titulo="Panel" volver={false}>{contenido}</Contenedor>;
}

const estilos = StyleSheet.create({
  actualizar: { alignSelf: 'flex-end' },
  fila: { flexDirection: 'row', alignItems: 'center', gap: espacio[3] },
  flex: { flex: 1 },
  verificado: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  titulo: { flexDirection: 'row', alignItems: 'center', gap: espacio[2] },
  envolver: { flexWrap: 'wrap' },
});
