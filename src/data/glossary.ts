// The glossary of the Learn screen: the eight terms the app uses, in the order of
// the prototype (specification, sections 8.4 and 12.10). Three definitions contain
// a "Here:" example that depends on the current track.

import { glossaryExamples } from '@/engine/describe';
import type { TrackData } from '@/engine/types';

export type TermId = 'bar' | 'layer' | 'key' | 'drop' | 'tension-score' | 'dominant' | 'pedal-point' | 'riser';

export interface GlossaryEntry {
  id: TermId;
  term: string;
  definition: string;
}

/** The eight glossary entries, with the examples filled in for one track. */
export function glossaryFor(track: TrackData): GlossaryEntry[] {
  const examples = glossaryExamples(track);
  return [
    { id: 'bar', term: 'Bar', definition: examples.bar },
    { id: 'layer', term: 'Layer', definition: 'One part of a track: hi-hats, bass, chords, FX.' },
    { id: 'key', term: 'Key', definition: examples.key },
    { id: 'drop', term: 'Drop', definition: 'The big moment a build-up leads to.' },
    { id: 'tension-score', term: 'Tension score', definition: '0 to 100: how tense a bar sounds.' },
    { id: 'dominant', term: 'Dominant (V)', definition: examples.dominant },
    { id: 'pedal-point', term: 'Pedal point', definition: 'One bass note held while the chords change.' },
    { id: 'riser', term: 'Riser', definition: 'A sound that sweeps upward into a big moment.' },
  ];
}

const TERM_IDS: TermId[] = ['bar', 'layer', 'key', 'drop', 'tension-score', 'dominant', 'pedal-point', 'riser'];

/** Checks a value from a link, for example the "term" in /glossary?term=dominant. */
export function asTermId(value: unknown): TermId | null {
  return typeof value === 'string' && (TERM_IDS as string[]).includes(value) ? (value as TermId) : null;
}
