// Tests of the audio controller with a fake player (specification, sections 11 and 16.3):
// bar ranges, stopping, one sound at a time, and Before/After switching that keeps the position.

import { AudioController, type PlayerLike, type PlayerStatus } from '../controller';
import { barAt, barEnd, barsAt, barStart, zoneRange } from '../timing';

/** A stand-in for expo-audio's AudioPlayer. Time moves only when the test calls `advance`. */
class FakePlayer implements PlayerLike {
  currentTime = 0;
  duration: number;
  playing = false;
  isLoaded = true;
  muted = false;
  removed = false;
  seeks: number[] = [];
  private listeners: ((status: PlayerStatus) => void)[] = [];

  constructor(duration: number) {
    this.duration = duration;
  }

  play() {
    this.playing = true;
    this.emit(false);
  }

  pause() {
    if (!this.playing) return;
    this.playing = false;
    this.emit(false);
  }

  seekTo(seconds: number) {
    this.seeks.push(seconds);
    this.currentTime = seconds;
    return Promise.resolve();
  }

  remove() {
    this.removed = true;
  }

  addListener(_event: 'playbackStatusUpdate', listener: (status: PlayerStatus) => void) {
    this.listeners.push(listener);
    return { remove: () => (this.listeners = this.listeners.filter((candidate) => candidate !== listener)) };
  }

  /** Lets `seconds` of audio pass, as the real player would, and reports the new position. */
  advance(seconds: number) {
    if (!this.playing) return;
    this.currentTime = Math.min(this.duration, this.currentTime + seconds);
    const finished = this.currentTime >= this.duration;
    if (finished) this.playing = false;
    this.emit(finished);
  }

  private emit(didJustFinish: boolean) {
    const status: PlayerStatus = {
      currentTime: this.currentTime,
      duration: this.duration,
      playing: this.playing,
      isLoaded: true,
      didJustFinish,
    };
    for (const listener of [...this.listeners]) listener(status);
  }
}

/** Lets pending promises (the seeks) settle. */
async function settle() {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
}

function setUp(strategy: 'muted-group' | 'seek-and-swap' = 'muted-group') {
  const players = new Map<string, FakePlayer>();
  let clock = 1000;
  const timers: { callback: () => void; ms: number; cleared: boolean }[] = [];
  const controller = new AudioController({
    createPlayer: (recording) => {
      const player = new FakePlayer(recording === 'full' ? 30.97 : 7.74);
      players.set(recording, player);
      return player;
    },
    now: () => clock,
    strategy,
    setTimer: (callback, ms) => {
      const timer = { callback, ms, cleared: false };
      timers.push(timer);
      return timer;
    },
    clearTimer: (timer) => {
      (timer as { cleared: boolean }).cleared = true;
    },
  });
  return {
    controller,
    player: (recording: string) => players.get(recording) as FakePlayer,
    players,
    tick: (ms: number) => (clock += ms),
    timers,
  };
}

describe('bars and seconds', () => {
  test('house_loop_v3 at 124 BPM: bar 13 starts at 23.2 s and bar 16 ends at 31.0 s', () => {
    expect(barStart(13, 124)).toBeCloseTo(23.226, 3);
    expect(barEnd(16, 124)).toBeCloseTo(30.968, 3);
    expect(barStart(1, 124)).toBe(0);
    const range = zoneRange({ start: 5, end: 8 }, 124);
    expect(range.startSec).toBeCloseTo(7.742, 3);
    expect(range.endSec).toBeCloseTo(15.484, 3);
  });

  test('the bar that is sounding at a position', () => {
    expect(barAt(0, 124, 16)).toBe(1);
    expect(barAt(15.5, 124, 16)).toBe(9);
    expect(barAt(30.9, 124, 16)).toBe(16);
    expect(barAt(99, 124, 16)).toBe(16);
    expect(barsAt(15.484, 124)).toBeCloseTo(8, 2);
  });
});

