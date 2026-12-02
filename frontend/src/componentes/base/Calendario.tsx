// Calendario para elegir un rango de fechas: primer toque = inicio, segundo = fin.
// No deja elegir días pasados.
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Texto from '@/componentes/base/Texto';
import { espacio, radio, toque } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';
import { claveDia, DIAS_SEMANA, hoy, MESES, semanasDelMes } from '@/utilidades/fechas';

type Props = {
  inicio: Date | null;
  fin: Date | null;
  onCambiar: (inicio: Date | null, fin: Date | null) => void;
};

export default function Calendario({ inicio, fin, onCambiar }: Props) {
  const { colores } = useTema();
  const hoyDia = hoy();
  const [mes, setMes] = useState({ anio: hoyDia.getFullYear(), mes: hoyDia.getMonth() });
  const esMesActual = mes.anio === hoyDia.getFullYear() && mes.mes === hoyDia.getMonth();

  function moverMes(paso: number) {
    const f = new Date(mes.anio, mes.mes + paso, 1);
    setMes({ anio: f.getFullYear(), mes: f.getMonth() });
  }

  function elegir(dia: Date) {
    if (!inicio || fin || dia < inicio) onCambiar(dia, null);
    else onCambiar(inicio, dia);
  }

  function estiloDia(dia: Date) {
    const clave = claveDia(dia);
    const extremo = (inicio && clave === claveDia(inicio)) || (fin && clave === claveDia(fin));
    const enMedio = inicio && fin && dia > inicio && dia < fin;
    if (extremo) return { fondo: colores.brand, texto: 'onBrand' as const };
    if (enMedio) return { fondo: colores.tint, texto: 'tintInk' as const };
    return { fondo: 'transparent', texto: 'ink' as const };
  }

  return (
    <View style={estilos.caja}>
      <View style={estilos.cabecera}>
        <Pressable onPress={() => moverMes(-1)} disabled={esMesActual} accessibilityRole="button"
          accessibilityLabel="Mes anterior" style={[estilos.flecha, esMesActual && { opacity: 0.3 }]}>
          <Texto variante="titulo-3" color="brandInk">‹</Texto>
        </Pressable>
        <Texto variante="titulo-3" accessibilityRole="header">
          {MESES[mes.mes][0].toUpperCase() + MESES[mes.mes].slice(1)} {mes.anio}
        </Texto>
        <Pressable onPress={() => moverMes(1)} accessibilityRole="button" accessibilityLabel="Mes siguiente"
          style={estilos.flecha}>
          <Texto variante="titulo-3" color="brandInk">›</Texto>
        </Pressable>
      </View>

      <View style={estilos.fila}>
        {DIAS_SEMANA.map((d, i) => (
          <View key={i} style={estilos.celda}>
            <Texto variante="pista" color="ink3">{d}</Texto>
          </View>
        ))}
      </View>

      {semanasDelMes(mes.anio, mes.mes).map((semana, i) => (
        <View key={i} style={estilos.fila}>
          {semana.map((dia, j) => {
            if (!dia) return <View key={j} style={estilos.celda} />;
            const pasado = dia < hoyDia;
            const e = estiloDia(dia);
            return (
              <Pressable key={j} disabled={pasado} onPress={() => elegir(dia)} style={estilos.celda}
                accessibilityRole="button" accessibilityState={{ disabled: pasado, selected: e.fondo !== 'transparent' }}
                accessibilityLabel={`${dia.getDate()} de ${MESES[dia.getMonth()]}`}>
                <View style={[estilos.dia, { backgroundColor: e.fondo }]}>
                  <Texto color={pasado ? 'ink3' : e.texto} style={pasado && { opacity: 0.5 }}>{dia.getDate()}</Texto>
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({
  caja: { gap: espacio[1] },
  cabecera: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  flecha: { width: toque.minimo, height: toque.minimo, alignItems: 'center', justifyContent: 'center' },
  fila: { flexDirection: 'row' },
  celda: { flex: 1, minHeight: toque.minimo, alignItems: 'center', justifyContent: 'center' },
  dia: { width: 40, height: 40, borderRadius: radio.pill, alignItems: 'center', justifyContent: 'center' },
});
