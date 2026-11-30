// All generated wording (specification, section 13).
// The prototype shows wording for one track and two zones. These functions produce
// the same wording for any track and any zone. Nothing here is typed per track.

import { barSeconds } from '@/audio/timing';

import {
  BARS,
  BUILDER_MIN_RISE,
  EARLY_PEAK_DROP,
  EARLY_PEAK_LAST_BAR,
  FLAT_RANGE,
  GENTLE_RANGE,
  LAST_BAR,
  LEVEL_OFF_MIN_RISE,
  LEVEL_OFF_RANGE,
  LEVEL_OFF_TOL,
} from './constants';
import type { CompareResult } from './gaps';
import { chordRoot, dominantRoot, homeChord, keyName, leadingNote, pedalNote } from './music';
import type { LayerId, TrackData, Zone } from './types';

// ---------------------------------------------------------------------------
// 13.1 Zone wording
// ---------------------------------------------------------------------------

type ZoneKind = 'all' | 'last' | 'other';

function zoneKind(zone: Zone): ZoneKind {
  if (zone.start === 1 && zone.end === BARS) return 'all';
  if (zone.end === LAST_BAR) return 'last';
  return 'other';
}

function isOneBar(zone: Zone): boolean {
  return zone.start === zone.end;
}

function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** "all 16 bars", "last 4 bars", "last bar", "bar 9" or "bars 5 to 8". */
export function zonePhrase(zone: Zone): string {
  const count = zone.end - zone.start + 1;
  if (zone.start === 1 && zone.end === BARS) return `all ${BARS} bars`;
  if (zone.end === LAST_BAR) return count === 1 ? 'last bar' : `last ${count} bars`;
  if (count === 1) return `bar ${zone.start}`;
  return `bars ${zone.start} to ${zone.end}`;
}

/** The tag on the chart: "Last 4 bars", "Bars 5 to 8". */
export function zoneTag(zone: Zone): string {
  return capitalise(zonePhrase(zone));
}

/** The primary button on Compare: "Lift my last 4 bars", "Lift bars 5 to 8". */
export function compareButtonLabel(zone: Zone): string {
  const phrase = zonePhrase(zone);
  return zoneKind(zone) === 'last' ? `Lift my ${phrase}` : `Lift ${phrase}`;
}

/** The title of the Lift screen: "Lift the last 4 bars", "Lift bars 5 to 8". */
export function liftTitle(zone: Zone): string {
  const phrase = zonePhrase(zone);
  return zoneKind(zone) === 'last' ? `Lift the ${phrase}` : `Lift ${phrase}`;
}

/** The play row on Lift: "Hear your last 4 bars as they are now", "Hear bar 9 as it is now". */
export function hearZoneLabel(zone: Zone): string {
  const phrase = zonePhrase(zone);
  const subject = zoneKind(zone) === 'last' ? `your ${phrase}` : phrase;
  return `Hear ${subject} as ${isOneBar(zone) ? 'it is' : 'they are'} now`;
}

/** The title of the score card: the score is shown for the last bar of the zone. */
export function scoreTitle(zone: Zone): string {
  return `Tension score at bar ${zone.end}`;
}

// ---------------------------------------------------------------------------
// 13.2 Coach note on Compare
// ---------------------------------------------------------------------------

const LAYER_NOUNS: Record<LayerId, { noun: string; plural: boolean }> = {
  hihats: { noun: 'hi-hats', plural: true },
  bass: { noun: 'bass', plural: false },
  melody: { noun: 'melody', plural: false },
  chords: { noun: 'chords', plural: true },
};

/** Layers are named from the top of the chart down, as in the prototype: "Chords, melody and bass". */
const NOTE_ORDER: LayerId[] = ['chords', 'melody', 'bass', 'hihats'];

