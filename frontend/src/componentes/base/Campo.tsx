// Campo de formulario con etiqueta, pista y mensaje de error
import { useState } from 'react';
import { StyleSheet, TextInput, TextInputProps, View } from 'react-native';
import { espacio, radio, textos, toque } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';
import Texto from './Texto';

type Props = TextInputProps & {
  etiqueta: string;
  pista?: string;
  error?: string;
};

export default function Campo({ etiqueta, pista, error, style, ...resto }: Props) {
  const { colores } = useTema();
  const [enfocado, setEnfocado] = useState(false);

  let borde = colores.edge;
  if (enfocado) borde = colores.brandInk;
  if (error) borde = colores.alerta;

  return (
    <View style={estilos.contenedor}>
      <Texto variante="etiqueta-campo">{etiqueta}</Texto>
      <TextInput
        accessibilityLabel={etiqueta}
        accessibilityHint={error ?? pista}
        placeholderTextColor={colores.ink3}
        onFocus={() => setEnfocado(true)}
        onBlur={() => setEnfocado(false)}
        style={[
          textos.cuerpo,
          estilos.entrada,
          { color: colores.ink, backgroundColor: colores.surface, borderColor: borde },
          style,
        ]}
        {...resto}
      />
      {error ? (
        <Texto variante="pista" color="alertaInk" accessibilityLiveRegion="polite">
          {'⚠ ' + error}
        </Texto>
      ) : pista ? (
        <Texto variante="pista" color="ink3">{pista}</Texto>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  contenedor: { gap: espacio[1] + 2 },
  entrada: {
    minHeight: toque.minimo + 4,
    borderWidth: 2,
    borderRadius: radio.md,
    paddingHorizontal: espacio[3],
    paddingVertical: espacio[2],
  },
});
