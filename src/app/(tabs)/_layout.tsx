import { Tabs } from 'expo-router';

import { BarsIcon, CompassIcon, HomeIcon } from '@/components/icons';
import { colors, fonts } from '@/lib/theme';

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.amberDeep,
        tabBarInactiveTintColor: colors.ink,
        tabBarLabelStyle: { fontFamily: fonts.medium, fontSize: 12 },
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.line, height: 64, paddingTop: 6 },
        sceneStyle: { backgroundColor: colors.paper },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: ({ color }) => <HomeIcon color={color} /> }} />
      <Tabs.Screen name="challenge" options={{ title: 'Explore', tabBarIcon: ({ color }) => <CompassIcon color={color} /> }} />
      <Tabs.Screen name="profile" options={{ title: 'Progress', tabBarIcon: ({ color }) => <BarsIcon color={color} /> }} />
    </Tabs>
  );
}
