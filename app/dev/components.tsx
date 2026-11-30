// A plain page that shows every base component in every state.
// It is used by the test bench to compare the components with the Figma
// "Components" page. It is reached from the hidden Dev checks screen only.

import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AppBar } from '@/components/AppBar';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { PlayButton } from '@/components/PlayButton';
import { Segmented } from '@/components/Segmented';
import { Steps } from '@/components/Steps';
import { Switch } from '@/components/Switch';
import { TabBar, type TabName } from '@/components/TabBar';
import { TermChip } from '@/components/TermChip';
import { useGo } from '@/navigation/useGo';
import { colors, layout, useScreenInsets } from '@/theme';

export default function ComponentsScreen() {
  const nav = useGo();
  const insets = useScreenInsets();
  const [segment, setSegment] = useState<0 | 1>(0);
  const [switchOn, setSwitchOn] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [tab, setTab] = useState<TabName>('sketch');
  const nothing = () => {};

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <AppBar title="Components" onBack={() => nav.back()} />
      <ScrollView contentContainerStyle={styles.content}>
        <AppText variant="smallStrong">Button</AppText>
        <Button label="Primary" onPress={nothing} />
        <Button label="Primary, disabled" onPress={nothing} disabled />
        <Button label="Secondary" kind="secondary" onPress={nothing} />
        <Button label="Quiet" kind="quiet" onPress={nothing} />

        <AppText variant="smallStrong">Play button, Switch, Term chip</AppText>
        <View style={styles.row}>
          <PlayButton playing={playing} onPress={() => setPlaying(!playing)} testID="demo-play" />
          <PlayButton playing onPress={nothing} />
          <Switch value={switchOn} onChange={setSwitchOn} testID="demo-switch" />
          <Switch value={false} onChange={nothing} />
          <TermChip term="Term" onPress={nothing} />
        </View>

        <AppText variant="smallStrong">Segmented</AppText>
        <Segmented labels={['Option A', 'Option B']} active={segment} onChange={setSegment} testID="demo-segmented" />

        <AppText variant="smallStrong">Steps</AppText>
        <Steps current="draw" />
        <Steps current="compare" />
        <Steps current="build" />
      </ScrollView>
      <TabBar active={tab} onPress={setTab} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgBase },
  content: { paddingHorizontal: layout.side, paddingVertical: 8, gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16 },
});
