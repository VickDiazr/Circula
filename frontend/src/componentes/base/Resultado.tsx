// Pantalla de resultado (publicar, solicitar, pagar, reportar): ícono grande, título y acciones
import { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Contenedor from '@/componentes/estructura/Contenedor';
import { espacio } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';
import Icono from './Icono';
import Texto from './Texto';

type Props = { titulo: string; mensaje: string; exito?: boolean; children?: ReactNode; acciones: ReactNode };

export default function Resultado({ titulo, mensaje, exito = true, children, acciones }: Props) {
  const { colores } = useTema();
  return (
    <Contenedor pie={acciones}>
      <View style={estilos.centro} accessibilityLiveRegion="polite">
        <View style={[estilos.circulo, { backgroundColor: exito ? colores.okTint : colores.alertaTint }]}>
          <Icono nombre={exito ? 'checkmark-circle' : 'close-circle'} color={exito ? 'ok' : 'alerta'} tam={64} />
        </View>
        <Texto variante="titulo-1" accessibilityRole="header" style={estilos.texto}>{titulo}</Texto>
        <Texto color="ink2" style={estilos.texto}>{mensaje}</Texto>
      </View>
      {children}
    </Contenedor>
  );
}

const estilos = StyleSheet.create({
  centro: { alignItems: 'center', gap: espacio[3], paddingTop: espacio[6] * 2, paddingBottom: espacio[4] },
  circulo: { width: 112, height: 112, borderRadius: 56, alignItems: 'center', justifyContent: 'center' },
  texto: { textAlign: 'center' },
});
