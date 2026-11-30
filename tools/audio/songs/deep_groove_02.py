"""
deep_groove_02: 126 BPM, F minor, chords Fm Db Ab Eb.

The story of this loop (section 8.2): the bass builds and levels off at bar 8.
It starts with two off-beat notes per bar and grows into a rolling 16th-note
line, while it gets louder and its filter opens. Hi-hats, melody and chords
play the same kind of bar all the way.
"""

from songs import hat, note, ramp, ramp_hz

TRACK_ID = "deep_groove_02"
BPM = 126
KEY_TONIC = "F"
KEY_MODE = "minor"
CHORDS = ["Fm", "Db", "Ab", "Eb"]  # one chord per bar, repeating every 4 bars
DOMINANT = "C"                     # root of the Dominant (V) chord, C major
PEDAL = "C"                        # the note the bass holds in move 2
SEED = 200                         # start value for all noise in this track

CHORD_NOTES = {"Fm": ["Ab3", "C4", "F4"], "Db": ["Ab3", "Db4", "F4"],
               "Ab": ["Ab3", "C4", "Eb4"], "Eb": ["G3", "Bb3", "Eb4"]}
DOMINANT_NOTES = ["G3", "C4", "E4"]       # C major. E is the leading note to F.
BASS_NOTES = {"Fm": "F2", "Db": "Db2", "Ab": "Ab2", "Eb": "Eb2"}
PEDAL_NOTE = "C2"

# The melody: a four-note motif from the F minor scale, shaped to each chord.
MELODY_STEPS = [0, 3, 8, 11]
MELODY_NOTES = {"Fm": ["F4", "Ab4", "C5", "Ab4"], "Db": ["F4", "Ab4", "Db5", "Ab4"],
                "Ab": ["Eb4", "Ab4", "C5", "Ab4"], "Eb": ["Eb4", "G4", "Bb4", "G4"]}

# Instrument settings that never change.
BASS_SOUND = {"shape": "saw", "attack_ms": 3.0, "decay_ms": 60.0}
MELODY_SOUND = {"shape": "triangle", "attack_ms": 2.0, "decay_ms": 80.0}
CHORD_SOUND = {"shape": "saw", "attack_ms": 3.0, "decay_ms": 90.0}


def chord_of_bar(bar):
    """The chord name of a bar: bars 1, 5, 9, 13 play the first chord, and so on."""
    return CHORDS[(bar - 1) % 4]


# --- Hi-hats: eight hits per bar, the same in every bar ----------------------

HAT_STEPS = [0, 2, 4, 6, 8, 10, 12, 14]
HAT_LEVEL_DB = -17.2
HAT_LOW_HZ = 6000.0
HAT_HIGH_HZ = 12000.0


def hihats():
    events = []
    for bar in range(1, 17):
        for step in HAT_STEPS:
            if step % 4 == 2:        # off-beat: the loud, longer "open" hat
                events.append(hat(bar, step, HAT_LEVEL_DB, HAT_LOW_HZ, HAT_HIGH_HZ, 30.0))
            else:                    # on the beat: closed hat
                events.append(hat(bar, step, HAT_LEVEL_DB - 3.0, HAT_LOW_HZ, HAT_HIGH_HZ, 20.0))
    return events


# --- Bass: the layer that builds ----------------------------------------------

# The order in which steps join in: off-beats first, then the beats, then the
# 16th notes that make the line roll.
BASS_STEP_ORDER = [2, 10, 6, 14, 0, 8, 3, 11, 7, 15]
# Notes per bar: one more each bar, the full rolling line from bar 8.
BASS_NOTE_COUNT = [2, 3, 4, 5, 6, 7, 8, 10, 10, 10, 10, 10, 10, 10, 10, 10]
BASS_LEVEL_OFF_BAR = 8
# Move 2, bars 13 to 16: the pedal note gets louder and its filter opens, bar by bar.
PEDAL_EXTRA_DB = {13: 1.0, 14: 2.6, 15: 4.6, 16: 6.2}
PEDAL_CUTOFF_HZ = {13: 1200.0, 14: 1800.0, 15: 2700.0, 16: 4000.0}


def bass(pedal):
    events = []
    for bar in range(1, 17):
        # The bass gets louder and its filter opens until bar 8.
        level_db = ramp(bar, BASS_LEVEL_OFF_BAR, -11.0, -9.0)
        cutoff_hz = ramp_hz(bar, BASS_LEVEL_OFF_BAR, 520.0, 900.0)
        for step in sorted(BASS_STEP_ORDER[:BASS_NOTE_COUNT[bar - 1]]):
            if pedal and bar >= 13:
                events.append(note(bar, step, 0.8, [PEDAL_NOTE], BASS_SOUND,
                                   level_db + PEDAL_EXTRA_DB[bar], PEDAL_CUTOFF_HZ[bar]))
            else:
                events.append(note(bar, step, 0.8, [BASS_NOTES[chord_of_bar(bar)]], BASS_SOUND,
                                   level_db, cutoff_hz))
    return events


# --- Melody: the same four-note motif in every bar ----------------------------

MELODY_LEVEL_DB = -11.0
MELODY_CUTOFF_HZ = 3000.0


def melody():
    events = []
    for bar in range(1, 17):
        names = MELODY_NOTES[chord_of_bar(bar)]
        for step, name in zip(MELODY_STEPS, names):
            events.append(note(bar, step, 2.0, [name], MELODY_SOUND, MELODY_LEVEL_DB, MELODY_CUTOFF_HZ))
    return events


# --- Chords: three short stabs per bar ----------------------------------------

CHORD_STEPS = [3, 6, 12]
CHORD_LEVEL_DB = -14.9             # per note of the chord
CHORD_CUTOFF_HZ = 1100.0
# Move 1, bar 16: the Dominant (V) chord, same rhythm and register, but with an
# accent (louder) and a clearly brighter tone (more open filter).
DOMINANT_EXTRA_DB = 6.5
DOMINANT_CUTOFF_HZ = 5000.0


def chords(dominant):
    events = []
    for bar in range(1, 17):
        for step in CHORD_STEPS:
            if dominant and bar == 16:
                events.append(note(bar, step, 1.5, DOMINANT_NOTES, CHORD_SOUND,
                                   CHORD_LEVEL_DB + DOMINANT_EXTRA_DB, DOMINANT_CUTOFF_HZ))
            else:
                events.append(note(bar, step, 1.5, CHORD_NOTES[chord_of_bar(bar)], CHORD_SOUND,
                                   CHORD_LEVEL_DB, CHORD_CUTOFF_HZ))
    return events


# --- Move 3: the rising sweep over bars 13 to 16 ------------------------------

SWEEP = {"start_hz": 250.0, "end_hz": 2100.0,   # the centre of the noise band glides up
         "rise_db": 2.0,                        # and the level climbs by this much
         "sharpness": 2.0,                      # how narrow the band is
         "fade_in_ms": 500.0,
         "level_db": -18.7}                     # peak level at the very end
