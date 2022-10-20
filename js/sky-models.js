/**
 * open-radio-interferometer - SkyModels
 * Presets of celestial radio brightness distributions I(l, m).
 */

const SkyModels = (() => {
  const SINGLE_POINT = {
    id: 'single_point',
    name: 'Fuente Puntual en Centro de Fase',
    description: 'Fuente puntual ideal de 1.0 Jansky en (l=0, m=0). Su visibilidad V(u,v) es estrictamente constante (1.0 Jy real, fase 0°), revelando la respuesta impulsional pura (Dirty Beam).',
    components: [
      { name: 'Núcleo Central', fluxJy: 1.0, lArcsec: 0.0, mArcsec: 0.0, fwhmArcsec: 0.0 }
    ]
  };

  const OFF_CENTER_POINT = {
    id: 'off_center_point',
    name: 'Fuente Puntual Desplazada (l=+14", m=-10")',
    description: 'Demuestra el teorema de traslación de Fourier: una traslación en el espacio de imagen se traduce en una pendiente lineal de fase en el plano (u,v): phi(u,v) = 2pi*(u*l0 + v*m0).',
    components: [
      { name: 'Puntual Desplazada', fluxJy: 1.2, lArcsec: 14.0, mArcsec: -10.0, fwhmArcsec: 0.0 }
    ]
  };

  const BINARY_RADIO_STAR = {
    id: 'binary_radio_star',
    name: 'Radioestrella Binaria (Sep: 20")',
    description: 'Dos fuentes puntuales de 1.0 Jy y 0.7 Jy separadas por 20". En el plano de visibilidades genera franjas espaciales de interferencia cosenoidales moduladas.',
    components: [
      { name: 'Componente Primaria', fluxJy: 1.0, lArcsec: -10.0, mArcsec: 5.0, fwhmArcsec: 0.0 },
      { name: 'Componente Secundaria', fluxJy: 0.7, lArcsec: 10.0, mArcsec: -5.0, fwhmArcsec: 0.0 }
    ]
  };

  const CYGNUS_A_GALAXY = {
    id: 'cygnus_a',
    name: 'Radiogalaxia con Lóbulos Dobles (Tipo Cygnus A)',
    description: 'Morfología clásica FR-II: dos lóbulos sincrotrón hiperbrillantes ("hotspots") eyectados por jets relativistas y un núcleo central activo (AGN).',
    components: [
      { name: 'Lóbulo Este', fluxJy: 2.5, lArcsec: -22.0, mArcsec: 12.0, fwhmArcsec: 5.0 },
      { name: 'Núcleo AGN Central', fluxJy: 0.8, lArcsec: 0.0, mArcsec: 0.0, fwhmArcsec: 0.0 },
      { name: 'Lóbulo Oeste', fluxJy: 3.0, lArcsec: 25.0, mArcsec: -14.0, fwhmArcsec: 6.0 }
    ]
  };

  const SUPERNOVA_SHELL = {
    id: 'supernova_shell',
    name: 'Remanente de Supernova (Cáscara en Expansión)',
    description: 'Estructura circular extendida de emisión no térmica formada por 6 puntos de choque en la onda expansiva alrededor del pulsar central.',
    components: [
      { name: 'Pulsar Central', fluxJy: 0.5, lArcsec: 0.0, mArcsec: 0.0, fwhmArcsec: 0.0 },
      { name: 'Choque Norte', fluxJy: 0.8, lArcsec: 0.0, mArcsec: 18.0, fwhmArcsec: 4.0 },
      { name: 'Choque Sur', fluxJy: 0.9, lArcsec: 0.0, mArcsec: -18.0, fwhmArcsec: 4.0 },
      { name: 'Choque Este', fluxJy: 0.7, lArcsec: 18.0, mArcsec: 0.0, fwhmArcsec: 4.0 },
      { name: 'Choque Oeste', fluxJy: 0.8, lArcsec: -18.0, mArcsec: 0.0, fwhmArcsec: 4.0 }
    ]
  };

  const ALL_MODELS = [SINGLE_POINT, OFF_CENTER_POINT, BINARY_RADIO_STAR, CYGNUS_A_GALAXY, SUPERNOVA_SHELL];

  return {
    ALL_MODELS,
    SINGLE_POINT,
    OFF_CENTER_POINT,
    BINARY_RADIO_STAR,
    CYGNUS_A_GALAXY,
    SUPERNOVA_SHELL
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = SkyModels;
}
