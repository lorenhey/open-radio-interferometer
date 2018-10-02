import numpy as np
import xarray as xr
from typing import List

def calculate_closure_phase(vis_set: xr.Dataset, ant1: str, ant2: str, ant3: str, freq_idx: int = 0, pol_idx: int = 0) -> np.ndarray:
    """
    Calculate the closure phase for a triangle of antennas.
    Phi_123 = arg(V_12 * V_23 * V_31)
    
    If the baseline V_31 doesn't exist but V_13 does, we use conj(V_13).
    """
    baselines = list(vis_set.coords['baseline'].values)
    
    def get_vis(a, b):
        name1 = f"{a}-{b}"
        name2 = f"{b}-{a}"
        if name1 in baselines:
            idx = baselines.index(name1)
            return vis_set['vis'].isel(freq=freq_idx, pol=pol_idx).values[:, idx]
        elif name2 in baselines:
            idx = baselines.index(name2)
            return np.conj(vis_set['vis'].isel(freq=freq_idx, pol=pol_idx).values[:, idx])
        else:
            raise ValueError(f"Baseline between {a} and {b} not found.")

    v12 = get_vis(ant1, ant2)
    v23 = get_vis(ant2, ant3)
    v31 = get_vis(ant3, ant1)
    
    triple_product = v12 * v23 * v31
    closure_phase = np.angle(triple_product)
    
    return closure_phase
