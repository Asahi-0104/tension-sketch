"""
tension.py: reads the layer recordings and writes src/data/tracks/<track>.json.

    python tools/audio/tension.py                  all four tracks
    python tools/audio/tension.py house_loop_v3    only the tracks you name
    python tools/audio/tension.py --measurements   also print the raw measurements

For each layer recording and each bar it measures three things (section 10.5):
  loudness    the average (RMS) level of the bar in dB,          mapped to 0..1
  brightness  the spectral centroid of the bar, on a log scale,  mapped to 0..1
  density     the number of note onsets in the bar,              mapped to 0..1
and combines them:
  raw   = W_LOUDNESS * loudness + W_BRIGHTNESS * brightness + W_DENSITY * density
  value = round(SCALE * raw)          (a silent bar gives 0)

The constants below are the same for every layer, every track and every move.
Never type tension numbers by hand: change the audio or these constants and
run this script again.
"""

import json
import os
import re
import sys

import numpy as np

import render_all
import songs
import synth

# ---------------------------------------------------------------------------
# The shared constants
# ---------------------------------------------------------------------------

LOUDNESS_FLOOR_DB = -38.0       # a bar at or below this RMS level has loudness 0
LOUDNESS_CEILING_DB = -6.0      # a bar at or above this RMS level has loudness 1
BRIGHTNESS_LOW_HZ = 200.0       # a centroid at or below this has brightness 0
BRIGHTNESS_HIGH_HZ = 12800.0    # a centroid at or above this has brightness 1 (6 octaves higher)
FULL_BAR_ONSETS = 16            # a full 16th-note bar has density 1
W_LOUDNESS = 0.4
W_BRIGHTNESS = 0.17
W_DENSITY = 0.43
SCALE = 53.0                    # chosen once: largest bar total of any track with all moves <= 100
SILENCE_DB = -80.0              # a bar below this RMS level counts as silent

# The onset counter (see count_onsets).
ONSET_WINDOW = 2048             # samples per level measurement (46 ms)
ONSET_HOP = 256                 # the window moves on by this many samples (6 ms)
ONSET_RISE_DB = 9.0             # a note starts where the level jumps by at least this much
ONSET_MIN_DB = -60.0            # ... and reaches at least this level
ONSET_MIN_GAP = 10              # two onsets are at least 10 hops (58 ms) apart

CONSTANTS = {
    "loudnessFloorDb": LOUDNESS_FLOOR_DB,
    "loudnessCeilingDb": LOUDNESS_CEILING_DB,
    "brightnessLowHz": BRIGHTNESS_LOW_HZ,
    "brightnessHighHz": BRIGHTNESS_HIGH_HZ,
    "fullBarOnsets": FULL_BAR_ONSETS,
    "weightLoudness": W_LOUDNESS,
    "weightBrightness": W_BRIGHTNESS,
    "weightDensity": W_DENSITY,
    "scale": SCALE,
    "silenceDb": SILENCE_DB,
    "onsetWindowSamples": ONSET_WINDOW,
    "onsetHopSamples": ONSET_HOP,
    "onsetRiseDb": ONSET_RISE_DB,
    "onsetMinDb": ONSET_MIN_DB,
    "onsetMinGapHops": ONSET_MIN_GAP,
}

TRACKS_DIR = os.path.join(render_all.REPO_ROOT, "src", "data", "tracks")
LAYER_NAMES = [("hihats", "Hi-hats"), ("bass", "Bass"), ("melody", "Melody"), ("chords", "Chords")]


# ---------------------------------------------------------------------------
# The three measurements
# ---------------------------------------------------------------------------

def spectral_centroid_hz(samples):
    """
    The "centre of gravity" of the spectrum of one bar: the average frequency,
    weighted by how strong each frequency is. A brighter sound has a higher centroid.
    """
    strengths = np.abs(np.fft.rfft(samples))
    frequencies = np.fft.rfftfreq(len(samples), 1.0 / synth.SAMPLE_RATE)
    total = float(np.sum(strengths))
    if total == 0.0:
        return 0.0
    return float(np.sum(frequencies * strengths) / total)


def count_onsets(samples, bpm):
    """
    Count the note onsets in each of the 16 bars of a layer recording.

    The level of the recording is measured in a short window that slides along
    it. A note starts where the level in the window is at least ONSET_RISE_DB
    higher than in the window just before it. The same note is not counted
    twice: after an onset the counter waits ONSET_MIN_GAP hops.
    """
    # One window of silence in front, so a note on the very first sample also "jumps".
    padded = np.concatenate([np.zeros(ONSET_WINDOW), samples])
    # Energy of every window, using a running sum of the squared samples.
    running = np.concatenate([[0.0], np.cumsum(np.square(padded))])
    starts = np.arange(0, len(padded) - ONSET_WINDOW, ONSET_HOP)
    energy = (running[starts + ONSET_WINDOW] - running[starts]) / ONSET_WINDOW
    level_db = 10.0 * np.log10(np.maximum(energy, 1e-12))

    lookback = ONSET_WINDOW // ONSET_HOP      # compare with the window that ends where this one starts
    counts = [0] * synth.BARS
    last_onset = -ONSET_MIN_GAP
    for i in range(lookback, len(starts)):
        jumped = level_db[i] - level_db[i - lookback] >= ONSET_RISE_DB
        loud_enough = level_db[i] >= ONSET_MIN_DB
        if jumped and loud_enough and i - last_onset >= ONSET_MIN_GAP:
            last_onset = i
            # The onset lies inside this window. The window ends at sample
            # starts[i] of the recording (the padding shifted everything by one
            # window), and that position tells us the bar.
            bar_index = int(starts[i] / synth.samples_per_bar(bpm))
            if bar_index < synth.BARS:
                counts[bar_index] += 1
    return counts


