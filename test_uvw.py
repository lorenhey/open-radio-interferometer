import numpy as np
from astropy.coordinates import EarthLocation, SkyCoord
import astropy.units as u
from astropy.time import Time
from open_radio_interferometer.core.coordinates import calc_uvw
import astropy.coordinates as coord

array_ref = EarthLocation(lat=0*u.deg, lon=0*u.deg, height=0*u.m)
pc = SkyCoord(ra=10*u.deg, dec=20*u.deg, frame='icrs')
t = Time('2026-09-16T12:00:00', scale='utc')
b_vec = np.array([1000.0, 2000.0, 3000.0]) # ECEF

# Convert phase center to ITRS
pc_itrs = pc.transform_to(coord.ITRS(obstime=t))
pc_vec_itrs = np.array([pc_itrs.x.value, pc_itrs.y.value, pc_itrs.z.value])
print("pc_vec_itrs (astropy):", pc_vec_itrs)

# Let's write the exact rotation matrix from standard texts (e.g. Thompson, Moran, Swenson eq 4.1)
# 
# Or we can just use the dot product for W:
w_dot = np.dot(b_vec, pc_vec_itrs)
print("w from dot product (b . s_itrs):", w_dot)

# Let's check my calc_uvw
uvw = calc_uvw(b_vec, t, pc, array_ref)
print("uvw from calc_uvw:", uvw)

