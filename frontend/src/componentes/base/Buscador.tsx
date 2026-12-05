// Campo de búsqueda con ícono a la izquierda (lupa o ubicación) y botón para borrar
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, TextInputProps, View } from 'react-native';
import { espacio, radio, textos, toque } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';
import Icono, { NombreIcono } from './Icono';

type Props = TextInputProps & {
  etiqueta: string; // para lectores de pantalla
  icono?: NombreIcono;
  pequeno?: boolean;
  onBorrar?: () => void;
};

export default function Buscador({ etiqueta, icono = 'search', pequeno, onBorrar, value, style, ...resto }: Props) {
  const { colores } = useTema();
  const [enfocado, setEnfocado] = useState(false);
  return (
    <View
      style={[
        estilos.caja,
        pequeno ? estilos.pequeno : estilos.grande,
        { backgroundColor: colores.surface, borderColor: enfocado ? colores.brandInk : colores.edge },
        style,
      ]}
    >
      <Icono nombre={icono} color="ink2" tam={pequeno ? 18 : 22} />
      <TextInput
        accessibilityLabel={etiqueta}
        placeholderTextColor={colores.ink3}
        value={value}
        returnKeyType="search"
        onFocus={() => setEnfocado(true)}
        onBlur={() => setEnfocado(false)}
        style={[textos.cuerpo, estilos.entrada, { color: colores.ink }, pequeno && { fontSize: 15 }]}
        {...resto}
      />
      {!!value && onBorrar && (
        <Pressable onPress={onBorrar} accessibilityRole="button" accessibilityLabel={`Borrar ${etiqueta}`} hitSlop={10}>
          <Icono nombre="close-circle" color="ink3" tam={20} />
        </Pressable>
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  caja: { flexDirection: 'row', alignItems: 'center', gap: espacio[2], borderWidth: 1.5, paddingHorizontal: espacio[3] },
  grande: { minHeight: toque.principal, borderRadius: radio.lg },
  pequeno: { minHeight: toque.minimo, borderRadius: radio.pill },
  entrada: { flex: 1, minHeight: toque.minimo, paddingVertical: 0 },
});
