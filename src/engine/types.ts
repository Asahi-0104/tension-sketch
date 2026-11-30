// The shapes of the data the engine works with.

/** The four layers every loop has. FX is a fifth layer that only the sweep move adds. */
export type LayerId = 'hihats' | 'bass' | 'melody' | 'chords';
export type ChartLayerId = LayerId | 'fx';

/** Layer order from bottom to top in every stacked chart. */
export const LAYER_ORDER: ChartLayerId[] = ['hihats', 'bass', 'melody', 'chords', 'fx'];

export type MoveId = 'chord' | 'bass' | 'sweep';
export const MOVE_ORDER: MoveId[] = ['chord', 'bass', 'sweep'];

export interface TrackKey {
  /** The home note, with ASCII accidentals: "A", "F", "Bb". */
  tonic: string;
  mode: 'minor' | 'major';
}

export interface TrackLayer {
  id: LayerId;
  name: string;
  /** Tension of this layer in each bar, 0 to 100, before any move. 16 numbers. */
  values: number[];
}

export interface TrackMove {
  id: MoveId;
  /** The layer this move changes. The sweep adds the layer "fx". */
  layer: ChartLayerId;
  /** First and last bar the move changes. */
  bars: [number, number];
  /** The full 16-bar series of the move's own layer with the move applied. */
  after: number[];
  /** Chord move: the chord that is replaced, and the root of the Dominant (V). */
  from?: string;
  to?: string;
  /** Bass move: the pedal note. */
  note?: string;
}

/** One track data file, as written by tools/audio/tension.py (specification, section 8.1). */
export interface TrackData {
  id: string;
  name: string;
  bars: number;
  bpm: number;
  key: TrackKey;
  /** Four chords, one per bar, repeating every 4 bars. */
  chords: string[];
  durationSec: number;
  layers: TrackLayer[];
  moves: TrackMove[];
  generated: { by: string; constants: Record<string, unknown> };
}

/** Which of the three moves are switched on. */
export interface MovesOn {
  chord: boolean;
  bass: boolean;
  sweep: boolean;
}

export const NO_MOVES: MovesOn = { chord: false, bass: false, sweep: false };
export const ALL_MOVES: MovesOn = { chord: true, bass: true, sweep: true };

/** A run of consecutive bars, both ends included. Bars are numbered from 1. */
export interface Zone {
  start: number;
  end: number;
}

/** The drawn curve: 64 samples across bars 1 to 16. null means nothing is drawn there. */
export type Samples = (number | null)[];

/** The curve as one value per bar. null means the bar is not completely drawn. */
export type BarValues = (number | null)[];
