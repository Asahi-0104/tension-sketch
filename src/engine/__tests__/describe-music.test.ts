// Tests of the generated wording (specification, section 13), the music helpers
// and the curve labels (section 9.7).

import { prototypeCurves, prototypeExampleTrack as house } from '@/data/fixtures/prototypeExample';

import {
  coachNote,
  compareButtonLabel,
  describeCurve,
  findBuilders,
  formatTime,
  glossaryExamples,
  hearZoneLabel,
  levelOffBar,
  liftTitle,
  moveWording,
  scoreTitle,
  secondsPerBar,
  stripContent,
  trackLine,
  zonePhrase,
  zoneTag,
} from '../describe';
import {
  chordRoot,
  chordsOfKey,
  dominantRoot,
  dominantTriad,
  homeChord,
  keyName,
  keyOptions,
  leadingNote,
  parseKeyName,
  pedalNote,
} from '../music';
import type { LayerId, TrackData, TrackKey } from '../types';

/** A copy of the fixture in another key, tempo and chord set, with one layer made to build. */
function trackIn(key: TrackKey, bpm: number, chords: string[], builder?: { id: LayerId; levelOff: number }): TrackData {
  const layers = house.layers.map((layer) => {
    // Flat by default, so only the chosen layer builds.
    let values = new Array<number>(16).fill(15);
    if (builder && layer.id === builder.id) {
      values = values.map((_, index) => 8 + 2 * Math.min(index + 1, builder.levelOff));
    }
    return { ...layer, values };
  });
  return { ...house, key, bpm, chords, layers };
}

const deepGroove = trackIn({ tonic: 'F', mode: 'minor' }, 126, ['Fm', 'Db', 'Ab', 'Eb'], { id: 'bass', levelOff: 8 });
const warehouse = trackIn({ tonic: 'D', mode: 'minor' }, 122, ['Dm', 'Bb', 'F', 'C'], { id: 'melody', levelOff: 10 });
const pianoHouse = trackIn({ tonic: 'C', mode: 'major' }, 120, ['C', 'Am', 'Dm', 'F']);

describe('zone wording (13.1)', () => {
  const cases = [
    { zone: { start: 13, end: 16 }, phrase: 'last 4 bars', tag: 'Last 4 bars', button: 'Lift my last 4 bars', title: 'Lift the last 4 bars', hear: 'Hear your last 4 bars as they are now', score: 'Tension score at bar 16' },
    { zone: { start: 5, end: 8 }, phrase: 'bars 5 to 8', tag: 'Bars 5 to 8', button: 'Lift bars 5 to 8', title: 'Lift bars 5 to 8', hear: 'Hear bars 5 to 8 as they are now', score: 'Tension score at bar 8' },
    { zone: { start: 9, end: 9 }, phrase: 'bar 9', tag: 'Bar 9', button: 'Lift bar 9', title: 'Lift bar 9', hear: 'Hear bar 9 as it is now', score: 'Tension score at bar 9' },
    { zone: { start: 1, end: 16 }, phrase: 'all 16 bars', tag: 'All 16 bars', button: 'Lift all 16 bars', title: 'Lift all 16 bars', hear: 'Hear all 16 bars as they are now', score: 'Tension score at bar 16' },
    { zone: { start: 11, end: 16 }, phrase: 'last 6 bars', tag: 'Last 6 bars', button: 'Lift my last 6 bars', title: 'Lift the last 6 bars', hear: 'Hear your last 6 bars as they are now', score: 'Tension score at bar 16' },
    { zone: { start: 16, end: 16 }, phrase: 'last bar', tag: 'Last bar', button: 'Lift my last bar', title: 'Lift the last bar', hear: 'Hear your last bar as it is now', score: 'Tension score at bar 16' },
    { zone: { start: 2, end: 3 }, phrase: 'bars 2 to 3', tag: 'Bars 2 to 3', button: 'Lift bars 2 to 3', title: 'Lift bars 2 to 3', hear: 'Hear bars 2 to 3 as they are now', score: 'Tension score at bar 3' },
  ];

  test.each(cases)('zone $zone.start to $zone.end reads "$phrase"', (c) => {
    expect(zonePhrase(c.zone)).toBe(c.phrase);
    expect(zoneTag(c.zone)).toBe(c.tag);
    expect(compareButtonLabel(c.zone)).toBe(c.button);
    expect(liftTitle(c.zone)).toBe(c.title);
    expect(hearZoneLabel(c.zone)).toBe(c.hear);
    expect(scoreTitle(c.zone)).toBe(c.score);
  });
});

