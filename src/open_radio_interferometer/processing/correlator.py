import numpy as np
from astropy.time import Time
from typing import List, Dict
from ..data.observation import Observation
from ..data.visibility import VisibilitySet
from ..core.array import Array
from ..core.coordinates import calc_uvw
from .channelizer import fft_channelizer, calculate_channel_frequencies
from astropy.coordinates import EarthLocation, SkyCoord
import astropy.units as u

class FXCorrelator:
    def __init__(self, array: Array, obs: Observation, num_channels: int):
        self.array = array
        self.obs = obs
        self.num_channels = num_channels
        
    def correlate(self, streams: Dict[str, np.ndarray], timestamps: np.ndarray, include_autos: bool = False) -> VisibilitySet:
        """
        Runs an FX correlator on the given streams.
        
        streams: Dictionary mapping antenna name to a 1D complex voltage array.
        timestamps: Array of UNIX timestamps for each block of size (integration_samples).
        """
        baselines = self.array.get_baselines(include_autos=include_autos)
        baseline_names = [str(b) for b in baselines]
        
        freqs = calculate_channel_frequencies(
            self.obs.center_frequency, 
            # Assuming sample rate is given by bandwidth for Nyquist-sampled complex data
            # Or we can just use bandwidth if that's what we have
            self.obs.bandwidth, 
            self.num_channels
        )
        
        vis_set = VisibilitySet.create_empty(
            times=timestamps, 
            baselines=baseline_names, 
            frequencies=freqs
        )
        
        # We need an EarthLocation and SkyCoord to compute UVW
        array_ref = EarthLocation(
            lat=self.array.latitude*u.deg, 
            lon=self.array.longitude*u.deg, 
            height=self.array.height*u.m
        )
        phase_center = SkyCoord(
            ra=self.obs.phase_center_ra*u.deg,
            dec=self.obs.phase_center_dec*u.deg,
            frame='icrs'
        )
        
        # Process each integration block
        # Assuming the input `streams` arrays have length = len(timestamps) * samples_per_integration
        samples_per_integration = len(next(iter(streams.values()))) // len(timestamps)
        
        for t_idx, ts in enumerate(timestamps):
            t_obj = Time(ts, format='unix')
            
            # F step: channelize each antenna
            spectra = {}
            for ant_name, data in streams.items():
                start = t_idx * samples_per_integration
                end = start + samples_per_integration
                block = data[start:end]
                # channelize
                ch_data = fft_channelizer(block, self.num_channels)
                # ch_data shape: (num_fft_blocks, num_channels)
                spectra[ant_name] = ch_data
            
            # X step: cross multiply and integrate
            for b_idx, bl in enumerate(baselines):
                ant1 = bl.ant1.name
                ant2 = bl.ant2.name
                
                # Cross multiply: X_p * conj(X_q)
                # Average over all FFT blocks within this integration time
                cross = spectra[ant1] * np.conj(spectra[ant2])
                mean_cross = np.mean(cross, axis=0) # shape: (num_channels,)
                
                vis_set.data['vis'][t_idx, b_idx, :, 0] = mean_cross
                
                # Calculate UVW
                b_vec = bl.vector
                uvw = calc_uvw(b_vec, t_obj, phase_center, array_ref)
                vis_set.data['uvw'][t_idx, b_idx, :] = uvw
                
        return vis_set
