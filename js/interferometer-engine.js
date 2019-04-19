/**
 * open-radio-interferometer - InterferometerEngine
 * Implementación numérica directa de síntesis de apertura:
 * - Transformación ENU local -> (u, v, w) ecuatorial (Thompson, Moran & Swenson, Ec. 4.1)
 * - Simulación directa de visibilidades complejas (teorema de Van Cittert-Zernike)
 * - Transformada discreta de Fourier (DFT) directa para Dirty Beam (PSF) y Dirty Image
 * - Deconvolución Högbom CLEAN y restauración con haz gaussiano
 * - Cálculo de fase de clausura en triángulos de 3 estaciones
 */

const InterferometerEngine = (() => {
  const SPEED_OF_LIGHT = 299792458.0; // m/s
  const DEG2RAD = Math.PI / 180.0;
  const RAD2DEG = 180.0 / Math.PI;
  const ARCSEC2RAD = (Math.PI / 180.0) / 3600.0;
  const RAD2ARCSEC = (180.0 / Math.PI) * 3600.0;

  function wrapDeg(deg) {
    let v = ((deg + 180.0) % 360.0 + 360.0) % 360.0 - 180.0;
    if (v <= -180.0) v += 360.0;
    return v;
  }

  /**
   * Convierte una línea de base en ENU local (dE, dN, dU) en metros
   * a coordenadas (u, v, w) en longitudes de onda.
   */
  function enuToUVW(dE, dN, dU, latRad, decRad, haRad, wavelengthM) {
    const dX = -Math.sin(latRad) * dN + Math.cos(latRad) * dU;
    const dY = dE;
    const dZ = Math.cos(latRad) * dN + Math.sin(latRad) * dU;

    const sinH = Math.sin(haRad);
    const cosH = Math.cos(haRad);
    const sinD = Math.sin(decRad);
    const cosD = Math.cos(decRad);

    const uMeters = sinH * dX + cosH * dY;
    const vMeters = -sinD * cosH * dX + sinD * sinH * dY + cosD * dZ;
    const wMeters = cosD * cosH * dX - cosD * sinH * dY + sinD * dZ;

    return {
      uLambda: uMeters / wavelengthM,
      vLambda: vMeters / wavelengthM,
      wLambda: wMeters / wavelengthM,
      uMeters,
      vMeters,
      wMeters
    };
  }

  /**
   * Calcula la cobertura (u, v) por rotación terrestre para un arreglo.
   */
  function computeUVCoverage(antennas, latDeg, decDeg, startHaHours, endHaHours, haSteps, frequencyHz) {
    const wavelengthM = SPEED_OF_LIGHT / frequencyHz;
    const latRad = latDeg * DEG2RAD;
    const decRad = decDeg * DEG2RAD;

    const baselines = [];
    let maxPhysicalBaselineM = 0;

    for (let i = 0; i < antennas.length; i++) {
      for (let j = i + 1; j < antennas.length; j++) {
        const dE = antennas[i].x - antennas[j].x;
        const dN = antennas[i].y - antennas[j].y;
        const dU = (antennas[i].z || 0) - (antennas[j].z || 0);
        const lenM = Math.sqrt(dE * dE + dN * dN + dU * dU);
        if (lenM > maxPhysicalBaselineM) maxPhysicalBaselineM = lenM;
        baselines.push({
          ant1: antennas[i],
          ant2: antennas[j],
          dE,
          dN,
          dU,
          lenM
        });
      }
    }

    const uvPoints = [];
    let maxBaselineLambda = 0;

    for (let step = 0; step < haSteps; step++) {
      const frac = haSteps > 1 ? step / (haSteps - 1) : 0;
      const haHours = startHaHours + frac * (endHaHours - startHaHours);
      const haRad = (haHours * 15.0) * DEG2RAD;

      for (let b = 0; b < baselines.length; b++) {
        const bl = baselines[b];
        const uvw = enuToUVW(bl.dE, bl.dN, bl.dU, latRad, decRad, haRad, wavelengthM);
        const u = uvw.uLambda;
        const v = uvw.vLambda;
        const blDist = Math.sqrt(u * u + v * v);
        if (blDist > maxBaselineLambda) maxBaselineLambda = blDist;

        uvPoints.push({
          u,
          v,
          w: uvw.wLambda,
          haHours,
          blName: `${bl.ant1.name}-${bl.ant2.name}`,
          isConjugate: false
        });
        uvPoints.push({
          u: -u,
          v: -v,
          w: -uvw.wLambda,
          haHours,
          blName: `${bl.ant2.name}-${bl.ant1.name}`,
          isConjugate: true
        });
      }
    }

    const theoreticalResRad = maxBaselineLambda > 0 ? 1.0 / maxBaselineLambda : 0;
    const theoreticalResArcsec = theoreticalResRad * RAD2ARCSEC;

    return {
      uvPoints,
      baselines,
      baselinesCount: baselines.length,
      totalPoints: uvPoints.length,
      maxPhysicalBaselineM,
      maxBaselineLambda,
      theoreticalResArcsec,
      wavelengthM
    };
  }

  /**
   * Evalúa la visibilidad compleja V(u, v) de un modelo de cielo analítico:
   * V(u, v) = sum_j S_j * G_j(u, v) * exp(+2pi*i*(u*l_j + v*m_j))
   */
  function evaluateVisibilityAtUV(u, v, skyComponents) {
    let re = 0;
    let im = 0;
    const uvDistSq = u * u + v * v;

    for (let c = 0; c < skyComponents.length; c++) {
      const comp = skyComponents[c];
      const lRad = comp.lArcsec * ARCSEC2RAD;
      const mRad = comp.mArcsec * ARCSEC2RAD;
      const phase = 2.0 * Math.PI * (u * lRad + v * mRad);
      let flux = comp.fluxJy;
      if (comp.fwhmArcsec && comp.fwhmArcsec > 0) {
        const sigmaRad = (comp.fwhmArcsec * ARCSEC2RAD) / 2.354820045;
        flux *= Math.exp(-2.0 * Math.PI * Math.PI * sigmaRad * sigmaRad * uvDistSq);
      }
      re += flux * Math.cos(phase);
      im += flux * Math.sin(phase);
    }

    return {
      visRe: re,
      visIm: im,
      visAmp: Math.sqrt(re * re + im * im),
      visPhaseDeg: Math.atan2(im, re) * RAD2DEG
    };
  }

  function simulateVisibilities(uvPoints, skyComponents) {
    return uvPoints.map(pt => {
      const v = evaluateVisibilityAtUV(pt.u, pt.v, skyComponents);
      return {
        ...pt,
        visRe: v.visRe,
        visIm: v.visIm,
        visAmp: v.visAmp,
        visPhaseDeg: v.visPhaseDeg
      };
    });
  }

  /**
   * Transformada de Fourier directa (DFT) de Dirty Beam (PSF) y Dirty Image I_D(l, m).
   * Por simetría hermitiana V(-u,-v) = V*(u,v), cuando existen pares conjugados
   * la contribución de (u,v) y (-u,-v) es idéntica en la parte real, por lo que
   * puede evaluarse sobre la mitad no conjugada con resultado exactamente igual.
   */
  function synthesizeDirtyBeamAndImage(visPoints, gridSize = 65, cellArcsec = 2.5) {
    const beamGrid = new Float32Array(gridSize * gridSize);
    const fullBeamSize = 2 * gridSize - 1;
    const fullBeamGrid = new Float32Array(fullBeamSize * fullBeamSize);
    const imageGrid = new Float32Array(gridSize * gridSize);
    const halfGrid = (gridSize - 1) / 2.0;
    const fullHalf = (fullBeamSize - 1) / 2.0;

    if (!visPoints || visPoints.length === 0) {
      return {
        beamGrid,
        fullBeamGrid,
        fullBeamSize,
        imageGrid,
        gridSize,
        cellArcsec,
        beamMax: 1,
        beamMin: 0,
        imageMax: 0,
        imageMin: 0,
        fovArcsec: gridSize * cellArcsec,
        peakSidelobe: 0
      };
    }

    const hasConjugates = visPoints.some(pt => pt.isConjugate === true);
    const activePts = hasConjugates ? visPoints.filter(pt => !pt.isConjugate) : visPoints;
    const numPoints = activePts.length;

    const uArr = new Float64Array(numPoints);
    const vArr = new Float64Array(numPoints);
    const reArr = new Float64Array(numPoints);
    const imArr = new Float64Array(numPoints);
    const twoPi = 2.0 * Math.PI;

    for (let k = 0; k < numPoints; k++) {
      uArr[k] = twoPi * activePts[k].u;
      vArr[k] = twoPi * activePts[k].v;
      reArr[k] = activePts[k].visRe;
      imArr[k] = activePts[k].visIm;
    }

    // 1. Dirty Image en grilla (gridSize x gridSize)
    let imageMax = -Infinity;
    let imageMin = Infinity;

    for (let y = 0; y < gridSize; y++) {
      const mRad = (halfGrid - y) * cellArcsec * ARCSEC2RAD;
      for (let x = 0; x < gridSize; x++) {
        const lRad = (x - halfGrid) * cellArcsec * ARCSEC2RAD;
        let iVal = 0;
        for (let k = 0; k < numPoints; k++) {
          const phase = uArr[k] * lRad + vArr[k] * mRad;
          iVal += reArr[k] * Math.cos(phase) + imArr[k] * Math.sin(phase);
        }
        iVal /= numPoints;
        imageGrid[y * gridSize + x] = iVal;
        if (iVal > imageMax) imageMax = iVal;
        if (iVal < imageMin) imageMin = iVal;
      }
    }

    // 2. Dirty Beam completo en grilla (2*gridSize - 1) x (2*gridSize - 1)
    // Aprovecha simetría par B(-l, -m) = B(l, m) -> solo evalúa la mitad superior + fila central
    let beamMax = -Infinity;
    const centerIdx = Math.floor(fullBeamSize / 2);

    for (let y = 0; y <= centerIdx; y++) {
      const mRad = (fullHalf - y) * cellArcsec * ARCSEC2RAD;
      const xEnd = y === centerIdx ? centerIdx + 1 : fullBeamSize;
      for (let x = 0; x < xEnd; x++) {
        const lRad = (x - fullHalf) * cellArcsec * ARCSEC2RAD;
        let bVal = 0;
        for (let k = 0; k < numPoints; k++) {
          bVal += Math.cos(uArr[k] * lRad + vArr[k] * mRad);
        }
        bVal /= numPoints;
        fullBeamGrid[y * fullBeamSize + x] = bVal;
        const symY = fullBeamSize - 1 - y;
        const symX = fullBeamSize - 1 - x;
        fullBeamGrid[symY * fullBeamSize + symX] = bVal;
        if (bVal > beamMax) beamMax = bVal;
      }
    }

    if (beamMax > 0) {
      for (let i = 0; i < fullBeamGrid.length; i++) {
        fullBeamGrid[i] /= beamMax;
      }
      beamMax = 1.0;
    }

    // Extraer región central (gridSize x gridSize) para visualización del Dirty Beam
    const offset = Math.floor((fullBeamSize - gridSize) / 2);
    let beamMin = Infinity;
    for (let y = 0; y < gridSize; y++) {
      for (let x = 0; x < gridSize; x++) {
        const val = fullBeamGrid[(y + offset) * fullBeamSize + (x + offset)];
        beamGrid[y * gridSize + x] = val;
        if (val < beamMin) beamMin = val;
      }
    }

    // Medir mayor lóbulo secundario fuera del lóbulo principal a lo largo del corte m = 0
    const midY = Math.floor(gridSize / 2);
    const midX = Math.floor(gridSize / 2);
    let firstNullOffset = midX;
    for (let dx = 1; dx < midX; dx++) {
      const cur = beamGrid[midY * gridSize + (midX + dx)];
      const prev = beamGrid[midY * gridSize + (midX + dx - 1)];
      if (cur <= 0 || cur > prev) {
        firstNullOffset = Math.max(2, dx);
        break;
      }
    }

    let peakSidelobe = 0;
    for (let x = 0; x < gridSize; x++) {
      if (Math.abs(x - midX) <= firstNullOffset) continue;
      const val = Math.abs(beamGrid[midY * gridSize + x]);
      if (val > peakSidelobe) peakSidelobe = val;
    }

    return {
      beamGrid,
      fullBeamGrid,
      fullBeamSize,
      imageGrid,
      gridSize,
      cellArcsec,
      beamMax,
      beamMin,
      imageMax,
      imageMin,
      fovArcsec: gridSize * cellArcsec,
      peakSidelobe
    };
  }

  /**
   * Deconvolución Högbom CLEAN.
   * Acepta tanto el Dirty Beam extendido (2*N-1 x 2*N-1) como uno de tamaño N x N
   * para evitar cortes rectangulares en los bordes del mapa residual.
   */
  function runHogbomClean(imageGrid, beamGrid, gridSize, cellArcsec, maxIters = 60, loopGain = 0.1, thresholdFraction = 0.05, beamSize = null) {
    const residual = new Float32Array(imageGrid);
    const cleanComponents = [];
    const halfGrid = Math.floor(gridSize / 2);
    const effectiveBeamSize = beamSize || Math.round(Math.sqrt(beamGrid.length));
    const halfBeam = Math.floor(effectiveBeamSize / 2);

    let initialMax = 0;
    for (let i = 0; i < residual.length; i++) {
      if (residual[i] > initialMax) initialMax = residual[i];
    }
    const stopThreshold = initialMax * thresholdFraction;

    for (let iter = 0; iter < maxIters; iter++) {
      let peakVal = -Infinity;
      let peakX = -1;
      let peakY = -1;

      for (let y = 0; y < gridSize; y++) {
        for (let x = 0; x < gridSize; x++) {
          const val = residual[y * gridSize + x];
          if (val > peakVal) {
            peakVal = val;
            peakX = x;
            peakY = y;
          }
        }
      }

      if (peakVal <= stopThreshold || peakX < 0) {
        break;
      }

      const compFlux = peakVal * loopGain;
      cleanComponents.push({
        x: peakX,
        y: peakY,
        flux: compFlux,
        lArcsec: (peakX - halfGrid) * cellArcsec,
        mArcsec: (halfGrid - peakY) * cellArcsec
      });

      for (let y = 0; y < gridSize; y++) {
        const beamY = halfBeam + (y - peakY);
        if (beamY < 0 || beamY >= effectiveBeamSize) continue;
        const rowOff = y * gridSize;
        const bRowOff = beamY * effectiveBeamSize;
        for (let x = 0; x < gridSize; x++) {
          const beamX = halfBeam + (x - peakX);
          if (beamX < 0 || beamX >= effectiveBeamSize) continue;
          residual[rowOff + x] -= compFlux * beamGrid[bRowOff + beamX];
        }
      }
    }

    // Estimación del FWHM del haz limpio a partir del ancho a mitad de altura del PSF central
    let halfMaxCells = 1.75;
    for (let dx = 1; dx < halfBeam; dx++) {
      const val = beamGrid[halfBeam * effectiveBeamSize + (halfBeam + dx)];
      if (val <= 0.5) {
        const prev = beamGrid[halfBeam * effectiveBeamSize + (halfBeam + dx - 1)];
        const frac = prev > val ? (prev - 0.5) / (prev - val) : 0;
        halfMaxCells = Math.max(1.0, (dx - 1) + frac);
        break;
      }
    }
    const cleanBeamFwhmCells = Math.min(10.0, Math.max(2.2, 2.0 * halfMaxCells));
    const cleanBeamSigma = cleanBeamFwhmCells / 2.354820045;
    const twoSigmaSq = 2.0 * cleanBeamSigma * cleanBeamSigma;

    const restored = new Float32Array(residual);
    let totalCleanFlux = 0;

    for (let c = 0; c < cleanComponents.length; c++) {
      const comp = cleanComponents[c];
      totalCleanFlux += comp.flux;
      for (let y = 0; y < gridSize; y++) {
        const dy = y - comp.y;
        const dySq = dy * dy;
        const rowOff = y * gridSize;
        for (let x = 0; x < gridSize; x++) {
          const dx = x - comp.x;
          const g = Math.exp(-(dx * dx + dySq) / twoSigmaSq);
          restored[rowOff + x] += comp.flux * g;
        }
      }
    }

    let restoredMax = -Infinity;
    let restoredMin = Infinity;
    let finalPeakResidual = 0;
    let sumSqRes = 0;

    for (let i = 0; i < residual.length; i++) {
      const rv = residual[i];
      sumSqRes += rv * rv;
      if (Math.abs(rv) > finalPeakResidual) finalPeakResidual = Math.abs(rv);
      if (restored[i] > restoredMax) restoredMax = restored[i];
      if (restored[i] < restoredMin) restoredMin = restored[i];
    }

    const residualRms = Math.sqrt(sumSqRes / residual.length);

    // Agrupar componentes acumulados por celda (x, y) para inspección limpia
    const groupedMap = new Map();
    cleanComponents.forEach(comp => {
      const key = `${comp.x},${comp.y}`;
      if (!groupedMap.has(key)) {
        groupedMap.set(key, { x: comp.x, y: comp.y, lArcsec: comp.lArcsec, mArcsec: comp.mArcsec, flux: 0, hits: 0 });
      }
      const entry = groupedMap.get(key);
      entry.flux += comp.flux;
      entry.hits += 1;
    });
    const groupedComponents = Array.from(groupedMap.values()).sort((a, b) => b.flux - a.flux);

    return {
      restoredGrid: restored,
      residualGrid: residual,
      cleanComponents,
      groupedComponents,
      iterations: cleanComponents.length,
      totalCleanFlux,
      initialPeak: initialMax,
      stopThreshold,
      finalPeakResidual,
      residualRms,
      restoredMax,
      restoredMin,
      cleanBeamFwhmArcsec: cleanBeamFwhmCells * cellArcsec
    };
  }

  /**
   * Cálculo de fase de clausura en un triángulo cerrado (1 -> 2 -> 3 -> 1).
   */
  function calculateClosurePhase(antPhasesDeg, trueBaselinePhasesDeg) {
    const theta1 = antPhasesDeg[0];
    const theta2 = antPhasesDeg[1];
    const theta3 = antPhasesDeg[2];

    const true12 = wrapDeg(trueBaselinePhasesDeg[0]);
    const true23 = wrapDeg(trueBaselinePhasesDeg[1]);
    const true31 = wrapDeg(trueBaselinePhasesDeg[2]);

    const err12 = theta1 - theta2;
    const err23 = theta2 - theta3;
    const err31 = theta3 - theta1;

    const obs12 = wrapDeg(true12 + err12);
    const obs23 = wrapDeg(true23 + err23);
    const obs31 = wrapDeg(true31 + err31);

    const closureObs = wrapDeg(obs12 + obs23 + obs31);
    const closureTrue = wrapDeg(true12 + true23 + true31);
    const residualErr = wrapDeg(closureObs - closureTrue);

    return {
      obs12,
      obs23,
      obs31,
      true12,
      true23,
      true31,
      err12,
      err23,
      err31,
      closureObs,
      closureTrue,
      residualErr,
      isInvariant: Math.abs(residualErr) < 1e-6
    };
  }

  /**
   * Evalúa un triángulo real de 3 antenas del arreglo activo sobre el modelo de cielo actual.
   */
  function computeTriangleClosure(antennas, latDeg, decDeg, frequencyHz, skyComponents, antIndices, antPhasesDeg, haHours = 0.0) {
    const wavelengthM = SPEED_OF_LIGHT / frequencyHz;
    const latRad = latDeg * DEG2RAD;
    const decRad = decDeg * DEG2RAD;
    const haRad = (haHours * 15.0) * DEG2RAD;

    const a1 = antennas[antIndices[0]];
    const a2 = antennas[antIndices[1]];
    const a3 = antennas[antIndices[2]];

    function evalEdge(p, q) {
      const uvw = enuToUVW(
        p.x - q.x,
        p.y - q.y,
        (p.z || 0) - (q.z || 0),
        latRad,
        decRad,
        haRad,
        wavelengthM
      );
      const vis = evaluateVisibilityAtUV(uvw.uLambda, uvw.vLambda, skyComponents);
      return {
        label: `${p.name}–${q.name}`,
        uKlambda: uvw.uLambda / 1000.0,
        vKlambda: uvw.vLambda / 1000.0,
        ampJy: vis.visAmp,
        phaseDeg: vis.visPhaseDeg
      };
    }

    const e12 = evalEdge(a1, a2);
    const e23 = evalEdge(a2, a3);
    const e31 = evalEdge(a3, a1);

    const calc = calculateClosurePhase(antPhasesDeg, [e12.phaseDeg, e23.phaseDeg, e31.phaseDeg]);
    return {
      stations: [a1.name, a2.name, a3.name],
      edges: [e12, e23, e31],
      ...calc
    };
  }

  return {
    SPEED_OF_LIGHT,
    wrapDeg,
    enuToUVW,
    computeUVCoverage,
    evaluateVisibilityAtUV,
    simulateVisibilities,
    synthesizeDirtyBeamAndImage,
    runHogbomClean,
    calculateClosurePhase,
    computeTriangleClosure
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = InterferometerEngine;
}
