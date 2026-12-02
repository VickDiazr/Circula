// HU 3: Verificar identidad (confirmar el correo con el código que llega)
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import * as auth from '@/api/auth';
import { USAR_MOCK } from '@/api/config';
import { mensajeDeError } from '@/api/errores';
import { CODIGO_VERIFICACION } from '@/api/mock/datos';
import Aviso from '@/componentes/base/Aviso';
import Boton from '@/componentes/base/Boton';
import Campo from '@/componentes/base/Campo';
import Texto from '@/componentes/base/Texto';
import Contenedor from '@/componentes/estructura/Contenedor';
import * as validar from '@/utilidades/validaciones';

export default function Verificar() {
  const params = useLocalSearchParams<{ correo?: string }>();
  const [correo, setCorreo] = useState(params.correo ?? '');
  const [codigo, setCodigo] = useState('');
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [errorGeneral, setErrorGeneral] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function confirmar() {
    setErrorGeneral('');
    const e = { correo: validar.correo(correo), codigo: validar.codigo(codigo) };
    setErrores(e);
    if (!validar.sinErrores(e)) return;
    setEnviando(true);
    try {
      await auth.verificarCorreo(correo.trim().toLowerCase(), codigo.trim());
      router.replace({ pathname: '/ingresar', params: { correo: correo.trim().toLowerCase(), confirmado: '1' } });
    } catch (err) {
      setErrorGeneral(mensajeDeError(err));
    }
    setEnviando(false);
  }

  return (
    <Contenedor titulo="Confirma tu correo">
      <Texto color="ink2">
        Te enviamos un código de 6 números. Escríbelo aquí para activar tu cuenta y poder usar Circula.
      </Texto>
      {USAR_MOCK && <Aviso tipo="info" texto={`Datos de ejemplo: el código es ${CODIGO_VERIFICACION}.`} />}
      <Campo etiqueta="Correo" value={correo} onChangeText={setCorreo} error={errores.correo}
        keyboardType="email-address" autoCapitalize="none" />
      <Campo etiqueta="Código" value={codigo} onChangeText={setCodigo} error={errores.codigo}
        keyboardType="number-pad" maxLength={6} autoComplete="one-time-code" />
      {errorGeneral ? <Aviso tipo="error" texto={errorGeneral} /> : null}
      <Boton texto="Confirmar correo" onPress={confirmar} cargando={enviando} />
    </Contenedor>
  );
}
