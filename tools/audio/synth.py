"""
synth.py: the instruments and helpers behind every Tension Sketch loop.

Everything is plain signal processing:
  - a pitched sound is an oscillator, then a low-pass filter, then a volume envelope;
  - a hi-hat is a short burst of band-passed noise;
  - the sweep is noise through a band-pass filter whose centre glides upwards.
Nothing is sampled or downloaded. Noise always comes from a seeded random
generator, so two runs give exactly the same files.

All sounds are mono lists of numbers between -1 and 1 (numpy arrays).
"""

import numpy as np
from scipy import signal
from scipy.io import wavfile

SAMPLE_RATE = 44100      # samples per second
BARS = 16                # every loop is 16 bars of 4/4
STEPS_PER_BAR = 16       # a bar has sixteen 16th-note steps
FADE_MS = 5.0            # fade at the start and end of every app recording
RELEASE_MS = 4.0         # every note fades to zero in its last 4 ms, so nothing clicks


# ---------------------------------------------------------------------------
# Time: where bars and steps start, in samples
# ---------------------------------------------------------------------------

def samples_per_bar(bpm):
    """Length of one bar in samples. A bar has 4 beats, so it lasts 240 / bpm seconds."""
    return 240.0 / bpm * SAMPLE_RATE


def bar_start(bpm, bar_index):
    """First sample of a bar. bar_index 0 is bar 1; bar_index 16 is the end of the loop."""
    return int(round(bar_index * samples_per_bar(bpm)))


def step_start(bpm, bar_index, step):
    """First sample of a 16th-note step inside a bar. step may be a fraction or 16."""
    return int(round((bar_index + step / STEPS_PER_BAR) * samples_per_bar(bpm)))


def loop_samples(bpm):
    """Exact length of the 16-bar loop in samples."""
    return bar_start(bpm, BARS)


def last4_samples(bpm):
    """Exact length of 4 bars in samples (the length of every last4 recording)."""
    return int(round(4 * samples_per_bar(bpm)))


# ---------------------------------------------------------------------------
# Notes and levels
# ---------------------------------------------------------------------------

SEMITONE = {"C": 0, "C#": 1, "Db": 1, "D": 2, "D#": 3, "Eb": 3, "E": 4, "F": 5,
            "F#": 6, "Gb": 6, "G": 7, "G#": 8, "Ab": 8, "A": 9, "A#": 10, "Bb": 10, "B": 11}


def note_number(name):
    """MIDI note number of a name such as 'A2', 'G#3' or 'Bb1'. A4 is 69."""
    letter = name[:-1]
    octave = int(name[-1])
    return 12 * (octave + 1) + SEMITONE[letter]


def note_freq(name):
    """Frequency in Hz of a note name. A4 is 440 Hz; one semitone is a factor of 2^(1/12)."""
    return 440.0 * 2.0 ** ((note_number(name) - 69) / 12.0)


def db_to_gain(db):
    """Turn a level in decibels into a multiplier. 0 dB is 1.0, -6 dB is about 0.5."""
    return 10.0 ** (db / 20.0)


def gain_to_db(gain):
    """Turn a multiplier into decibels. Zero gives a very low number instead of an error."""
    return 20.0 * np.log10(max(gain, 1e-12))


# ---------------------------------------------------------------------------
# Oscillators: waves built from sine harmonics, so they never alias
# ---------------------------------------------------------------------------

MAX_HARMONIC_HZ = 16000.0   # no harmonic above this frequency
MAX_HARMONICS = 64          # and never more than this many


def harmonic_wave(freq_hz, n_samples, shape):
    """
    A saw, square or triangle wave as a sum of sine waves (its Fourier series).
      saw:      every harmonic k, strength 1/k
      square:   odd harmonics only, strength 1/k
      triangle: odd harmonics only, strength 1/k^2, alternating sign
    Each wave is scaled so that its peak is about 1.
    """
    time = np.arange(n_samples) / SAMPLE_RATE
    wave = np.zeros(n_samples)
    k = 1
    while k * freq_hz < MAX_HARMONIC_HZ and k <= MAX_HARMONICS:
        odd = (k % 2 == 1)
        if shape == "saw":
            strength = (2.0 / np.pi) / k
        elif shape == "square":
            strength = (4.0 / np.pi) / k if odd else 0.0
        elif shape == "triangle":
            sign = 1.0 if (k % 4 == 1) else -1.0
            strength = sign * (8.0 / np.pi ** 2) / (k * k) if odd else 0.0
        else:
            raise ValueError("unknown wave shape: " + shape)
        if strength != 0.0:
            wave += strength * np.sin(2.0 * np.pi * k * freq_hz * time)
        k += 1
    return wave


