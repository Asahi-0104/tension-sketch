"""
house_loop_v3: the demo track. 124 BPM, A minor, chords Am F C G.

The story of this loop (section 8.2): only the hi-hats build, and they level
off at bar 12. Bass, melody and chords play the same kind of bar all the way.
"""

from songs import hat, note, ramp, ramp_hz

TRACK_ID = "house_loop_v3"
BPM = 124
KEY_TONIC = "A"
KEY_MODE = "minor"
CHORDS = ["Am", "F", "C", "G"]     # one chord per bar, repeating every 4 bars
DOMINANT = "E"                     # root of the Dominant (V) chord, E major
PEDAL = "E"                        # the note the bass holds in move 2
SEED = 300                         # start value for all noise in this track

# The notes of each chord, close together in one register.
CHORD_NOTES = {"Am": ["A3", "C4", "E4"], "F": ["A3", "C4", "F4"],
               "C": ["G3", "C4", "E4"], "G": ["G3", "B3", "D4"]}
DOMINANT_NOTES = ["G#3", "B3", "E4"]      # E major. G# is the leading note to A.
BASS_NOTES = {"Am": "A2", "F": "F2", "C": "C3", "G": "G2"}
PEDAL_NOTE = "E2"

# The melody: a three-note motif from the A minor scale, shaped to each chord.
MELODY_STEPS = [0, 6, 12]
MELODY_NOTES = {"Am": ["A4", "E5", "C5"], "F": ["A4", "F5", "C5"],
                "C": ["G4", "E5", "C5"], "G": ["G4", "D5", "D5"]}

# Instrument settings that never change.
BASS_SOUND = {"shape": "saw", "attack_ms": 3.0, "decay_ms": 90.0}
MELODY_SOUND = {"shape": "square", "attack_ms": 2.0, "decay_ms": 60.0}
CHORD_SOUND = {"shape": "saw", "attack_ms": 3.0, "decay_ms": 70.0}


def chord_of_bar(bar):
    """The chord name of a bar: bars 1, 5, 9, 13 play the first chord, and so on."""
    return CHORDS[(bar - 1) % 4]


# --- Hi-hats: the layer that builds ----------------------------------------

# The order in which the sixteen steps join in. The off-beats come first (the
# classic house hat), then the beats, then the 16th notes in between.
HAT_STEP_ORDER = [2, 10, 6, 14, 0, 8, 4, 12, 3, 11, 7, 15, 1, 9, 5, 13]
# Hits per bar: one more each bar, a full 16th-note bar from bar 12.
HAT_HITS = [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 16, 16, 16, 16]
HAT_LEVEL_OFF_BAR = 12
HAT_DECAY_MS = 40.0     # a soft, shaker-like hit: loud enough on average without sharp peaks


def hihats():
    events = []
    for bar in range(1, 17):
        # Until bar 12 the whole hat layer gets louder, and its noise band opens
        # from a muffled tick (600 to 1650 Hz) to a bright hat (7 to 13 kHz),
        # like a filter that is slowly opened during a build-up.
        bar_level_db = ramp(bar, HAT_LEVEL_OFF_BAR, -25.6, -21.1)
        low_hz = ramp_hz(bar, HAT_LEVEL_OFF_BAR, 600.0, 7000.0)
        high_hz = ramp_hz(bar, HAT_LEVEL_OFF_BAR, 1650.0, 13000.0)
        for step in sorted(HAT_STEP_ORDER[:HAT_HITS[bar - 1]]):
            if step % 4 == 2:        # off-beat: the accent
                events.append(hat(bar, step, bar_level_db, low_hz, high_hz, HAT_DECAY_MS))
            elif step % 4 == 0:      # on the beat: a little softer
                events.append(hat(bar, step, bar_level_db - 1.0, low_hz, high_hz, HAT_DECAY_MS))
            else:                    # in between: softer again
                events.append(hat(bar, step, bar_level_db - 2.0, low_hz, high_hz, HAT_DECAY_MS))
    return events


# --- Bass: off-beat notes on the root of each chord --------------------------

BASS_STEPS = [2, 6, 10, 12, 14]     # the off-beats, plus a push on the fourth beat
BASS_LEVEL_DB = -13.0
BASS_CUTOFF_HZ = 500.0
# Move 2, bars 13 to 16: the pedal note gets louder and its filter opens, bar by bar.
PEDAL_EXTRA_DB = {13: 2.2, 14: 2.9, 15: 3.6, 16: 4.6}
PEDAL_CUTOFF_HZ = {13: 700.0, 14: 1000.0, 15: 1300.0, 16: 1700.0}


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


# --- Melody: the same three-note motif in every bar --------------------------

MELODY_LEVEL_DB = -26.0
MELODY_CUTOFF_HZ = 2500.0


def melody():
    events = []
    for bar in range(1, 17):
        names = MELODY_NOTES[chord_of_bar(bar)]
        for step, name in zip(MELODY_STEPS, names):
            events.append(note(bar, step, 1.5, [name], MELODY_SOUND, MELODY_LEVEL_DB, MELODY_CUTOFF_HZ))
    return events


# --- Chords: short stabs, a little busier towards the end of each 4-bar phrase --

# The same four bars repeat all the way, so the chords layer does not build.
# Inside the four bars the rhythm fills in: the first chord has four stabs and the
# last one six. That is why the track dips a little at bars 5, 9 and 13, where
# each new phrase starts, as house chord patterns often do.
CHORD_STEPS = {"Am": [0, 3, 8, 11],
               "F": [0, 3, 6, 8, 11],
               "C": [0, 3, 8, 11],
               "G": [0, 3, 6, 8, 11, 14]}
CHORD_LEVEL_DB = -17.35            # per note of the chord
# A small accent per chord, on top of the busier rhythm.
CHORD_EXTRA_DB = {"Am": 0.0, "F": 2.5, "C": 2.7, "G": 2.5}
CHORD_CUTOFF_HZ = 1300.0
# Move 1, bar 16: the Dominant (V) chord, same rhythm and register as the chord it
# replaces, but with an accent (louder) and a clearly brighter tone (more open filter).
DOMINANT_EXTRA_DB = 5.5
DOMINANT_CUTOFF_HZ = 5000.0


def chords(dominant):
    events = []
    for bar in range(1, 17):
        chord = chord_of_bar(bar)
        for step in CHORD_STEPS[chord]:
            level_db = CHORD_LEVEL_DB + CHORD_EXTRA_DB[chord]
            if dominant and bar == 16:
                events.append(note(bar, step, 1.5, DOMINANT_NOTES, CHORD_SOUND,
                                   level_db + DOMINANT_EXTRA_DB, DOMINANT_CUTOFF_HZ))
            else:
                events.append(note(bar, step, 1.5, CHORD_NOTES[chord], CHORD_SOUND,
                                   level_db, CHORD_CUTOFF_HZ))
    return events


# --- Move 3: the rising sweep over bars 13 to 16 -----------------------------

SWEEP = {"start_hz": 250.0, "end_hz": 2100.0,   # the centre of the noise band glides up
         "rise_db": 2.0,                       # and the level climbs by this much
         "sharpness": 2.0,                      # how narrow the band is
         "fade_in_ms": 500.0,
         "level_db": -23.0}                     # peak level at the very end
