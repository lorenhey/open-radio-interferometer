import numpy as np
import astropy
from astropy.coordinates import SkyCoord, EarthLocation
import astropy.units as u
from astropy.time import Time
from typing import List
from ..core.array import Array
from ..data.observation import Observation
from ..data.sky_model import SkyModel
from ..data.visibility import VisibilitySet
from ..core.coordinates import calc_uvw
from astropy import constants as const

class Simulator:
    def __init__(self, array: Array, obs: Observation, sky: SkyModel):
        self.array = array
        self.obs = obs
        self.sky = sky
        
    def simulate_visibilities(self) -> VisibilitySet:
        """
        Simulate visibilities using direct DFT.
        """
        baselines = self.array.get_baselines(include_autos=False)
        baseline_names = [str(b) for b in baselines]
        
        # Time setup
        t_start = Time(self.obs.start_time)
        t_end = Time(self.obs.end_time)
        dt = self.obs.integration_time * u.s
        n_times = int((t_end - t_start).to(u.s) / dt)
        if n_times == 0:
            n_times = 1
        
        times = t_start + np.arange(n_times) * dt
        
        # Frequency setup (single channel for now)
        freqs = np.array([self.obs.center_frequency])
        
        vis_set = VisibilitySet.create_empty(
            times=times.unix, 
            baselines=baseline_names, 
            frequencies=freqs
        )
        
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
        
        for t_idx, t in enumerate(times):
            # Transform phase center and sources to apparent place or just use ICRS -> ITRS
            # A rigorous way is to compute unit vectors of sources in ITRS at time t.
            # But we can also compute everything in the Equatorial frame (GCRS / CIRS).
            
            # Unit vector of phase center in ITRS
            pc_itrs = phase_center.transform_to(astropy.coordinates.ITRS(obstime=t))
            pc_vec = pc_itrs.cartesian.xyz.value # shape (3,)
            
            src_vecs = []
            fluxes = []
            for src in self.sky.sources:
                sc = SkyCoord(ra=src.ra*u.deg, dec=src.dec*u.deg, frame='icrs')
                sc_itrs = sc.transform_to(astropy.coordinates.ITRS(obstime=t))
                src_vecs.append(sc_itrs.cartesian.xyz.value)
                
                # Flux at frequency (assuming single freq for now)
                f = src.flux * (freqs[0] / src.reference_frequency)**src.spectral_index
                fluxes.append(f)
                
            for b_idx, bl in enumerate(baselines):
                b_vec = bl.vector # (X, Y, Z) in ECEF (ITRS)
                
                # Compute UVW for metadata
                uvw = calc_uvw(b_vec, t, phase_center, array_ref)
                vis_set.data['uvw'][t_idx, b_idx, :] = uvw
                
                # tau_0 = b . s_0 / c
                tau_0 = np.dot(b_vec, pc_vec) / const.c.value
                
                v_complex = 0.0 + 0.0j
                for src_vec, flux in zip(src_vecs, fluxes):
                    # tau_s = b . s_k / c
                    tau_s = np.dot(b_vec, src_vec) / const.c.value
                    
                    # delta_tau = tau_s - tau_0
                    delta_tau = tau_s - tau_0
                    
                    # Phase = -2 * pi * nu * delta_tau
                    phase = -2 * np.pi * freqs[0] * delta_tau
                    v_complex += flux * np.exp(1j * phase)
                
                # Set visibility for XX pol
                vis_set.data['vis'][t_idx, b_idx, 0, 0] = v_complex

        return vis_set
