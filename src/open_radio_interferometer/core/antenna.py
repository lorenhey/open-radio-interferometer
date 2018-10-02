from pydantic import BaseModel, Field
from typing import Optional, Tuple

class Antenna(BaseModel):
    """
    Represents a single radio antenna in the interferometer array.
    """
    name: str = Field(..., description="Unique name or identifier for the antenna (e.g., 'A0')")
    id: int = Field(..., description="Numeric ID for the antenna, used as index in matrices")
    x: float = Field(..., description="X coordinate in ECEF or local ENU frame (meters)")
    y: float = Field(..., description="Y coordinate in ECEF or local ENU frame (meters)")
    z: float = Field(..., description="Z coordinate in ECEF or local ENU frame (meters)")
    diameter: Optional[float] = Field(None, description="Diameter or effective aperture in meters")
    frame: str = Field("ECEF", description="Coordinate frame: 'ECEF' or 'ENU'")
    
    @property
    def position(self) -> Tuple[float, float, float]:
        """Returns the antenna position as a tuple (x, y, z)."""
        return (self.x, self.y, self.z)
