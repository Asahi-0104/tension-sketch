// The little music theory the app needs, computed from a track's key
// (specification, section 13.3: "Compute these in src/engine/music.ts from the key.
// Do not type them per track.").
//
// Notes are written with ASCII accidentals: "G#", "Bb".

import type { TrackKey } from './types';

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
/** Semitones above C of each natural note. */
const NATURAL_PITCH = [0, 2, 4, 5, 7, 9, 11];

/** Scale steps as semitones above the home note. */
const SCALE_STEPS = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
};

interface ParsedNote {
  /** 0 = C ... 6 = B */
  letter: number;
  /** 0 to 11 */
  pitch: number;
}

function parseNote(note: string): ParsedNote {
  const letter = LETTERS.indexOf(note[0].toUpperCase());
  if (letter === -1) throw new Error(`Not a note name: ${note}`);
  let accidental = 0;
  for (const mark of note.slice(1)) {
    if (mark === '#') accidental += 1;
    else if (mark === 'b') accidental -= 1;
    else throw new Error(`Not a note name: ${note}`);
  }
  return { letter, pitch: (NATURAL_PITCH[letter] + accidental + 120) % 12 };
}

/**
 * Moves a note up by a number of letter names and a number of semitones, and
 * spells the result correctly. Up a fifth is (4 letters, 7 semitones): A to E, F to C.
 */
function transpose(note: string, letterSteps: number, semitones: number): string {
  const from = parseNote(note);
  const letter = (from.letter + letterSteps) % 7;
  const pitch = (from.pitch + semitones) % 12;
  // How far the wanted pitch is from the natural note of that letter: -1 is a flat, +1 a sharp.
  let accidental = (pitch - NATURAL_PITCH[letter] + 12) % 12;
  if (accidental > 6) accidental -= 12;
  const marks = accidental > 0 ? '#'.repeat(accidental) : 'b'.repeat(-accidental);
  return LETTERS[letter] + marks;
}

/** "A minor", "C major". */
export function keyName(key: TrackKey): string {
  return `${key.tonic} ${key.mode}`;
}

/** Reads "A minor" or "C major" back into a key. */
export function parseKeyName(name: string): TrackKey {
  const [tonic, mode] = name.split(' ');
  if (mode !== 'minor' && mode !== 'major') throw new Error(`Not a key name: ${name}`);
  return { tonic, mode };
}

/** The chord built on the home note: "Am" in A minor, "C" in C major. */
export function homeChord(key: TrackKey): string {
  return key.tonic + (key.mode === 'minor' ? 'm' : '');
}

/** The root of the Dominant (V): the 5th note of the key. E in A minor, G in C major. */
export function dominantRoot(key: TrackKey): string {
  return transpose(key.tonic, 4, 7);
}

/** The pedal note of the bass move is the root of the Dominant (V). */
export function pedalNote(key: TrackKey): string {
  return dominantRoot(key);
}

/** The note just below the home note. It is the middle note of the Dominant (V) major chord. G# in A minor. */
export function leadingNote(key: TrackKey): string {
  return transpose(key.tonic, 6, 11);
}

/** The three notes of the Dominant (V) major chord: root, major third, fifth. E, G#, B in A minor. */
export function dominantTriad(key: TrackKey): string[] {
  const root = dominantRoot(key);
  return [root, transpose(root, 2, 4), transpose(root, 4, 7)];
}

/** The root note of a chord name: "Am" gives "A", "Db" gives "Db". */
export function chordRoot(chord: string): string {
  return chord.endsWith('m') ? chord.slice(0, -1) : chord;
}

/**
 * The six major and minor chords that belong to a key, starting from the home chord.
 * A minor: Am, C, Dm, Em, F, G. C major: C, Dm, Em, F, G, Am.
 * (The seventh chord of a key is diminished and is left out, as in the Figma picker.)
 */
export function chordsOfKey(key: TrackKey): string[] {
  const steps = SCALE_STEPS[key.mode];
  // Which scale degrees carry a minor chord, and which one is diminished.
  const minorDegrees = key.mode === 'major' ? [1, 2, 5] : [0, 3, 4];
  const diminishedDegree = key.mode === 'major' ? 6 : 1;
  const chords: string[] = [];
  for (let degree = 0; degree < 7; degree++) {
    if (degree === diminishedDegree) continue;
    const root = transpose(key.tonic, degree, steps[degree]);
    chords.push(root + (minorDegrees.includes(degree) ? 'm' : ''));
  }
  return chords;
}

/** The four keys of the Figma dropdown, in its order. */
export const FIGMA_KEY_NAMES = ['A minor', 'C major', 'E minor', 'D minor'];

/**
 * The options of the Key dropdown: the four keys in Figma, plus the key of any
 * built-in track that is missing from that list (section 19, default 13).
 */
export function keyOptions(trackKeys: TrackKey[]): string[] {
  const options = [...FIGMA_KEY_NAMES];
  for (const key of trackKeys) {
    const name = keyName(key);
    if (!options.includes(name)) options.push(name);
  }
  return options;
}