describe('coach note (13.2)', () => {
  test('house_loop_v3, last 4 bars: the sentence of frame 05', () => {
    expect(coachNote('gap', { start: 13, end: 16 }, house)).toBe(
      'Only your hi-hats build, and they level off at bar 12. Chords, melody and bass just repeat, so the last 4 bars fall short of your curve.',
    );
  });

  test('the builders, the others and the level-off bar come from the data', () => {
    expect(findBuilders(house)).toEqual({ builders: ['hihats'], others: ['chords', 'melody', 'bass'], levelOffAt: 12 });
    expect(levelOffBar(house.layers[0].values)).toBe(12);
    expect(findBuilders(deepGroove)).toEqual({ builders: ['bass'], others: ['chords', 'melody', 'hihats'], levelOffAt: 8 });
  });

  test('a singular builder: "Only your bass builds, and it levels off at bar 8."', () => {
    expect(coachNote('gap', { start: 13, end: 16 }, deepGroove)).toBe(
      'Only your bass builds, and it levels off at bar 8. Chords, melody and hi-hats just repeat, so the last 4 bars fall short of your curve.',
    );
    expect(coachNote('gap', { start: 11, end: 16 }, warehouse)).toBe(
      'Only your melody builds, and it levels off at bar 10. Chords, bass and hi-hats just repeat, so the last 6 bars fall short of your curve.',
    );
  });

  test('two builders are joined with "and" and use the plural', () => {
    const both: TrackData = {
      ...house,
      layers: house.layers.map((layer) =>
        layer.id === 'chords' ? { ...layer, values: house.layers[0].values.map((value) => value + 10) } : layer,
      ),
    };
    expect(coachNote('gap', { start: 13, end: 16 }, both)).toBe(
      'Only your chords and hi-hats build, and they level off at bar 12. Melody and bass just repeat, so the last 4 bars fall short of your curve.',
    );
  });

  test('one bar and all 16 bars read correctly', () => {
    expect(coachNote('gap', { start: 16, end: 16 }, house)).toBe(
      'Only your hi-hats build, and they level off at bar 12. Chords, melody and bass just repeat, so the last bar falls short of your curve.',
    );
    expect(coachNote('gap', { start: 1, end: 16 }, house)).toBe(
      'Only your hi-hats build, and they level off at bar 12. Chords, melody and bass just repeat, so all 16 bars fall short of your curve.',
    );
  });

  test('no layer clearly builds (section 19, default 8)', () => {
    expect(coachNote('gap', { start: 13, end: 16 }, pianoHouse)).toBe('Your last 4 bars fall short of your curve.');
    expect(coachNote('gap', { start: 16, end: 16 }, pianoHouse)).toBe('Your last bar falls short of your curve.');
    expect(coachNote('gap', { start: 1, end: 16 }, pianoHouse)).toBe('All 16 bars fall short of your curve.');
  });

  test('a gap anywhere else: the sentence of frame 18', () => {
    expect(coachNote('gap', { start: 5, end: 8 }, house)).toBe(
      'Bars 5 to 8 rise too slowly for your curve. From bar 9 your track keeps up, so only this part needs a lift.',
    );
    expect(coachNote('gap', { start: 9, end: 9 }, house)).toBe(
      'Bar 9 rises too slowly for your curve. From bar 10 your track keeps up, so only this part needs a lift.',
    );
  });

  test('track above the curve, and already matches', () => {
    expect(coachNote('above', null, house)).toBe(
      'Your track already builds more than you drew, in every bar. Nothing is missing. Draw a bolder curve if you want a stronger build.',
    );
    expect(coachNote('matches', null, house)).toBe(
      'Your track follows your curve within a few points in every bar. There is nothing to fix here.',
    );
  });
});

