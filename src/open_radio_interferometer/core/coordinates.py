import numpy as np
from astropy.coordinates import EarthLocation, SkyCoord
import astropy.units as u
from astropy.time import Time
import astropy.coordinates as coord
from typing import Tuple

def enu_to_ecef(x: float, y: float, z: float, lat: float, lon: float, height: float) -> Tuple[float, float, float]:
    """
    Convert local ENU (East, North, Up) coordinates to ECEF (Earth-Centered, Earth-Fixed) 
    given a reference latitude, longitude (degrees) and height (meters).
    """
    ref_loc = EarthLocation(lat=lat*u.deg, lon=lon*u.deg, height=height*u.m)
    
    lat_rad = np.radians(lat)
    lon_rad = np.radians(lon)
    
    slat = np.sin(lat_rad)
    clat = np.cos(lat_rad)
    slon = np.sin(lon_rad)
    clon = np.cos(lon_rad)
    
    # Transformation matrix ENU -> ECEF
    R = np.array([
        [-slon, -slat*clon, clat*clon],
        [ clon, -slat*slon, clat*slon],
        [    0,       clat,      slat]
    ])
    
    enu = np.array([x, y, z])
    ecef_offset = R @ enu
    
    ref_ecef = np.array([ref_loc.x.value, ref_loc.y.value, ref_loc.z.value])
    ecef = ref_ecef + ecef_offset
    
    return float(ecef[0]), float(ecef[1]), float(ecef[2])

def calc_uvw(baseline_ecef: np.ndarray, time: Time, phase_center: SkyCoord, array_ref: EarthLocation = None) -> np.ndarray:
    """
    Calculate (u, v, w) coordinates in meters for a given baseline (in ECEF meters).
    This implementation uses exact ITRS vector basis to avoid manual HA/LST issues.
    
    Parameters:
    - baseline_ecef: np.ndarray of shape (3,) representing (X, Y, Z) in ECEF.
    - time: astropy.time.Time of the observation.
    - phase_center: astropy.coordinates.SkyCoord of the phase center.
    - array_ref: Ignored in this exact formulation since baseline is already ECEF 
                 and UVW is defined purely by baseline vector and source direction.
                 
    Returns:
    - np.ndarray: (u, v, w) in meters.
    """
    # 1. Get the unit vector of the phase center in ITRS (Earth-fixed)
    pc_itrs = phase_center.transform_to(coord.ITRS(obstime=time))
    w_dir = np.array([pc_itrs.x.value, pc_itrs.y.value, pc_itrs.z.value])
    
    # 2. To find v_dir (North), we project the Celestial North Pole (NCP) into ITRS.
    ncp = SkyCoord(ra=0*u.deg, dec=90*u.deg, frame='icrs')
    ncp_itrs = ncp.transform_to(coord.ITRS(obstime=time))
    ncp_dir = np.array([ncp_itrs.x.value, ncp_itrs.y.value, ncp_itrs.z.value])
    
    # v is the part of NCP orthogonal to w
    v_dir = ncp_dir - np.dot(ncp_dir, w_dir) * w_dir
    norm_v = np.linalg.norm(v_dir)
    if norm_v > 1e-12:
        v_dir = v_dir / norm_v
    else:
        v_dir = np.array([1.0, 0.0, 0.0])
        
    # 3. u_dir (East) completes the right-handed system (u, v, w) -> u = v x w
    u_dir = np.cross(v_dir, w_dir)
    
    # 4. Project the baseline onto this basis
    u_val = np.dot(baseline_ecef, u_dir)
    v_val = np.dot(baseline_ecef, v_dir)
    w_val = np.dot(baseline_ecef, w_dir)
    
    return np.array([u_val, v_val, w_val])
