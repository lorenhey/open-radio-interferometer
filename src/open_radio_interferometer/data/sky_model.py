from pydantic import BaseModel, Field
from typing import List, Optional
import json

class PointSource(BaseModel):
    ra: float = Field(..., description="Right Ascension (degrees, ICRS)")
    dec: float = Field(..., description="Declination (degrees, ICRS)")
    flux: float = Field(..., description="Flux density in Jy at reference frequency")
    reference_frequency: float = Field(..., description="Reference frequency in Hz")
    spectral_index: float = Field(0.0, description="Spectral index alpha: S(nu) = S0 * (nu/nu0)^alpha")

class SkyModel(BaseModel):
    sources: List[PointSource] = Field(default_factory=list)

    @classmethod
    def from_file(cls, path: str) -> "SkyModel":
        if path.endswith(".yaml") or path.endswith(".yml"):
            import yaml
            with open(path, "r") as f:
                data = yaml.safe_load(f)
            return cls(**data)
        elif path.endswith(".json"):
            with open(path, "r") as f:
                data = json.load(f)
            return cls(**data)
        else:
            raise ValueError("Unsupported file format. Use .json or .yaml")
