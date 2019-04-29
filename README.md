# open-radio-interferometer

[Español](#español) · [English](#english)

---

## Español

Herramientas en Python para simulación y procesamiento básico de radiointerferometría astronómica: geometría de arreglos, coordenadas (u, v, w), correlación FX, calibración de ganancias, fase de clausura, imágenes DFT directas y deconvolución Högbom CLEAN.

### Estructura

`src/open_radio_interferometer/`:

- `core`: `Antenna`, `Baseline`, `Array`, conversiones ENU/ECEF/ITRS con `astropy` y retardo geométrico.
- `ingest`: lectura de corrientes de voltajes crudos en banda base (`raw_voltage.py`).
- `processing`: canalizador FFT, correlador FX, calibración de ganancias (`solve_gains`, `apply_calibration`), imager DFT directo (`direct_dft_imager`, `direct_dft_psf`) y deconvolución (`hogbom_clean`, `restore_image`).
- `simulation`: simulación directa de visibilidades a partir de modelos de cielo.
- `diagnostics`: cálculo de fase de clausura sobre conjuntos `xarray`.
- `cli`: punto de entrada `ori`.

### Instalación

Requiere Python >= 3.9.

```bash
git clone https://github.com/lorenhey/open-radio-interferometer.git
cd open-radio-interferometer
pip install -e .
```

### Uso

```bash
ori demo
```

Simula un arreglo de 4 antenas con dos fuentes puntuales, inyecta errores de fase por antena, verifica fase de clausura, calibra las ganancias, genera Dirty Image y PSF por DFT directa, aplica Högbom CLEAN y guarda la salida en `demo_output.png`.

### Tests

```bash
pytest
```

### Convenciones

Las convenciones de signo de Fourier, líneas de base, retardo geométrico y coordenadas (u, v, w) están documentadas en [docs/CONVENTIONS.md](docs/CONVENTIONS.md).

### Licencia

El código original y la documentación se dedican al dominio público bajo [CC0 1.0 Universal](LICENSE) (`CC0-1.0`). Las dependencias externas listadas en [pyproject.toml](pyproject.toml) conservan sus respectivas licencias.

---

## English

Python tools for astronomical radio interferometry simulation and core processing: array geometry, (u, v, w) coordinates, FX correlation, gain calibration, closure phase, direct DFT imaging, and Högbom CLEAN deconvolution.

### Structure

`src/open_radio_interferometer/`:

- `core`: `Antenna`, `Baseline`, `Array`, ENU/ECEF/ITRS coordinate conversions with `astropy`, and geometric delay.
- `ingest`: reading raw baseband voltage streams (`raw_voltage.py`).
- `processing`: FFT channelizer, FX correlator, gain calibration (`solve_gains`, `apply_calibration`), direct DFT imager (`direct_dft_imager`, `direct_dft_psf`), and deconvolution (`hogbom_clean`, `restore_image`).
- `simulation`: direct visibility simulation from sky models.
- `diagnostics`: closure phase computation over `xarray` datasets.
- `cli`: `ori` command-line entry point.

### Installation

Requires Python >= 3.9.

```bash
git clone https://github.com/lorenhey/open-radio-interferometer.git
cd open-radio-interferometer
pip install -e .
```

### Usage

```bash
ori demo
```

Simulates a 4-antenna array observing two point sources, injects per-antenna phase errors, verifies closure phase invariance, solves and applies gain calibration, synthesizes the Dirty Image and PSF via direct DFT, runs Högbom CLEAN, and saves the result to `demo_output.png`.

### Tests

```bash
pytest
```

### Conventions

Fourier sign conventions, baselines, geometric delay, and (u, v, w) coordinates are documented in [docs/CONVENTIONS.md](docs/CONVENTIONS.md).

### License

Original code and documentation are dedicated to the public domain under [CC0 1.0 Universal](LICENSE) (`CC0-1.0`). External dependencies listed in [pyproject.toml](pyproject.toml) retain their respective licenses.