/** "a", "a and b", "a, b and c". */
function joinWords(words: string[]): string {
  if (words.length <= 1) return words.join('');
  return `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
}

/**
 * The bar from which a layer no longer rises: the first bar whose value, and every
 * value after it, is within LEVEL_OFF_TOL of the bar-16 value.
 */
export function levelOffBar(values: number[]): number {
  const last = values[values.length - 1];
  let bar = values.length;
  while (bar > 1 && Math.abs(values[bar - 2] - last) <= LEVEL_OFF_TOL) bar -= 1;
  return bar;
}

export interface Builders {
  /** The layers whose tension rises clearly over the loop, top of the chart first. */
  builders: LayerId[];
  /** The remaining layers, top of the chart first. */
  others: LayerId[];
  /** The bar where the builders stop rising, or null if one of them rises to the end. */
  levelOffAt: number | null;
}

/** Works out from the track data which layers build and where they level off. */
export function findBuilders(track: TrackData): Builders {
  const builders: LayerId[] = [];
  const others: LayerId[] = [];
  let levelOffAt: number | null = 0;
  for (const id of NOTE_ORDER) {
    const layer = track.layers.find((candidate) => candidate.id === id);
    if (!layer) continue;
    const rise = layer.values[layer.values.length - 1] - layer.values[0];
    if (rise >= BUILDER_MIN_RISE) {
      builders.push(id);
      const bar = levelOffBar(layer.values);
      // A layer that is still rising in the last two bars has not levelled off.
      if (bar >= BARS - 1) levelOffAt = null;
      else if (levelOffAt !== null) levelOffAt = Math.max(levelOffAt, bar);
    } else {
      others.push(id);
    }
  }
  return { builders, others, levelOffAt: builders.length === 0 ? null : levelOffAt };
}

/** The coach note under the Compare chart, for each of the three results. */
export function coachNote(result: CompareResult, zone: Zone | null, track: TrackData): string {
  if (result === 'above') {
    return 'Your track already builds more than you drew, in every bar. Nothing is missing. Draw a bolder curve if you want a stronger build.';
  }
  if (result === 'matches' || zone === null) {
    return 'Your track follows your curve within a few points in every bar. There is nothing to fix here.';
  }

  const phrase = zonePhrase(zone);
  const kind = zoneKind(zone);
  const fall = isOneBar(zone) ? 'falls' : 'fall';

  if (kind === 'other') {
    const rise = isOneBar(zone) ? 'rises' : 'rise';
    return `${capitalise(phrase)} ${rise} too slowly for your curve. From bar ${zone.end + 1} your track keeps up, so only this part needs a lift.`;
  }

  // The zone ends at bar 16: explain which layers build and where they stop.
  const { builders, others, levelOffAt } = findBuilders(track);
  if (builders.length === 0 || others.length === 0 || levelOffAt === null) {
    // No layer clearly builds (section 19, default 8).
    return kind === 'all'
      ? `${capitalise(phrase)} ${fall} short of your curve.`
      : `Your ${phrase} ${fall} short of your curve.`;
  }
  const buildersPlural = builders.length > 1 || LAYER_NOUNS[builders[0]].plural;
  const othersPlural = others.length > 1 || LAYER_NOUNS[others[0]].plural;
  const builderWords = joinWords(builders.map((id) => LAYER_NOUNS[id].noun));
  const otherWords = capitalise(joinWords(others.map((id) => LAYER_NOUNS[id].noun)));
  const zoneSubject = kind === 'all' ? phrase : `the ${phrase}`;
  return (
    `Only your ${builderWords} ${buildersPlural ? 'build' : 'builds'}, ` +
    `and ${buildersPlural ? 'they level' : 'it levels'} off at bar ${levelOffAt}. ` +
    `${otherWords} just ${othersPlural ? 'repeat' : 'repeats'}, ` +
    `so ${zoneSubject} ${fall} short of your curve.`
  );
}

// ---------------------------------------------------------------------------
// 13.3 Move wording, built from the track's real key and chords
// ---------------------------------------------------------------------------

export interface MoveWording {
  chordLine: string;
  chordReason: string;
  chordDetail: string;
  bassLine: string;
  bassReason: string;
  bassDetail: string;
  sweepLine: string;
  sweepReason: string;
  sweepDetail: string;
}

export function moveWording(track: TrackData): MoveWording {
  const tonic = track.key.tonic;
  const dominant = dominantRoot(track.key);
  const leading = leadingNote(track.key);
  const pedal = pedalNote(track.key);
  const lastChord = track.chords[track.chords.length - 1];
  return {
    chordLine: `Bar 16: ${lastChord} becomes ${dominant} major.`,
    chordReason: `${dominant} major has ${withArticle(leading)}, the note just below ${tonic}, your track's home note. It leans into ${tonic}, so the drop feels like arriving.`,
    chordDetail: `Chords: ${dominant} major in bar 16`,
    bassLine: `The bass stays on ${pedal} for bars 13 to 16.`,
    bassReason: `${pedal} pulls toward ${tonic}, your home note. Holding it while the chords change makes your ear wait for the drop to land there.`,
    bassDetail: `Bass: ${pedal} held, bars 13 to 16`,
    sweepLine: 'A sound that sweeps up through bars 13 to 16.',
    sweepReason: 'A rising sound makes your ear expect it to arrive somewhere. The higher it climbs, the closer the drop feels.',
    sweepDetail: 'FX: riser, bars 13 to 16',
  };
}

