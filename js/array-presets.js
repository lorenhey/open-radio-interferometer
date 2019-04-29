/**
 * open-radio-interferometer - ArrayPresets
 * Configuraciones geométricas de arreglos interferométricos en coordenadas locales ENU (m).
 * Geometric configurations of interferometric arrays in local ENU coordinates (m).
 */

const ArrayPresets = (() => {
  // 1. Triángulo equilátero mínimo de 3 antenas (líneas de base de 100 m)
  const TRIANGLE_3 = {
    id: 'triangle_3',
    name: 'Triángulo mínimo (3 antenas, 100 m)',
    nameEn: 'Minimal triangle (3 antennas, 100 m)',
    siteName: 'CASLEO, San Juan (−31.80°)',
    siteNameEn: 'CASLEO, San Juan (−31.80°)',
    description: 'Triángulo equilátero de 100 m de lado (3 líneas de base). Muestra el límite de cobertura (u, v) pobre y sirve como caso base para invarianza de fase de clausura.',
    descriptionEn: 'Equilateral triangle with 100 m sides (3 baselines). Illustrates sparse (u, v) coverage and serves as the minimal reference case for closure-phase invariance.',
    latitudeDeg: -31.7986,
    defaultDecDeg: -30.0,
    defaultFreqHz: 1.4204e9,
    antennas: [
      { name: 'A1', x: 0.0, y: 57.74, z: 0.0 },
      { name: 'A2', x: -50.0, y: -28.87, z: 0.0 },
      { name: 'A3', x: 50.0, y: -28.87, z: 0.0 }
    ]
  };

  // 2. Geometría tipo VLA en Y (19 estaciones: centro + 6 por brazo, escala C)
  function buildVLAAntennas() {
    const ants = [{ name: 'C0', x: 0.0, y: 0.0, z: 0.0 }];
    const armAngles = [90.0, 330.0, 210.0];
    const armNames = ['N', 'E', 'W'];
    const stationRadii = [45.0, 110.0, 210.0, 350.0, 540.0, 780.0];

    armAngles.forEach((angleDeg, armIdx) => {
      const rad = angleDeg * (Math.PI / 180.0);
      stationRadii.forEach((r, sIdx) => {
        ants.push({
          name: `${armNames[armIdx]}${sIdx + 1}`,
          x: r * Math.cos(rad),
          y: r * Math.sin(rad),
          z: 0.0
        });
      });
    });
    return ants;
  }

  const VLA_C = {
    id: 'vla_c',
    name: 'Tipo VLA configuración Y (19 antenas)',
    nameEn: 'VLA-like Y configuration (19 antennas)',
    siteName: 'San Agustín, Nuevo México (+34.08°)',
    siteNameEn: 'Plains of San Agustin, New Mexico (+34.08°)',
    description: 'Disposición en Y con tres brazos a 120° y espaciado radial creciente (modelo reducido de 19 estaciones, 171 líneas de base). Proporciona muestreo denso y baja redundancia en (u, v).',
    descriptionEn: 'Y-shaped layout with three arms at 120° and increasing radial spacing (reduced 19-station model, 171 baselines). Provides dense, low-redundancy (u, v) sampling.',
    latitudeDeg: 34.0784,
    defaultDecDeg: 15.0,
    defaultFreqHz: 1.4204e9,
    antennas: buildVLAAntennas()
  };

  // 3. Arreglo compacto tipo ALMA (13 antenas en espiral)
  function buildALMAAntennas() {
    const ants = [{ name: 'A01', x: 0.0, y: 0.0, z: 0.0 }];
    const numPads = 12;
    for (let i = 1; i <= numPads; i++) {
      const theta = (i / numPads) * 2.0 * Math.PI + (i * 0.4);
      const r = 25.0 + 80.0 * Math.pow(i / numPads, 1.2);
      ants.push({
        name: `A${String(i + 1).padStart(2, '0')}`,
        x: r * Math.cos(theta),
        y: r * Math.sin(theta),
        z: 0.0
      });
    }
    return ants;
  }

  const ALMA_COMPACT = {
    id: 'alma_compact',
    name: 'Tipo ALMA compacto (13 antenas, 100 GHz)',
    nameEn: 'ALMA-like compact (13 antennas, 100 GHz)',
    siteName: 'Llano de Chajnantor, Atacama (−23.03°)',
    siteNameEn: 'Chajnantor Plateau, Atacama (−23.03°)',
    description: 'Distribución compacta cuasi-espiral de 13 estaciones (78 líneas de base) a 100 GHz (banda de 3 mm). Alta densidad en frecuencias espaciales cortas para emisión extendida.',
    descriptionEn: 'Compact quasi-spiral 13-station layout (78 baselines) at 100 GHz (3 mm band). High density at short spatial frequencies for extended emission.',
    latitudeDeg: -23.029,
    defaultDecDeg: -25.0,
    defaultFreqHz: 100.0e9,
    antennas: buildALMAAntennas()
  };

  // 4. Arreglo lineal Este-Oeste (tipo Westerbork / Ryle)
  function buildLinearEW() {
    const spacings = [0.0, 72.0, 144.0, 288.0, 432.0, 648.0, 936.0, 1296.0];
    return spacings.map((posM, idx) => ({
      name: `RT${idx + 1}`,
      x: posM - 600.0,
      y: 0.0,
      z: 0.0
    }));
  }

  const LINEAR_EW = {
    id: 'linear_ew',
    name: 'Lineal Este-Oeste tipo WSRT (8 antenas)',
    nameEn: 'WSRT-like East–West linear (8 antennas)',
    siteName: 'Westerbork, Países Bajos (+52.92°)',
    siteNameEn: 'Westerbork, Netherlands (+52.92°)',
    description: 'Ocho antenas colineales en dirección Este-Oeste (28 líneas de base). La rotación terrestre traza elipses concéntricas puras con relación de ejes b/a = |sin δ|.',
    descriptionEn: 'Eight collinear antennas along an East–West line (28 baselines). Earth rotation traces pure concentric ellipses with axis ratio b/a = |sin δ|.',
    latitudeDeg: 52.915,
    defaultDecDeg: 45.0,
    defaultFreqHz: 1.4204e9,
    antennas: buildLinearEW()
  };

  // 5. Núcleo espiral tipo SKA-Low (16 estaciones, 150 MHz)
  function buildSKALowCore() {
    const ants = [{ name: 'C0', x: 0.0, y: 0.0, z: 0.0 }];
    const arms = 3;
    const stationsPerArm = 5;
    for (let arm = 0; arm < arms; arm++) {
      const baseAngle = arm * (2.0 * Math.PI / arms);
      for (let s = 1; s <= stationsPerArm; s++) {
        const t = s / stationsPerArm;
        const r = 40.0 + 350.0 * Math.pow(t, 1.4);
        const theta = baseAngle + 1.2 * Math.log(1.0 + 2.5 * t);
        ants.push({
          name: `S${arm + 1}-${s}`,
          x: r * Math.cos(theta),
          y: r * Math.sin(theta),
          z: 0.0
        });
      }
    }
    return ants;
  }

  const SKA_LOW = {
    id: 'ska_low',
    name: 'Núcleo espiral tipo SKA-Low (16 estaciones, 150 MHz)',
    nameEn: 'SKA-Low-like spiral core (16 stations, 150 MHz)',
    siteName: 'Murchison, Australia (−26.82°)',
    siteNameEn: 'Murchison, Australia (−26.82°)',
    description: 'Tres brazos espirales logarítmicos con núcleo denso (16 estaciones, 120 líneas de base) a 150 MHz (λ = 2.0 m).',
    descriptionEn: 'Three logarithmic spiral arms with a dense core (16 stations, 120 baselines) at 150 MHz (λ = 2.0 m).',
    latitudeDeg: -26.82,
    defaultDecDeg: -45.0,
    defaultFreqHz: 150.0e6,
    antennas: buildSKALowCore()
  };

  const ALL_PRESETS = [VLA_C, ALMA_COMPACT, LINEAR_EW, SKA_LOW, TRIANGLE_3];

  return {
    ALL_PRESETS,
    TRIANGLE_3,
    VLA_C,
    ALMA_COMPACT,
    LINEAR_EW,
    SKA_LOW
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = ArrayPresets;
}