describe('music, from the key (13.3)', () => {
  // The table of section 13.3: last chord, V, leading note, tonic, home chord, pedal.
  const table: [TrackData, string, string, string, string, string][] = [
    [house, 'E', 'G#', 'A', 'Am', 'E'],
    [deepGroove, 'C', 'E', 'F', 'Fm', 'C'],
    [warehouse, 'A', 'C#', 'D', 'Dm', 'A'],
    [pianoHouse, 'G', 'B', 'C', 'C', 'G'],
  ];

  test.each(table)('%#: V, leading note, tonic, home chord and pedal', (track, v, leading, tonic, home, pedal) => {
    expect(dominantRoot(track.key)).toBe(v);
    expect(leadingNote(track.key)).toBe(leading);
    expect(track.key.tonic).toBe(tonic);
    expect(homeChord(track.key)).toBe(home);
    expect(pedalNote(track.key)).toBe(pedal);
  });

  test('the Dominant (V) major chord has the leading note in the middle', () => {
    expect(dominantTriad(house.key)).toEqual(['E', 'G#', 'B']);
    expect(dominantTriad(deepGroove.key)).toEqual(['C', 'E', 'G']);
    expect(dominantTriad(warehouse.key)).toEqual(['A', 'C#', 'E']);
    expect(dominantTriad(pianoHouse.key)).toEqual(['G', 'B', 'D']);
  });

  test('the six chords of a key, with flats spelled in ASCII', () => {
    expect(chordsOfKey({ tonic: 'A', mode: 'minor' })).toEqual(['Am', 'C', 'Dm', 'Em', 'F', 'G']);
    expect(chordsOfKey({ tonic: 'F', mode: 'minor' })).toEqual(['Fm', 'Ab', 'Bbm', 'Cm', 'Db', 'Eb']);
    expect(chordsOfKey({ tonic: 'D', mode: 'minor' })).toEqual(['Dm', 'F', 'Gm', 'Am', 'Bb', 'C']);
    expect(chordsOfKey({ tonic: 'C', mode: 'major' })).toEqual(['C', 'Dm', 'Em', 'F', 'G', 'Am']);
  });

  test("every built-in track's own chords belong to its key", () => {
    for (const track of [house, deepGroove, warehouse, pianoHouse]) {
      const allowed = chordsOfKey(track.key);
      for (const chord of track.chords) expect(allowed).toContain(chord);
      // The last chord is never the Dominant (V), so move 1 always changes bar 16.
      expect(chordRoot(track.chords[3])).not.toBe(dominantRoot(track.key));
    }
  });

  test('key names, chord roots and the key options', () => {
    expect(keyName(house.key)).toBe('A minor');
    expect(parseKeyName('F minor')).toEqual({ tonic: 'F', mode: 'minor' });
    expect(chordRoot('Am')).toBe('A');
    expect(chordRoot('Db')).toBe('Db');
    expect(chordRoot('Bbm')).toBe('Bb');
    expect(keyOptions([house.key, deepGroove.key, warehouse.key, pianoHouse.key])).toEqual([
      'A minor',
      'C major',
      'E minor',
      'D minor',
      'F minor',
    ]);
  });
});

