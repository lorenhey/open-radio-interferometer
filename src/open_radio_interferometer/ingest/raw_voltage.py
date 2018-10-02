import numpy as np
import json
from pydantic import BaseModel, Field
from typing import Optional, List, Tuple
from ..core.array import Array
from ..core.antenna import Antenna

class RawVoltageManifest(BaseModel):
    """
    Metadata for a raw voltage capture file.
    """
    sample_rate: float = Field(..., description="Sample rate in Hz")
    center_frequency: float = Field(..., description="Center frequency in Hz")
    start_time: str = Field(..., description="Start time (ISOT, UTC)")
    dtype: str = Field(..., description="Data type (e.g., 'complex64', 'int8')")
    endianness: str = Field("little", description="'little' or 'big'")
    iq_convention: str = Field("I+jQ", description="Convention: 'I+jQ' or 'I-jQ'")
    antenna_name: str = Field(..., description="Antenna name")
    polarization: str = Field(..., description="Polarization (e.g., 'X', 'Y', 'R', 'L')")
    file_path: str = Field(..., description="Path to the raw binary file")
    
    @classmethod
    def from_file(cls, path: str) -> "RawVoltageManifest":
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
            raise ValueError("Unsupported format")

class RawVoltageStream:
    def __init__(self, manifest: RawVoltageManifest):
        self.manifest = manifest
        self.dt = np.dtype(manifest.dtype)
        if manifest.endianness == 'big':
            self.dt = self.dt.newbyteorder('>')
        
    def read_block(self, start_sample: int, num_samples: int) -> np.ndarray:
        """
        Reads a block of complex voltages.
        """
        itemsize = self.dt.itemsize
        offset = start_sample * itemsize
        
        # Read from file
        with open(self.manifest.file_path, "rb") as f:
            f.seek(offset)
            raw = f.read(num_samples * itemsize)
            
        data = np.frombuffer(raw, dtype=self.dt).copy()
        
        if self.dt == np.int8 or self.dt == np.int16:
            # Need to separate I and Q if interleaved.
            # Assuming complex is stored as interleaved I, Q if integer type.
            # Usually users write complex ints. We need to handle this based on definition.
            # For simplicity, if it's complex64 or complex128, numpy handles it.
            # If it's real integers, we assume I,Q interleaved.
            if not np.issubdtype(self.dt, np.complexfloating):
                # Interleaved
                data = data.astype(np.float32).view(np.complex64)
                
        if self.manifest.iq_convention == "I-jQ":
            data = np.conj(data)
            
        return data
