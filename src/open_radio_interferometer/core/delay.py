import numpy as np
from astropy.coordinates import EarthLocation, SkyCoord
from astropy.time import Time
from .coordinates import calc_uvw
from astropy import constants as const

def geometric_delay(baseline_ecef: np.ndarray, time: Time, phase_center: SkyCoord, array_ref: EarthLocation) -> float:
    """
    Calculates the geometric delay tau_g for a given baseline.
    tau_g = (b_pq . s) / c = w / c
    
    Returns delay in seconds. Positive delay means signal arrives at ant1 later than at ant2.
    """
    uvw = calc_uvw(baseline_ecef, time, phase_center, array_ref)
    w = uvw[2]
    return float(w / const.c.value)
