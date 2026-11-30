// Every number the tension engine uses, in one place (specification, section 9.1).
// Final, tuned values are also recorded in docs/DECISIONS_TO_CONFIRM.md.

/** Bars in every loop. Bars are numbered 1 to 16. */
export const BARS = 16;

/** Curve resolution: 4 samples per bar, so 64 samples across the loop. */
export const SAMPLES_PER_BAR = 4;
export const SAMPLES = BARS * SAMPLES_PER_BAR;

/** A bar is "short" when the curve is more than this many points above the track. */
export const TOL = 6;

/** Lift progress at which the handle snaps to the curve on release. */
export const SNAP = 0.9;

/** On Build, the score "matches" when it is within this many points of the curve. */
export const MATCH_TOL = 2;

/** Height of the drawn tail after the drop, on the 0 to 100 scale. */
export const RELEASE_LEVEL = 20;

/** How many strokes can be undone. The specification asks for at least 10. */
export const UNDO_STEPS = 20;

/** The three moves always act on the last four bars. */
export const MOVE_FIRST_BAR = 13;
export const LAST_BAR = BARS;

// --- Rules for the label of a drawn curve (section 9.7) ---

/** An early peak must be at this bar or before. */
export const EARLY_PEAK_LAST_BAR = 12;
/** An early peak must be this many points above the lowest of the next three bars. */
export const EARLY_PEAK_DROP = 12;
/** A curve that varies by less than this gets no label. */
export const FLAT_RANGE = 5;
/** A curve that rises by this much or less is "A gentle rise". */
export const GENTLE_RANGE = 30;
/** "Rises, then levels off": bars 13 to 16 differ by this much or less... */
export const LEVEL_OFF_RANGE = 4;
/** ...and bar 13 is at least this many points above the lowest bar. */
export const LEVEL_OFF_MIN_RISE = 20;

// --- Rules for the coach note on Compare (section 13.2) ---

/** A layer "builds" when its last bar is at least this many points above its first bar. */
export const BUILDER_MIN_RISE = 8;
/** A builder has "levelled off" from the first bar whose later values all stay within this of bar 16. */
export const LEVEL_OFF_TOL = 1;
