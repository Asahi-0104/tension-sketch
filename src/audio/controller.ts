// The one audio controller of the app (specification, section 11).
// Every screen plays sound through it, so only one sound plays at a time.
//
// This file has no Expo imports. It talks to players through the small `PlayerLike`
// interface below, which expo-audio's AudioPlayer fits (see src/audio/index.ts).
// That is what lets the unit tests run it with a fake player.
//
// Rules it implements:
// - Starting any sound stops the one that is playing.
// - A sound can be a whole file or a range of it (seek to the start, play, stop at the end).
// - Before/After: the versions of the last four bars share one timeline. With the
//   "muted group" strategy they are all started together and only one is audible;
//   switching swaps which one is audible, so the sound continues from the same position.
// - It logs how long a tap takes to become sound, and how long a switch takes (requirement 5).

/** The part of an audio player that the controller uses. expo-audio's AudioPlayer has all of it. */
export interface PlayerLike {
  play(): void;
  pause(): void;
  seekTo(seconds: number, toleranceMillisBefore?: number, toleranceMillisAfter?: number): Promise<void>;
  remove(): void;
  currentTime: number;
  duration: number;
  playing: boolean;
  isLoaded: boolean;
  muted: boolean;
  addListener(event: 'playbackStatusUpdate', listener: (status: PlayerStatus) => void): { remove(): void };
}

/** The fields of expo-audio's AudioStatus that the controller reads. */
export interface PlayerStatus {
  currentTime: number;
  duration: number;
  playing: boolean;
  isLoaded: boolean;
  didJustFinish: boolean;
}

/**
 * How Before/After switches while playing (section 11.3). One constant, as the specification asks.
 * - 'muted-group': all versions play together, one is audible. Does not depend on how fast the phone seeks.
 * - 'seek-and-swap': only one version plays. On a switch the other is moved to the same position and started.
 */
export type SwitchStrategy = 'muted-group' | 'seek-and-swap';
export const SWITCH_STRATEGY: SwitchStrategy = 'muted-group';

/** How often a player reports its position, in milliseconds. Short, so the playhead stays close to the sound. */
export const STATUS_INTERVAL_MS = 50;

export interface AudioSnapshot {
  /** Which play button owns the sound, for example 'compare' or 'listen-a'. null when silent. */
  owner: string | null;
  playing: boolean;
  /** The recording that is audible, for example 'full' or 'last4_cb'. */
  recording: string | null;
  /** Position inside the audible recording, in seconds. */
  positionSec: number;
  /** Length of the audible recording, in seconds. 0 until it is known. */
  durationSec: number;
  /** Recordings that are loaded and ready to play. */
  loaded: string[];
}

/** The two times of one play action, on the app's clock in milliseconds (requirement 5: "logging both times"). */
export interface PlayTiming {
  /** When the tap asked for sound. */
  tapMs: number;
  /** The first moment the player reported that it is playing. */
  soundMs: number;
}

export interface TimingLog {
  /** The two times of the last few play actions. */
  plays: PlayTiming[];
  /** Their differences: milliseconds from the tap to the first moment the player reports that it is playing. */
  tapToSound: number[];
  /** Milliseconds between the drawn playhead and the position the player reported. */
  playheadError: number[];
}

interface ControllerDeps {
  /** Creates a player for a recording of the current track. */
  createPlayer: (recording: string) => PlayerLike;
  /** The clock, in milliseconds. */
  now: () => number;
  strategy?: SwitchStrategy;
  setTimer?: (callback: () => void, ms: number) => unknown;
  clearTimer?: (timer: unknown) => void;
}

interface Range {
  startSec: number;
  endSec: number;
}

const KEEP_TIMINGS = 8;
/** A player closer than this to the wanted position does not need a seek first. */
const CUE_TOLERANCE_SEC = 0.01;

export class AudioController {
  private readonly deps: ControllerDeps;
  private readonly strategy: SwitchStrategy;
  private readonly players = new Map<string, PlayerLike>();
  private readonly subscriptions = new Map<string, { remove(): void }>();
  private readonly listeners = new Set<() => void>();

  private owner: string | null = null;
  private playing = false;
  /** The recordings that are playing together. With seek-and-swap it holds the group, but only one plays. */
  private group: string[] = [];
  private audible: string | null = null;
  private range: Range | null = null;
  private positionSec = 0;
  private durationSec = 0;
  private endTimer: unknown = null;

  /** When the last play was requested, until the player reports that it is playing. */
  private pendingTapAt: number | null = null;
  private readonly timings: TimingLog = { plays: [], tapToSound: [], playheadError: [] };

  private snapshot: AudioSnapshot = { owner: null, playing: false, recording: null, positionSec: 0, durationSec: 0, loaded: [] };

  constructor(deps: ControllerDeps) {
    this.deps = deps;
    this.strategy = deps.strategy ?? SWITCH_STRATEGY;
  }

  // -------------------------------------------------------------------------
  // Loading
  // -------------------------------------------------------------------------

