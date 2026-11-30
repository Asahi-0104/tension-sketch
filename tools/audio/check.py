"""
check.py: prints the tension tables and proves by numbers that audio and data are right.

    python tools/audio/check.py                  all four tracks
    python tools/audio/check.py house_loop_v3    only the tracks you name

It first prints one table per track (the Dev checks screen of the app shows the
same table), then one line per check with PASS or FAIL and the measured
numbers, then ALL CHECKS PASSED or the list of failures. The exit code is 0
when everything passed and 1 otherwise.

Nobody can listen to the files from a script, so the "sound" checks look at
spectra and levels instead (section 10.6 of the specification).

If the layer recordings in tools/audio/out are missing (a fresh clone), they
are rendered first. That writes only tools/audio/out, never the shipped files.
"""

import json
import os
import subprocess
import sys
import time

import numpy as np
from scipy.io import wavfile

import render_all
import songs
import synth
import tension

# The brief of section 8.2: what each track is, and which layer builds until which bar.
BRIEF = {
    "house_loop_v3": {"bpm": 124, "tonic": "A", "mode": "minor",
                      "chords": ["Am", "F", "C", "G"], "builders": {"hihats": 12}},
    "deep_groove_02": {"bpm": 126, "tonic": "F", "mode": "minor",
                       "chords": ["Fm", "Db", "Ab", "Eb"], "builders": {"bass": 8}},
    "warehouse_idea_07": {"bpm": 122, "tonic": "D", "mode": "minor",
                          "chords": ["Dm", "Bb", "F", "C"], "builders": {"melody": 10}},
    "piano_house_04": {"bpm": 120, "tonic": "C", "mode": "major",
                       "chords": ["C", "Am", "Dm", "F"], "builders": {"chords": 12, "hihats": 12}},
}
DEMO_TRACK = "house_loop_v3"
LAYER_IDS = ["hihats", "bass", "melody", "chords"]
PITCH_NAMES = ["C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"]

# Limits used by the checks. They come from sections 8.2, 10.5 and 10.6.
BUILDER_RISE = 8            # a builder rises by at least this much from bar 1 to bar 16
LEVEL_SPREAD = 6            # every other layer stays within this many points
FLAT_ENDING = 7             # totals of bars 13 to 16 stay within this many points (the prototype's example: 7)
PHRASE_DIP_MIN = 4          # demo track: the total steps down by this much where a 4-bar phrase starts...
PHRASE_DIP_MAX = 8          # ...and by no more than this
MIN_GAP = 15                # bar 1 is at least this far below bar 16
MOVE_MIN, MOVE_MAX = 5, 8   # what one move adds in bar 16
ALL_MOVES_MIN, ALL_MOVES_MAX = 15, 22
ONSET_TOLERANCE = 1         # the onset counter may be off by one note in a bar
CLEAR_DB = -30.0            # a changed bar differs from the Before clip by at least this (3 percent)
CLEAR_LAST_BAR_DB = -20.0   # and bar 16 by at least this (10 percent)
PHONE_HZ = 200.0            # phone speakers play little below this
PHONE_SHARE = 0.10          # at least this share of the bass energy lies above it
PHONE_PEAK_DB = -30.0       # and that part peaks at least this high (3 percent of full scale)
M4A_LENGTH_TOLERANCE = 0.03     # seconds
M4A_BAR_LEVEL_DB = 1.0          # every bar of a shipped file is within this level of the same bar of its master
ASSETS_LIMIT_MB = 8.0           # a size budget set by this script, not by the specification

results = []    # every check: (passed, where, name, numbers)


def report(where, name, passed, numbers):
    """Print one check line and remember it for the summary."""
    results.append((passed, where, name, numbers))
    print("%s  %-18s %-28s %s" % ("PASS" if passed else "FAIL", where, name, numbers))


# ---------------------------------------------------------------------------
# The table
# ---------------------------------------------------------------------------

def totals(data, chord_move, bass_move, sweep_move):
    """The 16 bar totals of a track for one combination of moves."""
    layers = {layer["id"]: layer["values"] for layer in data["layers"]}
    moves = {move["id"]: move["after"] for move in data["moves"]}
    result = []
    for bar in range(16):
        total = layers["hihats"][bar] + layers["melody"][bar]
        total += moves["chord"][bar] if chord_move else layers["chords"][bar]
        total += moves["bass"][bar] if bass_move else layers["bass"][bar]
        total += moves["sweep"][bar] if sweep_move else 0
        result.append(total)
    return result


