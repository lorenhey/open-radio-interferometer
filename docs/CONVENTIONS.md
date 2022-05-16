# Conventions

This document explicitly defines the mathematical and physical conventions used in `open-radio-interferometer`. Consistency with these conventions is absolutely critical to avoid phase inversion, mirrored images, and incorrect astrometry.

## 1. Fourier Transform Sign

The spatial coherence function (visibility) is defined with the positive exponent in the forward Fourier transform from image space $(l,m)$ to visibility space $(u,v)$:

$$ V(u,v) = \iint I(l,m) \, e^{+2\pi i (ul + vm)} \, dl \, dm $$

Consequently, the inverse transform to reconstruct the dirty image $I_D(l,m)$ uses the negative exponent:

$$ I_D(l,m) = \iint V(u,v) \, e^{-2\pi i (ul + vm)} \, du \, dv $$

## 2. Baseline Definition

For two antennas $p$ and $q$, the baseline vector $\mathbf{b}_{pq}$ is defined as the vector pointing from antenna $q$ (the reference or second antenna) to antenna $p$ (the first antenna):

$$ \mathbf{b}_{pq} = \mathbf{r}_p - \mathbf{r}_q $$

## 3. Geometric Delay

The geometric delay $\tau_g$ for a baseline $\mathbf{b}_{pq}$ in the direction of the phase center $\mathbf{s}$ is the extra time it takes for the wavefront to reach antenna $p$ compared to antenna $q$:

$$ \tau_g = \frac{\mathbf{b}_{pq} \cdot \mathbf{s}}{c} $$

A positive delay means the signal arrives at antenna $p$ later than at antenna $q$.

## 4. Visibility Definition

The complex cross-correlation visibility $V_{pq}$ between antenna $p$ and antenna $q$ is defined as the expectation value of the product of the signal from antenna $p$ and the complex conjugate of the signal from antenna $q$:

$$ V_{pq} = \langle X_p X_q^* \rangle $$

By this definition, reversing the baseline conjugates the visibility:
$$ V_{qp} = V_{pq}^* $$

## 5. UVW Coordinates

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

## 6. Phase Convention

The complex signal is represented as $X = I + jQ$.
A positive phase rotation corresponds to $X' = X e^{+i\phi}$.

The instrumental phase of antenna $p$ is $\phi_p$. The measured visibility is related to the true visibility by:
$$ V^{obs}_{pq} = V^{true}_{pq} e^{i(\phi_p - \phi_q)} $$

## 7. IQ Convention

The baseband complex signal is standardly assumed to be $I + jQ$, unless overridden by capture metadata.

## 8. Frequency Order

Channelization algorithms (e.g., FFT) yield frequencies. Frequencies are strictly ordered from lowest to highest absolute frequency (taking into account the center frequency and Nyquist zone). For baseband, this means negative frequencies followed by positive frequencies, appropriately shifted (e.g., using `fftshift`).

## 9. Coordinate Frames

Array references and antenna positions must specify their coordinate frame:
- **ECEF (ITRF):** Earth-centered, Earth-fixed Cartesian coordinates ($X, Y, Z$) in meters.
- **ENU:** Local East, North, Up offsets in meters from an array reference position.
Geodetic conversions between ECEF and ENU are performed using exact ellipsoidal models (WGS84) via `astropy`.

## 10. Polarization Basis

Linear feeds are denoted as $X$ and $Y$. Circular feeds are $R$ and $L$.
Correlation products follow the standard:
- $XX = \langle X_p X_q^* \rangle$
- $XY = \langle X_p Y_q^* \rangle$
etc.

## 11. Image-Axis Orientation

Following FITS and standard astronomical conventions:
- Right Ascension (RA) increases towards the **left** of the image (East is left, West is right).
- Declination (Dec) increases towards the **top** of the image (North is up, South is down).
