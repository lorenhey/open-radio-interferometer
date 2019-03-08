/**
 * open-radio-interferometer - InterferometerEngine
 * Rigorous mathematical and physical implementation of radio aperture synthesis:
 * - Geometric delay and baseline vectors
 * - Coordinate transformations (ENU / ECEF -> UVW)
 * - Van Cittert-Zernike forward visibility computation
 * - Direct discrete Fourier transform (DFT) dirty beam & dirty image synthesis
 * - Högbom CLEAN deconvolution algorithm
 * - 3-station Closure Phase invariance engine
 */

const InterferometerEngine = (() => {
  const SPEED_OF_LIGHT = 299792458.0; // m/s
  const DEG2RAD = Math.PI / 180.0;
  const RAD2DEG = 180.0 / Math.PI;
  const ARCSEC2RAD = (Math.PI / 180.0) / 3600.0;
  const RAD2ARCSEC = (180.0 / Math.PI) * 3600.0;

  /**
   * Convert local East-North-Up (ENU) baseline (dE, dN, dU) in meters
   * to equatorial (u, v, w) in wavelengths, given array latitude (lat),
   * target declination (dec), and target hour angle (ha).
   */
  function enuToUVW(dE, dN, dU, latRad, decRad, haRad, wavelengthM) {
    // 1. Transform local ENU to geocentric terrestrial delta XYZ
    // dX = -sin(lon)*dE - sin(lat)*cos(lon)*dN + cos(lat)*cos(lon)*dU
    // dY =  cos(lon)*dE - sin(lat)*sin(lon)*dN + cos(lat)*sin(lon)*dU
    // dZ =  0*dE        + cos(lat)*dN          + sin(lat)*dU
    // Since hour angle H absorbs the longitude difference (H = LST - RA),
    // we use the local meridian frame where lon = 0:
    const dX = -Math.sin(latRad) * dN + Math.cos(latRad) * dU;
    const dY = dE;
    const dZ =  Math.cos(latRad) * dN + Math.sin(latRad) * dU;

    // 2. Standard transformation matrix from XYZ to UVW (Thompson, Moran & Swenson 3rd ed, Eq 4.1)
    // u = (1/lambda) * [  sin(H)*dX + cos(H)*dY + 0*dZ ]
    // v = (1/lambda) * [ -sin(dec)*cos(H)*dX + sin(dec)*sin(H)*dY + cos(dec)*dZ ]
    // w = (1/lambda) * [  cos(dec)*cos(H)*dX - cos(dec)*sin(H)*dY + sin(dec)*dZ ]
    const uMeters =  Math.sin(haRad) * dX + Math.cos(haRad) * dY;
    const vMeters = -Math.sin(decRad) * Math.cos(haRad) * dX + Math.sin(decRad) * Math.sin(haRad) * dY + Math.cos(decRad) * dZ;
    const wMeters =  Math.cos(decRad) * Math.cos(haRad) * dX - Math.cos(decRad) * Math.sin(haRad) * dY + Math.sin(decRad) * dZ;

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
   * Compute full Earth-rotation (u, v) aperture synthesis coverage for an array of antennas.
   * @param {Array} antennas - Array of { name, x, y, z } in local ENU meters
   * @param {number} latDeg - Array latitude in degrees
   * @param {number} decDeg - Target declination in degrees
   * @param {number} startHaHours - Start hour angle (e.g. -4.0)
   * @param {number} endHaHours - End hour angle (e.g. +4.0)
   * @param {number} haSteps - Number of integration time steps
   * @param {number} frequencyHz - Observational radio frequency in Hz
   */
  function computeUVCoverage(antennas, latDeg, decDeg, startHaHours, endHaHours, haSteps, frequencyHz) {
    const wavelengthM = SPEED_OF_LIGHT / frequencyHz;
    const latRad = latDeg * DEG2RAD;
    const decRad = decDeg * DEG2RAD;

    const baselines = [];
    for (let i = 0; i < antennas.length; i++) {
      for (let j = i + 1; j < antennas.length; j++) {
        baselines.push({
          ant1: antennas[i],
          ant2: antennas[j],
          dE: antennas[i].x - antennas[j].x,
          dN: antennas[i].y - antennas[j].y,
          dU: (antennas[i].z || 0) - (antennas[j].z || 0)
        });
      }
    }

    const uvPoints = [];
    let maxBaselineLambda = 0;

    for (let step = 0; step < haSteps; step++) {
      const frac = haSteps > 1 ? step / (haSteps - 1) : 0;
      const haHours = startHaHours + frac * (endHaHours - startHaHours);
      const haRad = (haHours * 15.0) * DEG2RAD;

      baselines.forEach(bl => {
        const uvw = enuToUVW(bl.dE, bl.dN, bl.dU, latRad, decRad, haRad, wavelengthM);
        const u = uvw.uLambda;
        const v = uvw.vLambda;
        const blDist = Math.sqrt(u * u + v * v);
        if (blDist > maxBaselineLambda) maxBaselineLambda = blDist;

        // Baseline (p -> q)
        uvPoints.push({ u, v, w: uvw.wLambda, haHours, blName: `${bl.ant1.name}-${bl.ant2.name}` });
        // Conjugate baseline (q -> p) for Hermitean symmetry V(-u,-v) = V*(u,v)
        uvPoints.push({ u: -u, v: -v, w: -uvw.wLambda, haHours, blName: `${bl.ant2.name}-${bl.ant1.name}`, isConjugate: true });
      });
    }

    // Theoretical synthesizing resolution in arcseconds: theta = lambda / B_max
    const theoreticalResRad = maxBaselineLambda > 0 ? 1.0 / maxBaselineLambda : 0;
    const theoreticalResArcsec = theoreticalResRad * RAD2ARCSEC;

    return {
      uvPoints,
      baselinesCount: baselines.length,
      totalPoints: uvPoints.length,
      maxBaselineLambda,
      theoreticalResArcsec,
      wavelengthM
    };
  }

  /**
   * Forward visibility simulation from sky model point sources.
   * V(u,v) = sum_j S_j * exp(+2pi*i*(u*l_j + v*m_j))
   */
  function simulateVisibilities(uvPoints, skyComponents) {
    return uvPoints.map(pt => {
      let re = 0;
      let im = 0;
      skyComponents.forEach(comp => {
        const lRad = comp.lArcsec * ARCSEC2RAD;
        const mRad = comp.mArcsec * ARCSEC2RAD;
        const phase = 2.0 * Math.PI * (pt.u * lRad + pt.v * mRad);
        // Gaussian morphology envelope if comp.fwhmArcsec > 0
        let flux = comp.fluxJy;
        if (comp.fwhmArcsec && comp.fwhmArcsec > 0) {
          const sigmaRad = (comp.fwhmArcsec * ARCSEC2RAD) / 2.35482;
          const uvDist = Math.sqrt(pt.u * pt.u + pt.v * pt.v);
          flux *= Math.exp(-2.0 * Math.PI * Math.PI * sigmaRad * sigmaRad * uvDist * uvDist);
        }
        re += flux * Math.cos(phase);
        im += flux * Math.sin(phase);
      });
      return {
        ...pt,
        visRe: re,
        visIm: im,
        visAmp: Math.sqrt(re * re + im * im),
        visPhaseDeg: Math.atan2(im, re) * RAD2DEG
      };
    });
  }

  /**
   * Direct Fourier Synthesis (DFT) of 2D Dirty Beam (Point Spread Function, PSF)
   * and Dirty Image I_D(l, m) on a regular grid of (gridSize x gridSize).
   *
   * Convention:
   * Beam(l,m) = (1/N) * sum_k cos(2pi * (u_k*l + v_k*m))
   * Image(l,m) = (1/N) * sum_k Re{ V_k * exp(-2pi*i * (u_k*l + v_k*m)) }
   */
  function synthesizeDirtyBeamAndImage(visPoints, gridSize = 64, cellArcsec = 1.0) {
    const beamGrid = new Float32Array(gridSize * gridSize);
    const imageGrid = new Float32Array(gridSize * gridSize);
    const halfGrid = (gridSize - 1) / 2.0;
    const numPoints = visPoints.length;

    if (numPoints === 0) {
      return { beamGrid, imageGrid, gridSize, cellArcsec, beamMax: 1, imageMax: 1 };
    }

    let beamMax = -Infinity;
    let imageMax = -Infinity;
    let imageMin = Infinity;

    for (let y = 0; y < gridSize; y++) {
      const mRad = (halfGrid - y) * cellArcsec * ARCSEC2RAD; // m points North (up)
      for (let x = 0; x < gridSize; x++) {
        const lRad = (x - halfGrid) * cellArcsec * ARCSEC2RAD; // l points East (right)
        
        let bVal = 0;
        let iVal = 0;

        for (let k = 0; k < numPoints; k++) {
          const pt = visPoints[k];
          const phase = 2.0 * Math.PI * (pt.u * lRad + pt.v * mRad);
          const cosP = Math.cos(phase);
          const sinP = Math.sin(phase);

          // Dirty Beam (PSF)
          bVal += cosP;

          // Dirty Image: Re{ (visRe + i*visIm) * (cosP - i*sinP) }
          // = visRe * cosP + visIm * sinP
          iVal += pt.visRe * cosP + pt.visIm * sinP;
        }

        bVal /= numPoints;
        iVal /= numPoints;

        const idx = y * gridSize + x;
        beamGrid[idx] = bVal;
        imageGrid[idx] = iVal;

        if (bVal > beamMax) beamMax = bVal;
        if (iVal > imageMax) imageMax = iVal;
        if (iVal < imageMin) imageMin = iVal;
      }
    }

    // Normalize dirty beam so peak = 1.0
    if (beamMax > 0) {
      for (let i = 0; i < beamGrid.length; i++) {
        beamGrid[i] /= beamMax;
      }
      beamMax = 1.0;
    }

    return {
      beamGrid,
      imageGrid,
      gridSize,
      cellArcsec,
      beamMax,
      imageMax,
      imageMin,
      fovArcsec: gridSize * cellArcsec
    };
  }

  /**
   * Högbom CLEAN Deconvolution.
   * Iteratively finds peak flux in dirty image, subtracts gain * peak * shifted_beam,
   * accumulates clean components, and restores with a clean Gaussian beam.
   */
  function runHogbomClean(imageGrid, beamGrid, gridSize, cellArcsec, maxIters = 60, loopGain = 0.1, thresholdFraction = 0.05) {
    const residual = new Float32Array(imageGrid);
    const cleanComponents = [];
    const halfGrid = Math.floor(gridSize / 2);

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

      // Subtract beam centered at (peakX, peakY)
      for (let y = 0; y < gridSize; y++) {
        const beamY = halfGrid + (y - peakY);
        if (beamY < 0 || beamY >= gridSize) continue;
        for (let x = 0; x < gridSize; x++) {
          const beamX = halfGrid + (x - peakX);
          if (beamX < 0 || beamX >= gridSize) continue;

          residual[y * gridSize + x] -= compFlux * beamGrid[beamY * gridSize + beamX];
        }
      }
    }

    // Reconstruct restored image: convolve components with clean Gaussian beam + add residual
    const restored = new Float32Array(residual);
    // Gaussian beam FWHM (approx 3 cells)
    const cleanBeamFwhmCells = 3.5;
    const cleanBeamSigma = cleanBeamFwhmCells / 2.35482;

    cleanComponents.forEach(comp => {
      for (let y = 0; y < gridSize; y++) {
        for (let x = 0; x < gridSize; x++) {
          const dx = x - comp.x;
          const dy = y - comp.y;
          const distSq = dx * dx + dy * dy;
          const g = Math.exp(-distSq / (2.0 * cleanBeamSigma * cleanBeamSigma));
          restored[y * gridSize + x] += comp.flux * g;
        }
      }
    });

    let restoredMax = 0;
    for (let i = 0; i < restored.length; i++) {
      if (restored[i] > restoredMax) restoredMax = restored[i];
    }

    return {
      restoredGrid: restored,
      residualGrid: residual,
      cleanComponents,
      iterations: cleanComponents.length,
      initialPeak: initialMax,
      finalPeakResidual: cleanComponents.length > 0 ? cleanComponents[cleanComponents.length - 1].flux / loopGain : initialMax,
      restoredMax
    };
  }

  /**
   * Closure Phase Invariance Calculator for a 3-antenna triangle (1 -> 2 -> 3).
   * Shows how antenna-based phase corruptions cancel identically in the closure sum:
   * Phi_123 = phi_12 + phi_23 + phi_31 = phi_12^true + phi_23^true + phi_31^true
   */
  function calculateClosurePhase(antPhasesDeg, trueBaselinePhasesDeg) {
    const theta1 = antPhasesDeg[0];
    const theta2 = antPhasesDeg[1];
    const theta3 = antPhasesDeg[2];

    const true12 = trueBaselinePhasesDeg[0];
    const true23 = trueBaselinePhasesDeg[1];
    const true31 = trueBaselinePhasesDeg[2];

    // Corrupted measured baseline phases: phi_pq = phi_pq^true + (theta_p - theta_q)
    const obs12 = (true12 + (theta1 - theta2)) % 360.0;
    const obs23 = (true23 + (theta2 - theta3)) % 360.0;
    const obs31 = (true31 + (theta3 - theta1)) % 360.0;

    // Closure phase sum
    let closureObs = (obs12 + obs23 + obs31) % 360.0;
    while (closureObs > 180.0) closureObs -= 360.0;
    while (closureObs < -180.0) closureObs += 360.0;

    let closureTrue = (true12 + true23 + true31) % 360.0;
    while (closureTrue > 180.0) closureTrue -= 360.0;
    while (closureTrue < -180.0) closureTrue += 360.0;

    return {
      obs12,
      obs23,
      obs31,
      true12,
      true23,
      true31,
      closureObs,
      closureTrue,
      isInvariant: Math.abs(closureObs - closureTrue) < 1e-4
    };
  }

  return {
    SPEED_OF_LIGHT,
    enuToUVW,
    computeUVCoverage,
    simulateVisibilities,
    synthesizeDirtyBeamAndImage,
    runHogbomClean,
    calculateClosurePhase
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = InterferometerEngine;
}
