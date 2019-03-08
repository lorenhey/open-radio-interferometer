/**
 * open-radio-interferometer - Main Application Controller
 * Manages tabs, reactive state, parameter sliders, Fourier imaging,
 * CLEAN deconvolution, closure phase demonstrations, and CLI emulator.
 */

document.addEventListener('DOMContentLoaded', () => {
  // Global Application State
  const appState = {
    currentArray: ArrayPresets.VLA_C,
    currentSkyModel: SkyModels.CYGNUS_A_GALAXY,
    decDeg: 15.0,
    frequencyHz: 1.420e9, // 1420 MHz
    startHa: -4.0,
    endHa: 4.0,
    haSteps: 25,
    gridSize: 64,
    cellArcsec: 1.2,
    cleanGain: 0.1,
    cleanIters: 40,
    palette: 'inferno',
    antPhases: [35.0, -50.0, 75.0] // Antenna errors for closure phase demo
  };

  // Cached computation data
  let uvData = null;
  let visData = null;
  let dftData = null;
  let cleanData = null;

  // DOM Elements
  const tabButtons = document.querySelectorAll('.nav-tab-btn');
  const tabContents = document.querySelectorAll('.tab-content');

  // Tab Switching
  tabButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const tabId = btn.getAttribute('data-tab');
      switchTab(tabId);
    });
  });

  function switchTab(tabId) {
    tabButtons.forEach(b => {
      if (b.getAttribute('data-tab') === tabId) {
        b.classList.add('active-tab');
        b.classList.remove('inactive-tab');
      } else {
        b.classList.remove('active-tab');
        b.classList.add('inactive-tab');
      }
    });

    tabContents.forEach(c => {
      if (c.id === `tab-${tabId}`) {
        c.classList.remove('hidden');
      } else {
        c.classList.add('hidden');
      }
    });

    // Refresh views if needed
    if (tabId === 'imaging') {
      renderImagingTab();
    } else if (tabId === 'clean') {
      renderCleanTab();
    } else if (tabId === 'closure') {
      renderClosureTab();
    }
  }

  // --- RECALCULATION PIPELINE ---
  function recalculateAll(runCleanNow = false) {
    // 1. Compute UV Coverage
    uvData = InterferometerEngine.computeUVCoverage(
      appState.currentArray.antennas,
      appState.currentArray.latitudeDeg,
      appState.decDeg,
      appState.startHa,
      appState.endHa,
      appState.haSteps,
      appState.frequencyHz
    );

    // 2. Simulate Visibilities
    visData = InterferometerEngine.simulateVisibilities(uvData.uvPoints, appState.currentSkyModel.components);

    // 3. Direct Fourier Synthesis (Dirty Beam & Dirty Image)
    dftData = InterferometerEngine.synthesizeDirtyBeamAndImage(visData, appState.gridSize, appState.cellArcsec);

    // 4. CLEAN if requested
    if (runCleanNow) {
      cleanData = InterferometerEngine.runHogbomClean(
        dftData.imageGrid,
        dftData.beamGrid,
        appState.gridSize,
        appState.cellArcsec,
        appState.cleanIters,
        appState.cleanGain
      );
    } else {
      cleanData = null;
    }

    // Update active UI tabs
    renderSynthesisTab();
    renderImagingTab();
    if (runCleanNow) {
      renderCleanTab();
    }
    renderClosureTab();
  }

  // --- TAB 1: APERTURE SYNTHESIS & UV COVERAGE ---
  function renderSynthesisTab() {
    const arrayMapContainer = document.getElementById('array-map-container');
    const uvPlotContainer = document.getElementById('uv-plot-container');
    const arraySelect = document.getElementById('array-preset-select');
    const decSlider = document.getElementById('slider-dec');
    const decValLabel = document.getElementById('label-dec-val');
    const freqInput = document.getElementById('input-freq-mhz');
    const haSlider = document.getElementById('slider-ha-range');
    const haValLabel = document.getElementById('label-ha-range-val');

    // Synthesis metric indicators
    const resLabel = document.getElementById('metric-res-arcsec');
    const maxBlLabel = document.getElementById('metric-max-bl');
    const blCountLabel = document.getElementById('metric-bl-count');
    const uvPointsLabel = document.getElementById('metric-uv-points');

    if (!arrayMapContainer || !uvPlotContainer) return;

    // Populate array preset options if empty
    if (arraySelect && arraySelect.children.length === 0) {
      ArrayPresets.ALL_PRESETS.forEach(p => {
        const opt = document.createElement('option');
        opt.value = p.id;
        opt.textContent = p.name;
        if (p.id === appState.currentArray.id) opt.selected = true;
        arraySelect.appendChild(opt);
      });

      arraySelect.addEventListener('change', () => {
        const found = ArrayPresets.ALL_PRESETS.find(p => p.id === arraySelect.value);
        if (found) {
          appState.currentArray = found;
          appState.decDeg = found.defaultDecDeg;
          appState.frequencyHz = found.defaultFreqHz;
          if (decSlider) decSlider.value = found.defaultDecDeg;
          if (freqInput) freqInput.value = (found.defaultFreqHz / 1e6).toFixed(1);
          recalculateAll();
        }
      });
    }

    // Bind slider events once
    if (decSlider && !decSlider.dataset.bound) {
      decSlider.dataset.bound = 'true';
      decSlider.addEventListener('input', () => {
        appState.decDeg = parseFloat(decSlider.value);
        if (decValLabel) decValLabel.textContent = `${appState.decDeg > 0 ? '+' : ''}${appState.decDeg.toFixed(1)}°`;
        recalculateAll();
      });
    }

    if (freqInput && !freqInput.dataset.bound) {
      freqInput.dataset.bound = 'true';
      freqInput.addEventListener('change', () => {
        const mhz = parseFloat(freqInput.value) || 1420;
        appState.frequencyHz = mhz * 1e6;
        recalculateAll();
      });
    }

    if (haSlider && !haSlider.dataset.bound) {
      haSlider.dataset.bound = 'true';
      haSlider.addEventListener('input', () => {
        const hrs = parseFloat(haSlider.value);
        appState.startHa = -hrs;
        appState.endHa = hrs;
        if (haValLabel) haValLabel.textContent = `±${hrs.toFixed(1)} h (${(hrs * 2).toFixed(1)} h totales)`;
        recalculateAll();
      });
    }

    // Render SVG plots
    Renderer.renderArrayMap(arrayMapContainer, appState.currentArray);
    Renderer.renderUVCoverage(uvPlotContainer, uvData);

    // Update telemetry metrics
    if (resLabel) resLabel.textContent = `${uvData.theoreticalResArcsec.toFixed(2)}"`;
    if (maxBlLabel) maxBlLabel.textContent = `${(uvData.maxBaselineLambda / 1000.0).toFixed(1)} kλ`;
    if (blCountLabel) blCountLabel.textContent = `${uvData.baselinesCount}`;
    if (uvPointsLabel) uvPointsLabel.textContent = `${uvData.totalPoints}`;
  }

  // --- TAB 2: FOURIER IMAGING (DIRTY BEAM & DIRTY IMAGE) ---
  function renderImagingTab() {
    const skySelect = document.getElementById('sky-model-select');
    const paletteSelect = document.getElementById('palette-select');
    const cellSlider = document.getElementById('slider-cell-size');
    const cellValLabel = document.getElementById('label-cell-size-val');

    const beamCanvas = document.getElementById('dirty-beam-canvas');
    const imageCanvas = document.getElementById('dirty-image-canvas');
    const profileContainer = document.getElementById('profile-1d-container');
    const skyDescription = document.getElementById('sky-model-description');

    if (!beamCanvas || !imageCanvas || !dftData) return;

    // Populate sky model options if empty
    if (skySelect && skySelect.children.length === 0) {
      SkyModels.ALL_MODELS.forEach(m => {
        const opt = document.createElement('option');
        opt.value = m.id;
        opt.textContent = m.name;
        if (m.id === appState.currentSkyModel.id) opt.selected = true;
        skySelect.appendChild(opt);
      });

      skySelect.addEventListener('change', () => {
        const found = SkyModels.ALL_MODELS.find(m => m.id === skySelect.value);
        if (found) {
          appState.currentSkyModel = found;
          recalculateAll();
        }
      });
    }

    if (paletteSelect && !paletteSelect.dataset.bound) {
      paletteSelect.dataset.bound = 'true';
      paletteSelect.addEventListener('change', () => {
        appState.palette = paletteSelect.value;
        renderImagingTab();
      });
    }

    if (cellSlider && !cellSlider.dataset.bound) {
      cellSlider.dataset.bound = 'true';
      cellSlider.addEventListener('input', () => {
        appState.cellArcsec = parseFloat(cellSlider.value);
        if (cellValLabel) cellValLabel.textContent = `${appState.cellArcsec.toFixed(2)}" / px`;
        recalculateAll();
      });
    }

    if (skyDescription) {
      skyDescription.textContent = appState.currentSkyModel.description;
    }

    // Render Canvas Heatmaps
    Renderer.renderHeatmap(beamCanvas, dftData.beamGrid, dftData.gridSize, appState.palette);
    Renderer.renderHeatmap(imageCanvas, dftData.imageGrid, dftData.gridSize, appState.palette);

    // Render 1D Sidelobe Slice
    Renderer.render1DProfile(profileContainer, dftData.beamGrid, dftData.gridSize, appState.cellArcsec, 'Corte Transversal del Dirty Beam (m=0)');
  }

  // --- TAB 3: HÖGBOM CLEAN DECONVOLUTION ---
  function renderCleanTab() {
    const runCleanBtn = document.getElementById('run-clean-btn');
    const itersSlider = document.getElementById('slider-clean-iters');
    const itersValLabel = document.getElementById('label-clean-iters-val');
    const gainSlider = document.getElementById('slider-clean-gain');
    const gainValLabel = document.getElementById('label-clean-gain-val');

    const cleanStatsContainer = document.getElementById('clean-stats-container');
    const residualCanvas = document.getElementById('residual-canvas');
    const restoredCanvas = document.getElementById('restored-canvas');

    if (!runCleanBtn || !residualCanvas || !restoredCanvas) return;

    if (!runCleanBtn.dataset.bound) {
      runCleanBtn.dataset.bound = 'true';
      runCleanBtn.addEventListener('click', () => {
        runCleanBtn.textContent = 'Deconvolucionando...';
        runCleanBtn.disabled = true;
        setTimeout(() => {
          recalculateAll(true);
          runCleanBtn.textContent = 'Ejecutar Högbom CLEAN';
          runCleanBtn.disabled = false;
        }, 50);
      });
    }

    if (itersSlider && !itersSlider.dataset.bound) {
      itersSlider.dataset.bound = 'true';
      itersSlider.addEventListener('input', () => {
        appState.cleanIters = parseInt(itersSlider.value);
        if (itersValLabel) itersValLabel.textContent = `${appState.cleanIters} iteraciones`;
      });
    }

    if (gainSlider && !gainSlider.dataset.bound) {
      gainSlider.dataset.bound = 'true';
      gainSlider.addEventListener('input', () => {
        appState.cleanGain = parseFloat(gainSlider.value);
        if (gainValLabel) gainValLabel.textContent = `γ = ${appState.cleanGain.toFixed(2)}`;
      });
    }

    // If clean data exists, render maps and stats
    if (cleanData) {
      Renderer.renderHeatmap(residualCanvas, cleanData.residualGrid, appState.gridSize, appState.palette);
      Renderer.renderHeatmap(restoredCanvas, cleanData.restoredGrid, appState.gridSize, appState.palette);

      if (cleanStatsContainer) {
        cleanStatsContainer.innerHTML = `
          <div class="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
            <div class="bg-slate-900 p-3 rounded border border-slate-800">
              <span class="text-slate-400 block text-[11px]">Componentes Sustraídos</span>
              <span class="text-base font-bold text-sky-400 font-mono">${cleanData.iterations}</span>
            </div>
            <div class="bg-slate-900 p-3 rounded border border-slate-800">
              <span class="text-slate-400 block text-[11px]">Pico Sucio Inicial</span>
              <span class="text-base font-bold text-amber-400 font-mono">${cleanData.initialPeak.toFixed(3)} Jy/beam</span>
            </div>
            <div class="bg-slate-900 p-3 rounded border border-slate-800">
              <span class="text-slate-400 block text-[11px]">Residuo Máximo Final</span>
              <span class="text-base font-bold text-emerald-400 font-mono">${cleanData.finalPeakResidual.toFixed(4)} Jy/beam</span>
            </div>
            <div class="bg-slate-900 p-3 rounded border border-slate-800">
              <span class="text-slate-400 block text-[11px]">Pico Restaurado (Clean)</span>
              <span class="text-base font-bold text-purple-400 font-mono">${cleanData.restoredMax.toFixed(3)} Jy/beam</span>
            </div>
          </div>
        `;
      }
    } else {
      if (cleanStatsContainer) {
        cleanStatsContainer.innerHTML = `
          <div class="text-xs text-slate-400 bg-slate-900/60 p-4 rounded border border-slate-800 text-center">
            Presioná "Ejecutar Högbom CLEAN" para iterar la sustracción de componentes sobre la Dirty Image actual.
          </div>
        `;
      }
    }
  }

  // --- TAB 4: CLOSURE PHASE & CALIBRATION ---
  function renderClosureTab() {
    const slider1 = document.getElementById('slider-phase-1');
    const slider2 = document.getElementById('slider-phase-2');
    const slider3 = document.getElementById('slider-phase-3');

    const label1 = document.getElementById('label-phase-1-val');
    const label2 = document.getElementById('label-phase-2-val');
    const label3 = document.getElementById('label-phase-3-val');

    const closureResults = document.getElementById('closure-phase-results');

    if (!slider1 || !slider2 || !slider3 || !closureResults) return;

    function updateClosure() {
      const theta1 = parseFloat(slider1.value);
      const theta2 = parseFloat(slider2.value);
      const theta3 = parseFloat(slider3.value);

      appState.antPhases = [theta1, theta2, theta3];

      if (label1) label1.textContent = `${theta1 > 0 ? '+' : ''}${theta1.toFixed(0)}°`;
      if (label2) label2.textContent = `${theta2 > 0 ? '+' : ''}${theta2.toFixed(0)}°`;
      if (label3) label3.textContent = `${theta3 > 0 ? '+' : ''}${theta3.toFixed(0)}°`;

      // True baseline phases for off-center source
      const trueBaselines = [24.5, -62.0, 37.5];
      const res = InterferometerEngine.calculateClosurePhase([theta1, theta2, theta3], trueBaselines);

      closureResults.innerHTML = `
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-mono">
          <div class="bg-slate-900 p-4 rounded-lg border border-slate-800 space-y-2">
            <h4 class="text-slate-300 font-bold font-sans flex items-center gap-2">
              <i class="fa-solid fa-triangle-exclamation text-amber-400"></i> Fases de Línea de Base Corrompidas:
            </h4>
            <div class="space-y-1.5 text-[11px]">
              <div class="flex justify-between p-1.5 bg-slate-950 rounded border border-slate-800">
                <span class="text-slate-400">φ₁₂ (Antena 1 - Antena 2):</span>
                <span class="text-amber-400 font-bold">${res.obs12.toFixed(1)}° <span class="text-slate-500 font-normal">(verdadera: ${res.true12.toFixed(1)}°)</span></span>
              </div>
              <div class="flex justify-between p-1.5 bg-slate-950 rounded border border-slate-800">
                <span class="text-slate-400">φ₂₃ (Antena 2 - Antena 3):</span>
                <span class="text-amber-400 font-bold">${res.obs23.toFixed(1)}° <span class="text-slate-500 font-normal">(verdadera: ${res.true23.toFixed(1)}°)</span></span>
              </div>
              <div class="flex justify-between p-1.5 bg-slate-950 rounded border border-slate-800">
                <span class="text-slate-400">φ₃₁ (Antena 3 - Antena 1):</span>
                <span class="text-amber-400 font-bold">${res.obs31.toFixed(1)}° <span class="text-slate-500 font-normal">(verdadera: ${res.true31.toFixed(1)}°)</span></span>
              </div>
            </div>
            <p class="text-[10px] text-slate-500 font-sans mt-2">
              Notá cómo variar cualquiera de los controles altera severamente las fases individuales debido a retardos de cable o turbulencia atmosférica.
            </p>
          </div>

          <div class="bg-slate-900 p-4 rounded-lg border border-slate-800 space-y-3 flex flex-col justify-between">
            <div>
              <h4 class="text-slate-300 font-bold font-sans flex items-center gap-2">
                <i class="fa-solid fa-shield-halved text-emerald-400"></i> Invarianza de Fase de Clausura:
              </h4>
              <div class="p-3 bg-slate-950 rounded border border-slate-800 text-center my-3">
                <span class="text-[11px] text-slate-400 block mb-1">Φ₁₂₃ = φ₁₂ + φ₂₃ + φ₃₁</span>
                <span class="text-2xl font-bold text-emerald-400 font-mono">${res.closureObs.toFixed(2)}°</span>
                <span class="text-[10px] text-slate-500 block mt-1">(Fase de clausura astronómica intrínseca: ${res.closureTrue.toFixed(2)}°)</span>
              </div>
            </div>

            <div class="p-2.5 rounded bg-emerald-950/40 border border-emerald-800/60 text-emerald-300 text-[11px] font-sans">
              <i class="fa-solid fa-circle-check mr-1.5 text-emerald-400"></i>
              <strong>Cancelación Rigurosa:</strong> $(\theta_1 - \theta_2) + (\theta_2 - \theta_3) + (\theta_3 - \theta_1) \equiv 0$. La señal es inmune a la turbulencia troposférica e ionosférica.
            </div>
          </div>
        </div>
      `;
    }

    [slider1, slider2, slider3].forEach(s => {
      if (!s.dataset.bound) {
        s.dataset.bound = 'true';
        s.addEventListener('input', updateClosure);
      }
    });

    updateClosure();
  }

  // --- INITIALIZE CLI EMULATOR ---
  const cliOutput = document.getElementById('cli-terminal-output');
  const cliInput = document.getElementById('cli-terminal-input');
  if (cliOutput && cliInput) {
    CliEmulator.init(cliOutput, cliInput, appState, (runClean, iters, gain) => {
      if (iters) appState.cleanIters = iters;
      if (gain) appState.cleanGain = gain;
      recalculateAll(runClean);
    });
  }

  // Initial Calculation Run
  recalculateAll(true);
});
