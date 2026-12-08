// HU 11: Pagar un alquiler aceptado. El pago es simulado:
// con tarjeta de prueba, una que termina en 0000 se rechaza, en 1111 el banco no responde y cualquier otra se aprueba.
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { esErrorApi, mensajeDeError } from '@/api/errores';
import * as solicitudes from '@/api/solicitudes';
import { Pago as DatosPago, Reservation } from '@/api/tipos';
import Aviso from '@/componentes/base/Aviso';
import Boton from '@/componentes/base/Boton';
import Campo from '@/componentes/base/Campo';
import EstadoPantalla from '@/componentes/base/EstadoPantalla';
import Miniatura from '@/componentes/base/Miniatura';
import OpcionTarjeta from '@/componentes/base/OpcionTarjeta';
import Resultado from '@/componentes/base/Resultado';
import Tarjeta from '@/componentes/base/Tarjeta';
import Texto from '@/componentes/base/Texto';
import Contenedor from '@/componentes/estructura/Contenedor';
import { espacio } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';
import { formatearFecha, formatearPrecio } from '@/utilidades/formato';
import { useCarga } from '@/utilidades/useCarga';
import * as validar from '@/utilidades/validaciones';

type Metodo = 'tarjeta' | 'transferencia';

function Linea({ nombre, detalle, valor }: { nombre: string; detalle?: string; valor: string }) {
  return (
    <View style={estilos.linea}>
      <View style={estilos.flex}>
        <Texto color="ink2">{nombre}</Texto>
        {detalle && <Texto variante="pista" color="ink3">{detalle}</Texto>}
      </View>
      <Texto variante="titulo-3">{valor}</Texto>
    </View>
  );
}

// "4242424242424242" -> "4242 4242 4242 4242"
const agrupar = (t: string) => t.replace(/\D/g, '').slice(0, 19).replace(/(\d{4})(?=\d)/g, '$1 ');

// "1230" -> "12/30"
function formatoVence(t: string) {
  const n = t.replace(/\D/g, '').slice(0, 4);
  return n.length > 2 ? `${n.slice(0, 2)}/${n.slice(2)}` : n;
}

