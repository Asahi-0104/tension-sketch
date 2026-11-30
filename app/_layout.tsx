// Root layout: everything the whole app needs, set up once.
// - loads the Manrope font (three weights) and keeps the splash screen until it is ready,
// - provides gestures and safe areas,
// - holds the stack of screens.
//
// Font loading follows the Expo "Fonts" guide (useFonts + expo-splash-screen).

import { Manrope_500Medium } from '@expo-google-fonts/manrope/500Medium';
import { Manrope_600SemiBold } from '@expo-google-fonts/manrope/600SemiBold';
import { Manrope_700Bold } from '@expo-google-fonts/manrope/700Bold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { startAudio } from '@/audio';
import { installBenchHook } from '@/state/benchHook';
import { colors } from '@/theme';

// Keep the splash screen up until the font is loaded, so no screen is ever drawn in a fallback font.
SplashScreen.preventAutoHideAsync();

// Once, at start-up: sound plays with the ringer switch off, and stops when the app goes to the background.
startAudio();

// Web build only: lets the test bench put the app into exact states. Does nothing on the iPhone.
installBenchHook();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    // Gesture Handler needs this view at the root of the app.
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.bgBase }}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bgBase } }} />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
