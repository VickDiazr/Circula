// HU 3: Verificar identidad (confirmar el correo con el código que llega)
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet } from 'react-native';
import * as auth from '@/api/auth';
import { USAR_MOCK } from '@/api/config';
import { mensajeDeError } from '@/api/errores';
import { CODIGO_VERIFICACION } from '@/api/mock/datos';
import Aviso from '@/componentes/base/Aviso';
import Boton from '@/componentes/base/Boton';
import Campo from '@/componentes/base/Campo';
import Texto from '@/componentes/base/Texto';
import Contenedor from '@/componentes/estructura/Contenedor';
import { textos } from '@/tema/tema';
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
    <Contenedor titulo="Verificación">
      <Texto color="ink2">
        Enviamos un código de 6 dígitos a {params.correo ? <Texto color="ink2" style={estilos.fuerte}>{params.correo}</Texto> : 'tu correo'}.
        Escríbelo para activar tu cuenta.
      </Texto>
      {/* Si se llega sin correo (por ejemplo desde Ingresar), se pide */}
      {!params.correo && (
        <Campo etiqueta="Correo electrónico" value={correo} onChangeText={setCorreo} error={errores.correo}
          placeholder="nombre@correo.com" keyboardType="email-address" autoCapitalize="none" />
      )}
      <Campo etiqueta="Código de verificación" value={codigo} onChangeText={setCodigo} error={errores.codigo}
        placeholder="000000" keyboardType="number-pad" maxLength={6} autoComplete="one-time-code" style={estilos.codigo} />
      {errorGeneral ? <Aviso tipo="error" texto={errorGeneral} /> : null}
      <Boton texto="Verificar" onPress={confirmar} cargando={enviando} deshabilitado={codigo.length < 6} />
      {USAR_MOCK && <Texto variante="pista" color="ink3">Datos de ejemplo: el código es {CODIGO_VERIFICACION}.</Texto>}
    </Contenedor>
  );
}

const estilos = StyleSheet.create({
  fuerte: { fontFamily: textos['titulo-3'].fontFamily },
  codigo: { ...textos['titulo-1'], letterSpacing: 10, textAlign: 'center', minHeight: 64 },
});
