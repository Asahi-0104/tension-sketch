"""
songs: one file per track, plus the small helpers they share.

A song file is a description, not a synthesiser. It lists "events":
  - a hi-hat hit:  which bar, which 16th step, how loud, how bright, how long;
  - a note or chord: which bar and step, how many steps long, which note names,
    which sound, how loud, how open the filter is.
render_all.py turns the events into audio with the instruments in synth.py.

Bars count from 1 to 16 and steps from 0 to 15, as a musician would count them.
"""

import importlib

# The four tracks of section 8.2 of the specification. The first is the demo track.
TRACK_IDS = ["house_loop_v3", "deep_groove_02", "warehouse_idea_07", "piano_house_04"]

BARS = 16


def load_song(track_id):
    """Import the song file of a track, for example songs/house_loop_v3.py."""
    return importlib.import_module("songs." + track_id)


def ramp(bar, last_bar, start, end):
    """
    A setting that builds: `start` in bar 1, `end` in bar `last_bar`, equal
    steps in between, and exactly `end` in every later bar. Used for levels in dB.
    """
    if bar >= last_bar:
        return end
    return start + (end - start) * (bar - 1) / (last_bar - 1)


def ramp_hz(bar, last_bar, start_hz, end_hz):
    """Like ramp, but for frequencies: equal musical steps (ratios) from bar to bar."""
    if bar >= last_bar:
        return end_hz
    return start_hz * (end_hz / start_hz) ** ((bar - 1) / (last_bar - 1))


def hat(bar, step, level_db, low_hz, high_hz, decay_ms):
    """One hi-hat hit: noise between low_hz and high_hz that dies away in decay_ms."""
    return {"kind": "hat", "bar": bar, "step": step, "steps": 1, "level_db": level_db,
            "low_hz": round(low_hz), "high_hz": round(high_hz), "decay_ms": decay_ms}


def note(bar, step, steps, names, sound, level_db, cutoff_hz):
    """
    One note (names has one entry) or one chord (three entries).
    `steps` is the length in 16th steps. `sound` holds the fixed settings of the
    instrument: wave shape, attack and decay. `cutoff_hz` is the low-pass filter.
    """
    return {"kind": "note", "bar": bar, "step": step, "steps": steps, "names": list(names),
            "shape": sound["shape"], "attack_ms": sound["attack_ms"], "decay_ms": sound["decay_ms"],
            "level_db": level_db, "cutoff_hz": round(cutoff_hz)}


def count_notes(events):
    """How many notes (or chords, or hits) start in each bar. Returns 16 numbers."""
    counts = [0] * BARS
    for event in events:
        counts[event["bar"] - 1] += 1
    return counts
