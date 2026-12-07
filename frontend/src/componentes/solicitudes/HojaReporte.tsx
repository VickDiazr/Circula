// HU 34 y 35: reportar daños o que no devolvieron el objeto. Hoja que sube sobre el seguimiento.
// Solo el dueño: daños después de confirmar la devolución; no devolución cuando pasó la fecha de fin.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { mensajeDeError } from '@/api/errores';
import * as solicitudes from '@/api/solicitudes';
import { Foto, Reservation, TipoReporte } from '@/api/tipos';
import Aviso from '@/componentes/base/Aviso';
import Boton from '@/componentes/base/Boton';
import Campo from '@/componentes/base/Campo';
import Hoja from '@/componentes/base/Hoja';
import OpcionTarjeta from '@/componentes/base/OpcionTarjeta';
import Texto from '@/componentes/base/Texto';
import SelectorFotos from '@/fotos/SelectorFotos';
import { espacio } from '@/tema/tema';
import * as validar from '@/utilidades/validaciones';

const TIPOS: { valor: TipoReporte; texto: string; pista: string }[] = [
  { valor: 'DAMAGE', texto: 'Llegó con daños', pista: 'Cuéntanos qué daño tiene y agrega fotos si puedes.' },
  { valor: 'NOT_RETURNED', texto: 'No lo devolvieron', pista: 'Cuéntanos qué acordaron y qué pasó.' },
];

// tipos: los que aplican al estado del alquiler (el servidor también lo valida)
type Props = { visible: boolean; solicitud: Reservation; tipos: TipoReporte[]; onCerrar: () => void };

export default function HojaReporte({ visible, solicitud: s, tipos, onCerrar }: Props) {
  const [tipo, setTipo] = useState<TipoReporte>(tipos[0]);
  const [descripcion, setDescripcion] = useState('');
  const [fotos, setFotos] = useState<Foto[]>([]);
  const [error, setError] = useState('');
  const [errorGeneral, setErrorGeneral] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const elegido = TIPOS.find((t) => t.valor === (tipos.includes(tipo) ? tipo : tipos[0]))!;

  async function enviar() {
    const e = validar.requerido(descripcion, 'qué pasó');
    setError(e);
    setErrorGeneral('');
    if (e) return;
    setEnviando(true);
    try {
      await solicitudes.reportar(s.id, elegido.valor, descripcion.trim(), fotos);
      setEnviado(true);
    } catch (err) {
      setErrorGeneral(mensajeDeError(err));
    }
    setEnviando(false);
  }

  function cerrar() {
    onCerrar();
    // Si ya se envió, la próxima vez empieza de cero
    if (enviado) {
      setEnviado(false);
      setDescripcion('');
      setFotos([]);
    }
  }

  if (enviado) {
    return (
      <Hoja visible={visible} titulo="Reporte enviado" onCerrar={cerrar}>
        <Aviso tipo="exito" texto={`Recibimos tu reporte sobre ${s.listing.title}. Quedó registrado para revisarlo.`} />
        <Boton texto="Entendido" onPress={cerrar} />
      </Hoja>
    );
  }

  return (
    <Hoja visible={visible} titulo={tipos.length > 1 ? 'Reportar un problema' : elegido.texto} onCerrar={cerrar}>
      <Texto color="ink2">{elegido.pista}</Texto>
      {tipos.length > 1 && (
        <View style={estilos.tipos} accessibilityRole="radiogroup" accessibilityLabel="Qué pasó">
          {TIPOS.filter((t) => tipos.includes(t.valor)).map((t) => (
            <OpcionTarjeta key={t.valor} titulo={t.texto} icono={t.valor === 'DAMAGE' ? 'construct-outline' : 'time-outline'}
              seleccionada={elegido.valor === t.valor} onPress={() => setTipo(t.valor)} />
          ))}
        </View>
      )}
      <SelectorFotos fotos={fotos} onCambiar={setFotos} etiqueta="Fotos de evidencia (opcional)" />
      <Campo etiqueta="Qué pasó" value={descripcion} onChangeText={(t) => { setDescripcion(t); setError(''); }} error={error}
        placeholder="Escribe con claridad qué ocurrió" multiline maxLength={500} style={estilos.area} />
      {errorGeneral ? <Aviso tipo="error" texto={errorGeneral} /> : null}
      <Boton texto="Enviar reporte" onPress={enviar} cargando={enviando} deshabilitado={!descripcion.trim()} />
      <Boton texto="Cancelar" variante="texto" onPress={cerrar} />
    </Hoja>
  );
}

const estilos = StyleSheet.create({
  tipos: { gap: espacio[2] },
  area: { minHeight: 100, textAlignVertical: 'top' },
});