def row(label, numbers):
    """One table row: the label in 8 columns, then every number right-aligned in 4."""
    return "%-8s" % label + "".join("%4d" % number for number in numbers)


def print_table(data):
    key = data["key"]
    print("== %s  %d BPM  %s %s  %s ==" % (data["id"], data["bpm"], key["tonic"], key["mode"],
                                          " ".join(data["chords"])))
    print(row("bar", range(1, 17)))
    for layer in data["layers"]:
        print(row(layer["id"], layer["values"]))
    print(row("total", totals(data, False, False, False)))
    print(row("moves", [13, 14, 15, 16]))
    for _, chord_move, bass_move, sweep_move in render_all.VERSIONS:
        label = ("c" if chord_move else "-") + ("b" if bass_move else "-") + ("s" if sweep_move else "-")
        print(row(label, totals(data, chord_move, bass_move, sweep_move)[12:]))
    print()


# ---------------------------------------------------------------------------
# Checks on the numbers
# ---------------------------------------------------------------------------

def dominant_root(tonic):
    """Pitch class (0 to 11) of the root of V: seven semitones above the tonic."""
    return (synth.SEMITONE[tonic] + 7) % 12


def check_data_file(track_id, on_disk, fresh):
    if on_disk is None:
        report(track_id, "data file", False, "src/data/tracks/%s.json is missing; run tension.py" % track_id)
    elif on_disk == fresh:
        report(track_id, "data file", True, "identical to a fresh run of tension.py on the layer recordings")
    else:
        report(track_id, "data file", False, "differs from a fresh run of tension.py; run tension.py again")


def check_structure(track_id, data):
    """The JSON has the structure of section 8.1 and says what the brief of section 8.2 says."""
    brief = BRIEF[track_id]
    v_name = PITCH_NAMES[dominant_root(brief["tonic"])]
    moves = data["moves"]
    facts = [
        data["id"] == track_id and data["name"] == track_id,
        data["bars"] == 16 and data["bpm"] == brief["bpm"],
        data["key"] == {"tonic": brief["tonic"], "mode": brief["mode"]},
        data["chords"] == brief["chords"],
        data["durationSec"] == round(16 * 240.0 / brief["bpm"], 2),
        [layer["id"] for layer in data["layers"]] == LAYER_IDS,
        [layer["name"] for layer in data["layers"]] == ["Hi-hats", "Bass", "Melody", "Chords"],
        [move["id"] for move in moves] == ["chord", "bass", "sweep"],
        [move["layer"] for move in moves] == ["chords", "bass", "fx"],
        [move["bars"] for move in moves] == [[16, 16], [13, 16], [13, 16]],
        moves[0]["from"] == brief["chords"][3] and moves[0]["to"] == v_name and moves[0]["from"] != v_name,
        moves[1]["note"] == v_name,
        data["generated"] == {"by": "tools/audio/tension.py", "constants": tension.CONSTANTS},
        all(len(layer["values"]) == 16 for layer in data["layers"]),
        all(len(move["after"]) == 16 for move in moves),
    ]
    report(track_id, "structure and brief", all(facts),
           "%d BPM, %s %s, %s, last chord %s -> V %s, pedal %s, %.2f s"
           % (data["bpm"], data["key"]["tonic"], data["key"]["mode"], " ".join(data["chords"]),
              moves[0]["from"], moves[0]["to"], moves[1]["note"], data["durationSec"]))


def level_off_bar(values):
    """The first bar from which every later value is within 1 point of the bar-16 value."""
    bar = 16
    while bar > 1 and abs(values[bar - 2] - values[15]) <= 1:
        bar -= 1
    return bar


