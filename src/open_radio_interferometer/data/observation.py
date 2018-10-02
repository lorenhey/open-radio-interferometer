from pydantic import BaseModel, Field
from typing import Optional
import json

class Observation(BaseModel):
    """
    Represents an interferometric observation.
    """
    array_name: str = Field(..., description="Name of the array used")
    target_name: str = Field(..., description="Name of the observed target")
    phase_center_ra: float = Field(..., description="Phase center Right Ascension (degrees, ICRS)")
    phase_center_dec: float = Field(..., description="Phase center Declination (degrees, ICRS)")
    start_time: str = Field(..., description="Start time (ISOT, UTC)")
    end_time: str = Field(..., description="End time (ISOT, UTC)")
    center_frequency: float = Field(..., description="Center frequency in Hz")
    bandwidth: float = Field(..., description="Total bandwidth in Hz")
    integration_time: float = Field(..., description="Integration time per sample in seconds")
    
    @classmethod
    def from_file(cls, path: str) -> "Observation":
        """Loads an observation from a JSON or YAML file."""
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

    def to_file(self, path: str):
        """Saves the observation to a JSON or YAML file."""
        if path.endswith(".yaml") or path.endswith(".yml"):
            import yaml
            with open(path, "w") as f:
                yaml.dump(self.model_dump(), f)
        elif path.endswith(".json"):
            with open(path, "w") as f:
                json.dump(self.model_dump(), f, indent=4)
        else:
            raise ValueError("Unsupported file format. Use .json or .yaml")
