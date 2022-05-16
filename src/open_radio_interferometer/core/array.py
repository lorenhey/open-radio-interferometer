import json
from typing import List, Dict, Optional
from pydantic import BaseModel, Field
import numpy as np
from .antenna import Antenna
from .baseline import Baseline

class Array(BaseModel):
    """
    Represents an array of antennas.
    """
    name: str = Field(..., description="Name of the array")
    latitude: float = Field(0.0, description="Array reference latitude in degrees")
    longitude: float = Field(0.0, description="Array reference longitude in degrees")
    height: float = Field(0.0, description="Array reference height in meters")
    antennas: List[Antenna] = Field(default_factory=list, description="List of antennas in the array")
    
    def get_baselines(self, include_autos: bool = False) -> List[Baseline]:
        """
        Generates all baselines for the array.
        """
        baselines = []
        n_ant = len(self.antennas)
        for i in range(n_ant):
            for j in range(i, n_ant):
                if not include_autos and i == j:
                    continue
                # For cross baselines, p=antennas[i] and q=antennas[j]
                # Convention: baseline pq is p - q
                baselines.append(Baseline(ant1=self.antennas[i], ant2=self.antennas[j]))
        return baselines

    @classmethod
    def from_file(cls, path: str) -> "Array":
        """Loads an array from a JSON or YAML file."""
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
            raise ValueError("Unsupported file format for array. Use .json or .yaml")

    def to_file(self, path: str):
        """Saves the array to a JSON or YAML file."""
        if path.endswith(".yaml") or path.endswith(".yml"):
            import yaml
            with open(path, "w") as f:
                yaml.dump(self.model_dump(), f)
        elif path.endswith(".json"):
            with open(path, "w") as f:
                json.dump(self.model_dump(), f, indent=4)
        else:
            raise ValueError("Unsupported file format for array. Use .json or .yaml")
