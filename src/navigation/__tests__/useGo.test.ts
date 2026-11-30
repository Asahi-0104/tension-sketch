// The double-tap guard: a screen may navigate only while it is on top.

import { isOnTop } from '../useGo';

// The hook itself needs a running navigator. Only the rule is tested here;
// the bench test "a fast double tap..." covers the hook in the running app.
jest.mock('expo-router', () => ({ useNavigation: jest.fn(), useRouter: jest.fn() }));

interface FakeNavigation {
  isFocused: () => boolean;
  getParent: () => FakeNavigation | undefined;
}

/** A navigation object as React Navigation gives it: focused or not, with an optional parent. */
function node(focused: boolean, parent?: FakeNavigation): FakeNavigation {
  return { isFocused: () => focused, getParent: () => parent };
}

describe('isOnTop', () => {
  test('a focused screen without parents is on top', () => {
    expect(isOnTop(node(true))).toBe(true);
  });

  test('a screen that lost focus is not on top', () => {
    expect(isOnTop(node(false))).toBe(false);
  });

  test('Compare is focused in the Sketch tab, but Lift has opened above the tabs', () => {
    const rootStackEntryOfTabs = node(false);
    const sketchTab = node(true, rootStackEntryOfTabs);
    const compare = node(true, sketchTab);
    expect(isOnTop(compare)).toBe(false);
  });

  test('a screen is on top when every navigator above it is focused too', () => {
    const rootStackEntryOfTabs = node(true);
    const sketchTab = node(true, rootStackEntryOfTabs);
    const compare = node(true, sketchTab);
    expect(isOnTop(compare)).toBe(true);
  });
});
