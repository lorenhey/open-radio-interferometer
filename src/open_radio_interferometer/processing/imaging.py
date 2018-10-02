import numpy as np
import xarray as xr
from astropy import constants as const

def direct_dft_imager(vis_set: xr.Dataset, l_coords: np.ndarray, m_coords: np.ndarray, freq_idx: int = 0, pol_idx: int = 0) -> np.ndarray:
    """
    Direct DFT imager. 
    l_coords, m_coords are 1D arrays of image coordinates in radians.
    Returns the dirty image as a 2D array.
    """
    vis = vis_set['vis'].isel(freq=freq_idx, pol=pol_idx).values
    weights = vis_set['weight'].isel(freq=freq_idx, pol=pol_idx).values
    flags = vis_set['flag'].isel(freq=freq_idx, pol=pol_idx).values
    uvw = vis_set['uvw'].values # (time, baseline, 3) in meters
    freq = vis_set.coords['freq'].values[freq_idx]
    
    wavelength = const.c.value / freq
    
    # Flatten everything
    valid = ~flags
    v = vis[valid]
    w = weights[valid]
    u = uvw[valid, 0] / wavelength # in wavelengths
    v_uv = uvw[valid, 1] / wavelength # in wavelengths
    w_w = uvw[valid, 2] / wavelength # in wavelengths
    
    # We want I(l,m) = sum w_k * Re(V_k * e^{-2pi i (u l + v m)}) / sum w_k
    # Note: Conventions document says I_D = \iint V(u,v) e^{-2\pi i (ul + vm)} du dv
    
    L, M = np.meshgrid(l_coords, m_coords, indexing='xy')
    image = np.zeros_like(L, dtype=np.float64)
    sum_w = np.sum(w)
    
    if sum_w == 0:
        return image
        
    for i in range(len(v)):
        phase = -2 * np.pi * (u[i] * L + v_uv[i] * M)
        # Add the conjugate point explicitly because the visibility data 
        # usually only contains one baseline direction if autos are excluded
        # For a real sky, V(-u, -v) = V*(u, v)
        # The sum over both yields 2 * Re(V * e^{-i ...})
        # We will assume the vis_set only contains one side of the baseline
        # to synthesize a real image, we use the real part of the sum if we double it
        val = w[i] * v[i] * np.exp(1j * phase)
        image += 2 * val.real

    return image / (2 * sum_w)

def direct_dft_psf(vis_set: xr.Dataset, l_coords: np.ndarray, m_coords: np.ndarray, freq_idx: int = 0, pol_idx: int = 0) -> np.ndarray:
    """
    Direct DFT PSF (Point Spread Function or Dirty Beam).
    Same as dirty image but setting V_k = 1.0.
    """
    weights = vis_set['weight'].isel(freq=freq_idx, pol=pol_idx).values
    flags = vis_set['flag'].isel(freq=freq_idx, pol=pol_idx).values
    uvw = vis_set['uvw'].values 
    freq = vis_set.coords['freq'].values[freq_idx]
    
    wavelength = const.c.value / freq
    
    valid = ~flags
    w = weights[valid]
    u = uvw[valid, 0] / wavelength 
    v_uv = uvw[valid, 1] / wavelength 
    
    L, M = np.meshgrid(l_coords, m_coords, indexing='xy')
    psf = np.zeros_like(L, dtype=np.float64)
    sum_w = np.sum(w)
    
    if sum_w == 0:
        return psf
        
    for i in range(len(w)):
        phase = -2 * np.pi * (u[i] * L + v_uv[i] * M)
        val = w[i] * 1.0 * np.exp(1j * phase)
        psf += 2 * val.real

    return psf / (2 * sum_w)
