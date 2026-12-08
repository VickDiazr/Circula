// Tema de la app a partir de tokens.json (copia del sistema de diseño)
import { TextStyle } from 'react-native';
import tokens from './tokens.json';

export type NombreTema = 'claro' | 'contraste-claro';

export type Colores = {
  brand: string; onBrand: string; brandInk: string; brandMid: string;
  tint: string; tintInk: string; tintSoft: string;
  cta: string; onCta: string; deep: string; onDeep: string;
  invBg: string; invInk: string;
  azul: string; onAzul: string; azulInk: string; azulTint: string;
  ambar: string; onAmbar: string; ambarInk: string; ambarTint: string; star: string;
  alerta: string; onAlerta: string; alertaInk: string; alertaTint: string;
  ok: string; okTint: string;
  ground: string; surface: string; sunken: string; line: string; edge: string; grid: string;
  ink: string; ink2: string; ink3: string;
  ring: string; track: string; thumb: string; scrim: string; world: string;
};

// "brand-ink" -> "brandInk"
function aCamello(nombre: string) {
  return nombre.replace(/-(\w)/g, (_, letra: string) => letra.toUpperCase());
}

function coloresDe(tema: NombreTema): Colores {
  const colores: Record<string, string> = {};
  for (const token of tokens.color.tokens) {
    colores[aCamello(token.name)] = (token.value as Record<string, string>)[tema];
  }
  return colores as Colores;
}

export const temas: Record<NombreTema, Colores> = {
  claro: coloresDe('claro'),
  'contraste-claro': coloresDe('contraste-claro'),
};

const px = (valor: string) => parseFloat(valor);

// Espacios: espacio[4] = 16
export const espacio = Object.fromEntries(
  tokens.spacing.tokens.map((t) => [t.name.replace('space-', ''), px(t.value)]),
) as Record<1 | 2 | 3 | 4 | 6, number>;

// Espacio debajo de un botón fijo abajo: si el celular ya tiene borde inferior (barra de inicio),
// basta un poco más; si no, el margen normal
export function margenPie(bordeAbajo: number) {
  return Math.max(bordeAbajo + espacio[2], espacio[4]);
}

// Radios: radio.xl = 16
export const radio = Object.fromEntries(
  tokens.radius.tokens.map((t) => [t.name.replace('radius-', ''), px(t.value)]),
) as Record<'sm' | 'md' | 'lg' | 'xl' | 'pill' | 'sheet', number>;

// Áreas táctiles mínimas (README del sistema de diseño)
export const toque = { minimo: 44, principal: 52 };

// Nombres con que se cargan las fuentes en _layout.tsx
const fuentes: Record<string, Record<number, string>> = {
  display: { 700: 'BricolageGrotesque_700Bold', 800: 'BricolageGrotesque_800ExtraBold' },
  body: { 400: 'AtkinsonHyperlegibleNext_400Regular', 700: 'AtkinsonHyperlegibleNext_700Bold' },
};

export type NombreTexto =
  | 'titulo-bienvenida' | 'titulo-1' | 'titulo-2' | 'precio' | 'titulo-tarjeta'
  | 'titulo-3' | 'cuerpo' | 'boton' | 'etiqueta-campo' | 'pista' | 'etiqueta';

// Estilos de texto: tamaño, interlineado (en px) y fuente según el peso
export const textos = {} as Record<NombreTexto, TextStyle>;
for (const grupo of tokens.type.groups) {
  for (const estilo of grupo.styles as { name: string; fontSize: string; lineHeight: number; fontWeight: number; letterSpacing?: string }[]) {
    const tam = px(estilo.fontSize);
    textos[estilo.name as NombreTexto] = {
      fontFamily: fuentes[grupo.family][estilo.fontWeight],
      fontSize: tam,
      lineHeight: Math.round(tam * estilo.lineHeight),
      letterSpacing: estilo.letterSpacing ? px(estilo.letterSpacing) * tam : 0,
    };
  }
}
