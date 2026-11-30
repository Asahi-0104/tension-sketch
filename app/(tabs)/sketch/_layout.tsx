// The Sketch tab holds two screens: Sketch, and Compare on top of it.
// Both show the tab bar with Sketch active (specification, section 7.3).

import { Stack } from 'expo-router';

import { colors } from '@/theme';

export default function SketchTabLayout() {
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bgBase } }} />;
}
