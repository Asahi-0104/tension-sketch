// Learn (Figma frame 16, specification section 12.10): the glossary of the eight
// terms the app uses. This is the Learn tab. Rule 11: Learn is a glossary only.

import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppBar } from '@/components/AppBar';
import { GlossaryList } from '@/components/GlossaryList';
import { glossaryFor } from '@/data/glossary';
import { useGo } from '@/navigation/useGo';
import { useTrack } from '@/state/hooks';
import { colors, useScreenInsets } from '@/theme';

export default function LearnTabScreen() {
  const router = useRouter();
  const nav = useGo();
  const insets = useScreenInsets();
  // The three "Here:" examples use the current track's real key and tempo.
  const track = useTrack();

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]} testID="screen-learn">
      {/* Back returns to the tab the user came from. */}
      <AppBar title="Learn" onBack={() => (router.canGoBack() ? nav.back() : router.navigate('/'))} />
      <GlossaryList entries={glossaryFor(track)} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgBase },
});