describe('playing', () => {
  test('a tap starts the sound, and the play button shows Pause only while it plays', async () => {
    const { controller, player } = setUp();
    controller.load(['last4_before']);
    expect(controller.getSnapshot().loaded).toEqual(['last4_before']);

    controller.play('listen-a', 'last4_before');
    await settle();
    expect(player('last4_before').playing).toBe(true);
    expect(controller.isPlaying('listen-a')).toBe(true);
    expect(controller.isPlaying('listen-b')).toBe(false);

    // The sound runs to its end: the button returns to Play, and the player is rewound.
    player('last4_before').advance(7.74);
    expect(controller.isPlaying('listen-a')).toBe(false);
    expect(controller.getSnapshot()).toMatchObject({ owner: null, playing: false });
    expect(player('last4_before').currentTime).toBe(0);
  });

  test('one sound at a time: starting a second sound stops the first', async () => {
    const { controller, player } = setUp();
    controller.load(['last4_before', 'last4_c']);
    controller.play('listen-a', 'last4_before');
    await settle();
    controller.play('listen-b', 'last4_c');
    await settle();
    expect(player('last4_before').playing).toBe(false);
    expect(player('last4_c').playing).toBe(true);
    expect(controller.isPlaying('listen-a')).toBe(false);
    expect(controller.isPlaying('listen-b')).toBe(true);
  });

  test('tapping play repeatedly never leaves two sounds or a stuck Pause icon', async () => {
    const { controller, players } = setUp();
    controller.load(['last4_before', 'last4_c']);
    for (let i = 0; i < 6; i++) {
      controller.play(i % 2 === 0 ? 'listen-a' : 'listen-b', i % 2 === 0 ? 'last4_before' : 'last4_c');
    }
    await settle();
    const playing = [...players.values()].filter((p) => p.playing);
    expect(playing).toHaveLength(1);
    controller.stop();
    expect([...players.values()].some((p) => p.playing)).toBe(false);
    expect(controller.getSnapshot().playing).toBe(false);
  });

  test('a recording that is not loaded yet is loaded when it is played', async () => {
    const { controller, player } = setUp();
    controller.play('compare', 'full');
    await settle();
    expect(player('full').playing).toBe(true);
  });

  test('the time from tap to sound is logged', async () => {
    const { controller, tick } = setUp();
    controller.load(['last4_before']);
    // The fake player reports "playing" at once, so the measured time is what the clock moved.
    tick(0);
    controller.play('listen-a', 'last4_before');
    await settle();
    expect(controller.getTimings().tapToSound).toEqual([0]);
  });

  test('both times of a play are kept: the tap, and the first report that it is playing (requirement 5)', async () => {
    const { controller, tick } = setUp();
    controller.load(['last4_before', 'last4_c']);
    controller.play('listen-a', 'last4_before');
    await settle();
    tick(5000);
    controller.play('listen-b', 'last4_c');
    await settle();
    const { plays, tapToSound } = controller.getTimings();
    expect(plays).toHaveLength(2);
    // The test clock starts at 1000 ms.
    expect(plays[0]).toEqual({ tapMs: 1000, soundMs: 1000 });
    expect(plays[1]).toEqual({ tapMs: 6000, soundMs: 6000 });
    expect(tapToSound).toEqual(plays.map((play) => play.soundMs - play.tapMs));
  });

  test('a sound that is replaced goes back to its start, so its next play needs no seek', async () => {
    // Listen first: ending A, then ending B, then A again.
    const { controller, player } = setUp();
    controller.load(['last4_before', 'last4_c']);
    controller.play('listen-a', 'last4_before');
    await settle();
    player('last4_before').advance(3);
    controller.play('listen-b', 'last4_c');
    await settle();
    // A was paused and rewound when B started.
    expect(player('last4_before').playing).toBe(false);
    expect(player('last4_before').currentTime).toBe(0);
    const seeksBefore = player('last4_before').seeks.length;
    controller.play('listen-a', 'last4_before');
    await settle();
    expect(player('last4_before').playing).toBe(true);
    expect(player('last4_before').seeks.length).toBe(seeksBefore);
  });
});

