import pytest
import numpy as np
from open_radio_interferometer.core.array import Array
from open_radio_interferometer.core.antenna import Antenna

def test_array_baselines():
    antennas = [
        Antenna(name="A0", id=0, x=0.0, y=0.0, z=0.0, frame="ENU"),
        Antenna(name="A1", id=1, x=100.0, y=0.0, z=0.0, frame="ENU"),
    ]
    array = Array(name="Test", antennas=antennas)
    baselines = array.get_baselines(include_autos=False)
    
    assert len(baselines) == 1
    assert str(baselines[0]) == "A0-A1"
    
def test_baseline_conjugation():
    """
    Test that swapping antennas conjugate the baseline vector.
    """
    a0 = Antenna(name="A0", id=0, x=0.0, y=0.0, z=0.0, frame="ENU")
    a1 = Antenna(name="A1", id=1, x=100.0, y=0.0, z=0.0, frame="ENU")
    
    from open_radio_interferometer.core.baseline import Baseline
    b01 = Baseline(ant1=a0, ant2=a1)
    b10 = Baseline(ant1=a1, ant2=a0)
    
    np.testing.assert_array_equal(b01.vector, -b10.vector)