def measure_layer(samples, bpm):
    """Measure every bar of a layer recording. Returns 16 small dictionaries."""
    onsets = count_onsets(samples, bpm)
    measurements = []
    for bar_index in range(synth.BARS):
        bar = samples[synth.bar_start(bpm, bar_index):synth.bar_start(bpm, bar_index + 1)]
        measurements.append({"level_db": synth.rms_db(bar),
                             "centroid_hz": spectral_centroid_hz(bar),
                             "onsets": onsets[bar_index]})
    return measurements


# ---------------------------------------------------------------------------
# From measurements to tension values
# ---------------------------------------------------------------------------

def clamp01(x):
    return min(max(x, 0.0), 1.0)


def tension_value(level_db, centroid_hz, onsets):
    """The tension of one bar of one layer, 0 to 100 (section 10.5, step 4)."""
    if level_db < SILENCE_DB:
        return 0
    loudness = clamp01((level_db - LOUDNESS_FLOOR_DB) / (LOUDNESS_CEILING_DB - LOUDNESS_FLOOR_DB))
    brightness = clamp01(np.log(max(centroid_hz, 1.0) / BRIGHTNESS_LOW_HZ)
                         / np.log(BRIGHTNESS_HIGH_HZ / BRIGHTNESS_LOW_HZ))
    density = clamp01(onsets / FULL_BAR_ONSETS)
    raw = W_LOUDNESS * loudness + W_BRIGHTNESS * brightness + W_DENSITY * density
    return int(np.floor(SCALE * raw + 0.5))     # round half up


def layer_values(samples, bpm):
    """The 16 tension values of one layer recording."""
    return [tension_value(m["level_db"], m["centroid_hz"], m["onsets"]) for m in measure_layer(samples, bpm)]


# ---------------------------------------------------------------------------
# The data file of one track
# ---------------------------------------------------------------------------

def read_stems(track_id):
    """Read the seven layer recordings of a track from tools/audio/out."""
    stems = {}
    for name in render_all.STEM_NAMES:
        path = os.path.join(render_all.stems_dir(track_id), name + ".wav")
        if not os.path.isfile(path):
            sys.exit("Missing " + path + ". Run: python tools/audio/render_all.py")
        stems[name] = synth.read_wav_mono(path)
    return stems


def track_data(song, stems):
    """Build the dictionary of section 8.1 from the layer recordings."""
    values = {name: layer_values(stems[name], song.BPM) for name in render_all.STEM_NAMES}
    return {
        "id": song.TRACK_ID,
        "name": song.TRACK_ID,
        "bars": synth.BARS,
        "bpm": song.BPM,
        "key": {"tonic": song.KEY_TONIC, "mode": song.KEY_MODE},
        "chords": song.CHORDS,
        "durationSec": round(synth.BARS * 240.0 / song.BPM, 2),
        "layers": [{"id": layer_id, "name": label, "values": values[layer_id]}
                   for layer_id, label in LAYER_NAMES],
        "moves": [
            {"id": "chord", "layer": "chords", "bars": [16, 16], "after": values["chords_dominant"],
             "from": song.CHORDS[3], "to": song.DOMINANT},
            {"id": "bass", "layer": "bass", "bars": [13, 16], "after": values["bass_pedal"],
             "note": song.PEDAL},
            {"id": "sweep", "layer": "fx", "bars": [13, 16], "after": values["fx_sweep"]},
        ],
        "generated": {"by": "tools/audio/tension.py", "constants": CONSTANTS},
    }


def to_json_text(data):
    """JSON with two-space indents, but every list of numbers or names on one line."""
    text = json.dumps(data, indent=2)

    def on_one_line(match):
        return re.sub(r"\s+", " ", match.group(0)).replace("[ ", "[").replace(" ]", "]")

    return re.sub(r"\[[^\[\]{}]*\]", on_one_line, text) + "\n"


def write_track(track_id):
    song = songs.load_song(track_id)
    data = track_data(song, read_stems(track_id))
    os.makedirs(TRACKS_DIR, exist_ok=True)
    path = os.path.join(TRACKS_DIR, track_id + ".json")
    with open(path, "w", encoding="ascii", newline="\n") as handle:
        handle.write(to_json_text(data))
    return data


def print_measurements(track_id):
    """The raw numbers behind the values: level in dB, centroid in Hz, onsets, value."""
    song = songs.load_song(track_id)
    stems = read_stems(track_id)
    for name in render_all.STEM_NAMES:
        print("-- %s / %s: bar, level dB, centroid Hz, onsets, value" % (track_id, name))
        for bar_index, m in enumerate(measure_layer(stems[name], song.BPM)):
            value = tension_value(m["level_db"], m["centroid_hz"], m["onsets"])
            print("%3d %7.1f %7.0f %3d %4d" % (bar_index + 1, m["level_db"], m["centroid_hz"], m["onsets"], value))


def main():
    arguments = [a for a in sys.argv[1:] if a != "--measurements"]
    for track_id in render_all.chosen_tracks(arguments):
        data = write_track(track_id)
        if "--measurements" in sys.argv:
            print_measurements(track_id)
        totals = [sum(layer["values"][bar] for layer in data["layers"]) for bar in range(synth.BARS)]
        print("%-18s written, totals bar 1 = %d, bar 16 = %d" % (track_id, totals[0], totals[15]))


if __name__ == "__main__":
    main()