# ---------------------------------------------------------------------------
# Filters and envelopes
# ---------------------------------------------------------------------------

def low_pass(wave, cutoff_hz):
    """Butterworth low-pass filter, 24 dB per octave. A lower cutoff gives a duller tone."""
    if cutoff_hz >= 0.45 * SAMPLE_RATE:
        return wave
    sections = signal.butter(4, cutoff_hz, btype="lowpass", fs=SAMPLE_RATE, output="sos")
    return signal.sosfilt(sections, wave)


def band_pass(wave, low_hz, high_hz):
    """Butterworth band-pass filter: keeps the frequencies between low_hz and high_hz."""
    sections = signal.butter(2, [low_hz, high_hz], btype="bandpass", fs=SAMPLE_RATE, output="sos")
    return signal.sosfilt(sections, wave)


def high_pass(wave, cutoff_hz):
    """Butterworth high-pass filter. Used by check.py to look at what a phone speaker plays."""
    sections = signal.butter(4, cutoff_hz, btype="highpass", fs=SAMPLE_RATE, output="sos")
    return signal.sosfilt(sections, wave)


def pluck_envelope(n_samples, attack_ms, decay_ms):
    """
    Volume shape of one note: a fast straight rise (attack), then an exponential
    fall. decay_ms is the time in which the level falls to 37 percent. The last
    few milliseconds fade to exactly zero, so a note never rings past its end.
    """
    time_ms = np.arange(n_samples) * 1000.0 / SAMPLE_RATE
    rise = np.minimum(time_ms / attack_ms, 1.0)
    fall = np.exp(-np.maximum(time_ms - attack_ms, 0.0) / decay_ms)
    envelope = rise * fall
    release = min(int(RELEASE_MS / 1000.0 * SAMPLE_RATE), n_samples)
    envelope[n_samples - release:] *= np.linspace(1.0, 0.0, release)
    return envelope


# ---------------------------------------------------------------------------
# Instruments
# ---------------------------------------------------------------------------

_tone_cache = {}    # the same note is only computed once
_burst_cache = {}


def tone(freq_hz, n_samples, shape, cutoff_hz, attack_ms, decay_ms):
    """One pitched note at full level: oscillator -> low-pass filter -> envelope."""
    key = (freq_hz, n_samples, shape, cutoff_hz, attack_ms, decay_ms)
    if key not in _tone_cache:
        wave = harmonic_wave(freq_hz, n_samples, shape)
        wave = low_pass(wave, cutoff_hz)
        _tone_cache[key] = wave * pluck_envelope(n_samples, attack_ms, decay_ms)
    return _tone_cache[key]


def noise_burst(n_samples, low_hz, high_hz, decay_ms, seed):
    """
    One hi-hat hit: white noise, band-passed, with a fast fall. The filtered
    noise is scaled to an average (RMS) level of 1 before the envelope, so the
    band only changes the tone and the hit's level only changes the loudness.
    """
    key = (n_samples, low_hz, high_hz, decay_ms, seed)
    if key not in _burst_cache:
        random = np.random.default_rng(seed)
        noise = random.uniform(-1.0, 1.0, n_samples)
        noise = band_pass(noise, low_hz, high_hz)
        noise = noise / np.sqrt(np.mean(noise ** 2))
        _burst_cache[key] = noise * pluck_envelope(n_samples, 1.0, decay_ms)
    return _burst_cache[key]


