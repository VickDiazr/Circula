// HU 2: Iniciar sesión. Muestra los intentos que quedan; al tercero el servidor bloquea la cuenta 15 minutos.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import * as auth from '@/api/auth';
import { USAR_MOCK } from '@/api/config';
import { esErrorApi, mensajeDeError } from '@/api/errores';
import Aviso from '@/componentes/base/Aviso';
import Boton from '@/componentes/base/Boton';
import Campo from '@/componentes/base/Campo';
import Texto from '@/componentes/base/Texto';
import Contenedor from '@/componentes/estructura/Contenedor';
import * as validar from '@/utilidades/validaciones';

// Mensaje del servidor más los intentos que quedan o el tiempo de bloqueo
function mensajeIngreso(err: unknown) {
  const texto = mensajeDeError(err);
  if (!esErrorApi(err)) return texto;
  const { attemptsLeft, retryAfter } = err.detalles as { attemptsLeft?: number; retryAfter?: number };
  if (err.codigo === 'INVALID_CREDENTIALS' && attemptsLeft !== undefined) {
    return `${texto} ${attemptsLeft === 1 ? 'Te queda 1 intento.' : `Te quedan ${attemptsLeft} intentos.`}`;
  }
  if (err.codigo === 'ACCOUNT_LOCKED' && retryAfter) return `${texto} Intenta de nuevo en ${Math.ceil(retryAfter / 60)} minutos.`;
  return texto;
}

export default function Ingresar() {
  const params = useLocalSearchParams<{ correo?: string; confirmado?: string }>();
  const [correo, setCorreo] = useState(params.correo ?? '');
  const [contrasena, setContrasena] = useState('');
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [errorGeneral, setErrorGeneral] = useState('');
  const [sinConfirmar, setSinConfirmar] = useState(false);
  const [enviando, setEnviando] = useState(false);

  async function entrar() {
    setErrorGeneral('');
    setSinConfirmar(false);
    const e = { correo: validar.correo(correo), contrasena: contrasena ? '' : 'Escribe tu contraseña.' };
    setErrores(e);
    if (!validar.sinErrores(e)) return;
    setEnviando(true);
    try {
      // Al guardar la sesión, la navegación pasa sola a la app
      await auth.ingresar(correo.trim().toLowerCase(), contrasena);
    } catch (err) {
      setErrorGeneral(mensajeIngreso(err));
      setSinConfirmar(esErrorApi(err) && err.codigo === 'EMAIL_NOT_VERIFIED');
      setEnviando(false);
    }
  }

  return (
    <Contenedor titulo="Ingresar">
      {params.confirmado ? <Aviso tipo="exito" texto="Tu correo quedó confirmado. Ya puedes ingresar." /> : null}
      <Texto color="ink2">Usa el correo con el que te registraste.</Texto>
      <Campo etiqueta="Correo electrónico" value={correo} onChangeText={setCorreo} error={errores.correo}
        placeholder="nombre@correo.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
      <Campo etiqueta="Contraseña" value={contrasena} onChangeText={setContrasena} error={errores.contrasena}
        placeholder="Mínimo 8 caracteres" secureTextEntry autoComplete="current-password" onSubmitEditing={entrar} />
      {errorGeneral ? <Aviso tipo="error" texto={errorGeneral} /> : null}
      {sinConfirmar && (
        <Boton texto="Confirmar mi correo" variante="secundario"
          onPress={() => router.push({ pathname: '/verificar', params: { correo } })} />
      )}
      <Boton texto="Ingresar" onPress={entrar} cargando={enviando} />
      <Boton texto="Crear una cuenta" variante="texto" onPress={() => router.replace('/registro')} />
      {USAR_MOCK && (
        <Texto variante="pista" color="ink3">
          Datos de ejemplo: persona@circula.co o empresa@circula.co, contraseña Circula123.
        </Texto>
      )}
    </Contenedor>
  );
}