/** "a G#", "a B", but "an E": the note names A, E and F start with a vowel sound. */
function withArticle(note: string): string {
  return `${'AEF'.includes(note[0]) ? 'an' : 'a'} ${note}`;
}

/** What the Before/After strips show for bars 13 to 16 and the drop (section 12.8). */
export interface StripContent {
  /** Chords strip: the four chords, then the home chord under "drop". */
  chordsBefore: string[];
  /** After: bar 16 shows the root of the Dominant (V). */
  chordsAfter: string[];
  /** Bass strip: the four chord roots, then the home note. */
  bassBefore: string[];
  /** After: all four bars show the pedal note. */
  bassAfter: string[];
  /** What sits under "drop": the home chord and the home note. */
  dropChord: string;
  dropNote: string;
}

export function stripContent(track: TrackData): StripContent {
  const dominant = dominantRoot(track.key);
  const pedal = pedalNote(track.key);
  return {
    chordsBefore: [...track.chords],
    chordsAfter: [...track.chords.slice(0, -1), dominant],
    bassBefore: track.chords.map(chordRoot),
    bassAfter: track.chords.map(() => pedal),
    dropChord: homeChord(track.key),
    dropNote: track.key.tonic,
  };
}

// ---------------------------------------------------------------------------
// 13.4 Numbers and formats
// ---------------------------------------------------------------------------

/** Time as m:ss, for example 0:15. */
export function formatTime(seconds: number): string {
  const whole = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(whole / 60);
  const rest = whole % 60;
  return `${minutes}:${rest < 10 ? '0' : ''}${rest}`;
}

/** The line under a track name: "16 bars, 124 BPM, A minor". */
export function trackLine(bars: number, bpm: number, key: string): string {
  return `${bars} bars, ${bpm} BPM, ${key}`;
}

/**
 * Seconds per bar, rounded, for the glossary. The conversion itself lives in one
 * place, src/audio/timing.ts (specification, section 11.2).
 */
export function secondsPerBar(bpm: number): number {
  return Math.round(barSeconds(bpm));
}

/** The three glossary definitions that depend on the current track (section 12.10). */
export function glossaryExamples(track: TrackData): { bar: string; key: string; dominant: string } {
  return {
    bar: `4 beats of music, about ${secondsPerBar(track.bpm)} seconds here.`,
    key: `A track's home base. Here: ${keyName(track.key)}, so ${track.key.tonic} is home.`,
    dominant: `The chord on a key's 5th note. Here: ${dominantRoot(track.key)} major.`,
  };
}

// ---------------------------------------------------------------------------
// 9.7 Describing the drawn curve
// ---------------------------------------------------------------------------

