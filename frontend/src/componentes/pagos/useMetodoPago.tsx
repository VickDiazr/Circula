// Método de pago compartido (pago de un alquiler, HU 11, y de un plan, HU 33 y 55). El pago es simulado:
// con tarjeta de prueba, una que termina en 0000 se rechaza, en 1111 el banco no responde y cualquier otra se aprueba.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ResultadoSimulado } from '@/api/tipos';
import Aviso from '@/componentes/base/Aviso';
import Campo from '@/componentes/base/Campo';
import OpcionTarjeta from '@/componentes/base/OpcionTarjeta';
import Texto from '@/componentes/base/Texto';
import { espacio } from '@/tema/tema';
import * as validar from '@/utilidades/validaciones';

type Metodo = 'tarjeta' | 'transferencia';

// "4242424242424242" -> "4242 4242 4242 4242"
const agrupar = (t: string) => t.replace(/\D/g, '').slice(0, 19).replace(/(\d{4})(?=\d)/g, '$1 ');

// "1230" -> "12/30"
function formatoVence(t: string) {
  const n = t.replace(/\D/g, '').slice(0, 4);
  return n.length > 2 ? `${n.slice(0, 2)}/${n.slice(2)}` : n;
}

// Devuelve el formulario (vista) y una función que valida y dice cómo responde el pago simulado (null si hay errores)
export function useMetodoPago() {
  const [metodo, setMetodo] = useState<Metodo>('tarjeta');
  const [tarjeta, setTarjeta] = useState({ numero: '', nombre: '', vence: '', cvv: '' });
  const [errores, setErrores] = useState<Record<string, string>>({});

  const cambiar = (campo: keyof typeof tarjeta, formato?: (t: string) => string) => (valor: string) => {
    setTarjeta({ ...tarjeta, [campo]: formato ? formato(valor) : valor });
    if (errores[campo]) setErrores({ ...errores, [campo]: '' });
  };

  function resultado(): ResultadoSimulado | null {
    // La transferencia simulada siempre se aprueba
    if (metodo === 'transferencia') return 'APPROVE';
    const e = {
      numero: validar.numeroTarjeta(tarjeta.numero),
      nombre: validar.requerido(tarjeta.nombre, 'el nombre como aparece en la tarjeta'),
      vence: validar.vencimiento(tarjeta.vence),
      cvv: validar.cvv(tarjeta.cvv),
    };
    setErrores(e);
    return validar.sinErrores(e) ? validar.resultadoTarjeta(tarjeta.numero) : null;
  }

  const vista = (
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
  );

  return { vista, resultado };
}

const estilos = StyleSheet.create({
  flex: { flex: 1 },
  metodos: { gap: espacio[3] },
  dos: { flexDirection: 'row', gap: espacio[3] },
});