  /** Preloads recordings, so that a tap can become sound within 0.1 s. Safe to call again. */
  load(recordings: string[]): void {
    for (const recording of recordings) {
      if (this.players.has(recording)) continue;
      const player = this.deps.createPlayer(recording);
      this.players.set(recording, player);
      this.subscriptions.set(
        recording,
        player.addListener('playbackStatusUpdate', (status) => this.onStatus(recording, status)),
      );
    }
    this.publish();
  }

  /** Stops everything and frees every player. Called when another track is chosen. */
  unloadAll(): void {
    this.stop();
    for (const subscription of this.subscriptions.values()) subscription.remove();
    for (const player of this.players.values()) player.remove();
    this.subscriptions.clear();
    this.players.clear();
    this.publish();
  }

  // -------------------------------------------------------------------------
  // Playing
  // -------------------------------------------------------------------------

  /**
   * Plays one recording for `owner`. Stops whatever was playing.
   * `range` plays only a part of the file. `fromSec` starts inside the range (the Compare transport).
   */
  play(owner: string, recording: string, options: { range?: Range; fromSec?: number } = {}): void {
    this.start(owner, [recording], recording, options.range ?? null, options.fromSec);
  }

  /**
   * Plays a group of recordings that share one timeline (Before and After, or the
   * eight versions on Build), with `audible` being heard.
   */
  playGroup(owner: string, recordings: string[], audible: string): void {
    this.start(owner, recordings, audible, null, undefined);
  }

  /** Switches which recording of the playing group is heard, keeping the position. */
  switchTo(recording: string): void {
    if (!this.playing || recording === this.audible || !this.group.includes(recording)) return;
    const next = this.players.get(recording);
    const previous = this.audible ? this.players.get(this.audible) : undefined;
    if (!next) return;

    if (this.strategy === 'muted-group') {
      // Both are already playing in step: only what is audible changes.
      // (No time is logged for a switch. With this strategy a switch is two
      // assignments, so a timer would read about 0 ms and prove nothing. The team
      // had the number removed from Dev checks on 2026-11-30.)
      next.muted = false;
      if (previous) previous.muted = true;
      this.audible = recording;
    } else {
      // Move the other recording to the same position, start it, and stop the first.
      const position = previous ? previous.currentTime : this.positionSec;
      this.audible = recording;
      next.muted = false;
      void next.seekTo(position, 0, 0).then(() => {
        if (this.audible !== recording || !this.playing) return;
        next.play();
        if (previous) previous.pause();
      });
    }
    this.publish();
  }

  /** Pauses and keeps the position (the Compare transport). */
  pause(): void {
    if (!this.playing) return;
    this.pauseGroup();
    this.playing = false;
    this.owner = null;
    this.clearEndTimer();
    this.publish();
  }

  /**
   * Moves a loaded recording to a position without playing it, so that the next
   * play from there starts at once. The Lift screen cues the start of its zone.
   */
  cue(recording: string, seconds: number): void {
    if (this.playing && this.group.includes(recording)) return;
    const player = this.players.get(recording);
    if (player && Math.abs(player.currentTime - seconds) >= CUE_TOLERANCE_SEC) {
      void player.seekTo(seconds, 0, 0);
    }
  }

  /** Stops and forgets the position. Used when leaving a screen and when a sound ends. */
  stop(): void {
    const wasActive = this.playing || this.group.length > 0;
    this.pauseGroup();
    this.clearEndTimer();
    // Put the players back where this sound started, ready for the next tap.
    const rewindTo = this.range ? this.range.startSec : 0;
    for (const recording of this.group) {
      const player = this.players.get(recording);
      if (player) void player.seekTo(rewindTo, 0, 0);
    }
    this.playing = false;
    this.owner = null;
    this.group = [];
    this.audible = null;
    this.range = null;
    this.positionSec = 0;
    this.pendingTapAt = null;
    if (wasActive) this.publish();
  }

  /** Moves the playing sound to a position in seconds. */
  seek(seconds: number): void {
    this.positionSec = seconds;
    for (const recording of this.group) {
      const player = this.players.get(recording);
      if (player) void player.seekTo(seconds, 0, 0);
    }
    this.armEndTimer(seconds);
    this.publish();
  }

