import xarray as xr
import numpy as np
from pydantic import BaseModel, ConfigDict
from typing import Optional

class VisibilitySet(BaseModel):
    """
    Wrapper around an xarray.Dataset storing visibilities.
    Dimensions: time, baseline, frequency, polarization
    """
    model_config = ConfigDict(arbitrary_types_allowed=True)
    
    data: xr.Dataset
    
    @classmethod
    def create_empty(cls, times: np.ndarray, baselines: list, frequencies: np.ndarray, polarizations: list = ['XX']):
        """
        Creates an empty visibility set.
        times: array of UNIX timestamps or mjd
        baselines: list of string baseline names (e.g. 'A0-A1')
        frequencies: array of frequencies in Hz
        polarizations: list of polarization strings
        """
        shape = (len(times), len(baselines), len(frequencies), len(polarizations))
        
        vis = np.zeros(shape, dtype=np.complex128)
        weights = np.ones(shape, dtype=np.float32)
        flags = np.zeros(shape, dtype=bool)
        uvw = np.zeros((len(times), len(baselines), 3), dtype=np.float64)
        
        ds = xr.Dataset(
            data_vars=dict(
                vis=(["time", "baseline", "freq", "pol"], vis),
                weight=(["time", "baseline", "freq", "pol"], weights),
                flag=(["time", "baseline", "freq", "pol"], flags),
                uvw=(["time", "baseline", "uvw_idx"], uvw)
            ),
            coords=dict(
                time=times,
                baseline=baselines,
                freq=frequencies,
                pol=polarizations,
                uvw_idx=['u', 'v', 'w']
            ),
            attrs=dict(
                description="Radio Interferometry Visibilities"
            )
        )
        return cls(data=ds)