def check_numbers(track_id, data):
    layers = {layer["id"]: layer["values"] for layer in data["layers"]}
    after = {move["id"]: move["after"] for move in data["moves"]}
    base = totals(data, False, False, False)
    every_total = [t for _, c, b, s in render_all.VERSIONS for t in totals(data, c, b, s)]

    # Every value is a whole number from 0 to 100 and no total is above 100.
    every_value = [v for values in list(layers.values()) + list(after.values()) for v in values]
    whole = all(isinstance(v, int) for v in every_value)
    report(track_id, "values and totals in range",
           whole and min(every_value) >= 0 and max(every_value) <= 100 and max(every_total) <= 100,
           "values %d to %d, largest total %d" % (min(every_value), max(every_value), max(every_total)))

    # The builders are the layers the brief names, and they level off in the right bar.
    wanted = BRIEF[track_id]["builders"]
    found = {}
    steady = True
    for layer_id in LAYER_IDS:
        values = layers[layer_id]
        if values[15] - values[0] >= BUILDER_RISE:
            found[layer_id] = level_off_bar(values)
            falls = [values[bar] - values[bar - 1] for bar in range(1, found[layer_id])]
            steady = steady and all(step >= -1 for step in falls)
    text = ", ".join("%s +%d levels off at bar %d" % (k, layers[k][15] - layers[k][0], found[k]) for k in found)
    report(track_id, "builders", found == wanted and steady, text if text else "none")

    # Every other layer stays level and is never silent.
    others = [k for k in LAYER_IDS if k not in wanted]
    spreads = {k: max(layers[k]) - min(layers[k]) for k in others}
    report(track_id, "level layers",
           all(spreads[k] <= LEVEL_SPREAD and min(layers[k]) > 0 for k in others),
           ", ".join("%s %d to %d" % (k, min(layers[k]), max(layers[k])) for k in others))

    # The ending is flat, and bar 1 is far enough below it.
    report(track_id, "flat ending, bars 13-16", max(base[12:]) - min(base[12:]) <= FLAT_ENDING,
           "totals %s" % " ".join(str(t) for t in base[12:]))
    report(track_id, "gap for a rising curve", base[15] - base[0] >= MIN_GAP,
           "bar 1 total %d, bar 16 total %d, difference %d" % (base[0], base[15], base[15] - base[0]))

    # What the moves add in bar 16.
    chord_gain = after["chord"][15] - layers["chords"][15]
    bass_gain = after["bass"][15] - layers["bass"][15]
    sweep_gain = after["sweep"][15]
    all_gain = chord_gain + bass_gain + sweep_gain
    report(track_id, "moves in bar 16",
           all(MOVE_MIN <= g <= MOVE_MAX for g in (chord_gain, bass_gain, sweep_gain))
           and ALL_MOVES_MIN <= all_gain <= ALL_MOVES_MAX,
           "chord +%d, bass +%d, sweep +%d, all three +%d (%d -> %d)"
           % (chord_gain, bass_gain, sweep_gain, all_gain, base[15], base[15] + all_gain))

    # No move lowers any bar, and each move changes only its own bars.
    lowest = min(min(after["chord"][bar] - layers["chords"][bar], after["bass"][bar] - layers["bass"][bar],
                     after["sweep"][bar]) for bar in range(16))
    report(track_id, "no move lowers a bar", lowest >= 0, "smallest change in any bar %+d" % lowest)
    report(track_id, "chord move changes bar 16", after["chord"][:15] == layers["chords"][:15] and chord_gain > 0,
           "bars 1-15 unchanged, bar 16 %d -> %d" % (layers["chords"][15], after["chord"][15]))
    bass_after = after["bass"][12:]
    report(track_id, "bass move rises, bars 13-16",
           after["bass"][:12] == layers["bass"][:12] and all(bass_after[i] < bass_after[i + 1] for i in range(3)),
           "bars 1-12 unchanged, then %s (before %s)"
           % (" ".join(str(v) for v in bass_after), " ".join(str(v) for v in layers["bass"][12:])))
    sweep_after = after["sweep"][12:]
    report(track_id, "sweep rises, bars 13-16",
           after["sweep"][:12] == [0] * 12 and sweep_after[0] > 0
           and all(sweep_after[i] < sweep_after[i + 1] for i in range(3)),
           "bars 1-12 are 0, then %s" % " ".join(str(v) for v in sweep_after))


