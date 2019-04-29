/**
 * open-radio-interferometer - Renderer
 * Visualización científica SVG y Canvas (sin dependencias externas):
 * - Mapa ENU del arreglo con escala 1:1 y prevención de solapamiento de etiquetas
 * - Cobertura del plano (u, v) en kλ
 * - Mapas de calor 2D con LUTs perceptualmente uniformes (Inferno, Viridis, Grises invertido)
 * - Barra de color cuantitativa y perfil 1D central del Dirty Beam
 */

const Renderer = (() => {
  const INFERNO_STOPS = [
    [0, 0, 4],
    [27, 12, 65],
    [74, 12, 107],
    [120, 28, 109],
    [165, 44, 96],
    [207, 68, 70],
    [237, 105, 37],
    [251, 155, 6],
    [252, 255, 164]
  ];

  const VIRIDIS_STOPS = [
    [68, 1, 84],
    [72, 40, 120],
    [62, 73, 137],
    [49, 104, 142],
    [38, 130, 142],
    [31, 158, 137],
    [53, 183, 121],
    [110, 206, 88],
    [253, 231, 37]
  ];

  // Escala de grises neutra pura (blanco puro a negro puro)
  const GRAY_INV_STOPS = [
    [255, 255, 255],
    [224, 224, 224],
    [192, 192, 192],
    [160, 160, 160],
    [128, 128, 128],
    [96, 96, 96],
    [64, 64, 64],
    [32, 32, 32],
    [0, 0, 0]
  ];

  function sampleStops(stops, t) {
    const c = Math.max(0.0, Math.min(1.0, t));
    const maxIdx = stops.length - 1;
    const pos = c * maxIdx;
    const idx = Math.min(maxIdx - 1, Math.floor(pos));
    const frac = pos - idx;
    const a = stops[idx];
    const b = stops[idx + 1];
    return [
      Math.round(a[0] + (b[0] - a[0]) * frac),
      Math.round(a[1] + (b[1] - a[1]) * frac),
      Math.round(a[2] + (b[2] - a[2]) * frac)
    ];
  }

  function getPaletteColor(paletteName, t) {
    if (paletteName === 'viridis') return sampleStops(VIRIDIS_STOPS, t);
    if (paletteName === 'gray_inv') return sampleStops(GRAY_INV_STOPS, t);
    return sampleStops(INFERNO_STOPS, t);
  }

  function formatMeters(val) {
    if (Math.abs(val) >= 1000) return `${(val / 1000).toFixed(1)}k`;
    return `${Math.round(val)}`;
  }

  /**
   * Renderiza la geometría física del arreglo en coordenadas ENU (escala 1:1).
   */
  function renderArrayMap(container, array, lang = 'es') {
    const isEn = lang === 'en';
    if (!container || !array || !array.antennas) return;

    const width = 420;
    const height = 420;
    const margin = { top: 24, right: 24, bottom: 44, left: 52 };
    const plotSize = Math.min(
      width - margin.left - margin.right,
      height - margin.top - margin.bottom
    );

    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    array.antennas.forEach(a => {
      if (a.x < minX) minX = a.x;
      if (a.x > maxX) maxX = a.x;
      if (a.y < minY) minY = a.y;
      if (a.y > maxY) maxY = a.y;
    });

    const spanX = Math.max(20, maxX - minX);
    const spanY = Math.max(20, maxY - minY);
    const maxSpan = Math.max(spanX, spanY) * 1.24;
    const midX = (minX + maxX) / 2.0;
    const midY = (minY + maxY) / 2.0;

    const originX = margin.left + plotSize / 2.0;
    const originY = margin.top + plotSize / 2.0;

    function toSvgX(x) {
      return originX + ((x - midX) / maxSpan) * plotSize;
    }
    function toSvgY(y) {
      return originY - ((y - midY) / maxSpan) * plotSize;
    }

    const halfSpan = maxSpan / 2.0;
    const xTicks = [midX - halfSpan * 0.75, midX, midX + halfSpan * 0.75];
    const yTicks = [midY - halfSpan * 0.75, midY, midY + halfSpan * 0.75];

    let gridSvg = '';
    xTicks.forEach(xv => {
      const px = toSvgX(xv);
      gridSvg += `
        <line x1="${px.toFixed(1)}" y1="${margin.top}" x2="${px.toFixed(1)}" y2="${margin.top + plotSize}" stroke="var(--plot-grid)" stroke-width="0.9" />
        <line x1="${px.toFixed(1)}" y1="${margin.top + plotSize}" x2="${px.toFixed(1)}" y2="${margin.top + plotSize + 4}" stroke="var(--plot-axis)" stroke-width="1" />
        <text x="${px.toFixed(1)}" y="${margin.top + plotSize + 16}" fill="var(--ink-muted)" font-size="10" font-family="Consolas, 'DejaVu Sans Mono', monospace" text-anchor="middle">${formatMeters(xv)}</text>
      `;
    });

    yTicks.forEach(yv => {
      const py = toSvgY(yv);
      gridSvg += `
        <line x1="${margin.left}" y1="${py.toFixed(1)}" x2="${margin.left + plotSize}" y2="${py.toFixed(1)}" stroke="var(--plot-grid)" stroke-width="0.9" />
        <line x1="${margin.left - 4}" y1="${py.toFixed(1)}" x2="${margin.left}" y2="${py.toFixed(1)}" stroke="var(--plot-axis)" stroke-width="1" />
        <text x="${margin.left - 8}" y="${(py + 3.5).toFixed(1)}" fill="var(--ink-muted)" font-size="10" font-family="Consolas, 'DejaVu Sans Mono', monospace" text-anchor="end">${formatMeters(yv)}</text>
      `;
    });

    let baselinesSvg = '';
    const lineOpacity = array.antennas.length > 12 ? '0.35' : '0.65';
    for (let i = 0; i < array.antennas.length; i++) {
      for (let j = i + 1; j < array.antennas.length; j++) {
        const a1 = array.antennas[i];
        const a2 = array.antennas[j];
        baselinesSvg += `<line x1="${toSvgX(a1.x).toFixed(1)}" y1="${toSvgY(a1.y).toFixed(1)}" x2="${toSvgX(a2.x).toFixed(1)}" y2="${toSvgY(a2.y).toFixed(1)}" stroke="var(--plot-baseline)" stroke-width="0.8" opacity="${lineOpacity}" />`;
      }
    }

    const antsSortedForLabel = array.antennas
      .map(a => ({
        ...a,
        sx: toSvgX(a.x),
        sy: toSvgY(a.y),
        dist: Math.hypot(a.x - midX, a.y - midY)
      }))
      .sort((a, b) => b.dist - a.dist);

    const placedBoxes = [];
    const labelMap = new Map();

    antsSortedForLabel.forEach(a => {
      const dx = a.sx - originX;
      const dy = a.sy - originY;
      const norm = Math.hypot(dx, dy) || 1;
      const offX = (dx / norm) * 11;
      const offY = (dy / norm) * 11;
      const lx = Math.max(margin.left + 16, Math.min(margin.left + plotSize - 22, a.sx + (Math.abs(offX) < 3 ? 9 : offX)));
      const ly = Math.max(margin.top + 12, Math.min(margin.top + plotSize - 6, a.sy + (Math.abs(offY) < 3 ? -8 : offY) + 3));

      const box = { x1: lx - 14, y1: ly - 9, x2: lx + 18, y2: ly + 3 };
      const collides = placedBoxes.some(b => !(box.x2 < b.x1 || box.x1 > b.x2 || box.y2 < b.y1 || box.y1 > b.y2));
      if (!collides || array.antennas.length <= 8) {
        placedBoxes.push(box);
        labelMap.set(a.name, { lx, ly });
      }
    });

    let antsSvg = '';
    array.antennas.forEach(a => {
      const sx = toSvgX(a.x);
      const sy = toSvgY(a.y);
      const lbl = labelMap.get(a.name);
      antsSvg += `
        <g>
          <title>${a.name}: E=${a.x.toFixed(1)} m, N=${a.y.toFixed(1)} m, U=${(a.z || 0).toFixed(1)} m</title>
          <circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="4.2" fill="var(--accent)" stroke="var(--plot-bg)" stroke-width="1.3" />
          ${lbl ? `<text x="${lbl.lx.toFixed(1)}" y="${lbl.ly.toFixed(1)}" fill="var(--ink)" font-size="9.5" font-family="Consolas, 'DejaVu Sans Mono', monospace" text-anchor="middle">${a.name}</text>` : ''}
        </g>
      `;
    });

    const scalePx = 56;
    const scaleMeters = maxSpan * (scalePx / plotSize);

    container.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" class="plot-svg" role="img" aria-label="${isEn ? 'Antenna layout map in local ENU coordinates' : 'Mapa de posiciones de antenas en coordenadas locales ENU'}">
        <rect x="${margin.left}" y="${margin.top}" width="${plotSize}" height="${plotSize}" fill="var(--plot-bg)" stroke="var(--rule-strong)" stroke-width="1" />
        ${gridSvg}
        ${baselinesSvg}
        ${antsSvg}

        <!-- Barra de escala -->
        <g transform="translate(${margin.left + 12}, ${margin.top + plotSize - 14})">
          <rect x="-4" y="-14" width="${scalePx + 8}" height="20" fill="var(--plot-bg)" opacity="0.9" />
          <line x1="0" y1="0" x2="${scalePx}" y2="0" stroke="var(--ink)" stroke-width="1.5" />
          <line x1="0" y1="-3" x2="0" y2="3" stroke="var(--ink)" stroke-width="1.2" />
          <line x1="${scalePx}" y1="-3" x2="${scalePx}" y2="3" stroke="var(--ink)" stroke-width="1.2" />
          <text x="${scalePx / 2}" y="-4" fill="var(--ink)" font-size="9.5" text-anchor="middle" font-family="Consolas, 'DejaVu Sans Mono', monospace">${scaleMeters.toFixed(0)} m</text>
        </g>

        <!-- Títulos de ejes -->
        <text x="${margin.left + plotSize / 2}" y="${height - 8}" fill="var(--ink)" font-size="11" font-family="Georgia, serif" text-anchor="middle">${isEn ? 'East, E [m]' : 'Este, E [m]'}</text>
        <text x="14" y="${margin.top + plotSize / 2}" fill="var(--ink)" font-size="11" font-family="Georgia, serif" text-anchor="middle" transform="rotate(-90, 14, ${margin.top + plotSize / 2})">${isEn ? 'North, N [m]' : 'Norte, N [m]'}</text>
      </svg>
    `;
  }

  /**
   * Renderiza la cobertura del plano de frecuencias espaciales (u, v) en kλ.
   */
  function renderUVCoverage(container, uvData, lang = 'es') {
    const isEn = lang === 'en';
    if (!container || !uvData || !uvData.uvPoints) return;

    const width = 420;
    const height = 420;
    const margin = { top: 24, right: 24, bottom: 44, left: 52 };
    const plotSize = Math.min(
      width - margin.left - margin.right,
      height - margin.top - margin.bottom
    );

    const maxUV = (uvData.maxBaselineLambda * 1.12) / 1000.0;
    const plotMax = Math.max(0.5, maxUV);
    const cx = margin.left + plotSize / 2.0;
    const cy = margin.top + plotSize / 2.0;
    const halfPlot = plotSize / 2.0;

    function toSvgX(uKl) {
      return cx + (uKl / plotMax) * halfPlot;
    }
    function toSvgY(vKl) {
      return cy - (vKl / plotMax) * halfPlot;
    }

    const tickFracs = [-0.75, 0, 0.75];
    let axesTicksSvg = '';
    tickFracs.forEach(f => {
      const val = f * plotMax;
      const px = toSvgX(val);
      const py = toSvgY(val);
      const txt = f === 0 ? '0' : val.toFixed(1);
      axesTicksSvg += `
        <line x1="${px.toFixed(1)}" y1="${margin.top + plotSize}" x2="${px.toFixed(1)}" y2="${margin.top + plotSize + 4}" stroke="var(--plot-axis)" stroke-width="1" />
        <text x="${px.toFixed(1)}" y="${margin.top + plotSize + 16}" fill="var(--ink-muted)" font-size="10" font-family="Consolas, 'DejaVu Sans Mono', monospace" text-anchor="middle">${txt}</text>
        <line x1="${margin.left - 4}" y1="${py.toFixed(1)}" x2="${margin.left}" y2="${py.toFixed(1)}" stroke="var(--plot-axis)" stroke-width="1" />
        <text x="${margin.left - 8}" y="${(py + 3.5).toFixed(1)}" fill="var(--ink-muted)" font-size="10" font-family="Consolas, 'DejaVu Sans Mono', monospace" text-anchor="end">${txt}</text>
      `;
    });

    const radiiFractions = [0.25, 0.5, 0.75, 1.0];
    let circlesSvg = '';
    radiiFractions.forEach(f => {
      const rPx = f * halfPlot;
      const valKl = (f * plotMax).toFixed(1);
      circlesSvg += `
        <circle cx="${cx}" cy="${cy}" r="${rPx.toFixed(1)}" fill="none" stroke="var(--plot-grid)" stroke-dasharray="2 3" stroke-width="0.9" />
        <text x="${(cx + 4).toFixed(1)}" y="${(cy - rPx + 11).toFixed(1)}" fill="var(--ink-faint)" font-size="9" font-family="Consolas, 'DejaVu Sans Mono', monospace">${valKl} kλ</text>
      `;
    });

    let pointsSvg = '';
    const rDot = uvData.uvPoints.length > 3000 ? '1.3' : '1.7';
    for (let i = 0; i < uvData.uvPoints.length; i++) {
      const pt = uvData.uvPoints[i];
      const sx = toSvgX(pt.u / 1000.0);
      const sy = toSvgY(pt.v / 1000.0);
      const color = pt.isConjugate ? 'var(--secondary)' : 'var(--accent)';
      pointsSvg += `<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="${rDot}" fill="${color}" opacity="0.82" />`;
    }

    container.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" class="plot-svg" role="img" aria-label="${isEn ? '(u, v) plane coverage in kilolambda' : 'Cobertura del plano (u, v) en kilolongitudes de onda'}">
        <defs>
          <clipPath id="uv-plot-clip">
            <rect x="${margin.left}" y="${margin.top}" width="${plotSize}" height="${plotSize}" />
          </clipPath>
        </defs>
        <rect x="${margin.left}" y="${margin.top}" width="${plotSize}" height="${plotSize}" fill="var(--plot-bg)" stroke="var(--rule-strong)" stroke-width="1" />
        <line x1="${cx}" y1="${margin.top}" x2="${cx}" y2="${margin.top + plotSize}" stroke="var(--rule)" stroke-width="1" />
        <line x1="${margin.left}" y1="${cy}" x2="${margin.left + plotSize}" y2="${cy}" stroke="var(--rule)" stroke-width="1" />
        ${axesTicksSvg}
        <g clip-path="url(#uv-plot-clip)">
          ${circlesSvg}
          ${pointsSvg}
          <line x1="${cx - 5}" y1="${cy}" x2="${cx + 5}" y2="${cy}" stroke="var(--ink)" stroke-width="1.2" />
          <line x1="${cx}" y1="${cy - 5}" x2="${cx}" y2="${cy + 5}" stroke="var(--ink)" stroke-width="1.2" />
        </g>

        <text x="${margin.left + plotSize / 2}" y="${height - 8}" fill="var(--ink)" font-size="11" font-family="Georgia, serif" text-anchor="middle">u [kλ]</text>
        <text x="14" y="${margin.top + plotSize / 2}" fill="var(--ink)" font-size="11" font-family="Georgia, serif" text-anchor="middle" transform="rotate(-90, 14, ${margin.top + plotSize / 2})">v [kλ]</text>
      </svg>
      <div class="plot-legend">
        <span><i class="swatch swatch-primary"></i> V(u, v)</span>
        <span><i class="swatch swatch-secondary"></i> V*(−u, −v) ${isEn ? 'Hermitian conjugate' : 'conjugada hermitiana'}</span>
      </div>
    `;
  }

  /**
   * Renderiza una matriz 2D en un Canvas HTML5 con paleta científica y devuelve { minVal, maxVal }.
   */
  function renderHeatmap(canvas, grid, gridSize, paletteName = 'inferno') {
    if (!canvas || !grid) return { minVal: 0, maxVal: 0 };
    const ctx = canvas.getContext('2d');
    canvas.width = gridSize;
    canvas.height = gridSize;

    let minVal = Infinity;
    let maxVal = -Infinity;
    for (let i = 0; i < grid.length; i++) {
      if (grid[i] < minVal) minVal = grid[i];
      if (grid[i] > maxVal) maxVal = grid[i];
    }
    const range = maxVal - minVal > 1e-9 ? maxVal - minVal : 1.0;

    const imgData = ctx.createImageData(gridSize, gridSize);
    const data = imgData.data;

    for (let i = 0; i < grid.length; i++) {
      const norm = (grid[i] - minVal) / range;
      const [r, g, b] = getPaletteColor(paletteName, norm);
      const pIdx = i * 4;
      data[pIdx] = r;
      data[pIdx + 1] = g;
      data[pIdx + 2] = b;
      data[pIdx + 3] = 255;
    }

    ctx.putImageData(imgData, 0, 0);
    return { minVal, maxVal };
  }

  /**
   * Dibuja una barra de color horizontal cuantitativa para la paleta activa.
   */
  function renderColorbar(canvas, paletteName = 'inferno') {
    if (!canvas) return;
    const width = 256;
    const height = 10;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    const imgData = ctx.createImageData(width, height);
    const data = imgData.data;

    for (let x = 0; x < width; x++) {
      const [r, g, b] = getPaletteColor(paletteName, x / (width - 1));
      for (let y = 0; y < height; y++) {
        const idx = (y * width + x) * 4;
        data[idx] = r;
        data[idx + 1] = g;
        data[idx + 2] = b;
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }

  /**
   * Renderiza el corte 1D central (m = 0 a lo largo de l) del Dirty Beam.
   */
  function render1DProfile(container, grid, gridSize, cellArcsec, peakSidelobe = 0, lang = 'es') {
    const isEn = lang === 'en';
    if (!container || !grid) return;

    const width = 680;
    const height = 215;
    const pad = { top: 22, right: 24, bottom: 40, left: 54 };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;

    const midY = Math.floor(gridSize / 2);
    const halfGrid = (gridSize - 1) / 2.0;
    const profile = [];

    let minVal = 0;
    let maxVal = 1.0;

    for (let x = 0; x < gridSize; x++) {
      const lArcsec = (x - halfGrid) * cellArcsec;
      const val = grid[midY * gridSize + x];
      profile.push({ lArcsec, val });
      if (val < minVal) minVal = val;
      if (val > maxVal) maxVal = val;
    }

    const yMin = Math.min(-0.2, Math.floor(minVal * 10) / 10);
    const yMax = Math.max(1.05, Math.ceil(maxVal * 10) / 10);
    const yRange = yMax - yMin;

    function getX(i) {
      return pad.left + (i / (gridSize - 1)) * plotW;
    }
    function getY(v) {
      return pad.top + plotH * (1.0 - (v - yMin) / yRange);
    }

    let pathD = '';
    profile.forEach((p, i) => {
      const px = getX(i).toFixed(1);
      const py = getY(p.val).toFixed(1);
      pathD += (i === 0 ? `M ${px} ${py}` : ` L ${px} ${py}`);
    });

    const yTicks = [1.0, 0.5, 0.0, yMin].filter((v, idx, arr) => arr.indexOf(v) === idx);
    let yTicksSvg = '';
    yTicks.forEach(v => {
      const py = getY(v);
      const isZero = Math.abs(v) < 1e-6;
      yTicksSvg += `
        <line x1="${pad.left}" y1="${py.toFixed(1)}" x2="${pad.left + plotW}" y2="${py.toFixed(1)}" stroke="${isZero ? 'var(--rule-strong)' : 'var(--plot-grid)'}" stroke-width="${isZero ? '1' : '0.8'}" ${isZero ? 'stroke-dasharray="3 3"' : ''} />
        <text x="${pad.left - 8}" y="${(py + 3.5).toFixed(1)}" fill="var(--ink-muted)" font-size="10" font-family="Consolas, 'DejaVu Sans Mono', monospace" text-anchor="end">${v.toFixed(1)}</text>
      `;
    });

    const maxL = halfGrid * cellArcsec;
    const xTickFracs = [0, 0.25, 0.5, 0.75, 1];
    let xTicksSvg = '';
    xTickFracs.forEach(f => {
      const idx = f * (gridSize - 1);
      const px = getX(idx);
      const lVal = (f - 0.5) * 2.0 * maxL;
      const lbl = Math.abs(lVal) < 0.05 ? '0"' : `${lVal > 0 ? '+' : '−'}${Math.abs(lVal).toFixed(0)}"`;
      xTicksSvg += `
        <line x1="${px.toFixed(1)}" y1="${pad.top + plotH}" x2="${px.toFixed(1)}" y2="${pad.top + plotH + 4}" stroke="var(--plot-axis)" stroke-width="1" />
        <text x="${px.toFixed(1)}" y="${pad.top + plotH + 17}" fill="var(--ink-muted)" font-size="10" font-family="Consolas, 'DejaVu Sans Mono', monospace" text-anchor="middle">${lbl}</text>
      `;
    });

    const sidelobeY = getY(peakSidelobe);
    const sidelobeLabelY = Math.max(pad.top + 12, sidelobeY - 4);
    const sidelobeDb = peakSidelobe > 1e-4 ? (10 * Math.log10(peakSidelobe)).toFixed(1) : '−∞';
    const sidelobeSvg = peakSidelobe > 0.01 ? `
      <line x1="${pad.left}" y1="${sidelobeY.toFixed(1)}" x2="${pad.left + plotW}" y2="${sidelobeY.toFixed(1)}" stroke="var(--secondary)" stroke-dasharray="4 3" stroke-width="1" />
      <text x="${pad.left + plotW - 4}" y="${sidelobeLabelY.toFixed(1)}" fill="var(--secondary)" font-size="9.5" font-family="Consolas, 'DejaVu Sans Mono', monospace" text-anchor="end">${isEn ? 'Peak sidelobe:' : 'Lóbulo sec. máx:'} ${(peakSidelobe * 100).toFixed(1)}% (${sidelobeDb} dB)</text>
    ` : '';

    container.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" class="plot-svg" role="img" aria-label="${isEn ? 'Dirty Beam 1D cross-section at m equals 0' : 'Corte transversal del Dirty Beam en m igual a 0'}">
        <rect x="${pad.left}" y="${pad.top}" width="${plotW}" height="${plotH}" fill="var(--plot-bg)" stroke="var(--rule-strong)" stroke-width="1" />
        ${yTicksSvg}
        <line x1="${getX(midY).toFixed(1)}" y1="${pad.top}" x2="${getX(midY).toFixed(1)}" y2="${pad.top + plotH}" stroke="var(--rule)" stroke-dasharray="2 3" stroke-width="0.9" />
        ${sidelobeSvg}
        <path d="${pathD}" fill="none" stroke="var(--accent)" stroke-width="1.8" />
        ${xTicksSvg}
        <text x="${pad.left + plotW / 2}" y="${height - 6}" fill="var(--ink)" font-size="11" font-family="Georgia, serif" text-anchor="middle">${isEn ? 'Angular offset l ["] (cut at m = 0")' : 'Desplazamiento angular l ["] (corte en m = 0")'}</text>
        <text x="15" y="${pad.top + plotH / 2}" fill="var(--ink)" font-size="11" font-family="Georgia, serif" text-anchor="middle" transform="rotate(-90, 15, ${pad.top + plotH / 2})">B(l, 0) norm.</text>
      </svg>
    `;
  }

  return {
    getPaletteColor,
    renderArrayMap,
    renderUVCoverage,
    renderHeatmap,
    renderColorbar,
    render1DProfile
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = Renderer;
}
