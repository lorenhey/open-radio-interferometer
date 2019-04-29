/**
 * open-radio-interferometer - SkyModels
 * Modelos analíticos de distribución de brillo celeste I(l, m).
 * Analytical sky brightness distribution models I(l, m).
 */

const SkyModels = (() => {
  const SINGLE_POINT = {
    id: 'single_point',
    name: 'Fuente puntual en centro de fase',
    nameEn: 'Point source at phase center',
    description: 'Fuente puntual de 1.0 Jy en (l = 0", m = 0"). Su visibilidad compleja V(u, v) es constante (1.0 Jy, fase 0°), por lo que la Dirty Image reproduce directamente el Dirty Beam (PSF).',
    descriptionEn: '1.0 Jy point source at (l = 0", m = 0"). Its complex visibility V(u, v) is constant (1.0 Jy, 0° phase), so the Dirty Image directly reproduces the Dirty Beam (PSF).',
    components: [
      { name: 'Fuente central', nameEn: 'Central source', fluxJy: 1.0, lArcsec: 0.0, mArcsec: 0.0, fwhmArcsec: 0.0 }
    ]
  };

  const OFF_CENTER_POINT = {
    id: 'off_center_point',
    name: 'Fuente puntual desplazada (l = +14", m = −10")',
    nameEn: 'Off-center point source (l = +14", m = −10")',
    description: 'Ilustra el teorema de traslación de Fourier: desplazar una fuente puntual introduce una rampa lineal de fase φ(u, v) = 2π(u·l₀ + v·m₀) sin alterar la amplitud ni la fase de clausura (Φ = 0°).',
    descriptionEn: 'Illustrates the Fourier shift theorem: offsetting a point source introduces a linear phase ramp φ(u, v) = 2π(u·l₀ + v·m₀) without changing visibility amplitude or closure phase (Φ = 0°).',
    components: [
      { name: 'Puntual desplazada', nameEn: 'Off-center point', fluxJy: 1.2, lArcsec: 14.0, mArcsec: -10.0, fwhmArcsec: 0.0 }
    ]
  };

  const BINARY_RADIO_STAR = {
    id: 'binary_radio_star',
    name: 'Fuente binaria asimétrica (sep. ~22.4")',
    nameEn: 'Asymmetric binary source (sep. ~22.4")',
    description: 'Dos componentes puntuales de 1.0 Jy y 0.7 Jy separadas por 22.4". Produce franjas cosenoidales en amplitud de visibilidad y fase de clausura intrínseca distinta de cero por asimetría de flujo.',
    descriptionEn: 'Two point components of 1.0 Jy and 0.7 Jy separated by 22.4". Produces cosine fringes in visibility amplitude and non-zero intrinsic closure phase due to flux asymmetry.',
    components: [
      { name: 'Componente primaria', nameEn: 'Primary component', fluxJy: 1.0, lArcsec: -10.0, mArcsec: 5.0, fwhmArcsec: 0.0 },
      { name: 'Componente secundaria', nameEn: 'Secondary component', fluxJy: 0.7, lArcsec: 10.0, mArcsec: -5.0, fwhmArcsec: 0.0 }
    ]
  };

  const CYGNUS_A_GALAXY = {
    id: 'cygnus_a',
    name: 'Radiogalaxia de doble lóbulo (modelo FR-II)',
    nameEn: 'Double-lobe radio galaxy (FR-II model)',
    description: 'Dos lóbulos gaussianos extendidos asimétricos y un núcleo compacto central. Permite observar la atenuación de visibilidades en líneas de base largas (resolución de estructura extensa) y la limpieza de lóbulos secundarios con CLEAN.',
    descriptionEn: 'Two asymmetric extended Gaussian lobes and a compact central core. Demonstrates visibility attenuation on long baselines (resolving extended structure) and sidelobe removal with CLEAN.',
    components: [
      { name: 'Lóbulo Este', nameEn: 'East lobe', fluxJy: 2.5, lArcsec: -22.0, mArcsec: 12.0, fwhmArcsec: 5.0 },
      { name: 'Núcleo central', nameEn: 'Central core', fluxJy: 0.8, lArcsec: 0.0, mArcsec: 0.0, fwhmArcsec: 0.0 },
      { name: 'Lóbulo Oeste', nameEn: 'West lobe', fluxJy: 3.0, lArcsec: 25.0, mArcsec: -14.0, fwhmArcsec: 6.0 }
    ]
  };

  const SUPERNOVA_SHELL = {
    id: 'supernova_shell',
    name: 'Remanente tipo cáscara (5 componentes)',
    nameEn: 'Shell-type remnant (5 components)',
    description: 'Modelo simplificado de emisión anular compuesto por un nodo puntual central y 4 condensaciones gaussianas cardinales (N, S, E, O) a 18" del centro de fase.',
    descriptionEn: 'Simplified ring-like emission model consisting of a central point knot and 4 cardinal Gaussian clumps (N, S, E, W) at 18" from the phase center.',
    components: [
      { name: 'Nodo central', nameEn: 'Central knot', fluxJy: 0.5, lArcsec: 0.0, mArcsec: 0.0, fwhmArcsec: 0.0 },
      { name: 'Nodo Norte', nameEn: 'North knot', fluxJy: 0.8, lArcsec: 0.0, mArcsec: 18.0, fwhmArcsec: 4.0 },
      { name: 'Nodo Sur', nameEn: 'South knot', fluxJy: 0.9, lArcsec: 0.0, mArcsec: -18.0, fwhmArcsec: 4.0 },
      { name: 'Nodo Este', nameEn: 'East knot', fluxJy: 0.7, lArcsec: 18.0, mArcsec: 0.0, fwhmArcsec: 4.0 },
      { name: 'Nodo Oeste', nameEn: 'West knot', fluxJy: 0.8, lArcsec: -18.0, mArcsec: 0.0, fwhmArcsec: 4.0 }
    ]
  };

  const ALL_MODELS = [
    SINGLE_POINT,
    OFF_CENTER_POINT,
    BINARY_RADIO_STAR,
    CYGNUS_A_GALAXY,
    SUPERNOVA_SHELL
  ];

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
