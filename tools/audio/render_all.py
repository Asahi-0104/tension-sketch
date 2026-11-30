"""
render_all.py: builds every audio file of every track from the song files.

    python tools/audio/render_all.py                  all four tracks
    python tools/audio/render_all.py house_loop_v3    only the tracks you name

For each track it writes (section 10.4 of the specification):
  tools/audio/out/<track>/stems/*.wav   the seven layer recordings, for tension.py
  tools/audio/out/<track>/app/*.wav     exact-length WAV masters of the 9 app recordings
  assets/audio/<track>/*.m4a            the 9 recordings the app ships (AAC)

The steps for one track:
  1. turn the song's events into seven mono layers (synth.py does the sound);
  2. add the layers up into the eight versions (no move ... all three moves);
  3. find the loudest sample of any version and choose ONE master gain from it,
     so the loudest version peaks at -1 dBFS and every file keeps its relative level;
  4. write the layers and the app recordings with that gain.
The layer recordings are therefore exactly the layers of the shipped mix:
full = hihats + bass + melody + chords, sample for sample.
"""

import os
import shutil
import subprocess
import sys
import time

import numpy as np

import songs
import synth

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
OUT_DIR = os.path.join(REPO_ROOT, "tools", "audio", "out")
ASSETS_DIR = os.path.join(REPO_ROOT, "assets", "audio")

STEM_NAMES = ["hihats", "bass", "melody", "chords", "chords_dominant", "bass_pedal", "fx_sweep"]

# The eight endings of a track: file name, chord move, bass move, sweep move.
VERSIONS = [
    ("last4_before", False, False, False),
    ("last4_c", True, False, False),
    ("last4_b", False, True, False),
    ("last4_s", False, False, True),
    ("last4_cb", True, True, False),
    ("last4_cs", True, False, True),
    ("last4_bs", False, True, True),
    ("last4_cbs", True, True, True),
]
APP_NAMES = ["full"] + [name for name, _, _, _ in VERSIONS]

TARGET_PEAK_DB = -1.0     # peak of the loudest version of a track after the master gain
AAC_BITRATE = "160k"


def stems_dir(track_id):
    return os.path.join(OUT_DIR, track_id, "stems")


def app_dir(track_id):
    return os.path.join(OUT_DIR, track_id, "app")


def assets_dir(track_id):
    return os.path.join(ASSETS_DIR, track_id)


# ---------------------------------------------------------------------------
# From events to layers
# ---------------------------------------------------------------------------

def render_events(song, events):
    """Play a list of events into one empty 16-bar mono layer."""
    layer = np.zeros(synth.loop_samples(song.BPM))
    for event in events:
        bar_index = event["bar"] - 1
        start = synth.step_start(song.BPM, bar_index, event["step"])
        end = synth.step_start(song.BPM, bar_index, event["step"] + event["steps"])
        length = end - start
        if event["kind"] == "hat":
            # Each step has its own noise burst, the same in every bar. Two bars
            # with the same settings are therefore identical, sample for sample.
            sound = synth.noise_burst(length, event["low_hz"], event["high_hz"],
                                      event["decay_ms"], song.SEED + event["step"])
        else:
            sound = np.zeros(length)
            for name in event["names"]:
                sound = sound + synth.tone(synth.note_freq(name), length, event["shape"],
                                           event["cutoff_hz"], event["attack_ms"], event["decay_ms"])
        layer[start:end] += synth.db_to_gain(event["level_db"]) * sound
    return layer


def render_sweep(song):
    """The riser of move 3: silent in bars 1 to 12, rising through bars 13 to 16."""
    layer = np.zeros(synth.loop_samples(song.BPM))
    start = synth.bar_start(song.BPM, 12)
    length = len(layer) - start
    sweep = synth.noise_sweep(length, song.SWEEP["start_hz"], song.SWEEP["end_hz"],
                              song.SWEEP["rise_db"], song.SWEEP["sharpness"],
                              song.SWEEP["fade_in_ms"], song.SEED + 99)
    layer[start:] = synth.db_to_gain(song.SWEEP["level_db"]) * sweep
    return layer


def build_layers(song):
    """The seven layers of a track, before the master gain."""
    return {
        "hihats": render_events(song, song.hihats()),
        "bass": render_events(song, song.bass(pedal=False)),
        "melody": render_events(song, song.melody()),
        "chords": render_events(song, song.chords(dominant=False)),
        "chords_dominant": render_events(song, song.chords(dominant=True)),
        "bass_pedal": render_events(song, song.bass(pedal=True)),
        "fx_sweep": render_sweep(song),
    }