def check_demo_story(data):
    """house_loop_v3 must tell the prototype's story (section 10.5)."""
    layers = {layer["id"]: layer["values"] for layer in data["layers"]}
    base = totals(data, False, False, False)
    hat_steps = [layers["hihats"][bar] - layers["hihats"][bar - 1] for bar in range(1, 12)]
    mean_step = sum(hat_steps) / len(hat_steps)
    # The chords repeat in 4-bar phrases, so the total may dip where a phrase starts.
    # From phrase to phrase it must rise: every bar is higher than the bar four bars before.
    rising = all(base[bar] > base[bar - 4] for bar in range(4, 12))
    report(DEMO_TRACK, "demo: total about 50 to 70s",
           46 <= base[0] <= 54 and 74 <= base[11] <= 79 and rising,
           "bar 1 total %d, bar 12 total %d, each bar up to 12 is above the bar four bars earlier"
           % (base[0], base[11]))
    # The app must give "gap in the last 4 bars" and "gap in bars 5 to 8" reliably for
    # roughly drawn curves (section 14.3). That works when the track steps down a little
    # where a new phrase starts, as the prototype's example does (76 in bar 12, 70 in bar 13).
    steps_down = [base[3] - base[4], base[7] - base[8], base[11] - base[12]]
    report(DEMO_TRACK, "demo: phrase starts dip",
           all(PHRASE_DIP_MIN <= step <= PHRASE_DIP_MAX for step in steps_down),
           "bar 4 to 5: %d, bar 8 to 9: %d, bar 12 to 13: %d (wanted %d to %d)"
           % (steps_down[0], steps_down[1], steps_down[2], PHRASE_DIP_MIN, PHRASE_DIP_MAX))
    # The prototype's story for the score: mid-70s before, mid-90s with all three moves.
    after_all = totals(data, True, True, True)[15]
    report(DEMO_TRACK, "demo: score mid-70s to mid-90s",
           74 <= base[15] <= 79 and 92 <= after_all <= 97,
           "bar 16: %d without moves, %d with all three" % (base[15], after_all))
    report(DEMO_TRACK, "demo: hats +2 per bar",
           all(1 <= step <= 3 for step in hat_steps) and 1.75 <= mean_step <= 2.5,
           "steps bars 1-12: %s, mean %.2f" % (" ".join(str(s) for s in hat_steps), mean_step))


# ---------------------------------------------------------------------------
# Checks on the sound of the layer recordings
# ---------------------------------------------------------------------------

def bar_of(samples, bpm, bar):
    """The samples of one bar (bar counts from 1)."""
    return samples[synth.bar_start(bpm, bar - 1):synth.bar_start(bpm, bar)]


def power_spectrum(samples):
    """Frequencies and the energy at each frequency."""
    power = np.abs(np.fft.rfft(samples)) ** 2
    frequencies = np.fft.rfftfreq(len(samples), 1.0 / synth.SAMPLE_RATE)
    return frequencies, power


def strongest_pitch_classes(samples):
    """The three note names (as numbers 0 to 11, C is 0) that carry the most energy."""
    frequencies, power = power_spectrum(samples)
    keep = (frequencies >= 60.0) & (frequencies <= 5000.0)
    # The nearest note of every frequency: 69 is A4 (440 Hz), 12 notes per octave.
    notes = np.round(69 + 12 * np.log2(frequencies[keep] / 440.0)).astype(int)
    energy = np.bincount(notes % 12, weights=power[keep], minlength=12)
    return set(int(i) for i in np.argsort(energy)[-3:])


def lowest_strong_pitch(samples):
    """
    The lowest strong pitch of one bar of a bass recording, as
    (pitch class, frequency in Hz, share of the energy far below it).

    A bass plays one note at a time, so its lowest strong pitch is the pitch
    of the note. Short bass notes smear into wide hills in the spectrum, and at
    60 to 100 Hz neighbouring notes are only 4 to 6 Hz apart. The harmonics are
    further apart, so every low note from E1 to C4 is tried: the note whose
    first six harmonics hold the most energy is the pitch. The share of the
    energy more than a fourth below that note shows that nothing strong lies
    under it.
    """
    frequencies, power = power_spectrum(samples)
    bin_hz = frequencies[1] - frequencies[0]
    width = max(int(10.0 / bin_hz), 1)                    # smooth over 10 Hz: one note, one hill
    smooth = np.convolve(power, np.ones(width) / width, mode="same")
    best_hz = 0.0
    best_energy = -1.0
    for note in range(28, 61):                            # E1 (41 Hz) to C4 (262 Hz)
        note_hz = 440.0 * 2.0 ** ((note - 69) / 12.0)
        energy = sum(smooth[int(round(k * note_hz / bin_hz))] for k in range(1, 7))
        if energy > best_energy:
            best_hz, best_energy, best_note = note_hz, energy, note
    below = float(np.sum(power[frequencies < 0.75 * best_hz]) / np.sum(power))
    return best_note % 12, best_hz, below


