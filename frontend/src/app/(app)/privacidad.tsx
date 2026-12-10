// Privacidad y datos: qué datos tiene la cuenta y la opción de eliminarla (HU 4)
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import * as auth from '@/api/auth';
import { esErrorApi, mensajeDeError } from '@/api/errores';
import { Profile } from '@/api/tipos';
import Aviso from '@/componentes/base/Aviso';
import Boton from '@/componentes/base/Boton';
import Campo from '@/componentes/base/Campo';
import Tarjeta from '@/componentes/base/Tarjeta';
import Texto from '@/componentes/base/Texto';
import Contenedor from '@/componentes/estructura/Contenedor';
import { useSesion } from '@/sesion/SesionContexto';
import * as validar from '@/utilidades/validaciones';

function Dato({ nombre, valor }: { nombre: string; valor?: string }) {
  if (!valor) return null;
  return (
    <View style={estilos.dato}>
      <Texto variante="pista" color="ink2">{nombre}</Texto>
      <Texto>{valor}</Texto>
    </View>
  );
}

function CorregirDatos({ perfil }: { perfil: Profile }) {
  const esPersona = perfil.role === 'PERSON';
  const [nombre, setNombre] = useState(perfil.name);
  const [apellido, setApellido] = useState(perfil.lastName ?? '');
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [aviso, setAviso] = useState<{ tipo: 'error' | 'exito'; texto: string } | null>(null);
  const [guardando, setGuardando] = useState(false);

  async function guardar() {
    setAviso(null);
    const e = {
      name: validar.requerido(nombre, esPersona ? 'tu nombre' : 'el nombre de la empresa'),
      lastName: esPersona ? validar.requerido(apellido, 'tu apellido') : '',
    };
    setErrores(e);
    if (!validar.sinErrores(e)) return;
    setGuardando(true);
    try {
      await auth.corregirPerfil(esPersona ? { name: nombre, lastName: apellido } : { name: nombre });
      setAviso({ tipo: 'exito', texto: 'Tus datos quedaron actualizados.' });
    } catch (err) {
      const campos = esErrorApi(err) ? (err.detalles as { fields?: Record<string, string[]> }).fields : undefined;
      if (campos) setErrores({ name: campos.name?.[0] ?? '', lastName: campos.lastName?.[0] ?? '' });
      else setAviso({ tipo: 'error', texto: mensajeDeError(err) });
    }
    setGuardando(false);
  }

  return (
    <Tarjeta>
      <Texto variante="titulo-3">Corregir mis datos</Texto>
      <Campo etiqueta={esPersona ? 'Nombre' : 'Nombre de la empresa'} value={nombre} onChangeText={setNombre} error={errores.name} maxLength={100} />
      {esPersona && <Campo etiqueta="Apellido" value={apellido} onChangeText={setApellido} error={errores.lastName} maxLength={100} />}
      {aviso && <Aviso tipo={aviso.tipo} texto={aviso.texto} />}
      <Boton texto="Guardar cambios" onPress={guardar} cargando={guardando} />
      <Texto variante="pista" color="ink2">El correo no se puede cambiar por ahora.</Texto>
    </Tarjeta>
  );
}

export default function Privacidad() {
  const { perfil } = useSesion();
  if (!perfil) return null;
  return (
    <Contenedor titulo="Privacidad y datos">
      <Texto color="ink2">Estos son los datos de tu cuenta. Solo los usamos para operar Circula (Ley 1581 de 2012).</Texto>
      <Tarjeta>
        <Texto variante="titulo-3">Tus datos</Texto>
        <Dato nombre={perfil.role === 'PERSON' ? 'Nombre' : 'Nombre del negocio'}
          valor={`${perfil.name} ${perfil.lastName ?? ''}`.trim()} />
        <Dato nombre="Correo" valor={perfil.email} />
        <Dato nombre="Tipo de cuenta" valor={perfil.role === 'PERSON' ? 'Persona' : 'Empresa'} />
      </Tarjeta>
      <CorregirDatos perfil={perfil} />
      <Tarjeta>
        <Texto variante="titulo-3">Eliminar tu cuenta</Texto>
        <Texto color="ink2">Tu perfil y tus publicaciones dejan de verse. Antes te mostramos qué cambia.</Texto>
        <Boton texto="Eliminar mi cuenta" variante="destructivo" onPress={() => router.push('/eliminar-cuenta')} />
      </Tarjeta>
    </Contenedor>
  );
}

const estilos = StyleSheet.create({
  dato: { gap: 2 },
});
