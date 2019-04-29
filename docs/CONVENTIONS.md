# Convenciones / Conventions

[Español](#español) · [English](#english)

---

## Español

Este documento define explícitamente las convenciones matemáticas y físicas utilizadas en `open-radio-interferometer`. Mantener consistencia con estas convenciones es fundamental para evitar inversiones de fase, imágenes espejadas y astrometría incorrecta.

### 1. Signo de la transformada de Fourier

La función de coherencia espacial (visibilidad) se define con exponente positivo en la transformada directa de Fourier desde el espacio de imagen $(l,m)$ hacia el espacio de visibilidades $(u,v)$:

$$ V(u,v) = \iint I(l,m) \, e^{+2\pi i (ul + vm)} \, dl \, dm $$

En consecuencia, la transformada inversa para reconstruir la imagen sucia (*dirty image*) $I_D(l,m)$ utiliza exponente negativo:

$$ I_D(l,m) = \iint V(u,v) \, e^{-2\pi i (ul + vm)} \, du \, dv $$

### 2. Definición de línea de base

Para dos antenas $p$ y $q$, el vector de línea de base $\mathbf{b}_{pq}$ se define como el vector que apunta desde la antena $q$ (antena de referencia o segunda antena) hacia la antena $p$ (primera antena):

$$ \mathbf{b}_{pq} = \mathbf{r}_p - \mathbf{r}_q $$

### 3. Retardo geométrico

El retardo geométrico $\tau_g$ para una línea de base $\mathbf{b}_{pq}$ en la dirección del centro de fase $\mathbf{s}$ es el tiempo adicional que tarda el frente de onda en llegar a la antena $p$ respecto de la antena $q$:

$$ \tau_g = \frac{\mathbf{b}_{pq} \cdot \mathbf{s}}{c} $$

Un retardo positivo significa que la señal llega a la antena $p$ más tarde que a la antena $q$.

### 4. Definición de visibilidad

La visibilidad compleja de correlación cruzada $V_{pq}$ entre la antena $p$ y la antena $q$ se define como el valor esperado del producto de la señal de la antena $p$ por el complejo conjugado de la señal de la antena $q$:

$$ V_{pq} = \langle X_p X_q^* \rangle $$

Según esta definición, invertir la línea de base conjuga la visibilidad:
$$ V_{qp} = V_{pq}^* $$

### 5. Coordenadas UVW

Las coordenadas $(u,v,w)$ se expresan en longitudes de onda (salvo indicación explícita en metros).
El sistema de coordenadas es un sistema cartesiano dextrógiro alineado con el centro de fase $\mathbf{s}_0$:
- $w$ apunta hacia el centro de fase.
- $u$ apunta hacia el Este local.
- $v$ apunta hacia el Norte local.

En particular, para una ascensión recta $\alpha$ y declinación $\delta$:
- $u$ se encuentra en el plano del ecuador, ortogonal a $w$.
- $v$ completa la terna dextrógira $(u, v, w)$.

$$ \begin{pmatrix} u \\ v \\ w \end{pmatrix} = \frac{1}{\lambda} \mathbf{R} \cdot \mathbf{b}_{pq} $$
donde $\mathbf{R}$ es la matriz de transformación desde el marco terrestre/del arreglo hacia el marco celeste en el instante de observación.

### 6. Convención de fase

La señal compleja se representa como $X = I + jQ$.
Una rotación de fase positiva corresponde a $X' = X e^{+i\phi}$.

La fase instrumental de la antena $p$ es $\phi_p$. La visibilidad medida se relaciona con la visibilidad verdadera mediante:
$$ V^{obs}_{pq} = V^{true}_{pq} e^{i(\phi_p - \phi_q)} $$

### 7. Convención IQ

La señal compleja en banda base se asume por defecto como $I + jQ$, salvo que los metadatos de captura indiquen lo contrario.

### 8. Orden de frecuencias

Los algoritmos de canalización (p. ej., FFT) producen canales de frecuencia. Las frecuencias se ordenan estrictamente de menor a mayor frecuencia absoluta (teniendo en cuenta la frecuencia central y la zona de Nyquist). En banda base, esto implica frecuencias negativas seguidas por frecuencias positivas, desplazadas adecuadamente (p. ej., mediante `fftshift`).

### 9. Marcos de coordenadas

Las referencias del arreglo y las posiciones de antenas deben especificar su marco de coordenadas:
- **ECEF (ITRF):** coordenadas cartesianas geocéntricas fijas a la Tierra ($X, Y, Z$) en metros.
- **ENU:** desplazamientos locales Este, Norte y Arriba en metros respecto de una posición de referencia del arreglo.
Las conversiones geodésicas entre ECEF y ENU se realizan con modelos elipsoidales exactos (WGS84) mediante `astropy`.

### 10. Base de polarización

Los alimentadores lineales se denotan como $X$ e $Y$. Los alimentadores circulares como $R$ y $L$.
Los productos de correlación siguen la convención estándar:
- $XX = \langle X_p X_q^* \rangle$
- $XY = \langle X_p Y_q^* \rangle$
etc.

### 11. Orientación de los ejes de imagen

Siguiendo FITS y las convenciones astronómicas estándar:
- La Ascensión Recta (RA) crece hacia la **izquierda** de la imagen (el Este está a la izquierda y el Oeste a la derecha).
- La Declinación (Dec) crece hacia **arriba** en la imagen (el Norte está arriba y el Sur abajo).

---

## English

This document explicitly defines the mathematical and physical conventions used in `open-radio-interferometer`. Consistency with these conventions is absolutely critical to avoid phase inversion, mirrored images, and incorrect astrometry.

### 1. Fourier Transform Sign

The spatial coherence function (visibility) is defined with the positive exponent in the forward Fourier transform from image space $(l,m)$ to visibility space $(u,v)$:

$$ V(u,v) = \iint I(l,m) \, e^{+2\pi i (ul + vm)} \, dl \, dm $$

Consequently, the inverse transform to reconstruct the dirty image $I_D(l,m)$ uses the negative exponent:

$$ I_D(l,m) = \iint V(u,v) \, e^{-2\pi i (ul + vm)} \, du \, dv $$

### 2. Baseline Definition

For two antennas $p$ and $q$, the baseline vector $\mathbf{b}_{pq}$ is defined as the vector pointing from antenna $q$ (the reference or second antenna) to antenna $p$ (the first antenna):

$$ \mathbf{b}_{pq} = \mathbf{r}_p - \mathbf{r}_q $$

### 3. Geometric Delay

The geometric delay $\tau_g$ for a baseline $\mathbf{b}_{pq}$ in the direction of the phase center $\mathbf{s}$ is the extra time it takes for the wavefront to reach antenna $p$ compared to antenna $q$:

$$ \tau_g = \frac{\mathbf{b}_{pq} \cdot \mathbf{s}}{c} $$

A positive delay means the signal arrives at antenna $p$ later than at antenna $q$.

### 4. Visibility Definition

The complex cross-correlation visibility $V_{pq}$ between antenna $p$ and antenna $q$ is defined as the expectation value of the product of the signal from antenna $p$ and the complex conjugate of the signal from antenna $q$:

$$ V_{pq} = \langle X_p X_q^* \rangle $$

By this definition, reversing the baseline conjugates the visibility:
$$ V_{qp} = V_{pq}^* $$

### 5. UVW Coordinates

The coordinates $(u,v,w)$ are measured in wavelengths (unless explicitly specified in meters).
The coordinate system is a right-handed Cartesian system aligned with the phase center $\mathbf{s}_0$:
- $w$ points toward the phase center.
- $u$ points towards the local East.
- $v$ points towards the local North.

Specifically, for a right ascension $\alpha$ and declination $\delta$:
- $u$ is in the plane of the equator, orthogonal to $w$.
- $v$ completes the right-handed system $(u, v, w)$.

$$ \begin{pmatrix} u \\ v \\ w \end{pmatrix} = \frac{1}{\lambda} \mathbf{R} \cdot \mathbf{b}_{pq} $$
Where $\mathbf{R}$ is the transformation matrix from the terrestrial/array frame to the celestial frame at the time of observation.

### 6. Phase Convention

The complex signal is represented as $X = I + jQ$.
A positive phase rotation corresponds to $X' = X e^{+i\phi}$.

The instrumental phase of antenna $p$ is $\phi_p$. The measured visibility is related to the true visibility by:
$$ V^{obs}_{pq} = V^{true}_{pq} e^{i(\phi_p - \phi_q)} $$

### 7. IQ Convention

The baseband complex signal is standardly assumed to be $I + jQ$, unless overridden by capture metadata.

### 8. Frequency Order

Channelization algorithms (e.g., FFT) yield frequencies. Frequencies are strictly ordered from lowest to highest absolute frequency (taking into account the center frequency and Nyquist zone). For baseband, this means negative frequencies followed by positive frequencies, appropriately shifted (e.g., using `fftshift`).

### 9. Coordinate Frames

Array references and antenna positions must specify their coordinate frame:
- **ECEF (ITRF):** Earth-centered, Earth-fixed Cartesian coordinates ($X, Y, Z$) in meters.
- **ENU:** Local East, North, Up offsets in meters from an array reference position.
Geodetic conversions between ECEF and ENU are performed using exact ellipsoidal models (WGS84) via `astropy`.

### 10. Polarization Basis

Linear feeds are denoted as $X$ and $Y$. Circular feeds are $R$ and $L$.
Correlation products follow the standard:
- $XX = \langle X_p X_q^* \rangle$
- $XY = \langle X_p Y_q^* \rangle$
etc.

### 11. Image-Axis Orientation

Following FITS and standard astronomical conventions:
- Right Ascension (RA) increases towards the **left** of the image (East is left, West is right).
- Declination (Dec) increases towards the **top** of the image (North is up, South is down).
