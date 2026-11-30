// The three tabs of the app: Tracks, Sketch, Learn (rule 10 of the specification).
// The tab bar itself is the app's own component, drawn as in the Figma file.

import { Tabs, type BottomTabBarProps } from 'expo-router/js-tabs';

import { TabBar, type TabName } from '@/components/TabBar';
import { colors } from '@/theme';

/** The route file behind each tab. */
const routeOfTab: Record<TabName, string> = { tracks: 'index', sketch: 'sketch', learn: 'learn' };

function AppTabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const activeRoute = state.routes[state.index].name;
  const active = (Object.keys(routeOfTab) as TabName[]).find((tab) => routeOfTab[tab] === activeRoute) ?? 'tracks';

  // The same steps as Expo Router's own tab bar takes when a tab is pressed.
  const onPress = (tab: TabName) => {
    const route = state.routes.find((candidate) => candidate.name === routeOfTab[tab]);
    if (!route) return;
    // Tell the navigator about the press first. This is what makes a second tap on
    // "Sketch" go back from Compare to the Sketch screen.
    const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (tab !== active && !event.defaultPrevented) {
      navigateToTab(route.key);
    }
  };

  return <TabBar active={active} onPress={onPress} />;
}

export default function TabsLayout() {
  return (
    <Tabs
      // Back from Learn returns to the tab the user came from.
      backBehavior="history"
      tabBar={(props) => <AppTabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bgBase } }}
    >
      <Tabs.Screen name="index" options={{ title: 'Tracks' }} />
      <Tabs.Screen name="sketch" options={{ title: 'Sketch' }} />
      <Tabs.Screen name="learn" options={{ title: 'Learn' }} />
    </Tabs>
  );
}
