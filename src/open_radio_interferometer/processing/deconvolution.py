import numpy as np

def hogbom_clean(dirty_image: np.ndarray, psf: np.ndarray, gain: float = 0.1, threshold: float = 0.0, max_iters: int = 1000):
    """
    Basic Högbom CLEAN.
    
    dirty_image: 2D array, the dirty image.
    psf: 2D array, the point spread function, must be same shape or larger.
         It's assumed the peak of the PSF is exactly at the center pixel.
    gain: Loop gain (0 < gain <= 1).
    threshold: Stop when max absolute residual is below this.
    max_iters: Maximum number of iterations.
    
    Returns:
    model: 2D array of point source components.
    residual: 2D array of the remaining dirty image.
    """
    residual = np.copy(dirty_image)
    model = np.zeros_like(dirty_image)
    
    psf_center_y, psf_center_x = psf.shape[0] // 2, psf.shape[1] // 2
    
    for i in range(max_iters):
        # Find peak
        peak_idx = np.unravel_index(np.argmax(np.abs(residual)), residual.shape)
        peak_val = residual[peak_idx]
        
        if np.abs(peak_val) <= threshold:
            break
            
        # Add to model
        comp_val = peak_val * gain
        model[peak_idx] += comp_val
        
        # Subtract shifted PSF
        # Calculate the shift required to align PSF center with the peak
        dy = peak_idx[0] - psf_center_y
        dx = peak_idx[1] - psf_center_x
        
        # Overlap region
        res_y1, res_y2 = max(0, dy), min(residual.shape[0], psf.shape[0] + dy)
        res_x1, res_x2 = max(0, dx), min(residual.shape[1], psf.shape[1] + dx)
        
        psf_y1, psf_y2 = max(0, -dy), min(psf.shape[0], residual.shape[0] - dy)
        psf_x1, psf_x2 = max(0, -dx), min(psf.shape[1], residual.shape[1] - dx)
        
        residual[res_y1:res_y2, res_x1:res_x2] -= comp_val * psf[psf_y1:psf_y2, psf_x1:psf_x2]
        
    return model, residual

def restore_image(model: np.ndarray, residual: np.ndarray, psf: np.ndarray) -> np.ndarray:
    """
    Restores the image using an idealized Gaussian beam fitted to the central part of the PSF.
    For this basic version, we just convolve the model with the PSF itself, 
    which is technically a "dirty" restore if we don't fit a Gaussian.
    Better: Fit a 2D Gaussian to the PSF core.
    """
    # Simple direct convolution with full PSF for now if gaussian not fitted
    from scipy.signal import fftconvolve
    restored = fftconvolve(model, psf, mode='same') + residual
    return restored
