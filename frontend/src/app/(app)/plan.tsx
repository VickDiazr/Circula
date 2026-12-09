// HU 33 y 55: Planes de la empresa. Muestra el plan actual y deja cambiarlo o renovarlo.
// Los planes pagos se pagan en su propia pantalla (pago-plan), con el mismo pago simulado de un alquiler.
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { mensajeDeError } from '@/api/errores';
import * as planes from '@/api/planes';
import { Plan } from '@/api/tipos';
import Aviso from '@/componentes/base/Aviso';
import Boton from '@/componentes/base/Boton';
import Dialogo from '@/componentes/base/Dialogo';
import EstadoPantalla from '@/componentes/base/EstadoPantalla';
import Icono from '@/componentes/base/Icono';
import Insignia from '@/componentes/base/Insignia';
import Tarjeta from '@/componentes/base/Tarjeta';
import Texto from '@/componentes/base/Texto';
import Contenedor from '@/componentes/estructura/Contenedor';
import { useTamano } from '@/componentes/estructura/useTamano';
import { espacio } from '@/tema/tema';
import { formatearFecha, formatearPrecio } from '@/utilidades/formato';
import { useCarga } from '@/utilidades/useCarga';

async function cargarTodo() {
  const [lista, actual] = await Promise.all([planes.ver(), planes.miSuscripcion()]);
  return { lista, actual };
}

const limiteTexto = (p: Plan) =>
  p.maxActiveListings === null
    ? 'Publicaciones activas sin límite'
    : p.maxActiveListings === 1
      ? '1 publicación activa'
      : `Hasta ${p.maxActiveListings} publicaciones activas`;

// Beneficios: solo lo que el MVP tiene (límite de publicaciones)
function beneficios(lista: Plan[], i: number) {
  const base = i === 0 ? 'Gestión de solicitudes y pagos' : `Todo lo del plan ${lista[i - 1].name}`;
  return [base, limiteTexto(lista[i])];
}

export default function Planes() {
  const { esTablet } = useTamano();
  // Recarga al volver de pagar un plan
  const { datos, cargando, error, recargar } = useCarga(cargarTodo, true);
  const [gratuito, setGratuito] = useState<Plan | null>(null);
  const [cambiando, setCambiando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: 'error' | 'exito'; texto: string } | null>(null);

  // Los planes pagos van a su pantalla de pago; el gratuito solo se confirma
  function elegir(p: Plan) {
    setAviso(null);
    if (p.priceMonthly > 0) router.push(`/pago-plan/${p.id}`);
    else setGratuito(p);
  }

  async function pasarAGratuito() {
    if (!gratuito) return;
    setCambiando(true);
    try {
      const r = await planes.cambiar(gratuito.id);
      setAviso({ tipo: 'exito', texto: `Ahora tienes el plan ${r.subscription.plan.name}.` });
      recargar();
    } catch (e) {
      setAviso({ tipo: 'error', texto: mensajeDeError(e) });
    }
    setCambiando(false);
    setGratuito(null);
  }

  if (cargando && !datos) return <Contenedor titulo="Planes"><EstadoPantalla tipo="cargando" /></Contenedor>;
  if (error && !datos) {
    return <Contenedor titulo="Planes"><EstadoPantalla tipo="error" mensaje={error} onReintentar={recargar} /></Contenedor>;
  }
  if (!datos) return null;
  const { lista, actual } = datos;

  return (
    <Contenedor titulo="Planes" ancho={esTablet ? 'amplio' : 'formulario'}>
      <Texto color="ink2">
        Usas {actual.activeListings}
        {actual.plan.maxActiveListings === null ? '' : ` de ${actual.plan.maxActiveListings}`} publicaciones activas
        {actual.expiresAt ? ` y tu plan vence el ${formatearFecha(actual.expiresAt)}.` : '.'} El pago es de prueba: no se cobra nada.
      </Texto>
      {aviso && <Aviso tipo={aviso.tipo} texto={aviso.texto} />}

      <View style={[estilos.planes, esTablet && estilos.planesTablet]}>
        {lista.map((p, i) => {
          const esActual = p.id === actual.plan.id;
          return (
            <Tarjeta key={p.id} seleccionada={esActual} style={esTablet ? estilos.flex : undefined}>
              <View style={estilos.fila}>
                <Texto variante="titulo-2" style={estilos.flex}>{p.name}</Texto>
                {esActual && <Insignia texto="Plan actual" tipo="fuerte" />}
              </View>
              <Texto variante="precio">
                {formatearPrecio(p.priceMonthly)}
                {p.priceMonthly > 0 && <Texto color="ink2"> / mes</Texto>}
              </Texto>
              {beneficios(lista, i).map((b) => (
                <View key={b} style={estilos.beneficio}>
                  <Icono nombre="checkmark" color="brandInk" tam={18} />
                  <Texto style={estilos.flex}>{b}</Texto>
                </View>
              ))}
              {!esActual && <Boton texto="Elegir este plan" onPress={() => elegir(p)} />}
              {esActual && p.priceMonthly > 0 && <Boton texto="Renovar por 30 días" variante="secundario" onPress={() => elegir(p)} />}
            </Tarjeta>
          );
        })}
      </View>

      <Dialogo
        visible={!!gratuito}
        titulo={`¿Cambiar al plan ${gratuito?.name}?`}
        mensaje={gratuito ? `${limiteTexto(gratuito)}. No tiene costo.` : ''}
        textoConfirmar="Cambiar plan"
        cargando={cambiando}
        onConfirmar={pasarAGratuito}
        onCancelar={() => setGratuito(null)}
      />
    </Contenedor>
  );
}

const estilos = StyleSheet.create({
  planes: { gap: espacio[3] },
  planesTablet: { flexDirection: 'row', alignItems: 'stretch' },
  flex: { flex: 1 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: espacio[2] },
  beneficio: { flexDirection: 'row', gap: espacio[2], alignItems: 'flex-start' },
});
