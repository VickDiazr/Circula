// HU 4: Eliminar cuenta. Explica qué cambia, pide la contraseña y una confirmación final.
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import * as auth from '@/api/auth';
import { mensajeDeError } from '@/api/errores';
import Boton from '@/componentes/base/Boton';
import Campo from '@/componentes/base/Campo';
import Dialogo from '@/componentes/base/Dialogo';
import Icono from '@/componentes/base/Icono';
import Tarjeta from '@/componentes/base/Tarjeta';
import Texto from '@/componentes/base/Texto';
import Contenedor from '@/componentes/estructura/Contenedor';
import { espacio } from '@/tema/tema';

const QUE_PASA = [
  'Tu perfil y tus publicaciones dejan de ser visibles.',
  'Cerramos tu sesión en este dispositivo.',
  'Borramos tus datos personales en un máximo de 15 días hábiles.',
];

export default function EliminarCuenta() {
  const [contrasena, setContrasena] = useState('');
  const [error, setError] = useState('');
  const [confirmar, setConfirmar] = useState(false);
  const [enviando, setEnviando] = useState(false);

  function pedirConfirmacion() {
    if (!contrasena) {
      setError('Escribe tu contraseña para eliminar la cuenta.');
      return;
    }
    setError('');
    setConfirmar(true);
  }

  async function eliminar() {
    setEnviando(true);
    try {
      // Al cerrar la sesión la app vuelve sola a la bienvenida
      await auth.eliminarCuenta(contrasena);
    } catch (e) {
      setError(mensajeDeError(e));
      setConfirmar(false);
      setEnviando(false);
    }
  }

  const pie = (
    <>
      <Boton texto="Conservar mi cuenta" onPress={() => router.back()} />
      <Boton texto="Eliminar mi cuenta" variante="suave" onPress={pedirConfirmacion} />
    </>
  );

  return (
    <Contenedor titulo="Eliminar cuenta" pie={pie}>
      <Texto color="ink2">
        Al eliminar tu cuenta se cierra tu perfil. Antes de seguir, mira qué cambia y qué datos debemos conservar por ley.
      </Texto>

      <Texto variante="titulo-2" accessibilityRole="header">Qué pasa al eliminarla</Texto>
      <Tarjeta>
        {QUE_PASA.map((t) => (
          <View key={t} style={estilos.fila}>
            <Icono nombre="checkmark" color="brandInk" tam={18} />
            <Texto style={estilos.flex}>{t}</Texto>
          </View>
        ))}
      </Tarjeta>

      <Texto variante="titulo-2" accessibilityRole="header">Lo que conservamos por ley</Texto>
      <Tarjeta>
        <Texto>
          Debemos guardar los registros de pagos y alquileres durante el tiempo que exijan las normas contables y
          tributarias. Quedan separados de tu perfil.
        </Texto>
      </Tarjeta>

      <Campo etiqueta="Contraseña" value={contrasena} onChangeText={(t) => { setContrasena(t); setError(''); }}
        secureTextEntry error={error} autoComplete="current-password" pista="Para confirmar que eres tú." />

      <Dialogo
        visible={confirmar}
        titulo="¿Eliminar tu cuenta?"
        mensaje="Perderás el acceso a Circula y no podrás recuperar tus datos."
        textoConfirmar="Sí, eliminar"
        destructivo
        cargando={enviando}
        onConfirmar={eliminar}
        onCancelar={() => setConfirmar(false)}
      />
    </Contenedor>
  );
}

const estilos = StyleSheet.create({
  fila: { flexDirection: 'row', gap: espacio[2], alignItems: 'flex-start' },
  flex: { flex: 1 },
});
