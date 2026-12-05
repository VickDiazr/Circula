// Fotos de los datos de ejemplo, guardadas en assets/ejemplos.
// Todas son de Unsplash (licencia Unsplash: uso libre, con crédito al autor).
// El backend de ejemplo las nombra "ejemplo:<nombre>"; el backend real enviará URLs.
import { ImageSourcePropType } from 'react-native';

export const PREFIJO = 'ejemplo:';

type Credito = { objeto: string; autor: string; perfil: string; foto: string };

const archivos: Record<string, ImageSourcePropType> = {
  taladro: require('../../assets/ejemplos/taladro.jpg'),
  mezcladora: require('../../assets/ejemplos/mezcladora.jpg'),
  'mesas-sillas': require('../../assets/ejemplos/mesas-sillas.jpg'),
  'kit-luces': require('../../assets/ejemplos/kit-luces.jpg'),
  carpa: require('../../assets/ejemplos/carpa.jpg'),
  'coche-bebe': require('../../assets/ejemplos/coche-bebe.jpg'),
  bicicleta: require('../../assets/ejemplos/bicicleta.jpg'),
  proyector: require('../../assets/ejemplos/proyector.jpg'),
};

// Créditos (también en el README del front)
export const creditos: Credito[] = [
  { objeto: 'Taladro percutor', autor: 'Syed Hussaini', perfil: 'https://unsplash.com/@syhussaini',
    foto: 'https://unsplash.com/photos/MXeDE_yCdHQ' },
  { objeto: 'Mezcladora de concreto', autor: 'Roger Starnes Sr', perfil: 'https://unsplash.com/@rstar50',
    foto: 'https://unsplash.com/photos/EMUlmyPceWg' },
  { objeto: 'Mesas y sillas', autor: 'Phuong Nguyen', perfil: 'https://unsplash.com/@phuongtography',
    foto: 'https://unsplash.com/photos/Lm9j0YTd2zE' },
  { objeto: 'Kit de luces', autor: 'dlxmedia.hu', perfil: 'https://unsplash.com/@dlxmedia',
    foto: 'https://unsplash.com/photos/n5HvPPKK4Jk' },
  { objeto: 'Carpa de camping', autor: 'Jesse Gardner', perfil: 'https://unsplash.com/@plasticmind',
    foto: 'https://unsplash.com/photos/wTVr4HR4SBI' },
  { objeto: 'Coche de bebé', autor: 'Kyaw Zay Ya', perfil: 'https://unsplash.com/@kyaw_zay_ya',
    foto: 'https://unsplash.com/photos/VwcQugHISd0' },
  { objeto: 'Bicicleta de ruta', autor: 'Mikkel Bech', perfil: 'https://unsplash.com/@bechbox',
    foto: 'https://unsplash.com/photos/yjAFnkLtKY0' },
  { objeto: 'Proyector portátil', autor: 'Dylan Calluy', perfil: 'https://unsplash.com/@dylancalluy',
    foto: 'https://unsplash.com/photos/WU4ek4KCyjw' },
];

// Fuente para <Image>: foto de ejemplo guardada en la app o URL normal
export function fuenteFoto(uri: string): ImageSourcePropType {
  if (uri.startsWith(PREFIJO)) return archivos[uri.slice(PREFIJO.length)] ?? { uri: '' };
  return { uri };
}
