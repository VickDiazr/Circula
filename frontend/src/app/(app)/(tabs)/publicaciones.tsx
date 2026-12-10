// Mis publicaciones: crear (HU 5), pausar (HU 6), eliminar (HU 7) y reanudar (HU 48)
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { esErrorApi, mensajeDeError } from '@/api/errores';
import * as planes from '@/api/planes';
import * as publicaciones from '@/api/publicaciones';
import * as solicitudes from '@/api/solicitudes';
import { MiListing } from '@/api/tipos';
import Aviso from '@/componentes/base/Aviso';
import BarraUso from '@/componentes/base/BarraUso';
import Boton from '@/componentes/base/Boton';
import BotonTexto from '@/componentes/base/BotonTexto';
import Dialogo from '@/componentes/base/Dialogo';
import EstadoPantalla from '@/componentes/base/EstadoPantalla';
import EtiquetaEstado from '@/componentes/base/EtiquetaEstado';
import Hoja from '@/componentes/base/Hoja';
import Icono from '@/componentes/base/Icono';
import Insignia from '@/componentes/base/Insignia';
import Miniatura from '@/componentes/base/Miniatura';
import Tarjeta from '@/componentes/base/Tarjeta';
import Texto from '@/componentes/base/Texto';
import Contenedor from '@/componentes/estructura/Contenedor';
import Cuadricula from '@/componentes/estructura/Cuadricula';
import { etiquetaPublicacion } from '@/componentes/publicaciones/TarjetaPublicacion';
import { useSesion } from '@/sesion/SesionContexto';
import { espacio, radio } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';
import { formatearPrecio } from '@/utilidades/formato';
import { useCarga } from '@/utilidades/useCarga';
import { useLimitePublicaciones } from '@/utilidades/useLimitePublicaciones';

type Accion = { tipo: 'pausar' | 'eliminar'; publicacion: MiListing };

// Publicaciones propias, solicitudes recibidas (para contar las por responder) y, si es empresa, su plan
async function cargarTodo() {
  const [lista, recibidas, suscripcion] = await Promise.all([
    publicaciones.mias(),
    solicitudes.mias('owner'),
    planes.miSuscripcion().catch(() => null), // las personas no tienen plan
  ]);
  return { lista, recibidas, suscripcion };
}

