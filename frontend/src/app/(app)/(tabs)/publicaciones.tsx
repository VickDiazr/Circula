// Mis publicaciones: crear (HU 5), pausar (HU 6), eliminar (HU 7) y reanudar (HU 48)
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { esErrorApi, mensajeDeError } from '@/api/errores';
import * as planes from '@/api/planes';
import * as publicaciones from '@/api/publicaciones';
import { Listing } from '@/api/tipos';
import Aviso from '@/componentes/base/Aviso';
import Boton from '@/componentes/base/Boton';
import Dialogo from '@/componentes/base/Dialogo';
import EstadoPantalla from '@/componentes/base/EstadoPantalla';
import Texto from '@/componentes/base/Texto';
import Contenedor from '@/componentes/estructura/Contenedor';
import Cuadricula from '@/componentes/estructura/Cuadricula';
import TarjetaPublicacion from '@/componentes/publicaciones/TarjetaPublicacion';
import { useSesion } from '@/sesion/SesionContexto';
import { espacio } from '@/tema/tema';
import { useCarga } from '@/utilidades/useCarga';

type Accion = { tipo: 'pausar' | 'eliminar'; publicacion: Listing };

// Publicaciones propias y, si es empresa, el uso de su plan
async function cargarTodo() {
  const [lista, suscripcion] = await Promise.all([
    publicaciones.mias(),
    planes.miSuscripcion().catch(() => null), // las personas no tienen plan
  ]);
  return { lista, suscripcion };
}

export default function MisPublicaciones() {
  const { perfil } = useSesion();
  const { datos, cargando, error, recargar } = useCarga(cargarTodo, true);
  const [accion, setAccion] = useState<Accion | null>(null);
  const [trabajando, setTrabajando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: 'error' | 'exito'; texto: string; plan?: boolean } | null>(null);

  async function ejecutar(hacer: () => Promise<unknown>, exito: string) {
    setTrabajando(true);
    try {
      await hacer();
      setAviso({ tipo: 'exito', texto: exito });
      recargar();
    } catch (e) {
      const limite = esErrorApi(e) && e.codigo === 'PLAN_LIMIT';
      setAviso({ tipo: 'error', texto: mensajeDeError(e), plan: limite && perfil?.role === 'BUSINESS' });
    }
    setTrabajando(false);
    setAccion(null);
  }

  function confirmar() {
    if (!accion) return;
    const p = accion.publicacion;
    if (accion.tipo === 'pausar') ejecutar(() => publicaciones.pausar(p.id), `"${p.name}" quedó pausada.`);
    else ejecutar(() => publicaciones.eliminar(p.id), `"${p.name}" se eliminó.`);
  }

  if (cargando && !datos) return <EstadoPantalla tipo="cargando" mensaje="Cargando tus publicaciones…" />;
  if (error && !datos) return <EstadoPantalla tipo="error" mensaje={error} onReintentar={recargar} />;

  const lista = datos?.lista ?? [];
  const sus = datos?.suscripcion;
  const limite = sus ? sus.plan.listingLimit : 1;
  const activas = lista.filter((p) => p.status === 'ACTIVE').length;

  const encabezado = (
    <View style={estilos.encabezado}>
      <Texto variante="titulo-1" accessibilityRole="header">Mis publicaciones</Texto>
      <Texto color="ink2">
        {limite === null ? `${activas} activas (sin límite)` : `${activas} de ${limite} activas`}
        {sus ? ` · Plan ${sus.plan.name}` : ''}
      </Texto>
      {aviso && <Aviso tipo={aviso.tipo} texto={aviso.texto} />}
      {aviso?.plan && <Boton texto="Ver planes" variante="secundario" pequeno onPress={() => router.push('/plan')} />}
      <Boton texto="Nueva publicación" onPress={() => router.push('/publicacion/nueva')} />
    </View>
  );

  return (
    <Contenedor enPestana ancho="amplio" desplazable={false} style={{ padding: 0 }}>
      <Cuadricula
        datos={lista}
        clave={(p) => String(p.id)}
        encabezado={encabezado}
        recargando={cargando}
        onRecargar={recargar}
        vacio={
          <EstadoPantalla tipo="vacio" titulo="Aún no tienes publicaciones"
            mensaje="Publica algo que tengas y no uses todos los días." />
        }
        render={(p) => (
          <TarjetaPublicacion publicacion={p} conEstado onPress={() => router.push(`/publicacion/${p.id}`)}>
            <View style={estilos.acciones}>
              {p.status === 'ACTIVE' ? (
                <Boton texto="Pausar" variante="secundario" pequeno accessibilityLabel={`Pausar ${p.name}`}
                  onPress={() => setAccion({ tipo: 'pausar', publicacion: p })} />
              ) : (
                <Boton texto="Reanudar" variante="secundario" pequeno accessibilityLabel={`Reanudar ${p.name}`}
                  cargando={trabajando} onPress={() => ejecutar(() => publicaciones.activar(p.id), `"${p.name}" está activa otra vez.`)} />
              )}
              <Boton texto="Eliminar" variante="destructivo" pequeno accessibilityLabel={`Eliminar ${p.name}`}
                onPress={() => setAccion({ tipo: 'eliminar', publicacion: p })} />
            </View>
          </TarjetaPublicacion>
        )}
      />
      <Dialogo
        visible={!!accion}
        titulo={accion?.tipo === 'pausar' ? '¿Pausar la publicación?' : '¿Eliminar la publicación?'}
        mensaje={
          accion?.tipo === 'pausar'
            ? 'Las personas podrán verla, pero no solicitarla. Puedes reanudarla cuando quieras.'
            : 'Desaparece de las búsquedas y no se puede recuperar.'
        }
        textoConfirmar={accion?.tipo === 'pausar' ? 'Pausar' : 'Eliminar'}
        destructivo={accion?.tipo === 'eliminar'}
        cargando={trabajando}
        onConfirmar={confirmar}
        onCancelar={() => setAccion(null)}
      />
    </Contenedor>
  );
}

const estilos = StyleSheet.create({
  encabezado: { gap: espacio[3], marginBottom: espacio[3] },
  acciones: { flexDirection: 'row', gap: espacio[2], flexWrap: 'wrap' },
});