def noise_sweep(n_samples, start_hz, end_hz, rise_db, sharpness, fade_in_ms, seed):
    """
    The riser: white noise through a band-pass filter whose centre glides from
    start_hz to end_hz, while the level climbs by rise_db. The peak is scaled to 1.

    The filter is a "state variable filter", the simplest filter whose centre
    can move while it runs. It is computed sample by sample, and the noise goes
    through it twice so that little noise is left outside the band.
    A band-pass at a higher centre lets more noise through, so the sweep also
    gets a little louder by itself as it rises.
    """
    random = np.random.default_rng(seed)
    noise = random.uniform(-1.0, 1.0, n_samples)
    position = np.arange(n_samples) / n_samples             # 0 at the start, almost 1 at the end
    centre_hz = start_hz * (end_hz / start_hz) ** position  # equal musical steps per second
    tuning = 2.0 * np.sin(np.pi * centre_hz / SAMPLE_RATE)  # filter coefficient for each sample
    damping = 1.0 / sharpness                               # more damping = wider band

    # Plain Python lists are faster than numpy arrays inside a sample-by-sample loop.
    noise_list = noise.tolist()
    tuning_list = tuning.tolist()
    filtered = [0.0] * n_samples
    low1 = 0.0
    band1 = 0.0
    low2 = 0.0
    band2 = 0.0
    for i in range(n_samples):
        f = tuning_list[i]
        # First filter: band-pass of the noise.
        low1 = low1 + f * band1
        high1 = noise_list[i] - low1 - damping * band1
        band1 = band1 + f * high1
        # Second filter: band-pass of the first one's output, for steeper edges.
        low2 = low2 + f * band2
        high2 = band1 - low2 - damping * band2
        band2 = band2 + f * high2
        filtered[i] = band2
    sweep = np.array(filtered)

    level_db = -rise_db * (1.0 - position)                  # from -rise_db up to 0 dB
    sweep = sweep * 10.0 ** (level_db / 20.0)
    sweep = sweep / np.max(np.abs(sweep))

    fade_in = min(int(fade_in_ms / 1000.0 * SAMPLE_RATE), n_samples)
    sweep[:fade_in] *= np.linspace(0.0, 1.0, fade_in)       # start from silence
    release = int(RELEASE_MS / 1000.0 * SAMPLE_RATE)
    sweep[n_samples - release:] *= np.linspace(1.0, 0.0, release)   # stop cleanly at the end
    return sweep


# ---------------------------------------------------------------------------
# Measuring and file helpers
# ---------------------------------------------------------------------------

def peak(samples):
    """Largest absolute sample value."""
    return float(np.max(np.abs(samples))) if len(samples) else 0.0


def rms_db(samples):
    """Average (RMS) level in dB relative to full scale. Silence gives -240 dB."""
    if len(samples) == 0:
        return -240.0
    return gain_to_db(float(np.sqrt(np.mean(np.square(samples)))))


def fade_edges(samples):
    """Return a copy with a 5 ms fade-in and fade-out."""
    faded = np.array(samples, dtype=float)
    n = int(FADE_MS / 1000.0 * SAMPLE_RATE)
    faded[:n] *= np.linspace(0.0, 1.0, n)
    faded[len(faded) - n:] *= np.linspace(1.0, 0.0, n)
    return faded


def write_stem_wav(path, mono):
    """Layer recording for the tension script: mono, 32-bit float, exactly as synthesised."""
    wavfile.write(path, SAMPLE_RATE, mono.astype(np.float32))


def write_master_wav(path, mono):
    """App recording master: 16-bit stereo. Both channels carry the same signal."""
    integers = np.round(np.clip(mono, -1.0, 1.0) * 32767.0).astype(np.int16)
    wavfile.write(path, SAMPLE_RATE, np.column_stack([integers, integers]))


def read_wav_mono(path):
    """Read a WAV file as mono numbers between -1 and 1 (stereo is averaged)."""
    rate, data = wavfile.read(path)
    if rate != SAMPLE_RATE:
        raise ValueError(path + " is not 44.1 kHz")
    if data.dtype == np.int16:
        samples = data.astype(float) / 32767.0
    else:
        samples = data.astype(float)
    if samples.ndim == 2:
        samples = samples.mean(axis=1)
    return samples