export interface CurveDescription {
  /** The short phrase next to the curve, or null for a nearly flat curve. */
  label: string | null;
  /** The bars that get a small "Peak" dot. */
  dotBars: number[];
  /** The bar the label is placed near. */
  labelBar: number;
}

/** The bar with the highest value. `preferLast` picks the last one when several are equal. */
function highestBar(curve: number[], preferLast: boolean): number {
  let best = 0;
  for (let index = 1; index < curve.length; index++) {
    if (curve[index] > curve[best] || (preferLast && curve[index] === curve[best])) best = index;
  }
  return best + 1;
}

/**
 * Labels the drawn curve with one short phrase, from its 16 bar values.
 * The rules are tried in this order (section 9.7, tuned so that the four curves of
 * the prototype get the four labels the prototype shows; see docs/DECISIONS_TO_CONFIRM.md):
 *
 * 1. Early peak: a bar at or before bar 12 that is higher than the next bar, not lower
 *    than the bar before, and at least 12 points above the lowest of the next three bars.
 * 2. The whole curve varies by less than 5 points: no label.
 * 3. The curve ends clearly below its highest bar, which is at or before bar 12: also "First peak".
 * 4. Bars 13 to 16 differ by 4 points or less, after a rise of at least 20 points.
 * 5. The curve rises by 30 points or less: "A gentle rise".
 * 6. Otherwise: "Peak right before the drop".
 */
export function describeCurve(curve: number[]): CurveDescription {
  const lowest = Math.min(...curve);
  const highest = Math.max(...curve);
  const range = highest - lowest;
  const top = highestBar(curve, true);

  // 1. Early peak.
  for (let bar = 1; bar <= EARLY_PEAK_LAST_BAR; bar++) {
    const value = curve[bar - 1];
    const higherThanNext = value > curve[bar];
    const notLowerThanBefore = bar === 1 || value >= curve[bar - 2];
    if (!higherThanNext || !notLowerThanBefore) continue;
    const nextThree = curve.slice(bar, bar + 3);
    if (value - Math.min(...nextThree) >= EARLY_PEAK_DROP) {
      return firstPeak(curve, bar);
    }
  }

  // 2. Nearly flat.
  if (range < FLAT_RANGE) {
    return { label: null, dotBars: [], labelBar: top };
  }

  // 3. A curve that falls away from an early high point.
  const firstTop = highestBar(curve, false);
  if (firstTop <= EARLY_PEAK_LAST_BAR && curve[BARS - 1] <= highest - FLAT_RANGE) {
    return firstPeak(curve, firstTop);
  }

  // 4. Rises, then levels off.
  const lastFour = curve.slice(BARS - 4);
  const lastFourRange = Math.max(...lastFour) - Math.min(...lastFour);
  if (lastFourRange <= LEVEL_OFF_RANGE && curve[BARS - 4] - lowest >= LEVEL_OFF_MIN_RISE) {
    // The dot sits on the knee: the first bar from which the curve stays level.
    let knee = BARS;
    while (knee > 1 && Math.abs(curve[knee - 2] - curve[BARS - 1]) <= LEVEL_OFF_RANGE / 2) knee -= 1;
    return { label: 'Rises, then levels off', dotBars: [knee], labelBar: knee };
  }

  // 5. A gentle rise.
  if (range <= GENTLE_RANGE) {
    return { label: 'A gentle rise', dotBars: [top], labelBar: top };
  }

  // 6. Peak right before the drop.
  return { label: 'Peak right before the drop', dotBars: [top], labelBar: top };
}

function firstPeak(curve: number[], bar: number): CurveDescription {
  const dotBars = [bar];
  // If the curve climbs again and ends on its highest point after the peak, that end gets a dot too.
  const after = curve.slice(bar);
  if (after.length > 0) {
    const lastValue = curve[BARS - 1];
    const lowestAfter = Math.min(...after);
    if (lastValue === Math.max(...after) && lastValue - lowestAfter >= FLAT_RANGE) dotBars.push(BARS);
  }
  return { label: `First peak at bar ${bar}`, dotBars, labelBar: bar };
}