describe('move wording (13.3)', () => {
  test('house_loop_v3: the wording of frames 12, 13 and 15', () => {
    const w = moveWording(house);
    expect(w.chordLine).toBe('Bar 16: G becomes E major.');
    expect(w.chordReason).toBe(
      "E major has a G#, the note just below A, your track's home note. It leans into A, so the drop feels like arriving.",
    );
    expect(w.chordDetail).toBe('Chords: E major in bar 16');
    expect(w.bassLine).toBe('The bass stays on E for bars 13 to 16.');
    expect(w.bassReason).toBe(
      'E pulls toward A, your home note. Holding it while the chords change makes your ear wait for the drop to land there.',
    );
    expect(w.bassDetail).toBe('Bass: E held, bars 13 to 16');
    expect(w.sweepLine).toBe('A sound that sweeps up through bars 13 to 16.');
    expect(w.sweepDetail).toBe('FX: riser, bars 13 to 16');
  });

  test('the other three tracks get their own notes', () => {
    expect(moveWording(deepGroove).chordLine).toBe('Bar 16: Eb becomes C major.');
    // "an E", not "a E": the article agrees with the note name.
    expect(moveWording(deepGroove).chordReason).toContain('C major has an E, the note just below F');
    expect(moveWording(deepGroove).bassDetail).toBe('Bass: C held, bars 13 to 16');
    expect(moveWording(warehouse).chordLine).toBe('Bar 16: C becomes A major.');
    expect(moveWording(warehouse).chordReason).toContain('A major has a C#, the note just below D');
    expect(moveWording(pianoHouse).chordLine).toBe('Bar 16: F becomes G major.');
    expect(moveWording(pianoHouse).bassLine).toBe('The bass stays on G for bars 13 to 16.');
  });

  test('the Before/After strips', () => {
    expect(stripContent(house)).toEqual({
      chordsBefore: ['Am', 'F', 'C', 'G'],
      chordsAfter: ['Am', 'F', 'C', 'E'],
      bassBefore: ['A', 'F', 'C', 'G'],
      bassAfter: ['E', 'E', 'E', 'E'],
      dropChord: 'Am',
      dropNote: 'A',
    });
    expect(stripContent(deepGroove).bassBefore).toEqual(['F', 'Db', 'Ab', 'Eb']);
    expect(stripContent(deepGroove).chordsAfter).toEqual(['Fm', 'Db', 'Ab', 'C']);
  });
});

describe('numbers and formats (13.4)', () => {
  test('time is m:ss', () => {
    expect(formatTime(15)).toBe('0:15');
    expect(formatTime(30.97)).toBe('0:31');
    expect(formatTime(0)).toBe('0:00');
    expect(formatTime(75.2)).toBe('1:15');
  });

  test('track line and glossary examples', () => {
    expect(trackLine(16, 124, 'A minor')).toBe('16 bars, 124 BPM, A minor');
    expect(secondsPerBar(124)).toBe(2);
    expect(glossaryExamples(house)).toEqual({
      bar: '4 beats of music, about 2 seconds here.',
      key: "A track's home base. Here: A minor, so A is home.",
      dominant: "The chord on a key's 5th note. Here: E major.",
    });
    expect(glossaryExamples(pianoHouse).dominant).toBe("The chord on a key's 5th note. Here: G major.");
  });
});

describe('describing the drawn curve (9.7)', () => {
  test('the four curves of the prototype get the four labels of the prototype', () => {
    expect(describeCurve([...prototypeCurves.peakBeforeDrop])).toEqual({
      label: 'Peak right before the drop',
      dotBars: [16],
      labelBar: 16,
    });
    expect(describeCurve([...prototypeCurves.earlyPeak])).toEqual({
      label: 'First peak at bar 8',
      dotBars: [8, 16],
      labelBar: 8,
    });
    expect(describeCurve([...prototypeCurves.gentleRise])).toEqual({
      label: 'A gentle rise',
      dotBars: [16],
      labelBar: 16,
    });
    expect(describeCurve([...prototypeCurves.levelsOff])).toEqual({
      label: 'Rises, then levels off',
      dotBars: [12],
      labelBar: 12,
    });
  });

  test('a nearly flat curve gets no label', () => {
    const flat = new Array<number>(16).fill(50);
    flat[7] = 53;
    expect(describeCurve(flat).label).toBeNull();
    expect(describeCurve(flat).dotBars).toEqual([]);
  });

  test('a falling curve gets "First peak at bar 1" (section 19, default 11)', () => {
    const steep = Array.from({ length: 16 }, (_, index) => 95 - index * 5);
    expect(describeCurve(steep).label).toBe('First peak at bar 1');
    const slow = Array.from({ length: 16 }, (_, index) => 60 - index * 2);
    expect(describeCurve(slow).label).toBe('First peak at bar 1');
  });

  test('a slow steady rise stays "A gentle rise", even though its last bars are close together', () => {
    const slowRise = Array.from({ length: 16 }, (_, index) => 40 + index);
    expect(describeCurve(slowRise).label).toBe('A gentle rise');
  });

  test('a zigzag is labelled by its first peak', () => {
    const zigzag = [20, 80, 20, 80, 20, 80, 20, 80, 20, 80, 20, 80, 20, 80, 20, 80];
    expect(describeCurve(zigzag).label).toBe('First peak at bar 2');
  });
});
