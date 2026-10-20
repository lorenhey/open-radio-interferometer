/**
 * open-radio-interferometer - ArrayPresets
 * Geometrical coordinates of radio interferometer arrays (in local ENU meters).
 */

const ArrayPresets = (() => {
  // 1. Minimal 3-Antenna Equilateral Triangle (100m baseline)
  const TRIANGLE_3 = {
    id: 'triangle_3',
    name: 'Interferómetro Mínimo (3 Antenas)',
    description: 'Arreglo didáctico triangular equilátero con líneas de base de 100 metros. Ideal para comprobar la invariancia de fase de clausura y la simetría hermitiana.',
    latitudeDeg: -31.7986, // CASLEO, San Juan
    defaultDecDeg: -30.0,
    defaultFreqHz: 1.4204e9, // 21 cm Hydrogen Line
    antennas: [
      { name: 'A1', x: 0.0, y: 57.74, z: 0.0 },
      { name: 'A2', x: -50.0, y: -28.87, z: 0.0 },
      { name: 'A3', x: 50.0, y: -28.87, z: 0.0 }
    ]
  };

  // 2. VLA Y-Configuration (Simplified 9/27 antennas for fast real-time client synthesis)
  function buildVLAAntennas() {
    const ants = [];
    ants.push({ name: 'VLA-C0', x: 0.0, y: 0.0, z: 0.0 });
    // 3 arms at azimuths: 0 deg (North), 120 deg (Southeast), 240 deg (Southwest)
    const armAngles = [90.0, 330.0, 210.0]; // in standard mathematical degrees from +X (East)
    const armNames = ['N', 'E', 'W'];
    const stationRadii = [45.0, 110.0, 210.0, 350.0, 540.0, 780.0]; // in meters (C-configuration scale)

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
    name: 'VLA (Very Large Array — Brazos en Y)',
    description: 'Geometría insignia en forma de Y con tres brazos a 120° y espaciado de potencias para cobertura óptima del plano (u,v) con mínimas redundancias.',
    latitudeDeg: 34.0784, // Plains of San Agustin, New Mexico
    defaultDecDeg: 15.0,
    defaultFreqHz: 1.420e9, // L-Band
    antennas: buildVLAAntennas()
  };

  // 3. ALMA Compact Array (Spiral/Radial layout in Chajnantor, Chile)
  function buildALMAAntennas() {
    const ants = [];
    ants.push({ name: 'ALMA-01', x: 0.0, y: 0.0, z: 0.0 });
    const numPads = 12;
    for (let i = 1; i <= numPads; i++) {
      const theta = (i / numPads) * 2.0 * Math.PI + (i * 0.4);
      const r = 25.0 + 80.0 * Math.pow(i / numPads, 1.2);
      ants.push({
        name: `ALMA-${String(i + 1).padStart(2, '0')}`,
        x: r * Math.cos(theta),
        y: r * Math.sin(theta),
        z: 0.0
      });
    }
    return ants;
  }

  const ALMA_COMPACT = {
    id: 'alma_compact',
    name: 'ALMA (Compact 12m Array — Chajnantor)',
    description: 'Arreglo milimétrico compacto en el Llano de Chajnantor (5000 m.s.n.m.). Distribución cuasi-espiral optimizada para fuentes extensas y alta sensibilidad de brillo.',
    latitudeDeg: -23.029, // Chajnantor, Atacama
    defaultDecDeg: -25.0,
    defaultFreqHz: 100.0e9, // Band 3 (3 mm)
    antennas: buildALMAAntennas()
  };

  // 4. East-West Linear Synthesis Array (Westerbork / Ryle style)
  function buildLinearEW() {
    const ants = [];
    const spacings = [0.0, 72.0, 144.0, 288.0, 432.0, 648.0, 936.0, 1296.0];
    spacings.forEach((posM, idx) => {
      ants.push({
        name: `RT${idx + 1}`,
        x: posM - 600.0,
        y: 0.0,
        z: 0.0
      });
    });
    return ants;
  }

  const LINEAR_EW = {
    id: 'linear_ew',
    name: 'Arreglo Lineal Este-Oeste (Ryle / Westerbork)',
    description: 'Antenas colineales alineadas Este-Oeste. En el plano (u,v) la rotación terrestre barre elipses concéntricas completas a lo largo de 12 horas de síntesis.',
    latitudeDeg: 52.915, // Westerbork, Países Bajos
    defaultDecDeg: 45.0,
    defaultFreqHz: 1.420e9,
    antennas: buildLinearEW()
  };

  // 5. SKA-Low Core Spiral (Murchison, Australia)
  function buildSKALowCore() {
    const ants = [];
    ants.push({ name: 'SKA-C', x: 0.0, y: 0.0, z: 0.0 });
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
    name: 'SKA-Low Core (Murchison, Australia)',
    description: 'Núcleo central del Square Kilometre Array de baja frecuencia (50–350 MHz) con tres brazos espirales logarítmicos de alta densidad central.',
    latitudeDeg: -26.82,
    defaultDecDeg: -45.0,
    defaultFreqHz: 150.0e6, // 150 MHz
    antennas: buildSKALowCore()
  };

  const ALL_PRESETS = [TRIANGLE_3, VLA_C, ALMA_COMPACT, LINEAR_EW, SKA_LOW];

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
