// Calendario para elegir un rango de fechas: primer toque = inicio, segundo = fin.
// Como el prototipo: días cuadrados con esquinas redondeadas, el rango como una franja continua
// y un punto debajo del día de hoy. No deja elegir días pasados ni ocupados.
import { useState } from 'react';
import { Pressable, StyleSheet, View, ViewStyle } from 'react-native';
import Icono from '@/componentes/base/Icono';
import Texto from '@/componentes/base/Texto';
import { espacio, radio, toque } from '@/tema/tema';
import { useTema } from '@/tema/TemaContexto';
import { claveDia, DIAS_SEMANA, hoy, MESES, semanasDelMes } from '@/utilidades/fechas';

type Props = {
  inicio: Date | null;
  fin: Date | null;
  onCambiar: (inicio: Date | null, fin: Date | null) => void;
  ocupados?: { startDate: string; endDate: string }[]; // fechas ISO de solicitudes aceptadas o pagadas
};

const R = radio.md; // 12 px, como el prototipo

export default function Calendario({ inicio, fin, onCambiar, ocupados = [] }: Props) {
  const { colores, nombre } = useTema();
  const contraste = nombre === 'contraste-claro';
  const hoyDia = hoy();
  const [mes, setMes] = useState({ anio: hoyDia.getFullYear(), mes: hoyDia.getMonth() });
  const esMesActual = mes.anio === hoyDia.getFullYear() && mes.mes === hoyDia.getMonth();

  function moverMes(paso: number) {
    const f = new Date(mes.anio, mes.mes + paso, 1);
    setMes({ anio: f.getFullYear(), mes: f.getMonth() });
  }

  // Rangos ocupados como claves de día (AAAA-MM-DD), que se comparan como texto
  const rangos = ocupados.map((o) => [o.startDate.slice(0, 10), o.endDate.slice(0, 10)]); // ya vienen como "aaaa-mm-dd"
  const estaOcupado = (dia: Date) => rangos.some(([a, b]) => claveDia(dia) >= a && claveDia(dia) <= b);
  const rangoLibre = (desde: Date, hasta: Date) =>
    !rangos.some(([a, b]) => claveDia(desde) <= b && claveDia(hasta) >= a);

  // Si el rango cruzaría días ocupados, ese día pasa a ser el nuevo inicio
  function elegir(dia: Date) {
    if (!inicio || fin || dia < inicio || !rangoLibre(inicio, dia)) onCambiar(dia, null);
    else onCambiar(inicio, dia);
  }

  // Forma y color de cada día según si es inicio, fin o queda en medio del rango
  function estiloDia(dia: Date) {
    const clave = claveDia(dia);
    const esInicio = !!inicio && clave === claveDia(inicio);
    const esFin = !!fin && clave === claveDia(fin);
    const enMedio = !!inicio && !!fin && dia > inicio && dia < fin;
    const conRango = !!inicio && !!fin && !esFin;
    if (esInicio || esFin) {
      const forma: ViewStyle = esInicio && conRango
        ? { borderTopLeftRadius: R, borderBottomLeftRadius: R }
        : esFin && !esInicio // un solo día (inicio = fin) queda redondo
          ? { borderTopRightRadius: R, borderBottomRightRadius: R }
          : { borderRadius: R };
      return { caja: [forma, { backgroundColor: colores.brand }], texto: 'onBrand' as const, elegido: true };
    }
    if (enMedio) {
      const borde: ViewStyle = contraste ? { borderTopWidth: 2, borderBottomWidth: 2, borderColor: colores.brandInk } : {};
      return { caja: [{ backgroundColor: colores.tint }, borde], texto: 'tintInk' as const, elegido: true };
    }
    return { caja: [{ borderRadius: R, backgroundColor: 'transparent' }], texto: 'ink' as const, elegido: false };
  }

  // Día ocupado: gris y tachado (con borde en alto contraste)
  const diaOcupado = {
    caja: [{ borderRadius: R, backgroundColor: colores.sunken }, contraste ? { borderWidth: 1.5, borderColor: colores.ink3 } : {}],
    texto: 'ink2' as const,
    elegido: false,
  };

  const nombreMes = MESES[mes.mes][0].toUpperCase() + MESES[mes.mes].slice(1);

  return (
    <View style={estilos.caja}>
      <View style={estilos.cabecera}>
        <Pressable onPress={() => moverMes(-1)} disabled={esMesActual} accessibilityRole="button"
          accessibilityLabel="Mes anterior" style={[estilos.flecha, esMesActual && { opacity: 0.3 }]}>
          <Icono nombre="chevron-back" color="brandInk" tam={20} />
        </Pressable>
        <Texto variante="titulo-3" accessibilityRole="header">{nombreMes} de {mes.anio}</Texto>
        <Pressable onPress={() => moverMes(1)} accessibilityRole="button" accessibilityLabel="Mes siguiente"
          style={estilos.flecha}>
          <Icono nombre="chevron-forward" color="brandInk" tam={20} />
        </Pressable>
      </View>

      <View style={estilos.fila}>
        {DIAS_SEMANA.map((d, i) => (
          <View key={i} style={[estilos.celda, estilos.semana]}>
            <Texto variante="etiqueta" color="ink3">{d}</Texto>
          </View>
        ))}
      </View>

      {semanasDelMes(mes.anio, mes.mes).map((semana, i) => (
        <View key={i} style={estilos.fila}>
          {semana.map((dia, j) => {
            if (!dia) return <View key={j} style={estilos.celda} />;
            const pasado = dia < hoyDia;
            const ocupado = !pasado && estaOcupado(dia);
            const esHoy = claveDia(dia) === claveDia(hoyDia);
            const e = ocupado ? diaOcupado : estiloDia(dia);
            const colorTexto = pasado ? 'ink3' : e.texto;
            const textoAccesible = `${dia.getDate()} de ${MESES[dia.getMonth()]}${esHoy ? ', hoy' : ''}${ocupado ? ', ocupado' : ''}`;
            return (
              <Pressable key={j} disabled={pasado || ocupado} onPress={() => elegir(dia)} style={[estilos.celda, estilos.dia, ...e.caja]}
                accessibilityRole="button" accessibilityState={{ disabled: pasado || ocupado, selected: e.elegido }}
                accessibilityLabel={textoAccesible}>
                <Texto variante={pasado ? 'cuerpo' : 'boton'} color={colorTexto}
                  style={[contraste && e.texto === 'onBrand' && estilos.subrayado, ocupado && estilos.tachado]}>
                  {dia.getDate()}
                </Texto>
                {esHoy && <View style={[estilos.hoy, { backgroundColor: colores[colorTexto] }]} />}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({
  caja: { gap: 4 },
  cabecera: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: espacio[1] },
  flecha: { width: toque.minimo, height: toque.minimo, alignItems: 'center', justifyContent: 'center' },
  fila: { flexDirection: 'row' },
  celda: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  semana: { height: 28 },
  dia: { height: toque.minimo },
  hoy: { position: 'absolute', bottom: 5, width: 4, height: 4, borderRadius: 2 },
  subrayado: { textDecorationLine: 'underline' },
  tachado: { textDecorationLine: 'line-through' },
});
