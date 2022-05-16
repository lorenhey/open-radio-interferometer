import numpy as np
import xarray as xr
from typing import Optional

def solve_gains(vis_set: xr.Dataset, model_vis_set: xr.Dataset, ref_ant: str = 'A0', freq_idx: int = 0, pol_idx: int = 0) -> dict:
    """
    Solve for complex antenna gains using Stefcal or a simple iterative solver.
    For V1, we'll use a simple least squares or phase-only solver if needed.
    Here we implement a very basic complex gain solver for a single integration.
    
    vis_set: the observed visibilities
    model_vis_set: the model visibilities (e.g. from simulator)
    ref_ant: the reference antenna name, whose phase is set to 0.
    """
    # To keep it simple, we solve per time bin
    n_times = vis_set.sizes['time']
    n_bases = vis_set.sizes['baseline']
    
    baselines = vis_set.coords['baseline'].values # strings like 'A0-A1'
    # Extract unique antennas
    ants = set()
    for b in baselines:
        a1, a2 = b.split('-')
        ants.add(a1)
        ants.add(a2)
    ants = sorted(list(ants))
    n_ants = len(ants)
    ant_idx = {a: i for i, a in enumerate(ants)}
    
    gains = np.ones((n_times, n_ants), dtype=np.complex128)
    
    V_obs = vis_set['vis'].isel(freq=freq_idx, pol=pol_idx).values
    V_mod = model_vis_set['vis'].isel(freq=freq_idx, pol=pol_idx).values
    W = vis_set['weight'].isel(freq=freq_idx, pol=pol_idx).values
    F = vis_set['flag'].isel(freq=freq_idx, pol=pol_idx).values
    
    for t in range(n_times):
        # We want to solve for g such that V_obs[t, b] ~ g_p * conj(g_q) * V_mod[t, b]
        # Equivalently: V_obs / V_mod ~ g_p * conj(g_q)
        
        # Iterative solver (StEFCal-like)
        g = np.ones(n_ants, dtype=np.complex128)
        
        valid_b = []
        p_idx = []
        q_idx = []
        ratio = []
        weights = []
        
        for b in range(n_bases):
            if not F[t, b] and np.abs(V_mod[t, b]) > 1e-12:
                a1, a2 = baselines[b].split('-')
                p = ant_idx[a1]
                q = ant_idx[a2]
                p_idx.append(p)
                q_idx.append(q)
                ratio.append(V_obs[t, b] / V_mod[t, b])
                weights.append(W[t, b])
        
        p_idx = np.array(p_idx)
        q_idx = np.array(q_idx)
        ratio = np.array(ratio)
        weights = np.array(weights)
        
        if len(ratio) > 0:
            for _ in range(20): # max iterations
                g_old = g.copy()
                for a in range(n_ants):
                    # terms where a is p
                    mask_p = (p_idx == a)
                    # terms where a is q
                    mask_q = (q_idx == a)
                    
                    numerator = 0.0
                    denominator = 0.0
                    
                    if np.any(mask_p):
                        # V_obs/V_mod = g_p * conj(g_q) -> g_p = (V_obs/V_mod) / conj(g_q)
                        num_p = np.sum(weights[mask_p] * ratio[mask_p] * g[q_idx[mask_p]])
                        den_p = np.sum(weights[mask_p] * np.abs(g[q_idx[mask_p]])**2)
                        numerator += num_p
                        denominator += den_p
                        
                    if np.any(mask_q):
                        # V_obs/V_mod = g_p * conj(g_q) -> conj(g_q) = (V_obs/V_mod) / g_p
                        # g_q = conj( (V_obs/V_mod) ) / conj(g_p) ... wait
                        # V = g_p * g_q^* * V_mod
                        # g_q^* = V_obs / (V_mod * g_p)
                        # g_q = conj(V_obs / V_mod) / conj(g_p) = conj(ratio) / conj(g_p)
                        # No, if we multiply by g_p, g_q = conj(ratio) * g_p / |g_p|^2
                        # Let's just use StEFCal standard update
                        num_q = np.sum(weights[mask_q] * np.conj(ratio[mask_q]) * g[p_idx[mask_q]])
                        den_q = np.sum(weights[mask_q] * np.abs(g[p_idx[mask_q]])**2)
                        numerator += num_q
                        denominator += den_q
                        
                    if denominator > 1e-12:
                        g[a] = numerator / denominator
                        
                # Reference antenna
                if ref_ant in ant_idx:
                    ref_i = ant_idx[ref_ant]
                    phase_ref = np.angle(g[ref_i])
                    g *= np.exp(-1j * phase_ref)
                    
                if np.max(np.abs(g - g_old)) < 1e-6:
                    break
                    
        gains[t, :] = g
        
    return {
        'antennas': ants,
        'gains': gains
    }

from ..data.visibility import VisibilitySet

def apply_calibration(vis_set: VisibilitySet, cal_sol: dict) -> VisibilitySet:
    """
    Applies gain solutions to the visibilities.
    V_corr = V_obs / (g_p * conj(g_q))
    """
    cal_vis = vis_set.model_copy(deep=True)
    ants = cal_sol['antennas']
    ant_idx = {a: i for i, a in enumerate(ants)}
    gains = cal_sol['gains']
    
    baselines = vis_set.data.coords['baseline'].values
    n_times = vis_set.data.sizes['time']
    n_bases = vis_set.data.sizes['baseline']
    n_freq = vis_set.data.sizes['freq']
    n_pol = vis_set.data.sizes['pol']
    
    for b in range(n_bases):
        a1, a2 = baselines[b].split('-')
        p = ant_idx[a1]
        q = ant_idx[a2]
        
        # gains shape (time, ant)
        gp = gains[:, p]
        gq = gains[:, q]
        
        # correction factor
        factor = gp * np.conj(gq)
        
        # Apply across freq and pol (assuming freq/pol independent gains for this simple v1)
        for f in range(n_freq):
            for po in range(n_pol):
                # where factor is non zero
                mask = np.abs(factor) > 1e-12
                cal_vis.data['vis'].values[mask, b, f, po] /= factor[mask]
                
    return cal_vis
