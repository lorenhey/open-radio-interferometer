# open-radio-interferometer

[![GitHub Pages](https://img.shields.io/badge/GitHub%20Pages-Cuaderno%20Web-1b4965)](https://lorenhey.github.io/open-radio-interferometer/)
[![Python 3.9+](https://img.shields.io/badge/Python-3.9%2B-4d483f)](pyproject.toml)
[![License: CC0-1.0](https://img.shields.io/badge/License-CC0%201.0-1d1b18)](LICENSE)

Laboratorio abierto, reproducible y técnicamente transparente de radiointerferometría pasiva y síntesis de apertura: desde geometría de arreglos y voltajes complejos hasta visibilidades, coordenadas $(u, v, w)$, calibración de ganancias, fase de clausura, Dirty Beam / Dirty Image por DFT directa y deconvolución Högbom CLEAN.

## Cuaderno web interactivo (GitHub Pages)

Disponible en [lorenhey.github.io/open-radio-interferometer](https://lorenhey.github.io/open-radio-interferometer/), implementado en HTML, CSS y JavaScript puros sin dependencias externas ni backend:

1. **Geometría del arreglo y plano $(u, v)$:** mapa ENU a escala 1:1 con tabla desplegable de coordenadas de estaciones, seguimiento por rotación terrestre en kilolongitudes de onda ($k\lambda$) y simetría hermitiana $V(-u, -v) = V^*(u, v)$.
2. **Síntesis DFT directa y PSF:** evaluación analítica de visibilidades para 5 modelos celestes (fuente puntual centrada y desplazada, binaria asimétrica, radiogalaxia de doble lóbulo y remanente tipo cáscara), cálculo de Dirty Beam y Dirty Image en grilla impar $65 \times 65$ con escalas cuantitativas (Inferno, Viridis y grises invertido de observatorio), lectura por cursor y corte transversal 1D con medición de lóbulo secundario máximo.
3. **Deconvolución Högbom CLEAN:** ganancia de bucle $\gamma$, iteraciones máximas y umbral de parada configurables; inspección de mapa residual, imagen restaurada, métricas numéricas (pico, RMS residual, flujo acumulado, FWHM del haz limpio) y tabla de componentes CLEAN agrupados por celda.
4. **Fase de clausura (Closure Phase):** evaluación sobre un triángulo cerrado real de 3 estaciones del arreglo activo para el modelo de cielo seleccionado, inyectando errores instrumentales $\theta_1, \theta_2, \theta_3$ para verificar la cancelación exacta $\Phi_{123}^{\text{obs}} \equiv \Phi_{123}^{\text{true}}$.
5. **Fundamentos y referencia:** resumen de Van Cittert–Zernike, muestreo incompleto, correlación FX vs. XF, formalismo RIME y uso del paquete Python.

### Configuraciones geométricas incluidas

| Preset | Geometría ENU | Estaciones | Líneas de base | Frecuencia nominal |
|---|---|---:|---:|---:|
| `vla_c` | Tipo VLA en Y (tres brazos a 120°) | 19 | 171 | 1420.4 MHz |
| `alma_compact` | Espiral compacta (referencia Chajnantor) | 13 | 78 | 100.0 GHz |
| `linear_ew` | Lineal Este–Oeste (tipo WSRT / Ryle) | 8 | 28 | 1420.4 MHz |
| `ska_low` | Tres brazos espirales logarítmicos | 16 | 120 | 150.0 MHz |
| `triangle_3` | Triángulo equilátero de 100 m | 3 | 3 | 1420.4 MHz |

## Paquete Python y CLI

El paquete en `src/open_radio_interferometer/` incluye:

- `core`: modelos de `Antenna`, `Baseline`, `Array`, conversiones ENU/ECEF/ITRS exactas con `astropy` y cálculo de retardo geométrico.
- `ingest`: lectura de manifiestos y corrientes de voltajes crudos en banda base (`raw_voltage.py`).
- `processing`: canalizador FFT, correlador FX, solucionador iterativo de ganancias complejas (`solve_gains` / `apply_calibration`), imager DFT directo (`direct_dft_imager`, `direct_dft_psf`) y deconvolución (`hogbom_clean`, `restore_image`).
- `simulation` y `diagnostics`: simulador de visibilidades y cálculo de fase de clausura en conjuntos `xarray`.

### Instalación y ejecución

```bash
git clone https://github.com/lorenhey/open-radio-interferometer.git
cd open-radio-interferometer
uv pip install -e .

# Flujo demostrativo completo (simulación, corrupción de fase, fase de clausura,
# autocalibración, Dirty Image/PSF y Högbom CLEAN -> demo_output.png)
ori demo

# Suite de pruebas unitarias
pytest
```

## Convenciones físicas y matemáticas

Se adoptan explícitamente las convenciones de Thompson, Moran & Swenson (detalladas en [docs/CONVENTIONS.md](docs/CONVENTIONS.md)):

1. **Signo de Fourier:**
   $$V(u, v) = \iint I(l, m) \, e^{+2\pi i (ul + vm)} \, dl \, dm, \qquad I_D(l, m) = \iint V(u, v) \, e^{-2\pi i (ul + vm)} \, du \, dv$$
2. **Vector de línea de base:** $\mathbf{b}_{pq} = \mathbf{r}_p - \mathbf{r}_q$ (de la antena de referencia $q$ hacia $p$).
3. **Simetría hermitiana:** $V_{qp} = V_{pq}^* \iff V(-u, -v) = V^*(u, v)$.
4. **Sistema $(u, v, w)$:** en longitudes de onda $\lambda$, con $u$ hacia el Este local, $v$ hacia el Norte local y $w$ hacia el centro de fase $\mathbf{s}_0$.

## Licencia — Dominio Público (CC0 1.0 Universal)

Toda la obra original de este repositorio —código fuente Python, tests, documentación, modelos sintéticos y la aplicación web estática sin dependencias externas (`index.html`, `css/`, `js/`)— está dedicada al **dominio público** bajo **CC0 1.0 Universal (`CC0-1.0`)**.

- Texto legal oficial completo: [LICENSE](LICENSE)
- Resumen legible: [https://creativecommons.org/publicdomain/zero/1.0/](https://creativecommons.org/publicdomain/zero/1.0/)

Las dependencias externas de Python declaradas en [pyproject.toml](pyproject.toml) (`numpy`, `scipy`, `astropy`, `xarray`, `pydantic`, `matplotlib`, `click`, `rich`, así como los extras opcionales `python-casacore`, `pytest` y `pytest-cov`) se instalan por separado mediante `pip` o `uv` y conservan sus respectivas licencias originales.
