import numpy as np
from pydantic import BaseModel, Field
from typing import Tuple
from .antenna import Antenna

class Baseline(BaseModel):
    """
    Represents a baseline between two antennas (p and q).
    By convention, the baseline vector is (p - q).
    """
    ant1: Antenna = Field(..., description="First antenna (p)")
    ant2: Antenna = Field(..., description="Second antenna (q), the reference")

    @property
    def vector(self) -> np.ndarray:
        """Returns the baseline vector (ant1 - ant2) in meters."""
        return np.array(self.ant1.position) - np.array(self.ant2.position)

    @property
    def length(self) -> float:
        """Returns the physical length of the baseline in meters."""
        return float(np.linalg.norm(self.vector))

    @property
    def is_auto(self) -> bool:
        """Returns True if this is an auto-baseline (ant1 == ant2)."""
        return self.ant1.id == self.ant2.id
    
    def __str__(self):
        return f"{self.ant1.name}-{self.ant2.name}"
