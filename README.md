# open-radio-interferometer

[![GitHub Pages Deployment](https://img.shields.io/badge/GitHub%20Pages-Live%20Demo-2ea44f?style=for-the-badge&logo=github)](https://lorenhey.github.io/open-radio-interferometer/)
[![Python Version](https://img.shields.io/badge/python-3.9%2B-blue?style=for-the-badge&logo=python)](pyproject.toml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](LICENSE)
[![Radio Astronomy: Aperture Synthesis](https://img.shields.io/badge/Radio%20Astronomy-Aperture%20Synthesis-0891b2?style=for-the-badge)](https://lorenhey.github.io/open-radio-interferometer/)

> **Un laboratorio abierto, transparente y computable de radiointerferometría: desde voltajes sincronizados y visibilidades complejas hasta síntesis de apertura, calibración de fase de clausura e imágenes con deconvolución CLEAN.**

`open-radio-interferometer` permite seguir el camino completo de la síntesis de apertura radioastronómica conservando explícitas y visualizables todas las transformaciones físicas y matemáticas intermedias.

---

### 🌐 [Explorá el Laboratorio Web Interactivo (GitHub Pages)](https://lorenhey.github.io/open-radio-interferometer/)

Accedé a la aplicación cliente autónoma sin backend requerida:
- **Síntesis de Apertura y Plano $(u, v)$**: Simulación de cobertura por rotación terrestre en kilolongitudes de onda ($k\lambda$) con declinación variable, rango de ángulo horario y simetría hermitiana $V(-u,-v) = V^*(u,v)$.
- **Imágenes DFT de Fourier Directa**: Cálculo interactivo de la función de dispersión del haz sucio (Dirty Beam / PSF) y la Dirty Image convolucionada para fuentes puntuales, binarias y radiogalaxias con lóbulos dobles tipo Cygnus A.
- **Deconvolución Högbom CLEAN**: Algoritmo interactivo de sustracción iterativa de componentes puntuales con ganancia de bucle ajustable ($\gamma$), mapa residual y reconstrucción final con haz gaussiano limpio.
- **Fase de Clausura (Closure Phase)**: Demostración analítica en triángulo de 3 estaciones de cómo la combinación cíclica $\Phi_{123} = \phi_{12} + \phi_{23} + \phi_{31}$ cancela al 100% los errores de fase de antena y la turbulencia troposférica/ionosférica.
- **Terminal Web CLI (`ori`)**: Emulador interactivo con soporte de comandos `help`, `ori demo`, `ori array`, `ori uvw`, `ori image`, `ori clean` y `ori closure`.
- **Tratado Teórico**: Teorema de Van Cittert-Zernike, correladores FX vs XF y formalismo RIME de Hamaker-Bregman-Sault (cadenas de matrices de Jones).

---

## Arreglos y Presets Geométricos

| Arreglo | Geometría / Configuración | Antenas | Líneas de Base | Frecuencia Típica |
|---|---|---|---|---|
| **VLA (C-Config)** | Disposición en Y (tres brazos a 120°) | 19 estaciones | 171 pares | $1.42\,\mathrm{GHz}$ (Banda L / 21 cm) |
| **ALMA Compact** | Espiral radial en Chajnantor (5000 m) | 13 antenas | 78 pares | $100\,\mathrm{GHz}$ (Banda 3 / 3 mm) |
| **SKA-Low Core** | Tres brazos espirales logarítmicos | 16 estaciones | 120 pares | $150\,\mathrm{MHz}$ (Baja frecuencia) |
| **Arreglo Lineal E-O** | Colineal Este-Oeste (Westerbork / Ryle) | 8 antenas | 28 pares | $1.42\,\mathrm{GHz}$ |
| **Triángulo Mínimo** | Triángulo equilátero didáctico (100 m) | 3 antenas | 3 pares | Demostración de Clausura |

---

## Instalación y CLI en Python

Instalación local mediante `uv` o `pip`:

```bash
uv pip install -e .
```

### Comandos de la CLI (`ori`)

```bash
# Ejecutar demostración guiada completa
ori demo

# Inspeccionar antenas y líneas de base de un arreglo
ori array vla_c

# Calcular métricas de cobertura espacial (u, v)
ori uvw --dec 15.0 --freq 1420.4e6

# Sintetizar Dirty Beam y Dirty Image vía DFT
ori image

# Ejecutar deconvolución Högbom CLEAN
ori clean --iters 50 --gain 0.1

# Comprobar invarianza de fase de clausura
ori closure 35.0 -50.0 75.0
```

---

## Convenciones Físicas y Matemáticas

El proyecto implementa estrictamente las convenciones estándar de Thompson, Moran & Swenson:
1. **Signo de la Transformada de Fourier**:
   $$V(u,v) = \iint I(l,m) \, e^{+2\pi i (ul + vm)} \, dl \, dm$$
   $$I_D(l,m) = \iint V(u,v) \, e^{-2\pi i (ul + vm)} \, du \, dv$$
2. **Definición de Línea de Base**: $\mathbf{b}_{pq} = \mathbf{r}_p - \mathbf{r}_q$ (apunta de la antena de referencia $q$ a la antena $p$).
3. **Simetría Hermitiana de Visibilidad**: $V_{qp} = V_{pq}^* \iff V(-u, -v) = V^*(u, v)$.
4. **Coordenadas $(u, v, w)$**: Medidas en unidades de longitudes de onda ($\lambda$), con $u$ hacia el Este local, $v$ hacia el Norte local y $w$ apuntando al centro de fase astronómico $\mathbf{s}_0$.

Para más detalles, consultá [docs/CONVENTIONS.md](docs/CONVENTIONS.md).

---

## Licencia

Distribuido bajo la licencia MIT. Diseñado para radioastrónomos, ingenieros de telecomunicaciones y procesamiento de señales.
