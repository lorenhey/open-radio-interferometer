import numpy as np
from typing import Tuple

def fft_channelizer(data: np.ndarray, num_channels: int, window: str = 'none') -> np.ndarray:
    """
    Simple FFT channelizer.
    Splits the 1D data into blocks of `num_channels`, applies window, and takes FFT.
    Returns array of shape (num_blocks, num_channels).
    """
    num_blocks = len(data) // num_channels
    if num_blocks == 0:
        raise ValueError(f"Data length {len(data)} is shorter than num_channels {num_channels}")
        
    truncated_data = data[:num_blocks * num_channels]
    blocks = truncated_data.reshape((num_blocks, num_channels))
    
    if window != 'none':
        import scipy.signal
        win = scipy.signal.get_window(window, num_channels)
        blocks = blocks * win
        
    # FFT and shift to place 0 Hz in center
    spectra = np.fft.fftshift(np.fft.fft(blocks, axis=1), axes=1)
    return spectra

def calculate_channel_frequencies(center_frequency: float, sample_rate: float, num_channels: int) -> np.ndarray:
    """
    Calculates the exact frequencies of each channel after fftshift.
    """
    # np.fft.fftfreq returns [0, 1, ..., n/2-1, -n/2, ..., -1] * fs / n
    # fftshift rearranges to [-n/2, ..., -1, 0, 1, ..., n/2-1] * fs / n
    freqs = np.fft.fftshift(np.fft.fftfreq(num_channels, d=1.0/sample_rate))
    return center_frequency + freqs