export default function MisPublicaciones() {
  const { perfil } = useSesion();
  const { colores } = useTema();
  const { datos, cargando, error, recargar } = useCarga(cargarTodo, true);
  const [accion, setAccion] = useState<Accion | null>(null);
  const [trabajando, setTrabajando] = useState<number | null>(null);
  const [aviso, setAviso] = useState<{ tipo: 'error' | 'exito'; texto: string } | null>(null);
  const [limiteLleno, setLimiteLleno] = useState(false);
  const esEmpresa = perfil?.role === 'BUSINESS';
  const { limite, activas, lleno } = useLimitePublicaciones(datos?.lista, datos?.suscripcion);

  useFocusEffect(useCallback(() => () => setAviso(null), []));
  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 5000);
    return () => clearTimeout(t);
  }, [aviso]);

  async function ejecutar(p: MiListing, hacer: () => Promise<unknown>, exito: string) {
    setTrabajando(p.id);
    try {
      await hacer();
      setAviso({ tipo: 'exito', texto: exito });
      recargar();
    } catch (e) {
      if (esErrorApi(e) && e.codigo === 'PLAN_LIMIT') setLimiteLleno(true);
      else setAviso({ tipo: 'error', texto: mensajeDeError(e) });
    }
    setTrabajando(null);
    setAccion(null);
  }

  function confirmar() {
    if (!accion) return;
    const p = accion.publicacion;
    if (accion.tipo === 'pausar') ejecutar(p, () => publicaciones.pausar(p.id), `"${p.title}" quedó pausada.`);
    else ejecutar(p, () => publicaciones.eliminar(p.id), `"${p.title}" se eliminó.`);
  }

  if (cargando && !datos) return <EstadoPantalla tipo="cargando" mensaje="Cargando tus publicaciones…" />;
  if (error && !datos) return <EstadoPantalla tipo="error" mensaje={error} onReintentar={recargar} />;

  const lista = datos?.lista ?? [];
  const sus = datos?.suscripcion;
  const porResponder = (id: number) => (datos?.recibidas ?? []).filter((s) => s.listing.id === id && s.status === 'PENDING').length;

  const pendientes = accion ? porResponder(accion.publicacion.id) : 0;

  function nueva() {
    if (lleno) setLimiteLleno(true);
    else router.push('/publicacion/nueva');
  }

  const encabezado = (
    <View style={estilos.encabezado}>
      {sus ? (
        <Tarjeta>
          <View style={estilos.fila}>
            <Texto variante="titulo-2" style={estilos.flex}>Plan {sus.plan.name}</Texto>
            <Texto variante="titulo-3">{limite === null ? `${activas} activas` : `${activas} de ${limite} activas`}</Texto>
          </View>
          <BarraUso usadas={activas} limite={limite} />
          <Texto color="ink2">
            {limite === null ? 'Publicaciones activas sin límite.' : `Puedes tener hasta ${limite} ${limite === 1 ? 'publicación activa' : 'publicaciones activas'}.`}
          </Texto>
          <Boton texto="Ver planes" onPress={() => router.push('/plan')} />
        </Tarjeta>
      ) : (
        <View style={[estilos.info, { backgroundColor: colores.tintSoft }]}>
          <Icono nombre="information-circle-outline" color="brandInk" />
          <Texto color="tintInk" style={estilos.flex}>Puedes tener 1 alquiler activo a la vez. Pausa uno para activar otro.</Texto>
        </View>
      )}
      {aviso && <Aviso tipo={aviso.tipo} texto={aviso.texto} />}
    </View>
  );

  return (
    <Contenedor enPestana titulo={esEmpresa ? 'Publicaciones' : 'Mis publicaciones'} volver={false} ancho="amplio"
      desplazable={false} style={{ padding: 0 }} accion={{ texto: 'Nueva', onPress: nueva }}>
      <Cuadricula
        datos={lista}
        clave={(p) => String(p.id)}
        encabezado={encabezado}
        recargando={cargando}
        onRecargar={recargar}
        vacio={
          <EstadoPantalla tipo="vacio" titulo="Aún no tienes publicaciones" mensaje="Publica algo que tengas y no uses todos los días."
            accion={{ texto: 'Nueva publicación', onPress: nueva }} />
        }
        render={(p) => {
          const estado = etiquetaPublicacion(p);
          const n = porResponder(p.id);
          return (
            <Tarjeta style={estilos.tarjeta}>
              <Pressable onPress={() => router.push(`/publicacion/${p.id}`)} accessibilityRole="button"
                accessibilityLabel={`${p.title}, ${estado.texto}, ${formatearPrecio(p.pricePerDay)} por día`} style={estilos.fila}>
                <Miniatura foto={p.coverImageUrl ?? undefined} tam={64} />
                <View style={estilos.flex}>
                  <Texto variante="titulo-tarjeta" numberOfLines={2}>{p.title}</Texto>
                  <View style={estilos.insignias}>
                    <Insignia texto="Alquiler" />
                    <EtiquetaEstado texto={estado.texto} tipo={estado.tipo} />
                  </View>
                </View>
              </Pressable>
              <Texto variante="pista" color="ink2">
                Alquiler de {formatearPrecio(p.pricePerDay)} por día. {n === 0 ? 'Sin solicitudes por responder.' : n === 1 ? '1 solicitud por responder.' : `${n} solicitudes por responder.`}
              </Texto>
              <View style={estilos.acciones}>
                {p.status === 'ACTIVE' ? (
                  <BotonTexto texto="Pausar" icono="pause" accessibilityLabel={`Pausar ${p.title}`}
                    onPress={() => setAccion({ tipo: 'pausar', publicacion: p })} />
                ) : (
                  <BotonTexto texto="Activar" icono="play-outline" accessibilityLabel={`Activar ${p.title}`} deshabilitado={trabajando === p.id}
                    onPress={() => ejecutar(p, () => publicaciones.activar(p.id), `"${p.title}" está activa otra vez.`)} />
                )}
                <BotonTexto texto="Eliminar" icono="trash-outline" peligro accessibilityLabel={`Eliminar ${p.title}`}
                  onPress={() => setAccion({ tipo: 'eliminar', publicacion: p })} />
              </View>
            </Tarjeta>
          );
        }}
      />
      <Dialogo
        visible={!!accion}
        titulo={accion?.tipo === 'pausar' ? '¿Pausar la publicación?' : '¿Eliminar la publicación?'}
        mensaje={
          accion?.tipo !== 'pausar'
            ? 'Desaparece de las búsquedas y no se puede recuperar.'
            : pendientes > 0
              ? `Tienes ${pendientes} ${pendientes === 1 ? 'solicitud por responder en esta publicación. Pausarla no la cancela: puedes responderla igual' : 'solicitudes por responder en esta publicación. Pausarla no las cancela: puedes responderlas igual'}, pero nadie más podrá solicitarla mientras esté pausada.`
              : 'Las personas podrán verla, pero no solicitarla. Puedes activarla cuando quieras.'
        }
        textoConfirmar={accion?.tipo === 'pausar' ? 'Pausar' : 'Eliminar'}
        destructivo={accion?.tipo === 'eliminar'}
        cargando={trabajando !== null}
        onConfirmar={confirmar}
        onCancelar={() => setAccion(null)}
      />
      <Hoja visible={limiteLleno} titulo={esEmpresa ? 'Llegaste al límite de tu plan' : 'Ya tienes una publicación activa'}
        onCerrar={() => setLimiteLleno(false)}>
        <Texto color="ink2">
          {esEmpresa
            ? `Tu plan ${sus?.plan.name ?? ''} permite ${limite} ${limite === 1 ? 'publicación activa' : 'publicaciones activas'}. Pausa una o cambia de plan para publicar más.`
            : 'Entre personas puedes tener 1 alquiler activo a la vez. Pausa el que tienes para activar o publicar otro.'}
        </Texto>
        {esEmpresa && <Boton texto="Ver planes" onPress={() => { setLimiteLleno(false); router.push('/plan'); }} />}
        <Boton texto="Entendido" variante="texto" onPress={() => setLimiteLleno(false)} />
      </Hoja>
    </Contenedor>
  );
}

const estilos = StyleSheet.create({
  encabezado: { gap: espacio[3], marginBottom: espacio[1] },
  tarjeta: { gap: espacio[2] },
  fila: { flexDirection: 'row', alignItems: 'center', gap: espacio[3] },
  flex: { flex: 1 },
  insignias: { flexDirection: 'row', flexWrap: 'wrap', gap: espacio[2], marginTop: 4 },
  acciones: { flexDirection: 'row', flexWrap: 'wrap', gap: espacio[3] },
  info: { flexDirection: 'row', gap: espacio[3], padding: espacio[4], borderRadius: radio.xl, alignItems: 'flex-start' },
});