describe('bar ranges', () => {
  const range = zoneRange({ start: 13, end: 16 }, 124);

  test('playing bars 13 to 16 seeks to 23.2 s, plays, and stops at 31.0 s', async () => {
    const { controller, player } = setUp();
    controller.load(['full']);
    controller.play('lift', 'full', { range });
    await settle();
    expect(player('full').seeks[0]).toBeCloseTo(23.226, 3);
    expect(player('full').playing).toBe(true);
    expect(controller.getSnapshot().positionSec).toBeCloseTo(23.226, 3);

    player('full').advance(4);
    expect(controller.isPlaying('lift')).toBe(true);
    expect(controller.getSnapshot().positionSec).toBeCloseTo(27.226, 3);

    player('full').advance(3.75);
    expect(controller.isPlaying('lift')).toBe(false);
    expect(player('full').playing).toBe(false);
    // Rewound to the start of the zone, ready for the next tap.
    expect(player('full').currentTime).toBeCloseTo(23.226, 3);
  });

  test('a range in the middle stops at its end, even between two position reports', async () => {
    const middle = zoneRange({ start: 5, end: 8 }, 124);
    const { controller, player, timers } = setUp();
    controller.play('lift', 'full', { range: middle });
    await settle();
    const armed = timers.filter((timer) => !timer.cleared);
    expect(armed).toHaveLength(1);
    expect(armed[0].ms).toBeCloseTo((middle.endSec - middle.startSec) * 1000, 0);
    // The timer fires: playback stops although no position report said so.
    armed[0].callback();
    expect(player('full').playing).toBe(false);
    expect(controller.getSnapshot().playing).toBe(false);
  });

  test('a cued player starts without a seek', async () => {
    const { controller, player } = setUp();
    controller.load(['full']);
    controller.cue('full', range.startSec);
    await settle();
    const seeksBefore = player('full').seeks.length;
    controller.play('lift', 'full', { range });
    // No await: the player is already playing, because no seek was needed.
    expect(player('full').playing).toBe(true);
    expect(player('full').seeks.length).toBe(seeksBefore);
  });

  test('pause keeps the position, and play continues from there (the Compare transport)', async () => {
    const { controller, player } = setUp();
    const whole = { startSec: 0, endSec: 30.97 };
    controller.play('compare', 'full', { range: whole });
    await settle();
    player('full').advance(12);
    controller.pause();
    expect(player('full').playing).toBe(false);
    expect(controller.getSnapshot()).toMatchObject({ playing: false, owner: null });
    expect(controller.getSnapshot().positionSec).toBeCloseTo(12, 5);

    controller.play('compare', 'full', { range: whole, fromSec: controller.getSnapshot().positionSec });
    await settle();
    expect(player('full').playing).toBe(true);
    expect(player('full').currentTime).toBeCloseTo(12, 5);
  });

  test('seeking moves the sound (dragging the scrubber)', async () => {
    const { controller, player } = setUp();
    controller.play('compare', 'full', { range: { startSec: 0, endSec: 30.97 } });
    await settle();
    controller.seek(20);
    await settle();
    expect(player('full').currentTime).toBe(20);
    expect(controller.getSnapshot().positionSec).toBe(20);
  });
});