export default function Pago() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colores } = useTema();
  const pedir = useCallback(() => solicitudes.ver(Number(id)), [id]);
  const { datos: s, cargando, error, recargar } = useCarga(pedir);
  const [metodo, setMetodo] = useState<Metodo>('tarjeta');
  const [tarjeta, setTarjeta] = useState({ numero: '', nombre: '', vence: '', cvv: '' });
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [pagando, setPagando] = useState(false);
  const [errorPago, setErrorPago] = useState('');
  const [rechazado, setRechazado] = useState('');
  const [pagada, setPagada] = useState<{ payment: DatosPago; reservation: Reservation } | null>(null);

  const cambiar = (campo: keyof typeof tarjeta, formato?: (t: string) => string) => (valor: string) => {
    setTarjeta({ ...tarjeta, [campo]: formato ? formato(valor) : valor });
    if (errores[campo]) setErrores({ ...errores, [campo]: '' });
  };

  async function pagar() {
    if (!s) return;
    setErrorPago('');
    if (metodo === 'tarjeta') {
      const e = {
        numero: validar.numeroTarjeta(tarjeta.numero),
        nombre: validar.requerido(tarjeta.nombre, 'el nombre como aparece en la tarjeta'),
        vence: validar.vencimiento(tarjeta.vence),
        cvv: validar.cvv(tarjeta.cvv),
      };
      setErrores(e);
      if (!validar.sinErrores(e)) return;
    }
    setPagando(true);
    // La transferencia simulada siempre se aprueba
    const resultado = metodo === 'tarjeta' ? validar.resultadoTarjeta(tarjeta.numero) : 'APPROVE';
    try {
      setPagada(await solicitudes.pagar(s.id, resultado));
    } catch (err) {
      if (esErrorApi(err) && err.codigo === 'PAYMENT_FAILED') setRechazado(err.message);
      else setErrorPago(mensajeDeError(err));
    }
    setPagando(false);
  }

  if (cargando) return <Contenedor titulo="Pago"><EstadoPantalla tipo="cargando" /></Contenedor>;
  if (error || !s) {
    return (
      <Contenedor titulo="Pago">
        <EstadoPantalla tipo="error" mensaje={error || 'No encontramos esta solicitud.'} onReintentar={recargar} />
      </Contenedor>
    );
  }

  // La pasarela no respondió a tiempo: la reserva queda en PAYMENT_PENDING y no se cobra dos veces al reintentar
  if (pagada && pagada.payment.status === 'PENDING') {
    return (
      <Resultado titulo="Pago en proceso"
        mensaje="El banco no respondió a tiempo. Las fechas siguen apartadas y no se cobra dos veces: revisa el seguimiento en unos minutos o intenta de nuevo."
        acciones={
          <>
            <Boton texto="Intentar de nuevo" onPress={() => { setPagada(null); recargar(); }} />
            <Boton texto="Ver seguimiento" variante="texto" onPress={() => router.dismissTo('/solicitudes')} />
          </>
        } />
    );
  }

  if (pagada) {
    const r = pagada.reservation;
    return (
      <Resultado titulo="Pago aprobado"
        mensaje={`Pagaste ${formatearPrecio(pagada.payment.amount)} por ${r.listing.title}. Las fechas quedaron reservadas.`}
        acciones={<Boton texto="Ver seguimiento" onPress={() => router.dismissTo('/solicitudes')} />}>
        <Tarjeta>
          <Linea nombre="Referencia" valor={'#' + pagada.payment.id} />
          <Linea nombre="Fechas" valor={`${formatearFecha(r.startDate)} al ${formatearFecha(r.endDate)}`} />
          {!!r.pickupAddress && <Linea nombre="Dirección para recoger" valor={r.pickupAddress} />}
        </Tarjeta>
      </Resultado>
    );
  }

  if (rechazado) {
    return (
      <Resultado exito={false} titulo="Pago rechazado" mensaje={rechazado}
        acciones={
          <>
            <Boton texto="Intentar de nuevo" onPress={() => setRechazado('')} />
            <Boton texto="Volver" variante="texto" onPress={() => router.back()} />
          </>
        } />
    );
  }

  const m = s.amounts;
  const yaNoSePaga = s.status !== 'ACCEPTED' && s.status !== 'PAYMENT_PENDING';
  const pie = yaNoSePaga ? null : (
    <>
      {errorPago ? <Aviso tipo="error" texto={errorPago} /> : null}
      <Boton texto={`Pagar ${formatearPrecio(m.totalAmount)}`} onPress={pagar} cargando={pagando} />
    </>
  );

  return (
    <Contenedor titulo="Pago" pie={pie}>
      <Tarjeta>
        <View style={estilos.objeto}>
          <Miniatura foto={s.listing.coverImageUrl ?? undefined} tam={64} />
          <View style={estilos.flex}>
            <Texto variante="titulo-tarjeta">{s.listing.title}</Texto>
            <Texto variante="pista" color="ink2">{formatearFecha(s.startDate)} al {formatearFecha(s.endDate)}</Texto>
          </View>
        </View>
        <View style={[estilos.separador, { backgroundColor: colores.line }]} />
        <Linea nombre="Alquiler" detalle={`${m.days === 1 ? '1 día' : `${m.days} días`} × ${formatearPrecio(m.pricePerDay)}`}
          valor={formatearPrecio(m.rentalAmount)} />
        <Linea nombre="Póliza obligatoria" detalle="Sin depósito" valor={formatearPrecio(m.policyCost)} />
        {m.shippingCost > 0 && <Linea nombre="Envío" valor={formatearPrecio(m.shippingCost)} />}
        {m.serviceFee > 0 && <Linea nombre="Tarifa de servicio" valor={formatearPrecio(m.serviceFee)} />}
        <View style={[estilos.punteado, { borderColor: colores.edge }]} />
        <View style={estilos.linea}>
          <Texto variante="titulo-2">Total a pagar</Texto>
          <Texto variante="precio">{formatearPrecio(m.totalAmount)}</Texto>
        </View>
      </Tarjeta>

      {yaNoSePaga ? (
        <Aviso tipo="info" texto="Esta solicitud ya no está pendiente de pago." />
      ) : (
        <>
          <Texto variante="titulo-2" accessibilityRole="header">Método de pago</Texto>
          <View style={estilos.metodos} accessibilityRole="radiogroup" accessibilityLabel="Método de pago">
            <OpcionTarjeta titulo="Tarjeta de crédito o débito" icono="card-outline" seleccionada={metodo === 'tarjeta'}
              onPress={() => setMetodo('tarjeta')} />
            <OpcionTarjeta titulo="Transferencia bancaria" icono="business-outline" seleccionada={metodo === 'transferencia'}
              onPress={() => setMetodo('transferencia')} />
          </View>

          {metodo === 'tarjeta' ? (
            <>
              <Campo etiqueta="Número de la tarjeta" value={tarjeta.numero} onChangeText={cambiar('numero', agrupar)}
                error={errores.numero} keyboardType="number-pad" placeholder="4242 4242 4242 4242" autoComplete="cc-number" />
              <Campo etiqueta="Nombre en la tarjeta" value={tarjeta.nombre} onChangeText={cambiar('nombre')}
                error={errores.nombre} placeholder="Como aparece en la tarjeta" autoComplete="cc-name" />
              <View style={estilos.dos}>
                <View style={estilos.flex}>
                  <Campo etiqueta="Vence" value={tarjeta.vence} onChangeText={cambiar('vence', formatoVence)}
                    error={errores.vence} keyboardType="number-pad" placeholder="MM/AA" />
                </View>
                <View style={estilos.flex}>
                  <Campo etiqueta="Código de seguridad" value={tarjeta.cvv} onChangeText={cambiar('cvv')}
                    error={errores.cvv} keyboardType="number-pad" placeholder="123" maxLength={4} secureTextEntry />
                </View>
              </View>
              <Aviso tipo="info" texto="Pago de prueba: no se cobra nada. Una tarjeta que termina en 0000 se rechaza, una en 1111 simula que el banco no responde y cualquier otra se aprueba." />
            </>
          ) : (
            <Aviso tipo="info" texto="Transferencia de prueba: no se cobra nada y el pago se aprueba al confirmar." />
          )}
        </>
      )}
    </Contenedor>
  );
}

const estilos = StyleSheet.create({
  objeto: { flexDirection: 'row', alignItems: 'center', gap: espacio[3] },
  flex: { flex: 1 },
  separador: { height: 1 },
  punteado: { borderTopWidth: 1.5, borderStyle: 'dashed' },
  linea: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: espacio[3] },
  metodos: { gap: espacio[3] },
  dos: { flexDirection: 'row', gap: espacio[3] },
});
