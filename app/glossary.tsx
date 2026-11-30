// Learn, opened from a term chip or from the info icon of the score card
// (specification section 12.10). It is the same glossary as the Learn tab, opened
// on top of the current step and scrolled to one term, so that Back returns to
// exactly where the user was. Example: /glossary?term=dominant

import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppBar } from '@/components/AppBar';
import { GlossaryList } from '@/components/GlossaryList';
import { TabBar, type TabName } from '@/components/TabBar';
import { asTermId, glossaryFor } from '@/data/glossary';
import { useGo } from '@/navigation/useGo';
import { useTrack } from '@/state/hooks';
import { colors, useScreenInsets } from '@/theme';

export default function GlossaryScreen() {
  const router = useRouter();
  const nav = useGo();
  const insets = useScreenInsets();
  const track = useTrack();
  const params = useLocalSearchParams<{ term?: string }>();

  // The tab bar looks and works as on the Learn tab: Tracks and Sketch leave the current step.
  const onTab = (tab: TabName) => {
    if (tab === 'learn') return;
    router.dismissTo('/');
    if (tab === 'sketch') router.navigate('/sketch');
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]} testID="screen-glossary">
      <AppBar title="Learn" onBack={() => nav.back()} />
      <GlossaryList entries={glossaryFor(track)} focus={asTermId(params.term)} />
      <TabBar active="learn" onPress={onTab} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgBase },
});
