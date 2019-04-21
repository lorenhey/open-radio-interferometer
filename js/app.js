/**
 * open-radio-interferometer - Controlador de la aplicación web
 * Gestiona el estado observacional compartido entre las secciones del cuaderno:
 * 1. Geometría del arreglo y plano (u, v)
 * 2. Síntesis DFT directa (Dirty Beam y Dirty Image)
 * 3. Deconvolución Högbom CLEAN
 * 4. Invarianza de fase de clausura en triángulos de 3 estaciones
 */

document.addEventListener('DOMContentLoaded', () => {
  const appState = {
    currentArray: ArrayPresets.VLA_C,
    currentSkyModel: SkyModels.CYGNUS_A_GALAXY,
    decDeg: ArrayPresets.VLA_C.defaultDecDeg,
    frequencyHz: ArrayPresets.VLA_C.defaultFreqHz,
    startHa: -4.0,
    endHa: 4.0,
    haSteps: 25,
    gridSize: 65,
    cellArcsec: 2.5,
    cleanGain: 0.1,
    cleanIters: 60,
    cleanThresholdFrac: 0.05,
    palette: 'inferno',
    antPhases: [35.0, -50.0, 75.0]
  };

  let uvData = null;
  let visData = null;
  let dftData = null;
  let cleanData = null;
  let dftTimer = null;

  // Referencias DOM
  const els = {
    arraySelect: document.getElementById('array-preset-select'),
    arrayDesc: document.getElementById('array-description'),
    freqInput: document.getElementById('input-freq-mhz'),
    decSlider: document.getElementById('slider-dec'),
    decOut: document.getElementById('label-dec-val'),
    haSlider: document.getElementById('slider-ha-range'),
    haOut: document.getElementById('label-ha-range-val'),
    arrayMap: document.getElementById('array-map-container'),
    uvPlot: document.getElementById('uv-plot-container'),
    synthTableBody: document.getElementById('synthesis-spec-body'),
    antennaTableBody: document.getElementById('antenna-coords-body'),
    antennaTableSummary: document.getElementById('antenna-coords-summary'),

    skySelect: document.getElementById('sky-model-select'),
    skyDesc: document.getElementById('sky-model-description'),
    skyTableBody: document.getElementById('sky-components-body'),
    paletteSelect: document.getElementById('palette-select'),
    cellSlider: document.getElementById('slider-cell-size'),
    cellOut: document.getElementById('label-cell-size-val'),
    cellHelp: document.getElementById('cell-fov-help'),
    beamCanvas: document.getElementById('dirty-beam-canvas'),
    beamBar: document.getElementById('dirty-beam-colorbar'),
    beamMeta: document.getElementById('dirty-beam-meta'),
    beamReadout: document.getElementById('dirty-beam-readout'),
    imageCanvas: document.getElementById('dirty-image-canvas'),
    imageBar: document.getElementById('dirty-image-colorbar'),
    imageMeta: document.getElementById('dirty-image-meta'),
    imageReadout: document.getElementById('dirty-image-readout'),
    profile1d: document.getElementById('profile-1d-container'),

    gainSlider: document.getElementById('slider-clean-gain'),
    gainOut: document.getElementById('label-clean-gain-val'),
    itersSlider: document.getElementById('slider-clean-iters'),
    itersOut: document.getElementById('label-clean-iters-val'),
    threshSlider: document.getElementById('slider-clean-thresh'),
    threshOut: document.getElementById('label-clean-thresh-val'),
    runCleanBtn: document.getElementById('run-clean-btn'),
    cleanTableBody: document.getElementById('clean-spec-body'),
    cleanCompBody: document.getElementById('clean-components-body'),
    cleanCompSummary: document.getElementById('clean-components-summary'),
    residualCanvas: document.getElementById('residual-canvas'),
    residualBar: document.getElementById('residual-colorbar'),
    residualMeta: document.getElementById('residual-meta'),
    residualReadout: document.getElementById('residual-readout'),
    restoredCanvas: document.getElementById('restored-canvas'),
    restoredBar: document.getElementById('restored-colorbar'),
    restoredMeta: document.getElementById('restored-meta'),
    restoredReadout: document.getElementById('restored-readout'),

    phase1: document.getElementById('slider-phase-1'),
    phase2: document.getElementById('slider-phase-2'),
    phase3: document.getElementById('slider-phase-3'),
    phase1Out: document.getElementById('label-phase-1-val'),
    phase2Out: document.getElementById('label-phase-2-val'),
    phase3Out: document.getElementById('label-phase-3-val'),
    phase1Label: document.getElementById('label-phase-1-name'),
    phase2Label: document.getElementById('label-phase-2-name'),
    phase3Label: document.getElementById('label-phase-3-name'),
    closureTableBody: document.getElementById('closure-table-body'),
    closureSummary: document.getElementById('closure-summary-note'),

    sidebarArray: document.getElementById('sb-array'),
    sidebarFreq: document.getElementById('sb-freq'),
    sidebarDec: document.getElementById('sb-dec'),
    sidebarSky: document.getElementById('sb-sky'),
    sidebarRes: document.getElementById('sb-res')
  };

  function formatSigned(val, decimals = 1, suffix = '') {
    const sign = val > 0 ? '+' : val < 0 ? '−' : '';
    return `${sign}${Math.abs(val).toFixed(decimals)}${suffix}`;
  }

  function formatWavelength(wlM) {
    if (wlM >= 1.0) return `${wlM.toFixed(2)} m`;
    if (wlM >= 0.01) return `${(wlM * 100).toFixed(2)} cm`;
    return `${(wlM * 1000).toFixed(2)} mm`;
  }

  function formatFreq(freqHz) {
    if (freqHz >= 1e9) return `${(freqHz / 1e9).toFixed(4)} GHz`;
    return `${(freqHz / 1e6).toFixed(1)} MHz`;
  }

  function pickClosureIndices(antennas) {
    const n = antennas.length;
    if (n <= 3) return [0, 1, 2];
    if (n === 19) return [4, 10, 16]; // N4, E4, W4 en VLA Y (líneas de base ~606 m)
    if (n === 16) return [4, 9, 14];  // 1 estación intermedia-exterior por brazo en SKA-Low
    return [0, Math.floor(n / 3), Math.floor((2 * n) / 3)];
  }

  function updateAxisTicks(prefix, gridSize, cellArcsec) {
    const halfFov = ((gridSize - 1) / 2.0) * cellArcsec;
    const fmt = (v) => (Math.abs(v) < 0.05 ? '0"' : `${v > 0 ? '+' : '−'}${Math.abs(v).toFixed(0)}"`);
    const ids = {
      yTop: `${prefix}-y-top`,
      yMid: `${prefix}-y-mid`,
      yBot: `${prefix}-y-bot`,
      xLeft: `${prefix}-x-left`,
      xMid: `${prefix}-x-mid`,
      xRight: `${prefix}-x-right`
    };
    const set = (id, text) => {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    };
    set(ids.yTop, fmt(halfFov));
    set(ids.yMid, '0"');
    set(ids.yBot, fmt(-halfFov));
    set(ids.xLeft, fmt(-halfFov));
    set(ids.xMid, '0"');
    set(ids.xRight, fmt(halfFov));
  }

  function attachHeatmapInspector(canvas, readoutEl, getGrid, unitLabel) {
    if (!canvas || !readoutEl || canvas.dataset.inspectorBound) return;
    canvas.dataset.inspectorBound = 'true';

    canvas.addEventListener('mousemove', (ev) => {
      const grid = getGrid();
      if (!grid) return;
      const rect = canvas.getBoundingClientRect();
      const fx = Math.max(0, Math.min(0.9999, (ev.clientX - rect.left) / rect.width));
      const fy = Math.max(0, Math.min(0.9999, (ev.clientY - rect.top) / rect.height));
      const g = appState.gridSize;
      const px = Math.floor(fx * g);
      const py = Math.floor(fy * g);
      const half = (g - 1) / 2.0;
      const l = (px - half) * appState.cellArcsec;
      const m = (half - py) * appState.cellArcsec;
      const val = grid[py * g + px];
      readoutEl.textContent = `Cursor: l = ${formatSigned(l, 1, '"')}, m = ${formatSigned(m, 1, '"')} | ${val.toFixed(4)} ${unitLabel}`;
    });

    canvas.addEventListener('mouseleave', () => {
      readoutEl.textContent = 'Desplazá el cursor sobre el mapa para leer (l, m) e intensidad.';
    });
  }

  function updateSidebarSummary() {
    if (els.sidebarArray) els.sidebarArray.textContent = appState.currentArray.name;
    if (els.sidebarFreq) els.sidebarFreq.textContent = formatFreq(appState.frequencyHz);
    if (els.sidebarDec) els.sidebarDec.textContent = formatSigned(appState.decDeg, 1, '°');
    if (els.sidebarSky) els.sidebarSky.textContent = appState.currentSkyModel.name;
    if (els.sidebarRes && uvData) {
      els.sidebarRes.textContent = `${uvData.theoreticalResArcsec.toFixed(2)}"`;
    }
  }

  function renderSynthesisSection() {
    if (els.arrayDesc) {
      els.arrayDesc.textContent = `${appState.currentArray.description} Sitio de referencia: ${appState.currentArray.siteName}.`;
    }
    if (els.decOut) els.decOut.textContent = formatSigned(appState.decDeg, 1, '°');
    if (els.haOut) {
      const spanH = appState.endHa - appState.startHa;
      els.haOut.textContent = `±${appState.endHa.toFixed(1)} h (${spanH.toFixed(1)} h totales)`;
    }

    Renderer.renderArrayMap(els.arrayMap, appState.currentArray);
    Renderer.renderUVCoverage(els.uvPlot, uvData);

    if (els.synthTableBody && uvData) {
      const rows = [
        ['Frecuencia observacional (ν)', formatFreq(appState.frequencyHz), 'Longitud de onda (λ)', formatWavelength(uvData.wavelengthM)],
        ['Latitud del sitio (φ)', formatSigned(appState.currentArray.latitudeDeg, 3, '°'), 'Declinación objetivo (δ)', formatSigned(appState.decDeg, 1, '°')],
        ['Antenas / Líneas de base', `${appState.currentArray.antennas.length} ant. / ${uvData.baselinesCount} pares`, 'Muestras en plano (u, v)', `${uvData.totalPoints} (${uvData.totalPoints / 2} + conj.)`],
        ['Línea de base física máx.', `${uvData.maxPhysicalBaselineM.toFixed(1)} m`, 'Radio máx. en plano (u, v)', `${(uvData.maxBaselineLambda / 1000.0).toFixed(2)} kλ`],
        ['Resolución teórica (λ / B_max)', `${uvData.theoreticalResArcsec.toFixed(2)}"`, 'Seguimiento en ángulo horario', `${formatSigned(appState.startHa, 1, ' h')} a ${formatSigned(appState.endHa, 1, ' h')} (${appState.haSteps} pasos)`]
      ];
      els.synthTableBody.innerHTML = rows.map(r => `
        <tr>
          <th>${r[0]}</th>
          <td class="num">${r[1]}</td>
          <th>${r[2]}</th>
          <td class="num">${r[3]}</td>
        </tr>
      `).join('');
    }

    if (els.antennaTableBody && els.antennaTableSummary) {
      const ants = appState.currentArray.antennas;
      els.antennaTableSummary.textContent = `Coordenadas locales ENU de las ${ants.length} estaciones del arreglo activo`;
      els.antennaTableBody.innerHTML = ants.map((a, idx) => `
        <tr>
          <td class="num">${idx + 1}</td>
          <td class="mono">${a.name}</td>
          <td class="num">${a.x.toFixed(2)}</td>
          <td class="num">${a.y.toFixed(2)}</td>
          <td class="num">${(a.z || 0).toFixed(2)}</td>
        </tr>
      `).join('');
    }

    updateSidebarSummary();
  }

  function renderSkyModelTable() {
    if (els.skyDesc) els.skyDesc.textContent = appState.currentSkyModel.description;
    if (els.skyTableBody) {
      els.skyTableBody.innerHTML = appState.currentSkyModel.components.map(c => `
        <tr>
          <td>${c.name}</td>
          <td class="num">${c.fluxJy.toFixed(2)}</td>
          <td class="num">${formatSigned(c.lArcsec, 1, '"')}</td>
          <td class="num">${formatSigned(c.mArcsec, 1, '"')}</td>
          <td class="num">${c.fwhmArcsec > 0 ? `${c.fwhmArcsec.toFixed(1)}"` : 'Puntual (0")'}</td>
        </tr>
      `).join('');
    }
  }

  function renderImagingSection() {
    renderSkyModelTable();
    if (!dftData) return;

    const fov = dftData.fovArcsec;
    if (els.cellOut) {
      els.cellOut.textContent = `${appState.cellArcsec.toFixed(2)}" / px`;
    }
    if (els.cellHelp) {
      els.cellHelp.textContent = `Campo de visión: ${fov.toFixed(1)}" × ${fov.toFixed(1)}" (grilla ${appState.gridSize}×${appState.gridSize}).`;
    }

    const beamRange = Renderer.renderHeatmap(els.beamCanvas, dftData.beamGrid, dftData.gridSize, appState.palette);
    Renderer.renderColorbar(els.beamBar, appState.palette);
    if (els.beamMeta) {
      els.beamMeta.innerHTML = `<span>${beamRange.minVal.toFixed(2)}</span><span>Normalizado (pico = 1.00)</span><span>${beamRange.maxVal.toFixed(2)}</span>`;
    }
    updateAxisTicks('beam', dftData.gridSize, appState.cellArcsec);

    const imgRange = Renderer.renderHeatmap(els.imageCanvas, dftData.imageGrid, dftData.gridSize, appState.palette);
    Renderer.renderColorbar(els.imageBar, appState.palette);
    if (els.imageMeta) {
      els.imageMeta.innerHTML = `<span>${imgRange.minVal.toFixed(3)}</span><span>Jy / beam</span><span>${imgRange.maxVal.toFixed(3)}</span>`;
    }
    updateAxisTicks('image', dftData.gridSize, appState.cellArcsec);

    Renderer.render1DProfile(els.profile1d, dftData.beamGrid, dftData.gridSize, appState.cellArcsec, dftData.peakSidelobe);

    attachHeatmapInspector(els.beamCanvas, els.beamReadout, () => dftData && dftData.beamGrid, 'norm.');
    attachHeatmapInspector(els.imageCanvas, els.imageReadout, () => dftData && dftData.imageGrid, 'Jy/beam');
  }

  function renderCleanSection() {
    if (els.gainOut) els.gainOut.textContent = `γ = ${appState.cleanGain.toFixed(2)}`;
    if (els.itersOut) els.itersOut.textContent = `${appState.cleanIters} iter.`;
    if (els.threshOut) els.threshOut.textContent = `${(appState.cleanThresholdFrac * 100).toFixed(0)}% del pico`;

    if (!cleanData) return;

    const resRange = Renderer.renderHeatmap(els.residualCanvas, cleanData.residualGrid, appState.gridSize, appState.palette);
    Renderer.renderColorbar(els.residualBar, appState.palette);
    if (els.residualMeta) {
      els.residualMeta.innerHTML = `<span>${resRange.minVal.toFixed(3)}</span><span>Jy / beam</span><span>${resRange.maxVal.toFixed(3)}</span>`;
    }
    updateAxisTicks('residual', appState.gridSize, appState.cellArcsec);

    const restRange = Renderer.renderHeatmap(els.restoredCanvas, cleanData.restoredGrid, appState.gridSize, appState.palette);
    Renderer.renderColorbar(els.restoredBar, appState.palette);
    if (els.restoredMeta) {
      els.restoredMeta.innerHTML = `<span>${restRange.minVal.toFixed(3)}</span><span>Jy / beam</span><span>${restRange.maxVal.toFixed(3)}</span>`;
    }
    updateAxisTicks('restored', appState.gridSize, appState.cellArcsec);

    if (els.cleanTableBody) {
      const rows = [
        ['Iteraciones ejecutadas', `${cleanData.iterations} / ${appState.cleanIters}`, 'Umbral de parada', `${cleanData.stopThreshold.toFixed(4)} Jy/beam`],
        ['Pico sucio inicial', `${cleanData.initialPeak.toFixed(4)} Jy/beam`, 'Flujo acumulado (modelo CLEAN)', `${cleanData.totalCleanFlux.toFixed(3)} Jy`],
        ['Pico residual final (|máx|)', `${cleanData.finalPeakResidual.toFixed(4)} Jy/beam`, 'RMS residual', `${cleanData.residualRms.toFixed(4)} Jy/beam`],
        ['Pico restaurado (Clean Map)', `${cleanData.restoredMax.toFixed(4)} Jy/beam`, 'FWHM del haz limpio gaussiano', `${cleanData.cleanBeamFwhmArcsec.toFixed(2)}"`]
      ];
      els.cleanTableBody.innerHTML = rows.map(r => `
        <tr>
          <th>${r[0]}</th>
          <td class="num">${r[1]}</td>
          <th>${r[2]}</th>
          <td class="num">${r[3]}</td>
        </tr>
      `).join('');
    }

    if (els.cleanCompBody && els.cleanCompSummary) {
      const top = cleanData.groupedComponents.slice(0, 12);
      els.cleanCompSummary.textContent = `Tabla de componentes CLEAN acumulados por celda (${cleanData.groupedComponents.length} celdas activas; mostrando las ${top.length} principales)`;
      els.cleanCompBody.innerHTML = top.map((c, idx) => `
        <tr>
          <td class="num">${idx + 1}</td>
          <td class="num">${formatSigned(c.lArcsec, 2, '"')}</td>
          <td class="num">${formatSigned(c.mArcsec, 2, '"')}</td>
          <td class="num">${c.flux.toFixed(4)}</td>
          <td class="num">${c.hits}</td>
        </tr>
      `).join('');
    }

    attachHeatmapInspector(els.residualCanvas, els.residualReadout, () => cleanData && cleanData.residualGrid, 'Jy/beam');
    attachHeatmapInspector(els.restoredCanvas, els.restoredReadout, () => cleanData && cleanData.restoredGrid, 'Jy/beam');
  }

  function renderClosureSection() {
    const indices = pickClosureIndices(appState.currentArray.antennas);
    const res = InterferometerEngine.computeTriangleClosure(
      appState.currentArray.antennas,
      appState.currentArray.latitudeDeg,
      appState.decDeg,
      appState.frequencyHz,
      appState.currentSkyModel.components,
      indices,
      appState.antPhases,
      0.0
    );

    if (els.phase1Label) els.phase1Label.textContent = `Error de fase estación ${res.stations[0]} (θ₁):`;
    if (els.phase2Label) els.phase2Label.textContent = `Error de fase estación ${res.stations[1]} (θ₂):`;
    if (els.phase3Label) els.phase3Label.textContent = `Error de fase estación ${res.stations[2]} (θ₃):`;

    if (els.phase1Out) els.phase1Out.textContent = formatSigned(appState.antPhases[0], 0, '°');
    if (els.phase2Out) els.phase2Out.textContent = formatSigned(appState.antPhases[1], 0, '°');
    if (els.phase3Out) els.phase3Out.textContent = formatSigned(appState.antPhases[2], 0, '°');

    if (els.closureTableBody) {
      const e = res.edges;
      const trues = [res.true12, res.true23, res.true31];
      const errs = [res.err12, res.err23, res.err31];
      const obs = [res.obs12, res.obs23, res.obs31];

      const fmtZero = (v) => (Math.abs(v) < 0.005 ? '0.00' : v.toFixed(2));
      const edgeRows = e.map((edge, idx) => `
        <tr>
          <td class="mono">${edge.label}</td>
          <td class="num">(${fmtZero(edge.uKlambda)}, ${fmtZero(edge.vKlambda)})</td>
          <td class="num">${edge.ampJy.toFixed(3)}</td>
          <td class="num">${formatSigned(trues[idx], 2, '°')}</td>
          <td class="num">${formatSigned(errs[idx], 1, '°')}</td>
          <td class="num"><strong>${formatSigned(obs[idx], 2, '°')}</strong></td>
        </tr>
      `).join('');

      const sumRow = `
        <tr class="summary-row">
          <th colspan="3">Suma de clausura Φ = φ₁₂ + φ₂₃ + φ₃₁ (envuelta en −180° a +180°)</th>
          <td class="num"><strong>${formatSigned(res.closureTrue, 2, '°')}</strong></td>
          <td class="num">0.0°</td>
          <td class="num"><strong>${formatSigned(res.closureObs, 2, '°')}</strong></td>
        </tr>
      `;
      els.closureTableBody.innerHTML = edgeRows + sumRow;
    }

    if (els.closureSummary) {
      const zeroNote = Math.abs(res.closureTrue) < 0.05
        ? 'Para una fuente puntual (centrada o desplazada) o simétrica respecto al origen, la fase de clausura intrínseca es 0.00°.'
        : 'Una fase de clausura intrínseca distinta de cero indica estructura asimétrica en la distribución de brillo I(l, m).';
      els.closureSummary.textContent = `Triángulo evaluado en H = 0.0 h sobre ${res.stations.join(' → ')} → ${res.stations[0]} para el modelo «${appState.currentSkyModel.name}». Diferencia |Φ_obs − Φ_true| = ${Math.abs(res.residualErr).toFixed(4)}° (${res.isInvariant ? 'cancelación exacta de errores de estación' : 'desvío numérico'}). ${zeroNote}`;
    }
  }

  function runHeavyDFTAndClean() {
    visData = InterferometerEngine.simulateVisibilities(uvData.uvPoints, appState.currentSkyModel.components);
    dftData = InterferometerEngine.synthesizeDirtyBeamAndImage(visData, appState.gridSize, appState.cellArcsec);
    cleanData = InterferometerEngine.runHogbomClean(
      dftData.imageGrid,
      dftData.fullBeamGrid,
      appState.gridSize,
      appState.cellArcsec,
      appState.cleanIters,
      appState.cleanGain,
      appState.cleanThresholdFrac,
      dftData.fullBeamSize
    );
    renderImagingSection();
    renderCleanSection();
  }

  function recalculateAll(immediate = true) {
    uvData = InterferometerEngine.computeUVCoverage(
      appState.currentArray.antennas,
      appState.currentArray.latitudeDeg,
      appState.decDeg,
      appState.startHa,
      appState.endHa,
      appState.haSteps,
      appState.frequencyHz
    );
    renderSynthesisSection();
    renderClosureSection();

    if (dftTimer) clearTimeout(dftTimer);
    if (immediate) {
      runHeavyDFTAndClean();
    } else {
      dftTimer = setTimeout(runHeavyDFTAndClean, 75);
    }
  }

  function initControls() {
    // Presets de arreglo
    ArrayPresets.ALL_PRESETS.forEach(p => {
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = p.name;
      if (p.id === appState.currentArray.id) opt.selected = true;
      els.arraySelect.appendChild(opt);
    });

    els.arraySelect.addEventListener('change', () => {
      const found = ArrayPresets.ALL_PRESETS.find(p => p.id === els.arraySelect.value);
      if (!found) return;
      appState.currentArray = found;
      appState.decDeg = found.defaultDecDeg;
      appState.frequencyHz = found.defaultFreqHz;
      els.decSlider.value = String(found.defaultDecDeg);
      els.freqInput.value = (found.defaultFreqHz / 1e6).toFixed(1);
      recalculateAll(true);
    });

    els.freqInput.addEventListener('change', () => {
      const mhz = parseFloat(els.freqInput.value);
      if (!Number.isFinite(mhz) || mhz <= 0) {
        els.freqInput.value = (appState.frequencyHz / 1e6).toFixed(1);
        return;
      }
      appState.frequencyHz = mhz * 1e6;
      recalculateAll(true);
    });

    els.decSlider.addEventListener('input', () => {
      appState.decDeg = parseFloat(els.decSlider.value);
      recalculateAll(false);
    });

    els.haSlider.addEventListener('input', () => {
      const hrs = parseFloat(els.haSlider.value);
      appState.startHa = -hrs;
      appState.endHa = hrs;
      recalculateAll(false);
    });

    // Modelos de cielo
    SkyModels.ALL_MODELS.forEach(m => {
      const opt = document.createElement('option');
      opt.value = m.id;
      opt.textContent = m.name;
      if (m.id === appState.currentSkyModel.id) opt.selected = true;
      els.skySelect.appendChild(opt);
    });

    els.skySelect.addEventListener('change', () => {
      const found = SkyModels.ALL_MODELS.find(m => m.id === els.skySelect.value);
      if (!found) return;
      appState.currentSkyModel = found;
      renderClosureSection();
      updateSidebarSummary();
      runHeavyDFTAndClean();
    });

    els.paletteSelect.addEventListener('change', () => {
      appState.palette = els.paletteSelect.value;
      renderImagingSection();
      renderCleanSection();
    });

    els.cellSlider.addEventListener('input', () => {
      appState.cellArcsec = parseFloat(els.cellSlider.value);
      const fov = appState.gridSize * appState.cellArcsec;
      if (els.cellOut) els.cellOut.textContent = `${appState.cellArcsec.toFixed(2)}" / px`;
      if (els.cellHelp) {
        els.cellHelp.textContent = `Campo de visión: ${fov.toFixed(1)}" × ${fov.toFixed(1)}" (grilla ${appState.gridSize}×${appState.gridSize}).`;
      }
      if (dftTimer) clearTimeout(dftTimer);
      dftTimer = setTimeout(runHeavyDFTAndClean, 75);
    });

    // CLEAN
    els.gainSlider.addEventListener('input', () => {
      appState.cleanGain = parseFloat(els.gainSlider.value);
      if (els.gainOut) els.gainOut.textContent = `γ = ${appState.cleanGain.toFixed(2)}`;
    });

    els.itersSlider.addEventListener('input', () => {
      appState.cleanIters = parseInt(els.itersSlider.value, 10);
      if (els.itersOut) els.itersOut.textContent = `${appState.cleanIters} iter.`;
    });

    els.threshSlider.addEventListener('input', () => {
      appState.cleanThresholdFrac = parseFloat(els.threshSlider.value);
      if (els.threshOut) els.threshOut.textContent = `${(appState.cleanThresholdFrac * 100).toFixed(0)}% del pico`;
    });

    els.runCleanBtn.addEventListener('click', () => {
      if (!dftData) return;
      cleanData = InterferometerEngine.runHogbomClean(
        dftData.imageGrid,
        dftData.fullBeamGrid,
        appState.gridSize,
        appState.cellArcsec,
        appState.cleanIters,
        appState.cleanGain,
        appState.cleanThresholdFrac,
        dftData.fullBeamSize
      );
      renderCleanSection();
    });

    // Fase de clausura
    const onPhaseInput = () => {
      appState.antPhases = [
        parseFloat(els.phase1.value),
        parseFloat(els.phase2.value),
        parseFloat(els.phase3.value)
      ];
      renderClosureSection();
    };
    [els.phase1, els.phase2, els.phase3].forEach(el => {
      if (el) el.addEventListener('input', onPhaseInput);
    });

    // Resaltado del índice lateral al desplazarse
    const navLinks = Array.from(document.querySelectorAll('.toc-link'));
    const sections = navLinks
      .map(link => document.getElementById(link.getAttribute('href').slice(1)))
      .filter(Boolean);

    if ('IntersectionObserver' in window && sections.length > 0) {
      const obs = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            const id = entry.target.id;
            navLinks.forEach(a => {
              a.classList.toggle('is-active', a.getAttribute('href') === `#${id}`);
            });
          }
        });
      }, { rootMargin: '-15% 0px -70% 0px' });
      sections.forEach(sec => obs.observe(sec));
    }

    // Selector de tema Sistema / Oscuro / Claro (default: Sistema)
    const THEME_KEY = 'ori-theme';
    const themeBtns = Array.from(document.querySelectorAll('.theme-btn'));

    function applyTheme(mode, persist = false) {
      const normalized = (mode === 'dark' || mode === 'light') ? mode : 'system';
      document.documentElement.dataset.theme = normalized;
      themeBtns.forEach(btn => {
        const active = btn.dataset.themeValue === normalized;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      if (persist) {
        try {
          if (normalized === 'system') {
            localStorage.removeItem(THEME_KEY);
          } else {
            localStorage.setItem(THEME_KEY, normalized);
          }
        } catch (e) {}
      }
    }

    let initialTheme = 'system';
    try {
      const stored = localStorage.getItem(THEME_KEY);
      if (stored === 'dark' || stored === 'light') initialTheme = stored;
    } catch (e) {}
    applyTheme(initialTheme, false);

    themeBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        applyTheme(btn.dataset.themeValue, true);
      });
    });
  }

  initControls();
  recalculateAll(true);
});
