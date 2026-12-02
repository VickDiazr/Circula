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
import Chip from '@/componentes/base/Chip';
import Texto from '@/componentes/base/Texto';
import Contenedor from '@/componentes/estructura/Contenedor';
import { espacio } from '@/tema/tema';
import * as validar from '@/utilidades/validaciones';

const POLITICA =
  'Circula usa tus datos (nombre, correo, documento y ubicación aproximada) para crear tu cuenta, ' +
  'mostrar tus publicaciones y completar los alquileres. Solo los compartimos con la otra parte del alquiler ' +
  'y con los aliados de pago, envío y póliza. Puedes consultarlos, corregirlos o pedir que los borremos ' +
  'desde tu perfil (Ley 1581 de 2012).';

export default function Registro() {
  const [rol, setRol] = useState<Rol>('PERSON');
  const [datos, setDatos] = useState({ nombre: '', apellido: '', documento: '', correo: '', contrasena: '' });
  const [mayorDeEdad, setMayorDeEdad] = useState(false);
  const [politica, setPolitica] = useState(false);
  const [verPolitica, setVerPolitica] = useState(false);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [errorGeneral, setErrorGeneral] = useState('');
  const [enviando, setEnviando] = useState(false);
  const persona = rol === 'PERSON';

  const cambiar = (campo: keyof typeof datos) => (valor: string) => setDatos({ ...datos, [campo]: valor });

  function revisar() {
    const e = {
      nombre: validar.requerido(datos.nombre, persona ? 'tu nombre' : 'el nombre del negocio'),
      apellido: persona ? validar.requerido(datos.apellido, 'tu apellido') : '',
      documento: persona ? validar.cedula(datos.documento) : validar.nit(datos.documento),
      correo: validar.correo(datos.correo),
      contrasena: validar.contrasena(datos.contrasena),
      mayorDeEdad: mayorDeEdad ? '' : 'Debes ser mayor de 18 años.',
      politica: politica ? '' : 'Debes aceptar la política de datos para crear la cuenta.',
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

  return (
    <Contenedor titulo="Crear cuenta">
      <View style={estilos.grupo}>
        <Texto variante="etiqueta-campo">Tipo de cuenta</Texto>
        <View style={estilos.fila} accessibilityRole="radiogroup" accessibilityLabel="Tipo de cuenta">
          <Chip texto="Persona" seleccionado={persona} onPress={() => setRol('PERSON')} />
          <Chip texto="Empresa" seleccionado={!persona} onPress={() => setRol('BUSINESS')} />
        </View>
        <Texto variante="pista" color="ink3">
          {persona
            ? 'Alquila objetos y ofrece los tuyos (1 publicación activa).'
            : 'Ofrece tus productos en alquiler. Empiezas con el plan Gratuito.'}
        </Texto>
      </View>

      <Campo etiqueta={persona ? 'Nombre' : 'Nombre del negocio'} value={datos.nombre} onChangeText={cambiar('nombre')}
        error={errores.nombre} autoComplete={persona ? 'given-name' : 'organization'} />
      {persona && (
        <Campo etiqueta="Apellido" value={datos.apellido} onChangeText={cambiar('apellido')} error={errores.apellido}
          autoComplete="family-name" />
      )}
      <Campo etiqueta={persona ? 'Número de cédula' : 'NIT'} value={datos.documento} onChangeText={cambiar('documento')}
        error={errores.documento} keyboardType={persona ? 'number-pad' : 'numbers-and-punctuation'}
        pista={persona ? 'Solo números, sin puntos.' : 'Con dígito de verificación: 900123456-7'} />
      <Campo etiqueta="Correo" value={datos.correo} onChangeText={cambiar('correo')} error={errores.correo}
        keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
      <Campo etiqueta="Contraseña" value={datos.contrasena} onChangeText={cambiar('contrasena')} error={errores.contrasena}
        secureTextEntry autoComplete="new-password" pista="Mínimo 8 caracteres, con letras y números." />

      <Casilla marcada={mayorDeEdad} onCambiar={setMayorDeEdad} etiqueta="Confirmo que soy mayor de 18 años" error={errores.mayorDeEdad}>
        <Texto>Confirmo que soy mayor de 18 años</Texto>
      </Casilla>
      <Casilla marcada={politica} onCambiar={setPolitica} etiqueta="Acepto la política de tratamiento de datos" error={errores.politica}>
        <Texto>Acepto la política de tratamiento de datos</Texto>
      </Casilla>
      <Boton texto={verPolitica ? 'Ocultar la política' : 'Leer la política'} variante="texto" pequeno
        onPress={() => setVerPolitica(!verPolitica)} style={estilos.enlace} />
      {verPolitica && <Texto variante="pista" color="ink2">{POLITICA}</Texto>}

      {errorGeneral ? <Aviso tipo="error" texto={errorGeneral} /> : null}
      <Boton texto="Crear cuenta" onPress={crear} cargando={enviando} />
      <Boton texto="Ya tengo cuenta" variante="texto" onPress={() => router.replace('/ingresar')} />
    </Contenedor>
  );
}

const estilos = StyleSheet.create({
  grupo: { gap: espacio[2] },
  fila: { flexDirection: 'row', gap: espacio[2] },
  enlace: { alignSelf: 'flex-start', paddingHorizontal: 0 },
});
