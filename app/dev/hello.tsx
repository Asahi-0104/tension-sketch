// Requirement 1, "Hello world": one screen that shows the text "Hello world",
// built with React Native and Expo and opened on the iPhone through Expo Go.
// The app bar gives the screen a way back to Dev checks (section 16.1).

import { StyleSheet, View } from 'react-native';

import { AppBar } from '@/components/AppBar';
import { AppText } from '@/components/AppText';
import { useGo } from '@/navigation/useGo';
import { colors, useScreenInsets } from '@/theme';

export default function HelloWorldScreen() {
  const nav = useGo();
  const insets = useScreenInsets();
  return (
    <View style={[styles.screen, { paddingTop: insets.top }]} testID="screen-hello">
      <AppBar title="Dev checks" onBack={() => nav.back()} />
      <View style={styles.middle}>
        <AppText variant="displayM" testID="hello-text">
          Hello world
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgBase },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