def triad(chord_name):
    """Pitch classes of a chord name such as 'Am' (minor) or 'Db' (major)."""
    minor = chord_name.endswith("m")
    root = synth.SEMITONE[chord_name[:-1] if minor else chord_name]
    return {root, (root + (3 if minor else 4)) % 12, (root + 7) % 12}


def names(pitch_classes):
    return " ".join(PITCH_NAMES[p] for p in sorted(pitch_classes))


def heard_on_phone(samples):
    """
    What a phone speaker keeps of a bar: the part above 200 Hz.
    Returns (share of the bar's energy in that part, peak of that part in dBFS).
    The peak, not the average, says how loud each single note is: a bar with
    two notes is not harder to hear than a bar with ten.
    """
    high = synth.high_pass(samples, PHONE_HZ)
    share = float(np.sum(high ** 2) / np.sum(samples ** 2))
    return share, synth.gain_to_db(synth.peak(high))


def check_sound(track_id, song, stems):
    bpm = song.BPM
    brief = BRIEF[track_id]
    v_root = dominant_root(brief["tonic"])
    v_triad = {v_root, (v_root + 4) % 12, (v_root + 7) % 12}

    # The chords layer really plays the chords the data file names, one per bar.
    heard = [strongest_pitch_classes(bar_of(stems["chords"], bpm, bar)) for bar in range(1, 17)]
    wanted = [triad(brief["chords"][(bar - 1) % 4]) for bar in range(1, 17)]
    report(track_id, "chords follow the brief", heard == wanted,
           "strongest pitches, bars 13-16: %s" % " | ".join(names(h) for h in heard[12:]))

    # Move 1: bar 16 becomes the Dominant (V) major chord, and only bar 16 changes.
    before = strongest_pitch_classes(bar_of(stems["chords"], bpm, 16))
    with_move = strongest_pitch_classes(bar_of(stems["chords_dominant"], bpm, 16))
    same_until_16 = np.array_equal(stems["chords"][:synth.bar_start(bpm, 15)],
                                   stems["chords_dominant"][:synth.bar_start(bpm, 15)])
    report(track_id, "dominant chord in bar 16", with_move == v_triad and with_move != before and same_until_16,
           "strongest pitches %s (V), without the move %s" % (names(with_move), names(before)))

    # Move 2: in bars 13 to 16 the lowest strong pitch is the pedal note. Without
    # the move it is the root of each chord, and bars 1 to 12 are untouched.
    pedal = [lowest_strong_pitch(bar_of(stems["bass_pedal"], bpm, bar)) for bar in range(13, 17)]
    roots = [lowest_strong_pitch(bar_of(stems["bass"], bpm, bar))[0] for bar in range(1, 17)]
    wanted_roots = [synth.SEMITONE[brief["chords"][(bar - 1) % 4].rstrip("m")] for bar in range(1, 17)]
    same_until_13 = np.array_equal(stems["bass"][:synth.bar_start(bpm, 12)],
                                   stems["bass_pedal"][:synth.bar_start(bpm, 12)])
    report(track_id, "pedal note, bars 13-16",
           all(p[0] == v_root and p[2] < 0.10 for p in pedal) and roots == wanted_roots and same_until_13,
           "lowest strong pitch %s (%.1f Hz, at most %.0f%% of the energy far below it), without the move %s"
           % (names({p[0] for p in pedal}), pedal[0][1], 100 * max(p[2] for p in pedal),
              " ".join(PITCH_NAMES[r] for r in roots[12:])))

    # Move 3: the sweep is silent in bars 1 to 12, then level and centroid rise.
    sweep = stems["fx_sweep"]
    silent = synth.peak(sweep[:synth.bar_start(bpm, 12)]) == 0.0
    levels = [synth.rms_db(bar_of(sweep, bpm, bar)) for bar in range(13, 17)]
    centroids = [tension.spectral_centroid_hz(bar_of(sweep, bpm, bar)) for bar in range(13, 17)]
    rising = all(levels[i] < levels[i + 1] and centroids[i] < centroids[i + 1] for i in range(3))
    report(track_id, "sweep rises", silent and rising,
           "bars 1-12 silent, level %s dB, centroid %s Hz"
           % (" ".join("%.1f" % v for v in levels), " ".join("%.0f" % v for v in centroids)))

    # Phone speakers: bass and pedal note have clear energy above 200 Hz in every
    # bar, and the pedal note is at least as loud there as the bass it replaces.
    bass_high = [heard_on_phone(bar_of(stems["bass"], bpm, bar)) for bar in range(1, 17)]
    pedal_high = [heard_on_phone(bar_of(stems["bass_pedal"], bpm, bar)) for bar in range(13, 17)]
    clear = all(share >= PHONE_SHARE and level >= PHONE_PEAK_DB for share, level in bass_high + pedal_high)
    louder = all(pedal_high[i][1] >= bass_high[12 + i][1] for i in range(4))
    report(track_id, "bass audible above 200 Hz", clear and louder,
           "part above 200 Hz: bass at least %.0f%% of its energy, peaks at least %.1f dBFS; "
           "pedal at least %.0f%%, %.1f dBFS, never below the bass it replaces: %s"
           % (100 * min(s for s, _ in bass_high), min(l for _, l in bass_high),
              100 * min(s for s, _ in pedal_high), min(l for _, l in pedal_high), "yes" if louder else "NO"))


