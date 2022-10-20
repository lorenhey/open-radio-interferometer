/**
 * open-radio-interferometer - Renderer
 * High-performance SVG & Canvas visualization:
 * - Antenna Array ENU physical geometry map
 * - Synthesis (u, v) plane coverage plotter
 * - False-color 2D Heatmaps (Dirty Beam, Dirty Image, Clean Components, Restored Image)
 * - 1D Intensity / Sidelobe Slice Profile
 */

const Renderer = (() => {
  // Colormap palettes
  function getInfernoColor(t) {
    // t in [0..1]
    const clamped = Math.max(0.0, Math.min(1.0, t));
    // Approximated Inferno polynomial fit
    const r = Math.min(255, Math.floor(255 * Math.pow(clamped, 0.6) * 1.2));
    const g = Math.min(255, Math.floor(255 * Math.pow(clamped, 1.8) * 1.1));
    const b = Math.min(255, Math.floor(255 * (Math.sin(clamped * Math.PI) * 0.7 + (clamped > 0.8 ? (clamped - 0.8) * 5.0 : 0))));
    return [r, g, b];
  }

  function getViridisColor(t) {
    const c = Math.max(0.0, Math.min(1.0, t));
    const r = Math.floor(255 * (0.28 + 0.72 * Math.pow(c, 2.0)));
    const g = Math.floor(255 * Math.sin(c * Math.PI * 0.9));
    const b = Math.floor(255 * (0.55 * Math.cos(c * Math.PI * 0.7) + 0.45));
    return [Math.max(0, Math.min(255, r)), Math.max(0, Math.min(255, g)), Math.max(0, Math.min(255, b))];
  }

  function getRadioGlowColor(t) {
    const c = Math.max(0.0, Math.min(1.0, t));
    const r = Math.floor(255 * Math.pow(c, 2.5));
    const g = Math.floor(255 * (0.3 * c + 0.7 * Math.pow(c, 1.2)));
    const b = Math.floor(255 * Math.pow(c, 0.7));
    return [r, g, b];
  }

  /**
   * Render Antenna Array layout in local ENU coordinates.
   */
  function renderArrayMap(container, array) {
    if (!container || !array || !array.antennas) return;
    const width = 450;
    const height = 350;
    const padding = 40;

    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    array.antennas.forEach(a => {
      if (a.x < minX) minX = a.x;
      if (a.x > maxX) maxX = a.x;
      if (a.y < minY) minY = a.y;
      if (a.y > maxY) maxY = a.y;
    });

    const spanX = Math.max(10, maxX - minX);
    const spanY = Math.max(10, maxY - minY);
    const maxSpan = Math.max(spanX, spanY) * 1.25;
    const midX = (minX + maxX) / 2.0;
    const midY = (minY + maxY) / 2.0;

    function toSvgX(x) {
      return width / 2.0 + ((x - midX) / maxSpan) * (width - 2 * padding);
    }
    function toSvgY(y) {
      return height / 2.0 - ((y - midY) / maxSpan) * (height - 2 * padding);
    }

    // Baselines lines
    let baselinesSvg = '';
    for (let i = 0; i < array.antennas.length; i++) {
      for (let j = i + 1; j < array.antennas.length; j++) {
        const a1 = array.antennas[i];
        const a2 = array.antennas[j];
        baselinesSvg += `
          <line x1="${toSvgX(a1.x)}" y1="${toSvgY(a1.y)}" x2="${toSvgX(a2.x)}" y2="${toSvgY(a2.y)}" stroke="#1e293b" stroke-dasharray="2 3" stroke-width="1.0" />
        `;
      }
    }

    // Antenna circles
    let antsSvg = '';
    array.antennas.forEach(a => {
      const sx = toSvgX(a.x);
      const sy = toSvgY(a.y);
      antsSvg += `
        <circle cx="${sx}" cy="${sy}" r="5" fill="#38bdf8" stroke="#ffffff" stroke-width="1.5" />
        <text x="${sx + 7}" y="${sy + 4}" fill="#e2e8f0" font-size="10" font-family="monospace">${a.name}</text>
      `;
    });

    container.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" class="w-full h-auto bg-slate-950 rounded-lg border border-slate-800 shadow-inner">
        <!-- Axes -->
        <line x1="${width/2}" y1="${padding/2}" x2="${width/2}" y2="${height - padding/2}" stroke="#334155" stroke-width="0.8" stroke-dasharray="2 2" />
        <line x1="${padding/2}" y1="${height/2}" x2="${width - padding/2}" y2="${height/2}" stroke="#334155" stroke-width="0.8" stroke-dasharray="2 2" />
        <text x="${width - 25}" y="${height/2 - 6}" fill="#64748b" font-size="10" font-family="sans-serif">Este (+X)</text>
        <text x="${width/2 + 6}" y="${20}" fill="#64748b" font-size="10" font-family="sans-serif">Norte (+Y)</text>

        ${baselinesSvg}
        ${antsSvg}

        <!-- Scale indicator -->
        <g transform="translate(${padding}, ${height - 25})">
          <line x1="0" y1="0" x2="60" y2="0" stroke="#94a3b8" stroke-width="2" />
          <line x1="0" y1="-4" x2="0" y2="4" stroke="#94a3b8" stroke-width="1.5" />
          <line x1="60" y1="-4" x2="60" y2="4" stroke="#94a3b8" stroke-width="1.5" />
          <text x="30" y="-6" fill="#94a3b8" font-size="9" text-anchor="middle" font-family="monospace">
            ${(maxSpan * (60 / (width - 2 * padding))).toFixed(0)} m
          </text>
        </g>
      </svg>
    `;
  }

  /**
   * Render (u, v) aperture synthesis plane in kilolambda (klambda).
   */
  function renderUVCoverage(container, uvData) {
    if (!container || !uvData || !uvData.uvPoints) return;
    const width = 450;
    const height = 450;
    const padding = 45;
    const maxUV = (uvData.maxBaselineLambda * 1.15) / 1000.0; // in klambda
    const plotMax = Math.max(0.5, maxUV);

    function toSvgX(uKlambda) {
      return width / 2.0 + (uKlambda / plotMax) * (width / 2.0 - padding);
    }
    function toSvgY(vKlambda) {
      return height / 2.0 - (vKlambda / plotMax) * (height / 2.0 - padding);
    }

    // Concentric grid circles
    const radiiFractions = [0.25, 0.5, 0.75, 1.0];
    let circlesSvg = '';
    radiiFractions.forEach(f => {
      const rPx = f * (width / 2.0 - padding);
      const valKlambda = (f * plotMax).toFixed(1);
      circlesSvg += `
        <circle cx="${width/2}" cy="${height/2}" r="${rPx}" fill="none" stroke="#1e293b" stroke-dasharray="2 3" stroke-width="1" />
        <text x="${width/2 + 4}" y="${height/2 - rPx + 11}" fill="#475569" font-size="9" font-family="monospace">${valKlambda} kλ</text>
      `;
    });

    // UV points
    let pointsSvg = '';
    uvData.uvPoints.forEach(pt => {
      const sx = toSvgX(pt.u / 1000.0);
      const sy = toSvgY(pt.v / 1000.0);
      const color = pt.isConjugate ? '#a855f7' : '#06b6d4';
      pointsSvg += `<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="1.6" fill="${color}" opacity="0.8" />`;
    });

    container.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" class="w-full h-auto bg-slate-950 rounded-lg border border-slate-800 shadow-inner">
        <!-- Axes -->
        <line x1="${width/2}" y1="${padding/2}" x2="${width/2}" y2="${height - padding/2}" stroke="#334155" stroke-width="1" />
        <line x1="${padding/2}" y1="${height/2}" x2="${width - padding/2}" y2="${height/2}" stroke="#334155" stroke-width="1" />
        <text x="${width - 15}" y="${height/2 - 6}" fill="#94a3b8" font-size="10" font-family="sans-serif" text-anchor="end">+u (kλ)</text>
        <text x="${width/2 + 6}" y="${22}" fill="#94a3b8" font-size="10" font-family="sans-serif">+v (kλ)</text>

        ${circlesSvg}
        ${pointsSvg}

        <!-- Center Cross -->
        <circle cx="${width/2}" cy="${height/2}" r="3" fill="#f59e0b" />

        <!-- Legend -->
        <g transform="translate(15, ${height - 18})">
          <circle cx="5" cy="0" r="3" fill="#06b6d4" />
          <text x="12" y="3" fill="#94a3b8" font-size="9" font-family="sans-serif">Visibilidad V(u,v)</text>
          <circle cx="115" cy="0" r="3" fill="#a855f7" />
          <text x="122" y="3" fill="#94a3b8" font-size="9" font-family="sans-serif">Conjugada V*( -u,-v)</text>
        </g>
      </svg>
    `;
  }

  /**
   * Render 2D matrix on an HTML5 Canvas as false-color radio heatmap.
   */
  function renderHeatmap(canvas, grid, gridSize, paletteName = 'inferno') {
    if (!canvas || !grid) return;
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

    const colorFn = paletteName === 'viridis' ? getViridisColor :
                    paletteName === 'radio_glow' ? getRadioGlowColor : getInfernoColor;

    for (let i = 0; i < grid.length; i++) {
      const norm = (grid[i] - minVal) / range;
      const [r, g, b] = colorFn(norm);
      const pIdx = i * 4;
      data[pIdx] = r;
      data[pIdx + 1] = g;
      data[pIdx + 2] = b;
      data[pIdx + 3] = 255; // Alpha
    }

    ctx.putImageData(imgData, 0, 0);
  }

  /**
   * Render 1D central horizontal profile slice (m=0 along l).
   */
  function render1DProfile(container, grid, gridSize, cellArcsec, title = 'Perfil Central (m=0)') {
    if (!container || !grid) return;
    const width = 450;
    const height = 180;
    const padding = { top: 25, right: 30, bottom: 35, left: 45 };
    const plotW = width - padding.left - padding.right;
    const plotH = height - padding.top - padding.bottom;

    const midY = Math.floor(gridSize / 2);
    const halfGrid = (gridSize - 1) / 2.0;
    const profile = [];

    let minVal = Infinity;
    let maxVal = -Infinity;

    for (let x = 0; x < gridSize; x++) {
      const lArcsec = (x - halfGrid) * cellArcsec;
      const val = grid[midY * gridSize + x];
      profile.push({ lArcsec, val });
      if (val < minVal) minVal = val;
      if (val > maxVal) maxVal = val;
    }

    const range = maxVal - minVal > 1e-9 ? maxVal - minVal : 1.0;

    function getX(i) {
      return padding.left + (i / (gridSize - 1)) * plotW;
    }
    function getY(v) {
      return padding.top + plotH * (1.0 - (v - minVal) / range);
    }

    let pathD = '';
    profile.forEach((p, i) => {
      const px = getX(i);
      const py = getY(p.val);
      if (i === 0) pathD += `M ${px.toFixed(1)} ${py.toFixed(1)}`;
      else pathD += ` L ${px.toFixed(1)} ${py.toFixed(1)}`;
    });

    const zeroY = getY(0);

    container.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" class="w-full h-auto bg-slate-950 rounded-lg border border-slate-800 shadow-inner">
        <!-- Title -->
        <text x="${padding.left}" y="16" fill="#e2e8f0" font-size="10" font-weight="bold" font-family="sans-serif">${title}</text>
        <text x="${width - padding.right}" y="16" fill="#94a3b8" font-size="9" text-anchor="end" font-family="monospace">Pico: ${maxVal.toFixed(3)}</text>

        <!-- Zero line -->
        ${zeroY >= padding.top && zeroY <= height - padding.bottom ? `
          <line x1="${padding.left}" y1="${zeroY}" x2="${width - padding.right}" y2="${zeroY}" stroke="#475569" stroke-dasharray="2 2" stroke-width="0.8" />
        ` : ''}

        <!-- Center l=0 axis -->
        <line x1="${getX(midY)}" y1="${padding.top}" x2="${getX(midY)}" y2="${height - padding.bottom}" stroke="#334155" stroke-dasharray="2 2" stroke-width="0.8" />

        <!-- Profile Path -->
        <path d="${pathD}" fill="none" stroke="#38bdf8" stroke-width="2" />

        <!-- X ticks -->
        <text x="${padding.left}" y="${height - 10}" fill="#64748b" font-size="9" font-family="monospace">-${(halfGrid * cellArcsec).toFixed(0)}"</text>
        <text x="${getX(midY)}" y="${height - 10}" fill="#64748b" font-size="9" text-anchor="middle" font-family="monospace">l = 0"</text>
        <text x="${width - padding.right}" y="${height - 10}" fill="#64748b" font-size="9" text-anchor="end" font-family="monospace">+${(halfGrid * cellArcsec).toFixed(0)}"</text>
      </svg>
    `;
  }

  return {
    renderArrayMap,
    renderUVCoverage,
    renderHeatmap,
    render1DProfile
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = Renderer;
}
