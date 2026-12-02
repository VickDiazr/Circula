// HU 4: Eliminar cuenta. Pide la contraseña y una confirmación final.
import { useState } from 'react';
import * as auth from '@/api/auth';
import { mensajeDeError } from '@/api/errores';
import Aviso from '@/componentes/base/Aviso';
import Boton from '@/componentes/base/Boton';
import Campo from '@/componentes/base/Campo';
import Dialogo from '@/componentes/base/Dialogo';
import Texto from '@/componentes/base/Texto';
import Contenedor from '@/componentes/estructura/Contenedor';

export default function EliminarCuenta() {
  const [contrasena, setContrasena] = useState('');
  const [error, setError] = useState('');
  const [confirmar, setConfirmar] = useState(false);
  const [enviando, setEnviando] = useState(false);

  function pedirConfirmacion() {
    if (!contrasena) {
      setError('Escribe tu contraseña.');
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

  return (
    <Contenedor titulo="Eliminar cuenta">
      <Aviso tipo="error" texto="Se borran tu cuenta, tus datos y tus publicaciones. Esta acción no se puede deshacer." />
      <Texto color="ink2">Para confirmar que eres tú, escribe tu contraseña.</Texto>
      <Campo etiqueta="Contraseña" value={contrasena} onChangeText={setContrasena} secureTextEntry error={error}
        autoComplete="current-password" />
      <Boton texto="Eliminar mi cuenta" variante="destructivo" onPress={pedirConfirmacion} />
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
