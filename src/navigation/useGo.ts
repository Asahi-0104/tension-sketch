// Opening the next screen and going back, safe against a fast double tap.
//
// On the iPhone a second tap can still reach the button of the screen that is
// sliding away. Without a guard it would open the next screen twice, or go back
// two screens. The rule here: a screen may navigate only while it is the screen
// the user is looking at.
//
// useNavigation and useRouter are Expo Router's hooks. isFocused and getParent are
// part of the navigation object they return (React Navigation's NavigationProp).

import { useNavigation, useRouter } from 'expo-router';
import { useMemo } from 'react';

/** The two functions of the navigation object that the guard needs. */
interface FocusNode {
  isFocused: () => boolean;
  getParent: () => FocusNode | undefined;
}

/** True when this screen is on top: focused in its own navigator, and so is every navigator above it. */
export function isOnTop(navigation: FocusNode): boolean {
  let node: FocusNode | undefined = navigation;
  while (node) {
    if (!node.isFocused()) return false;
    node = node.getParent();
  }
  return true;
}

export interface Go {
  /** Opens a screen on top of this one, for example go('/lift'). */
  go: (href: string) => void;
  /** Goes back one screen. */
  back: () => void;
}

/** For screens: `const nav = useGo(); nav.go('/lift'); nav.back();` */
export function useGo(): Go {
  const router = useRouter();
  const navigation = useNavigation() as unknown as FocusNode;
  return useMemo(
    () => ({
      go: (href) => {
        if (isOnTop(navigation)) router.push(href as never);
      },
      back: () => {
        if (isOnTop(navigation)) router.back();
      },
    }),
    [router, navigation],
  );
}
