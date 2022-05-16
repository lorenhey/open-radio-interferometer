# open-radio-interferometer

`open-radio-interferometer` es un laboratorio abierto de radiointerferometría que permite seguir el camino completo desde voltajes sincronizados o visibilidades existentes hasta calibración e imagen, conservando visibles las operaciones físicas intermedias.

```bash
uv run ori demo
```

## Features

- Definición explícita del Array, Antenas y Líneas de base (Baselines).
- Soporte para coordenadas locales (ENU) y geocéntricas (ECEF).
- Motor de cálculo de retardo geométrico (Geometric Delay) preciso.
- Correlador FX básico.
- Conjuntos de visibilidad manejados con `xarray`.
- Transformaciones UVW exactas usando el marco ITRS.
- Generador de imágenes DFT directo y Högbom CLEAN.
- Modelado de cielo simple y simulación DFT directa.
- Diagnósticos y trazabilidad en cada paso.

## Conventions

Las convenciones matemáticas y físicas son críticas. Vea [docs/CONVENTIONS.md](docs/CONVENTIONS.md) para más detalles.

## Installation

```bash
git clone git@github.com:lorenhey/open-radio-interferometer.git
cd open-radio-interferometer
uv venv
uv pip install -e .
```
