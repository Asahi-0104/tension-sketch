"""
piano_house_04: 120 BPM, C major, chords C Am Dm F.

The story of this loop (section 8.2): the chords and the hi-hats build
together and level off at bar 12. The piano-style chord stabs get more
frequent, louder and brighter; the hats add hits and get brighter. Bass and
melody play the same kind of bar all the way.
"""

from songs import hat, note, ramp, ramp_hz

TRACK_ID = "piano_house_04"
BPM = 120
KEY_TONIC = "C"
KEY_MODE = "major"
CHORDS = ["C", "Am", "Dm", "F"]    # one chord per bar, repeating every 4 bars
DOMINANT = "G"                     # root of the Dominant (V) chord, G major
PEDAL = "G"                        # the note the bass holds in move 2
SEED = 400                         # start value for all noise in this track

CHORD_NOTES = {"C": ["G3", "C4", "E4"], "Am": ["A3", "C4", "E4"],
               "Dm": ["A3", "D4", "F4"], "F": ["A3", "C4", "F4"]}
DOMINANT_NOTES = ["G3", "B3", "D4"]       # G major. B is the leading note to C.
BASS_NOTES = {"C": "C3", "Am": "A2", "Dm": "D3", "F": "F2"}
PEDAL_NOTE = "G2"

# The melody: a four-note motif from the C major scale, shaped to each chord.
MELODY_STEPS = [2, 5, 10, 13]
MELODY_NOTES = {"C": ["E5", "G5", "E5", "C5"], "Am": ["E5", "A5", "E5", "C5"],
                "Dm": ["D5", "A5", "F5", "D5"], "F": ["C5", "A5", "F5", "C5"]}

# Instrument settings that never change.
BASS_SOUND = {"shape": "saw", "attack_ms": 3.0, "decay_ms": 90.0}
MELODY_SOUND = {"shape": "triangle", "attack_ms": 2.0, "decay_ms": 70.0}
CHORD_SOUND = {"shape": "saw", "attack_ms": 2.0, "decay_ms": 110.0}   # piano-style stab


def chord_of_bar(bar):
    """The chord name of a bar: bars 1, 5, 9, 13 play the first chord, and so on."""
    return CHORDS[(bar - 1) % 4]


LEVEL_OFF_BAR = 12     # both builders, chords and hi-hats, level off here

# --- Hi-hats: the first layer that builds ---------------------------------------

# The order in which steps join in: off-beats first, then the beats, then 16ths.
HAT_STEP_ORDER = [2, 10, 6, 14, 0, 8, 4, 12, 3, 11, 7, 15]
HAT_HITS = [5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 12, 12, 12, 12, 12]


def hihats():
    events = []
    for bar in range(1, 17):
        bar_level_db = ramp(bar, LEVEL_OFF_BAR, -20.2, -18.7)
        low_hz = ramp_hz(bar, LEVEL_OFF_BAR, 4000.0, 6500.0)
        high_hz = ramp_hz(bar, LEVEL_OFF_BAR, 8000.0, 12500.0)
        for step in sorted(HAT_STEP_ORDER[:HAT_HITS[bar - 1]]):
            if step % 4 == 2:        # off-beat: the loud, longer "open" hat
                events.append(hat(bar, step, bar_level_db, low_hz, high_hz, 30.0))
            else:                    # the other hits: closed hat
                events.append(hat(bar, step, bar_level_db - 3.0, low_hz, high_hz, 20.0))
    return events


# --- Bass: four notes per bar on the root of each chord -----------------------

BASS_STEPS = [0, 3, 8, 11]
BASS_LEVEL_DB = -9.3
BASS_CUTOFF_HZ = 500.0
# Move 2, bars 13 to 16: the pedal note gets louder and its filter opens, bar by bar.
PEDAL_EXTRA_DB = {13: 1.5, 14: 3.2, 15: 5.0, 16: 6.8}
PEDAL_CUTOFF_HZ = {13: 700.0, 14: 1000.0, 15: 1500.0, 16: 2200.0}


def bass(pedal):
    events = []
    for bar in range(1, 17):
        for step in BASS_STEPS:
            if pedal and bar >= 13:
                events.append(note(bar, step, 1.5, [PEDAL_NOTE], BASS_SOUND,
                                   BASS_LEVEL_DB + PEDAL_EXTRA_DB[bar], PEDAL_CUTOFF_HZ[bar]))
            else:
                events.append(note(bar, step, 1.5, [BASS_NOTES[chord_of_bar(bar)]], BASS_SOUND,
                                   BASS_LEVEL_DB, BASS_CUTOFF_HZ))
    return events


# --- Melody: the same four-note motif in every bar ----------------------------

MELODY_LEVEL_DB = -13.2
MELODY_CUTOFF_HZ = 3000.0


def melody():
    events = []
    for bar in range(1, 17):
        names = MELODY_NOTES[chord_of_bar(bar)]
        for step, name in zip(MELODY_STEPS, names):
            events.append(note(bar, step, 2.0, [name], MELODY_SOUND, MELODY_LEVEL_DB, MELODY_CUTOFF_HZ))
    return events


# --- Chords: the second layer that builds -------------------------------------

# The order in which the stabs join in.
CHORD_STEP_ORDER = [0, 6, 12, 3, 10, 14, 8]
CHORD_STAB_COUNT = [2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 7, 7, 7, 7, 7]
# Move 1, bar 16: the Dominant (V) chord, same rhythm and register, but with an
# accent (louder) and a clearly brighter tone (more open filter).
DOMINANT_EXTRA_DB = 6.2
DOMINANT_CUTOFF_HZ = 6000.0


def chords(dominant):
    events = []
    for bar in range(1, 17):
        # The stabs get louder and brighter until bar 12.
        level_db = ramp(bar, LEVEL_OFF_BAR, -21.0, -20.0)      # per note of the chord
        cutoff_hz = ramp_hz(bar, LEVEL_OFF_BAR, 900.0, 1600.0)
        for step in sorted(CHORD_STEP_ORDER[:CHORD_STAB_COUNT[bar - 1]]):
            if dominant and bar == 16:
                events.append(note(bar, step, 1.5, DOMINANT_NOTES, CHORD_SOUND,
                                   level_db + DOMINANT_EXTRA_DB, DOMINANT_CUTOFF_HZ))
            else:
                events.append(note(bar, step, 1.5, CHORD_NOTES[chord_of_bar(bar)], CHORD_SOUND,
                                   level_db, cutoff_hz))
    return events


# --- Move 3: the rising sweep over bars 13 to 16 ------------------------------

SWEEP = {"start_hz": 250.0, "end_hz": 2100.0,   # the centre of the noise band glides up
         "rise_db": 2.0,                        # and the level climbs by this much
         "sharpness": 2.0,                      # how narrow the band is
         "fade_in_ms": 500.0,
         "level_db": -21.5}                     # peak level at the very end