def mix_version(layers, chord_move, bass_move, sweep_move):
    """Add the layers of one version together (all 16 bars)."""
    mix = layers["hihats"] + layers["melody"]
    mix = mix + (layers["chords_dominant"] if chord_move else layers["chords"])
    mix = mix + (layers["bass_pedal"] if bass_move else layers["bass"])
    if sweep_move:
        mix = mix + layers["fx_sweep"]
    return mix


def build_track(song):
    """
    Returns (stems, recordings, master_gain).
      stems:      the seven layers with the master gain applied
      recordings: the nine app recordings (mono, exact length, with fades)
    """
    layers = build_layers(song)
    mixes = {name: mix_version(layers, c, b, s) for name, c, b, s in VERSIONS}

    # One master gain per track, taken from the loudest version.
    loudest_peak = max(synth.peak(mix) for mix in mixes.values())
    master_gain = synth.db_to_gain(TARGET_PEAK_DB) / loudest_peak

    stems = {name: layers[name] * master_gain for name in STEM_NAMES}

    start = synth.bar_start(song.BPM, 12)              # first sample of bar 13
    length = synth.last4_samples(song.BPM)
    recordings = {"full": synth.fade_edges(mixes["last4_before"] * master_gain)}
    for name, _, _, _ in VERSIONS:
        recordings[name] = synth.fade_edges(mixes[name][start:start + length] * master_gain)
    return stems, recordings, master_gain


# ---------------------------------------------------------------------------
# Writing files
# ---------------------------------------------------------------------------

def find_ffmpeg():
    """ffmpeg from PATH if it is installed, otherwise the one inside the imageio-ffmpeg package."""
    on_path = shutil.which("ffmpeg")
    if on_path:
        return on_path
    import imageio_ffmpeg
    return imageio_ffmpeg.get_ffmpeg_exe()


def encode_m4a(wav_path, m4a_path):
    """Encode one WAV master as AAC in an .m4a file. The bitexact flags keep the output repeatable."""
    command = [find_ffmpeg(), "-y", "-loglevel", "error", "-i", wav_path,
               "-map_metadata", "-1", "-fflags", "+bitexact", "-flags:a", "+bitexact",
               "-c:a", "aac", "-b:a", AAC_BITRATE, "-ar", str(synth.SAMPLE_RATE), "-ac", "2",
               "-movflags", "+faststart", m4a_path]
    subprocess.run(command, check=True)


def render_track(track_id, encode=True):
    """Build one track and write its files. With encode=False only tools/audio/out is written."""
    song = songs.load_song(track_id)
    stems, recordings, master_gain = build_track(song)

    os.makedirs(stems_dir(track_id), exist_ok=True)
    os.makedirs(app_dir(track_id), exist_ok=True)
    for name in STEM_NAMES:
        synth.write_stem_wav(os.path.join(stems_dir(track_id), name + ".wav"), stems[name])
    for name in APP_NAMES:
        synth.write_master_wav(os.path.join(app_dir(track_id), name + ".wav"), recordings[name])

    if encode:
        os.makedirs(assets_dir(track_id), exist_ok=True)
        for name in APP_NAMES:
            encode_m4a(os.path.join(app_dir(track_id), name + ".wav"),
                       os.path.join(assets_dir(track_id), name + ".m4a"))
    return master_gain


def out_files_exist(track_id):
    """True if every layer recording and every WAV master of a track is on disk."""
    paths = [os.path.join(stems_dir(track_id), name + ".wav") for name in STEM_NAMES]
    paths += [os.path.join(app_dir(track_id), name + ".wav") for name in APP_NAMES]
    return all(os.path.isfile(path) for path in paths)


def chosen_tracks(arguments):
    """The track ids given on the command line, or all four."""
    for track_id in arguments:
        if track_id not in songs.TRACK_IDS:
            sys.exit("Unknown track id: " + track_id + ". Known: " + ", ".join(songs.TRACK_IDS))
    return arguments if arguments else songs.TRACK_IDS


def main():
    for track_id in chosen_tracks(sys.argv[1:]):
        started = time.time()
        master_gain = render_track(track_id, encode=True)
        print("%-18s rendered in %4.1f s, master gain %+5.1f dB"
              % (track_id, time.time() - started, synth.gain_to_db(master_gain)))


if __name__ == "__main__":
    main()
