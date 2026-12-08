// Anillo de avance del alquiler: segmentos alrededor de un círculo, llenos hasta el paso actual.
// Se dibuja con vistas giradas (sin librerías de gráficos).
import { StyleSheet, View } from 'react-native';
import Texto from '@/componentes/base/Texto';
import { useTema } from '@/tema/TemaContexto';

type Props = { paso: number; total: number; titulo?: string; tam?: number; grosor?: number; segmentos?: number };

export default function AnilloAvance({ paso, total, titulo, tam = 180, grosor = 14, segmentos = 8 }: Props) {
  const { colores } = useTema();
  const r = (tam - grosor) / 2;
  const largo = ((2 * Math.PI * r) / segmentos) * 0.72;
  const llenos = Math.round((paso / total) * segmentos);
  const angulo = (i: number) => -90 + (i + 0.5) * (360 / segmentos);
  const rad = (g: number) => (g * Math.PI) / 180;
  // Punto ámbar al final del avance
  const gPunto = -90 + (llenos / segmentos) * 360;
  const puntoTam = grosor + 4;

  return (
    <View style={{ width: tam, height: tam }} accessible accessibilityLabel={titulo ? `${titulo}, paso ${paso} de ${total}` : `Paso ${paso} de ${total}`}>
      {Array.from({ length: segmentos }, (_, i) => {
        const g = angulo(i);
        return (
          <View
            key={i}
            style={[
              estilos.segmento,
              {
                width: largo, height: grosor, borderRadius: grosor / 2,
                left: tam / 2 + r * Math.cos(rad(g)) - largo / 2,
                top: tam / 2 + r * Math.sin(rad(g)) - grosor / 2,
                backgroundColor: i < llenos ? colores.brand : colores.tint,
                transform: [{ rotate: `${g + 90}deg` }],
              },
            ]}
          />
        );
      })}
      {llenos > 0 && llenos < segmentos && (
        <View
          style={[
            estilos.segmento,
            {
              width: puntoTam, height: puntoTam, borderRadius: puntoTam / 2, borderWidth: 3, borderColor: colores.surface,
              backgroundColor: colores.ambar,
              left: tam / 2 + r * Math.cos(rad(gPunto)) - puntoTam / 2,
              top: tam / 2 + r * Math.sin(rad(gPunto)) - puntoTam / 2,
            },
          ]}
        />
      )}
      {titulo !== undefined && (
        <View style={[estilos.centro, { padding: grosor * 2 }]}>
          <Texto variante="titulo-2" style={estilos.texto} numberOfLines={3} maxFontSizeMultiplier={1.2}>{titulo}</Texto>
          <Texto variante="pista" color="ink2" maxFontSizeMultiplier={1.2}>Paso {paso} de {total}</Texto>
        </View>
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  segmento: { position: 'absolute' },
  centro: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  texto: { textAlign: 'center' },
});
