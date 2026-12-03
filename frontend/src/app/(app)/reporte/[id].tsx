// HU 34 y 35: Reportar daños o que no devolvieron el objeto. Solo quien ofrece, al terminar el alquiler.
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { mensajeDeError } from '@/api/errores';
import * as solicitudes from '@/api/solicitudes';
import { Foto, Report, TipoReporte } from '@/api/tipos';
import Aviso from '@/componentes/base/Aviso';
import Boton from '@/componentes/base/Boton';
import Campo from '@/componentes/base/Campo';
import Chip from '@/componentes/base/Chip';
import EstadoPantalla from '@/componentes/base/EstadoPantalla';
import Texto from '@/componentes/base/Texto';
import Contenedor from '@/componentes/estructura/Contenedor';
import SelectorFotos from '@/fotos/SelectorFotos';
import { espacio } from '@/tema/tema';
import { formatearFecha } from '@/utilidades/formato';
import { useCarga } from '@/utilidades/useCarga';
import * as validar from '@/utilidades/validaciones';

const TIPOS: { valor: TipoReporte; texto: string; pista: string }[] = [
  { valor: 'DAMAGE', texto: 'Llegó con daños', pista: 'Describe qué se dañó y, si puedes, agrega fotos.' },
  { valor: 'NOT_RETURNED', texto: 'No lo devolvieron', pista: 'Cuéntanos qué acordaron y qué pasó.' },
];

export default function Reportar() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // No hay ruta para ver una sola solicitud: se busca entre las recibidas
  const pedir = useCallback(async () => {
    const recibidas = await solicitudes.mias('received');
    return recibidas.find((s) => s.id === Number(id)) ?? null;
  }, [id]);
  const { datos: s, cargando, error, recargar } = useCarga(pedir);
  const [tipo, setTipo] = useState<TipoReporte | null>(null);
  const [descripcion, setDescripcion] = useState('');
  const [fotos, setFotos] = useState<Foto[]>([]);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [errorGeneral, setErrorGeneral] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState<Report | null>(null);

  async function enviar() {
    const e = {
      tipo: tipo ? '' : 'Elige qué pasó.',
      descripcion: validar.requerido(descripcion, 'qué pasó'),
    };
    setErrores(e);
    setErrorGeneral('');
    if (!validar.sinErrores(e) || !s || !tipo) return;
    setEnviando(true);
    try {
      setEnviado(await solicitudes.reportar(s.id, tipo, descripcion.trim(), fotos));
    } catch (err) {
      setErrorGeneral(mensajeDeError(err));
    }
    setEnviando(false);
  }

  if (cargando) return <Contenedor titulo="Reportar"><EstadoPantalla tipo="cargando" /></Contenedor>;
  if (error || !s) {
    return (
      <Contenedor titulo="Reportar">
        <EstadoPantalla tipo="error" mensaje={error || 'No encontramos este alquiler.'} onReintentar={recargar} />
      </Contenedor>
    );
  }

  if (enviado) {
    return (
      <Contenedor titulo="Reporte enviado" volver={false}>
        <Aviso tipo="exito" texto={`Recibimos tu reporte sobre ${s.listing.name}. Quedó registrado para revisarlo.`} />
        <Boton texto="Volver a mis solicitudes" onPress={() => router.dismissTo('/solicitudes')} />
      </Contenedor>
    );
  }

  const elegido = TIPOS.find((t) => t.valor === tipo);

  return (
    <Contenedor titulo="Reportar un problema">
      <Texto variante="titulo-2" accessibilityRole="header">{s.listing.name}</Texto>
      <Texto color="ink2">Alquiler del {formatearFecha(s.startDate)} al {formatearFecha(s.endDate)}</Texto>

      <View style={estilos.grupo}>
        <Texto variante="etiqueta-campo">¿Qué pasó?</Texto>
        <View style={estilos.chips}>
          {TIPOS.map((t) => (
            <Chip key={t.valor} texto={t.texto} seleccionado={tipo === t.valor} onPress={() => setTipo(t.valor)} />
          ))}
        </View>
        {errores.tipo ? <Texto variante="pista" color="alertaInk">{'⚠ ' + errores.tipo}</Texto> : null}
      </View>

      <Campo etiqueta="Descripción" value={descripcion} onChangeText={setDescripcion} error={errores.descripcion}
        multiline maxLength={500} style={estilos.area} pista={elegido?.pista ?? 'Cuéntanos con detalle qué pasó.'} />
      <SelectorFotos fotos={fotos} onCambiar={setFotos} etiqueta="Fotos (opcional)" pista="Hasta 8 fotos." />

      {errorGeneral ? <Aviso tipo="error" texto={errorGeneral} /> : null}
      <Boton texto="Enviar reporte" onPress={enviar} cargando={enviando} />
    </Contenedor>
  );
}

const estilos = StyleSheet.create({
  grupo: { gap: espacio[2] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: espacio[2] },
  area: { minHeight: 110, textAlignVertical: 'top' },
});