def check_onsets(track_id, song, stems):
    """The onset counter of tension.py agrees with the notes the song file really plays."""
    wanted = {
        "hihats": songs.count_notes(song.hihats()),
        "bass": songs.count_notes(song.bass(pedal=False)),
        "melody": songs.count_notes(song.melody()),
        "chords": songs.count_notes(song.chords(dominant=False)),
        "chords_dominant": songs.count_notes(song.chords(dominant=True)),
        "bass_pedal": songs.count_notes(song.bass(pedal=True)),
        "fx_sweep": [0] * 16,       # the sweep is one long sound without notes
    }
    worst = 0
    exact = 0
    for name in render_all.STEM_NAMES:
        counted = tension.count_onsets(stems[name], song.BPM)
        differences = [abs(counted[bar] - wanted[name][bar]) for bar in range(16)]
        worst = max(worst, max(differences))
        exact += differences.count(0)
    report(track_id, "onset counter", worst <= ONSET_TOLERANCE,
           "%d of %d bars counted exactly, largest difference %d note(s)" % (exact, 16 * 7, worst))


# ---------------------------------------------------------------------------
# Checks on the files
# ---------------------------------------------------------------------------

def check_stems_current(track_id, stems, stems_now):
    """The layer recordings on disk are what the song file produces today."""
    worst = max(float(np.max(np.abs(stems[name] - stems_now[name].astype(np.float32))))
                for name in render_all.STEM_NAMES)
    report(track_id, "layer recordings current", worst <= 1e-6,
           "largest difference to a fresh render %.1e%s"
           % (worst, "" if worst <= 1e-6 else "; run render_all.py and tension.py"))


