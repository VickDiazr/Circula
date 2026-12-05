// Barra de uso del plan: "1 de 5 activas". Se pone ámbar cuando se llega al límite.
import { StyleSheet, View } from 'react-native';
import { useTema } from '@/tema/TemaContexto';

export default function BarraUso({ usadas, limite }: { usadas: number; limite: number | null }) {
  const { colores } = useTema();
  const parte = limite === null ? 0.15 : Math.min(usadas / Math.max(limite, 1), 1);
  const lleno = limite !== null && usadas >= limite;
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={limite === null ? { text: `${usadas} activas, sin límite` } : { min: 0, max: limite, now: usadas }}
      style={[estilos.fondo, { backgroundColor: colores.sunken }]}
    >
      <View style={[estilos.uso, { width: `${Math.max(parte, 0.04) * 100}%`, backgroundColor: lleno ? colores.star : colores.brand }]} />
    </View>
  );
}

const estilos = StyleSheet.create({
  fondo: { height: 10, borderRadius: 5, overflow: 'hidden' },
  uso: { height: '100%', borderRadius: 5 },
});