describe('Before and After (muted group)', () => {
  const versions = ['last4_before', 'last4_c'];

  test('both versions play together and only one is audible', async () => {
    const { controller, player } = setUp();
    controller.playGroup('move', versions, 'last4_c');
    await settle();
    expect(player('last4_before').playing).toBe(true);
    expect(player('last4_c').playing).toBe(true);
    expect(player('last4_c').muted).toBe(false);
    expect(player('last4_before').muted).toBe(true);
    expect(controller.getSnapshot().recording).toBe('last4_c');
  });

  test('switching keeps the position and does not restart from the beginning', async () => {
    const { controller, player } = setUp();
    controller.playGroup('move', versions, 'last4_c');
    await settle();
    player('last4_before').advance(3.2);
    player('last4_c').advance(3.2);

    controller.switchTo('last4_before');
    expect(player('last4_before').muted).toBe(false);
    expect(player('last4_c').muted).toBe(true);
    // Both kept playing from where they were.
    expect(player('last4_before').playing).toBe(true);
    expect(player('last4_before').currentTime).toBeCloseTo(3.2, 5);
    expect(controller.getSnapshot().recording).toBe('last4_before');
    expect(controller.isPlaying('move')).toBe(true);
    // A switch is not a play action: it adds nothing to the timing log.
    expect(controller.getTimings().plays).toHaveLength(1);

    // The position now follows the version that is heard.
    player('last4_before').advance(1);
    expect(controller.getSnapshot().positionSec).toBeCloseTo(4.2, 5);
  });

  test('switching quickly many times keeps exactly one version audible', async () => {
    const all = ['last4_before', 'last4_c', 'last4_b', 'last4_s', 'last4_cb', 'last4_cs', 'last4_bs', 'last4_cbs'];
    const { controller, players } = setUp();
    controller.playGroup('build', all, 'last4_cbs');
    await settle();
    for (const next of ['last4_cb', 'last4_c', 'last4_before', 'last4_s', 'last4_cs', 'last4_cbs']) {
      controller.switchTo(next);
    }
    const audible = [...players.entries()].filter(([, p]) => !p.muted).map(([name]) => name);
    expect(audible).toEqual(['last4_cbs']);
    expect([...players.values()].every((p) => p.playing)).toBe(true);
  });

  test('when the sound ends every version stops and is rewound', async () => {
    const { controller, player } = setUp();
    controller.playGroup('move', versions, 'last4_c');
    await settle();
    player('last4_before').advance(7.74);
    player('last4_c').advance(7.74);
    expect(controller.isPlaying('move')).toBe(false);
    expect(player('last4_before').playing).toBe(false);
    expect(player('last4_c').currentTime).toBe(0);
  });

  test('a switch while nothing plays does nothing', () => {
    const { controller } = setUp();
    controller.load(versions);
    controller.switchTo('last4_before');
    expect(controller.getSnapshot().playing).toBe(false);
  });
});

describe('Before and After (seek and swap)', () => {
  test('only one version plays; a switch moves the other to the same position and starts it', async () => {
    const { controller, player } = setUp('seek-and-swap');
    controller.playGroup('move', ['last4_before', 'last4_c'], 'last4_c');
    await settle();
    expect(player('last4_c').playing).toBe(true);
    expect(player('last4_before').playing).toBe(false);

    player('last4_c').advance(2.5);
    controller.switchTo('last4_before');
    await settle();
    expect(player('last4_before').playing).toBe(true);
    expect(player('last4_before').currentTime).toBeCloseTo(2.5, 5);
    expect(player('last4_c').playing).toBe(false);
  });
});

describe('stopping', () => {
  test('leaving a screen stops playback', async () => {
    const { controller, player } = setUp();
    controller.playGroup('move', ['last4_before', 'last4_c'], 'last4_c');
    await settle();
    controller.stop();
    expect(player('last4_before').playing).toBe(false);
    expect(player('last4_c').playing).toBe(false);
    expect(controller.getSnapshot()).toMatchObject({ owner: null, playing: false, recording: null, positionSec: 0 });
  });

  test('choosing another track frees every player', async () => {
    const { controller, players } = setUp();
    controller.play('compare', 'full');
    await settle();
    const before = [...players.values()];
    controller.unloadAll();
    expect(before.every((p) => p.removed && !p.playing)).toBe(true);
    expect(controller.getSnapshot().loaded).toEqual([]);
  });

  test('screens are told when the state changes', async () => {
    const { controller } = setUp();
    const seen: boolean[] = [];
    const unsubscribe = controller.subscribe(() => seen.push(controller.getSnapshot().playing));
    controller.play('compare', 'full');
    await settle();
    controller.stop();
    unsubscribe();
    controller.play('compare', 'full');
    // It was told about the loading, the start and the stop, and nothing after unsubscribing.
    expect(seen).toContain(true);
    expect(seen[seen.length - 1]).toBe(false);
    const count = seen.length;
    controller.stop();
    expect(seen.length).toBe(count);
  });
});
