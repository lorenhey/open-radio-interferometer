/**
 * open-radio-interferometer - CliEmulator
 * In-browser interactive terminal emulating the 'ori' radio interferometry tool.
 */

const CliEmulator = (() => {
  let outputElement = null;
  let inputElement = null;
  let appStateRef = null;
  let triggerRecalc = null;

  const COMMAND_HISTORY = [];
  let historyIndex = -1;

  function init(outputEl, inputEl, appState, recalcCallback) {
    outputElement = outputEl;
    inputElement = inputEl;
    appStateRef = appState;
    triggerRecalc = recalcCallback;

    printBanner();

    inputElement.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const cmd = inputElement.value.trim();
        if (cmd) {
          COMMAND_HISTORY.push(cmd);
          historyIndex = COMMAND_HISTORY.length;
          printLine(`$ ${cmd}`, 'text-emerald-400 font-bold');
          executeCommand(cmd);
          inputElement.value = '';
          scrollBottom();
        }
      } else if (e.key === 'ArrowUp') {
        if (historyIndex > 0) {
          historyIndex--;
          inputElement.value = COMMAND_HISTORY[historyIndex];
        }
      } else if (e.key === 'ArrowDown') {
        if (historyIndex < COMMAND_HISTORY.length - 1) {
          historyIndex++;
          inputElement.value = COMMAND_HISTORY[historyIndex];
        } else {
          historyIndex = COMMAND_HISTORY.length;
          inputElement.value = '';
        }
      }
    });
  }

  function printBanner() {
    printLine('open-radio-interferometer (ori) v2.0.0 — Radio Astronomy Laboratory', 'text-cyan-400 font-bold');
    printLine('Aperture synthesis, UVW transforms, DFT imaging & Högbom CLEAN deconvolution.\nEscribí "help" para ver comandos o "ori demo" para iniciar.\n', 'text-gray-400');
  }

  function printLine(text, className = 'text-gray-200') {
    if (!outputElement) return;
    const div = document.createElement('div');
    div.className = className;
    div.textContent = text;
    outputElement.appendChild(div);
  }

  function scrollBottom() {
    if (outputElement) {
      outputElement.scrollTop = outputElement.scrollHeight;
    }
  }

  function executeCommand(rawInput) {
    const parts = rawInput.split(' ').filter(Boolean);
    let cmd = parts[0];
    let args = parts.slice(1);

    if (cmd === 'ori' && parts.length > 1) {
      cmd = parts[1];
      args = parts.slice(2);
    }

    switch (cmd) {
      case 'help':
        printLine('Comandos soportados:', 'text-yellow-400 font-semibold');
        printLine('  ori demo                                  Ejecuta una simulación completa paso a paso.');
        printLine('  ori array [preset_id]                     Muestra configuración geométrica del arreglo.');
        printLine('  ori uvw [--dec <deg>] [--freq <hz>]       Calcula métricas de cobertura (u,v).');
        printLine('  ori image                                 Sintetiza Dirty Beam y Dirty Image vía DFT.');
        printLine('  ori clean [--iters <n>] [--gain <g>]      Ejecuta deconvolución CLEAN de Högbom.');
        printLine('  ori closure <theta1> <theta2> <theta3>    Calcula y comprueba la fase de clausura.');
        printLine('  list                                      Lista arreglos y modelos celestes disponibles.');
        printLine('  clear                                     Limpia la pantalla de la terminal.');
        break;

      case 'clear':
        if (outputElement) outputElement.innerHTML = '';
        break;

      case 'list':
        printLine('--- ARREGLOS DE ANTENAS (ARRAYS) ---', 'text-sky-400 font-bold');
        ArrayPresets.ALL_PRESETS.forEach(p => {
          printLine(`  [${p.id}] ${p.name} (${p.antennas.length} antenas)`);
        });
        printLine('\n--- MODELOS CELESTES DE BRILLO I(l,m) ---', 'text-purple-400 font-bold');
        SkyModels.ALL_MODELS.forEach(m => {
          printLine(`  [${m.id}] ${m.name} (${m.components.length} componentes)`);
        });
        break;

      case 'array':
        const arrPreset = args[0] ? ArrayPresets.ALL_PRESETS.find(p => p.id === args[0]) : appStateRef.currentArray;
        if (!arrPreset) {
          printLine(`Arreglo "${args[0]}" no encontrado. Usá "list" para ver opciones.`, 'text-red-400');
          return;
        }
        printLine(`Arreglo: ${arrPreset.name} (Lat: ${arrPreset.latitudeDeg.toFixed(2)}°)`, 'text-cyan-400 font-bold');
        printLine(`Total Antenas: ${arrPreset.antennas.length} | Líneas de Base: ${arrPreset.antennas.length * (arrPreset.antennas.length - 1) / 2}`);
        arrPreset.antennas.forEach((a, i) => {
          printLine(`  ${a.name}: E=${a.x.toFixed(1)}m, N=${a.y.toFixed(1)}m, U=${(a.z||0).toFixed(1)}m`);
        });
        break;

      case 'uvw':
        printLine('Calculando síntesis de apertura (u,v)...', 'text-yellow-400');
        const uv = InterferometerEngine.computeUVCoverage(
          appStateRef.currentArray.antennas,
          appStateRef.currentArray.latitudeDeg,
          appStateRef.decDeg,
          appStateRef.startHa,
          appStateRef.endHa,
          appStateRef.haSteps,
          appStateRef.frequencyHz
        );
        printLine(`  Puntos UV totales:    ${uv.totalPoints} (con simetría hermitiana)`);
        printLine(`  Línea de base máx:    ${(uv.maxBaselineLambda / 1000.0).toFixed(2)} kλ`);
        printLine(`  Resolución teórica:   ${uv.theoreticalResArcsec.toFixed(2)}" arcsec`);
        printLine(`  Longitud de onda:     ${(uv.wavelengthM * 100.0).toFixed(2)} cm (ν = ${(appStateRef.frequencyHz / 1e6).toFixed(1)} MHz)`);
        break;

      case 'image':
        printLine('Ejecutando síntesis de Fourier directa (DFT)...', 'text-yellow-400');
        if (triggerRecalc) triggerRecalc();
        printLine('  Dirty Beam y Dirty Image calculados y actualizados en el visualizador gráfico.', 'text-emerald-400');
        break;

      case 'clean':
        const iters = args[0] ? parseInt(args[0]) : 40;
        const gain = args[1] ? parseFloat(args[1]) : 0.1;
        printLine(`Iniciando deconvolución Högbom CLEAN (max ${iters} iteraciones, gain ${gain})...`, 'text-yellow-400');
        if (triggerRecalc) triggerRecalc(true, iters, gain);
        printLine('  Deconvolución completada. Componentes puntuales sustraídos y mapa restaurado con Clean Beam.', 'text-emerald-400');
        break;

      case 'closure':
        const t1 = args[0] ? parseFloat(args[0]) : 45.0;
        const t2 = args[1] ? parseFloat(args[1]) : -30.0;
        const t3 = args[2] ? parseFloat(args[2]) : 60.0;
        const res = InterferometerEngine.calculateClosurePhase([t1, t2, t3], [12.5, -45.0, 32.5]);
        printLine(`Comprobación de Fase de Clausura en Triángulo de 3 Estaciones:`, 'text-cyan-400 font-bold');
        printLine(`  Errores de fase de antena inyectados: θ₁ = ${t1}°, θ₂ = ${t2}°, θ₃ = ${t3}°`);
        printLine(`  Fases observadas corrompidas:`);
        printLine(`    φ₁₂ = ${res.obs12.toFixed(1)}° (Verdadera: ${res.true12.toFixed(1)}°)`);
        printLine(`    φ₂₃ = ${res.obs23.toFixed(1)}° (Verdadera: ${res.true23.toFixed(1)}°)`);
        printLine(`    φ₃₁ = ${res.obs31.toFixed(1)}° (Verdadera: ${res.true31.toFixed(1)}°)`);
        printLine(`  Suma de Clausura: Φ₁₂₃ = φ₁₂ + φ₂₃ + φ₃₁`);
        printLine(`    Φ (Observada): ${res.closureObs.toFixed(2)}° | Φ (Verdadera): ${res.closureTrue.toFixed(2)}°`, 'text-yellow-400 font-bold');
        printLine(`  Invariancia física: ${res.isInvariant ? 'EXACTA (Error cancelado al 100%)' : 'NO INVARIANTE'}`, 'text-emerald-400 font-bold');
        break;

      case 'demo':
        runDemo();
        break;

      default:
        printLine(`Comando no reconocido: "${cmd}". Escribí "help" para ver la lista de comandos.`, 'text-red-400');
        break;
    }
  }

  function runDemo() {
    printLine('\n=== EJECUTANDO DEMO DE LABORATORIO INTERFEROMÉTRICO ===', 'text-cyan-400 font-bold');
    setTimeout(() => {
      printLine('> ori array vla_c', 'text-emerald-400 font-mono');
      executeCommand('array vla_c');
    }, 400);

    setTimeout(() => {
      printLine('\n> ori uvw', 'text-emerald-400 font-mono');
      executeCommand('uvw');
    }, 1200);

    setTimeout(() => {
      printLine('\n> ori closure 25.0 -40.0 15.0', 'text-emerald-400 font-mono');
      executeCommand('closure 25.0 -40.0 15.0');
    }, 2000);

    setTimeout(() => {
      printLine('\n> ori clean 50 0.1', 'text-emerald-400 font-mono');
      executeCommand('clean 50 0.1');
      printLine('=== DEMO INTERACTIVA FINALIZADA CON ÉXITO ===\n', 'text-cyan-400 font-bold');
      scrollBottom();
    }, 2800);
  }

  return {
    init,
    printLine
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = CliEmulator;
}