def check_masters(track_id, song, stems):
    """The nine WAV masters: format, exact length, level, fades, and one master gain."""
    bpm = song.BPM
    masters = {}
    format_ok = True
    for name in render_all.APP_NAMES:
        rate, data = wavfile.read(os.path.join(render_all.app_dir(track_id), name + ".wav"))
        format_ok = format_ok and rate == synth.SAMPLE_RATE and data.dtype == np.int16 \
            and data.ndim == 2 and data.shape[1] == 2
        masters[name] = data

    wanted_lengths = {name: synth.last4_samples(bpm) for name in render_all.APP_NAMES}
    wanted_lengths["full"] = synth.loop_samples(bpm)
    report(track_id, "exact lengths",
           format_ok and all(len(masters[name]) == wanted_lengths[name] for name in render_all.APP_NAMES),
           "44.1 kHz 16-bit stereo, full %d samples (%.5f s), each last4 %d samples (%.5f s)"
           % (len(masters["full"]), len(masters["full"]) / synth.SAMPLE_RATE,
              len(masters["last4_cbs"]), len(masters["last4_cbs"]) / synth.SAMPLE_RATE))

    peaks = {name: int(np.max(np.abs(masters[name].astype(int)))) for name in render_all.APP_NAMES}
    levels = {name: synth.rms_db(masters[name][:, 0] / 32767.0) for name in render_all.APP_NAMES}
    loudest = max(peaks, key=peaks.get)
    loudest_db = synth.gain_to_db(peaks[loudest] / 32767.0)
    edges_silent = all(not masters[name][0].any() and not masters[name][-1].any() for name in render_all.APP_NAMES)
    report(track_id, "no clipping, no silence",
           max(peaks.values()) < 32767 and abs(loudest_db - render_all.TARGET_PEAK_DB) <= 0.1
           and min(levels.values()) > -40.0 and edges_silent,
           "loudest peak %.2f dBFS in %s, quietest file %.1f dB RMS, files start and end at zero"
           % (loudest_db, loudest, min(levels.values())))

    # One master gain: every master is the plain sum of its layer recordings.
    start = synth.bar_start(bpm, 12)
    length = synth.last4_samples(bpm)
    fade = int(synth.FADE_MS / 1000.0 * synth.SAMPLE_RATE)
    worst = 0.0
    for name in render_all.APP_NAMES:
        if name == "full":
            wanted = render_all.mix_version(stems, False, False, False)
        else:
            moves = [version[1:] for version in render_all.VERSIONS if version[0] == name][0]
            wanted = render_all.mix_version(stems, *moves)[start:start + length]
        difference = np.abs(wanted * 32767.0 - masters[name][:, 0])[fade:-fade]
        worst = max(worst, float(np.max(difference)))
    report(track_id, "one master gain", worst <= 1.0,
           "every master is the sum of its layer recordings, largest difference %.2f of one 16-bit step" % worst)

    # Each After clip differs clearly from the Before clip in the bars its moves
    # change, and is identical in the others.
    before = masters["last4_before"][:, 0].astype(float)
    edges = [synth.bar_start(bpm, 12 + i) - start for i in range(4)] + [length]
    smallest = 0.0
    smallest_last = 0.0
    identical = True
    for name, chord_move, bass_move, sweep_move in render_all.VERSIONS[1:]:
        clip = masters[name][:, 0].astype(float)
        for i in range(4):
            changed = bass_move or sweep_move or (chord_move and i == 3)
            difference = clip[edges[i]:edges[i + 1]] - before[edges[i]:edges[i + 1]]
            if not changed:
                identical = identical and not difference.any()
                continue
            margin = synth.rms_db(difference) - synth.rms_db(before[edges[i]:edges[i + 1]])
            smallest = min(smallest, margin)
            if i == 3:
                smallest_last = min(smallest_last, margin)
    report(track_id, "clips differ where they should",
           identical and smallest >= CLEAR_DB and smallest_last >= CLEAR_LAST_BAR_DB,
           "unchanged bars identical: %s; weakest changed bar %.1f dB below the clip, weakest bar 16 %.1f dB"
           % ("yes" if identical else "NO", -smallest, -smallest_last))
    return masters


def decode_m4a(path):
    """Decode a shipped .m4a with ffmpeg. Returns stereo float samples, or None if that fails."""
    command = [render_all.find_ffmpeg(), "-loglevel", "error", "-i", path,
               "-f", "f32le", "-ac", "2", "-ar", str(synth.SAMPLE_RATE), "-"]
    result = subprocess.run(command, capture_output=True)
    if result.returncode != 0 or len(result.stdout) == 0:
        return None
    return np.frombuffer(result.stdout, dtype=np.float32).reshape(-1, 2)


def bar_level_error(decoded, master, bpm):
    """
    The largest difference in level, in dB, between a decoded .m4a and its WAV master,
    bar by bar. It ties the content of the shipped file to the master that the sound
    checks were made on: a file with the right length but the wrong bars would fail here.
    """
    bar_length = synth.samples_per_bar(bpm)         # not a whole number of samples
    bars = int(round(len(master) / bar_length))
    worst = 0.0
    for bar in range(bars):
        a = int(round(bar * bar_length))
        b = min(int(round((bar + 1) * bar_length)), len(master))
        if b > len(decoded):
            return 99.0
        worst = max(worst, abs(synth.rms_db(decoded[a:b, 0]) - synth.rms_db(master[a:b, 0] / 32767.0)))
    return worst


