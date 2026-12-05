// HU 1: Registrar cuenta (Persona o Empresa)
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import * as auth from '@/api/auth';
import { esErrorApi, mensajeDeError } from '@/api/errores';
import { Rol } from '@/api/tipos';
import Aviso from '@/componentes/base/Aviso';
import Boton from '@/componentes/base/Boton';
import Campo from '@/componentes/base/Campo';
import Casilla from '@/componentes/base/Casilla';
import OpcionTarjeta from '@/componentes/base/OpcionTarjeta';
import Tarjeta from '@/componentes/base/Tarjeta';
import Texto from '@/componentes/base/Texto';
import Contenedor from '@/componentes/estructura/Contenedor';
import { espacio } from '@/tema/tema';
import * as validar from '@/utilidades/validaciones';

const POLITICA =
  'Usamos tus datos (nombre, correo, documento y ubicación aproximada) para crear tu cuenta, mostrar tus ' +
  'publicaciones y gestionar solicitudes y pagos. Solo los compartimos con la otra parte del alquiler. Puedes ' +
  'consultarlos, corregirlos o pedir que los borremos desde tu perfil (Ley 1581 de 2012).';

export default function Registro() {
  const [rol, setRol] = useState<Rol>('PERSON');
  const [datos, setDatos] = useState({ nombre: '', apellido: '', documento: '', correo: '', contrasena: '' });
  const [mayorDeEdad, setMayorDeEdad] = useState(false);
  const [terminos, setTerminos] = useState(false);
  const [politica, setPolitica] = useState(false);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [errorGeneral, setErrorGeneral] = useState('');
  const [enviando, setEnviando] = useState(false);
  const persona = rol === 'PERSON';

  const cambiar = (campo: keyof typeof datos) => (valor: string) => {
    setDatos({ ...datos, [campo]: valor });
    if (errores[campo]) setErrores({ ...errores, [campo]: '' });
  };

  function revisar() {
    const e = {
      nombre: validar.requerido(datos.nombre, persona ? 'tu nombre' : 'el nombre del negocio'),
      apellido: persona ? validar.requerido(datos.apellido, 'tu apellido') : '',
      documento: persona ? validar.cedula(datos.documento) : validar.nit(datos.documento),
      correo: validar.correo(datos.correo),
      contrasena: validar.contrasena(datos.contrasena),
      mayorDeEdad: mayorDeEdad ? '' : 'Debes ser mayor de 18 años.',
      terminos: terminos ? '' : 'Debes aceptar los términos para crear la cuenta.',
      politica: politica ? '' : 'Debes autorizar el tratamiento de datos para crear la cuenta.',
    };
    setErrores(e);
    return validar.sinErrores(e);
  }

  async function crear() {
    setErrorGeneral('');
    if (!revisar()) return;
    setEnviando(true);
    try {
      await auth.registrar({
        name: datos.nombre.trim(),
        email: datos.correo.trim().toLowerCase(),
        password: datos.contrasena,
        role: rol,
        ...(persona
          ? { lastName: datos.apellido.trim(), personalId: datos.documento.trim() }
          : { nit: datos.documento.trim() }),
      });
      router.replace({ pathname: '/verificar', params: { correo: datos.correo.trim().toLowerCase() } });
    } catch (e) {
      if (esErrorApi(e) && e.codigo === 'EMAIL_TAKEN') setErrores({ ...errores, correo: e.message });
      else setErrorGeneral(mensajeDeError(e));
    }
    setEnviando(false);
  }

  const pie = (
    <>
      {errorGeneral ? <Aviso tipo="error" texto={errorGeneral} /> : null}
      <Boton texto="Crear cuenta" onPress={crear} cargando={enviando} />
    </>
  );

  return (
    <Contenedor titulo="Crear cuenta" pie={pie}>
      <Texto color="ink2">Elige cómo vas a usar Circula.</Texto>
      <View style={estilos.grupo} accessibilityRole="radiogroup" accessibilityLabel="Tipo de cuenta">
        <OpcionTarjeta titulo="Persona" icono="person-outline" seleccionada={persona} onPress={() => setRol('PERSON')}
          descripcion="Alquilas objetos cerca de ti y también puedes ofrecer los tuyos (1 publicación activa)." />
        <OpcionTarjeta titulo="Empresa" icono="storefront-outline" seleccionada={!persona} onPress={() => setRol('BUSINESS')}
          descripcion="Alquilas tus objetos. Empiezas gratis con 1 publicación activa y puedes pasar a un plan mensual para publicar más." />
      </View>

      <Campo etiqueta={persona ? 'Nombre' : 'Nombre del negocio'} value={datos.nombre} onChangeText={cambiar('nombre')}
        error={errores.nombre} placeholder={persona ? 'Ej. Valentina' : 'Ej. Alquileres El Roble'}
        autoComplete={persona ? 'given-name' : 'organization'} />
      {persona && (
        <Campo etiqueta="Apellido" value={datos.apellido} onChangeText={cambiar('apellido')} error={errores.apellido}
          placeholder="Ej. Ríos" autoComplete="family-name" />
      )}
      <Campo etiqueta={persona ? 'Número de cédula' : 'NIT'} value={datos.documento} onChangeText={cambiar('documento')}
        error={errores.documento} keyboardType={persona ? 'number-pad' : 'numbers-and-punctuation'}
        placeholder={persona ? 'Solo números, sin puntos' : 'Ej. 900123456-7'} />
      <Campo etiqueta="Correo electrónico" value={datos.correo} onChangeText={cambiar('correo')} error={errores.correo}
        placeholder="nombre@correo.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
      <Campo etiqueta="Contraseña" value={datos.contrasena} onChangeText={cambiar('contrasena')} error={errores.contrasena}
        placeholder="Mínimo 8 caracteres" secureTextEntry autoComplete="new-password" pista="Con letras y números." />

      <Tarjeta>
        <Texto variante="titulo-3">Tus autorizaciones</Texto>
        <Casilla marcada={mayorDeEdad} onCambiar={setMayorDeEdad} etiqueta="Soy mayor de 18 años" error={errores.mayorDeEdad}>
          <Texto>Soy mayor de 18 años.</Texto>
        </Casilla>
        <Casilla marcada={terminos} onCambiar={setTerminos} etiqueta="Acepto los términos y condiciones de uso" error={errores.terminos}>
          <Texto>Acepto los términos y condiciones de uso.</Texto>
        </Casilla>
        <Casilla marcada={politica} onCambiar={setPolitica} error={errores.politica}
          etiqueta="Autorizo el tratamiento de mis datos personales para crear mi cuenta y operar el servicio">
          <Texto>Autorizo el tratamiento de mis datos personales para crear mi cuenta y operar el servicio.</Texto>
        </Casilla>
        <Texto variante="pista" color="ink2">{POLITICA}</Texto>
      </Tarjeta>

      <Boton texto="Ya tengo cuenta" variante="texto" onPress={() => router.replace('/ingresar')} />
    </Contenedor>
  );
}

const estilos = StyleSheet.create({
  grupo: { gap: espacio[3] },
});
