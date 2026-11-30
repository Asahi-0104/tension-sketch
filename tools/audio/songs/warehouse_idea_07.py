"""
warehouse_idea_07: 122 BPM, D minor, chords Dm Bb F C.

The story of this loop (section 8.2): the melody builds and levels off at
bar 10. It starts with two notes per bar and grows into a busy arpeggio, while
it gets louder and its filter opens. Hi-hats, bass and chords play the same
kind of bar all the way.
"""

from songs import hat, note, ramp, ramp_hz

TRACK_ID = "warehouse_idea_07"
BPM = 122
KEY_TONIC = "D"
KEY_MODE = "minor"
CHORDS = ["Dm", "Bb", "F", "C"]    # one chord per bar, repeating every 4 bars
DOMINANT = "A"                     # root of the Dominant (V) chord, A major
PEDAL = "A"                        # the note the bass holds in move 2
SEED = 700                         # start value for all noise in this track

CHORD_NOTES = {"Dm": ["A3", "D4", "F4"], "Bb": ["Bb3", "D4", "F4"],
               "F": ["A3", "C4", "F4"], "C": ["G3", "C4", "E4"]}
DOMINANT_NOTES = ["A3", "C#4", "E4"]      # A major. C# is the leading note to D.
BASS_NOTES = {"Dm": "D3", "Bb": "Bb2", "F": "F2", "C": "C3"}
PEDAL_NOTE = "A2"

# The melody is an arpeggio: on every step it plays one of four notes of the
# bar's chord. ARPEGGIO says which of the four (0 is the lowest) on each step.
MELODY_TONES = {"Dm": ["D5", "F5", "A5", "D6"], "Bb": ["D5", "F5", "Bb5", "D6"],
                "F": ["C5", "F5", "A5", "C6"], "C": ["C5", "E5", "G5", "C6"]}
ARPEGGIO = [0, 1, 2, 3, 2, 1, 2, 3, 0, 1, 2, 3, 2, 1, 3, 2]

# Instrument settings that never change.
BASS_SOUND = {"shape": "saw", "attack_ms": 3.0, "decay_ms": 90.0}
MELODY_SOUND = {"shape": "saw", "attack_ms": 2.0, "decay_ms": 45.0}
CHORD_SOUND = {"shape": "square", "attack_ms": 3.0, "decay_ms": 70.0}


def chord_of_bar(bar):
    """The chord name of a bar: bars 1, 5, 9, 13 play the first chord, and so on."""
    return CHORDS[(bar - 1) % 4]


# --- Hi-hats: the same pattern in every bar -----------------------------------

HAT_STEPS = [2, 6, 7, 10, 14, 15]
HAT_LEVEL_DB = -20.5
HAT_LOW_HZ = 5500.0
HAT_HIGH_HZ = 11000.0


def hihats():
    events = []
    for bar in range(1, 17):
        for step in HAT_STEPS:
            if step % 4 == 2:        # off-beat: the loud, longer "open" hat
                events.append(hat(bar, step, HAT_LEVEL_DB, HAT_LOW_HZ, HAT_HIGH_HZ, 30.0))
            else:                    # the other hits: closed hat
                events.append(hat(bar, step, HAT_LEVEL_DB - 3.0, HAT_LOW_HZ, HAT_HIGH_HZ, 20.0))
    return events


# --- Bass: four notes per bar on the root of each chord -----------------------

BASS_STEPS = [0, 3, 8, 11]
BASS_LEVEL_DB = -10.0
BASS_CUTOFF_HZ = 500.0
# Move 2, bars 13 to 16: the pedal note gets louder and its filter opens, bar by bar.
PEDAL_EXTRA_DB = {13: 1.8, 14: 3.2, 15: 5.0, 16: 6.8}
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


# --- Melody: the layer that builds --------------------------------------------

# The order in which steps join in: the beats first, then the off-beats, then
# the 16th notes in between.
MELODY_STEP_ORDER = [0, 8, 4, 12, 6, 14, 2, 10, 3, 11, 7, 15]
# Notes per bar: one more each bar, the full arpeggio from bar 10.
MELODY_NOTE_COUNT = [2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 12, 12, 12, 12, 12, 12]
MELODY_LEVEL_OFF_BAR = 10


def melody():
    events = []
    for bar in range(1, 17):
        # The melody gets louder and its filter opens until bar 10.
        level_db = ramp(bar, MELODY_LEVEL_OFF_BAR, -15.3, -14.3)
        cutoff_hz = ramp_hz(bar, MELODY_LEVEL_OFF_BAR, 1300.0, 4000.0)
        tones = MELODY_TONES[chord_of_bar(bar)]
        for step in sorted(MELODY_STEP_ORDER[:MELODY_NOTE_COUNT[bar - 1]]):
            events.append(note(bar, step, 0.8, [tones[ARPEGGIO[step]]], MELODY_SOUND, level_db, cutoff_hz))
    return events


# --- Chords: three short stabs per bar ----------------------------------------

CHORD_STEPS = [2, 6, 12]
CHORD_LEVEL_DB = -19.0             # per note of the chord
CHORD_CUTOFF_HZ = 1200.0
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
         "level_db": -23.0}                     # peak level at the very end