  // -------------------------------------------------------------------------
  // State for the screens
  // -------------------------------------------------------------------------

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): AudioSnapshot => this.snapshot;

  /** True when `owner` is the play button whose sound is playing. */
  isPlaying(owner: string): boolean {
    return this.playing && this.owner === owner;
  }

  getTimings(): TimingLog {
    return {
      plays: this.timings.plays.map((play) => ({ ...play })),
      tapToSound: [...this.timings.tapToSound],
      playheadError: [...this.timings.playheadError],
    };
  }

  /** Called by the playhead: how far the drawn position was from the reported one, in milliseconds. */
  reportPlayheadError(milliseconds: number): void {
    this.recordTiming(this.timings.playheadError, Math.abs(milliseconds));
  }

  // -------------------------------------------------------------------------
  // Inside
  // -------------------------------------------------------------------------

  private start(owner: string, recordings: string[], audible: string, range: Range | null, fromSec: number | undefined): void {
    // One sound at a time: whatever was playing stops first.
    this.pauseGroup();
    // A recording that was playing and is not part of the new sound goes back to
    // where it started. Its next play then needs no seek and starts at once
    // (Listen first: ending A, then B, then A again).
    const rewindTo = this.range ? this.range.startSec : 0;
    for (const recording of this.group) {
      if (recordings.includes(recording)) continue;
      const player = this.players.get(recording);
      if (player) void player.seekTo(rewindTo, 0, 0);
    }
    this.clearEndTimer();
    this.load(recordings);

    const startSec = fromSec ?? range?.startSec ?? 0;
    this.owner = owner;
    this.group = recordings;
    this.audible = audible;
    this.range = range;
    this.playing = true;
    this.positionSec = startSec;
    this.pendingTapAt = this.deps.now();

    // With the muted group every version plays. With seek-and-swap only the audible one does.
    const toStart = this.strategy === 'muted-group' ? recordings : [audible];
    const starting = toStart
      .map((recording) => ({ recording, player: this.players.get(recording) }))
      .filter((entry): entry is { recording: string; player: PlayerLike } => entry.player !== undefined);

    for (const { recording, player } of starting) {
      player.muted = recording !== audible;
    }
    const audiblePlayer = this.players.get(audible);
    this.durationSec = audiblePlayer && audiblePlayer.duration > 0 ? audiblePlayer.duration : this.durationSec;

    const alreadyThere = starting.every(({ player }) => Math.abs(player.currentTime - startSec) < CUE_TOLERANCE_SEC);
    if (alreadyThere) {
      // The players are waiting at the start position (see `cue` and `stop`): start at once.
      // This is the fast path that keeps tap-to-sound short.
      for (const { player } of starting) player.play();
    } else {
      // Move every player to the start position first, then start them in one go, so they stay in step.
      const stillCurrent = () => this.playing && this.owner === owner && this.group === recordings;
      void Promise.all(starting.map(({ player }) => player.seekTo(startSec, 0, 0))).then(() => {
        if (!stillCurrent()) return;
        for (const { player } of starting) player.play();
      });
    }

    this.armEndTimer(startSec);
    this.publish();
  }

  private pauseGroup(): void {
    for (const recording of this.group) {
      const player = this.players.get(recording);
      if (player) player.pause();
    }
  }

  private onStatus(recording: string, status: PlayerStatus): void {
    if (recording !== this.audible) return;

    if (status.duration > 0) this.durationSec = status.duration;

    if (this.playing && status.playing) {
      // The first report that the player is really playing closes the latency measurement.
      if (this.pendingTapAt !== null) {
        // Both times are kept, and their difference.
        const soundMs = this.deps.now();
        this.timings.plays.push({ tapMs: Math.round(this.pendingTapAt), soundMs: Math.round(soundMs) });
        while (this.timings.plays.length > KEEP_TIMINGS) this.timings.plays.shift();
        this.recordTiming(this.timings.tapToSound, soundMs - this.pendingTapAt);
        this.pendingTapAt = null;
      }
    }

    if (!this.playing) return;
    this.positionSec = status.currentTime;

    const endSec = this.range ? this.range.endSec : Number.POSITIVE_INFINITY;
    if (status.didJustFinish || status.currentTime >= endSec) {
      this.stop();
      return;
    }
    // Keep the end-of-range timer in step with the real position.
    this.armEndTimer(status.currentTime);
    this.publish();
  }

  /** Stops playback when the end of the range is reached, even between two position reports. */
  private armEndTimer(fromSec: number): void {
    this.clearEndTimer();
    if (!this.range || !this.playing) return;
    const setTimer = this.deps.setTimer ?? ((callback: () => void, ms: number) => setTimeout(callback, ms));
    const remainingMs = Math.max(0, (this.range.endSec - fromSec) * 1000);
    this.endTimer = setTimer(() => {
      this.endTimer = null;
      if (this.playing && this.range) this.stop();
    }, remainingMs);
  }

  private clearEndTimer(): void {
    if (this.endTimer === null) return;
    const clearTimer = this.deps.clearTimer ?? ((timer: unknown) => clearTimeout(timer as ReturnType<typeof setTimeout>));
    clearTimer(this.endTimer);
    this.endTimer = null;
  }

  private recordTiming(list: number[], milliseconds: number): void {
    list.push(Math.round(milliseconds));
    while (list.length > KEEP_TIMINGS) list.shift();
  }

  private publish(): void {
    this.snapshot = {
      owner: this.owner,
      playing: this.playing,
      recording: this.audible,
      positionSec: this.positionSec,
      durationSec: this.durationSec,
      loaded: [...this.players.keys()],
    };
    for (const listener of this.listeners) listener();
  }
}