def check_shipped(track_id, masters, bpm):
    """Every shipped .m4a decodes to the right length, matches its master bar by bar, and is neither silent nor clipped."""
    length_error = 0.0
    level_error = 0.0
    bar_error = 0.0
    highest_peak = 0.0
    size = 0
    problems = []
    for name in render_all.APP_NAMES:
        path = os.path.join(render_all.assets_dir(track_id), name + ".m4a")
        decoded = decode_m4a(path) if os.path.isfile(path) else None
        if decoded is None:
            problems.append(name + ".m4a missing or unreadable")
            continue
        size += os.path.getsize(path)
        length_error = max(length_error, abs(len(decoded) - len(masters[name])) / synth.SAMPLE_RATE)
        highest_peak = max(highest_peak, synth.peak(decoded))
        level_error = max(level_error, abs(synth.rms_db(decoded[:, 0]) - synth.rms_db(masters[name][:, 0] / 32767.0)))
        bar_error = max(bar_error, bar_level_error(decoded, masters[name], bpm))
    ok = not problems and length_error <= M4A_LENGTH_TOLERANCE and highest_peak < 1.0 and level_error <= 1.0 \
        and bar_error <= M4A_BAR_LEVEL_DB
    report(track_id, "shipped m4a files", ok,
           "; ".join(problems) if problems else
           "9 files, %.0f kB, length within %.1f ms, highest peak %.2f dBFS, level within %.2f dB of the masters, "
           "every bar within %.2f dB"
           % (size / 1000.0, 1000 * length_error, synth.gain_to_db(highest_peak), level_error, bar_error))
    return size


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------

def main():
    started = time.time()
    track_ids = render_all.chosen_tracks(sys.argv[1:])

    # A fresh clone has no tools/audio/out: render the layer recordings first.
    for track_id in track_ids:
        if not render_all.out_files_exist(track_id):
            print("Layer recordings of %s are missing. Rendering them into tools/audio/out first." % track_id)
            render_all.render_track(track_id, encode=False)

    # Read everything and print the tables.
    loaded = {}
    for track_id in track_ids:
        song = songs.load_song(track_id)
        stems = tension.read_stems(track_id)
        fresh = tension.track_data(song, stems)
        path = os.path.join(tension.TRACKS_DIR, track_id + ".json")
        on_disk = None
        if os.path.isfile(path):
            with open(path, "r", encoding="ascii") as handle:
                on_disk = json.load(handle)
        data = on_disk if on_disk is not None else fresh
        loaded[track_id] = (song, stems, fresh, on_disk, data)
        print_table(data)

    # The checks, one line each.
    shipped_bytes = 0
    for track_id in track_ids:
        song, stems, fresh, on_disk, data = loaded[track_id]
        stems_now, _, _ = render_all.build_track(song)
        check_stems_current(track_id, stems, stems_now)
        check_data_file(track_id, on_disk, fresh)
        check_structure(track_id, data)
        check_numbers(track_id, data)
        if track_id == DEMO_TRACK:
            check_demo_story(data)
        check_sound(track_id, song, stems)
        check_onsets(track_id, song, stems)
        masters = check_masters(track_id, song, stems)
        shipped_bytes += check_shipped(track_id, masters, song.BPM)

    # Checks across tracks: one SCALE for all, and no total above 100 (section 10.5).
    largest = {track_id: max(totals(loaded[track_id][4], True, True, True)) for track_id in track_ids}
    text = ", ".join("%s %d" % (track_id, largest[track_id]) for track_id in track_ids)
    report("all tracks", "largest total with all moves", max(largest.values()) <= 100,
           "%s, SCALE %s" % (text, tension.SCALE))
    megabytes = shipped_bytes / 1e6
    report("all tracks", "size of assets/audio", megabytes <= ASSETS_LIMIT_MB,
           "%.2f MB for %d track(s), limit %.0f MB" % (megabytes, len(track_ids), ASSETS_LIMIT_MB))

    print()
    print("%d checks in %.1f s" % (len(results), time.time() - started))
    failures = [(where, name, numbers) for passed, where, name, numbers in results if not passed]
    if not failures:
        print("ALL CHECKS PASSED")
        sys.exit(0)
    print("%d CHECK(S) FAILED:" % len(failures))
    for where, name, numbers in failures:
        print("  %s: %s (%s)" % (where, name, numbers))
    sys.exit(1)


if __name__ == "__main__":
    main()
