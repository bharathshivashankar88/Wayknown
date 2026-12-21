import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter';
import { LibreCaslonText_400Regular, LibreCaslonText_400Regular_Italic, LibreCaslonText_700Bold } from '@expo-google-fonts/libre-caslon-text';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import { Button } from '@/components/ui';
import { SessionProvider, useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { colors, fonts } from '@/lib/theme';

// MVP preview: no login screen. The app signs in to a shared demo account automatically.
// Replace with real sign-in (src/later/sign-in.tsx is kept for later) before launch.
const DEMO_EMAIL = process.env.EXPO_PUBLIC_DEMO_EMAIL;
const DEMO_PASSWORD = process.env.EXPO_PUBLIC_DEMO_PASSWORD;

export default function Root() {
  const [fontsLoaded] = useFonts({
    Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold,
    LibreCaslonText_400Regular, LibreCaslonText_400Regular_Italic, LibreCaslonText_700Bold,
  });
  if (!fontsLoaded) return <View style={{ flex: 1, backgroundColor: colors.paper }} />;
  return (
    <SessionProvider>
      <StatusBar style="dark" />
      <RootNavigator />
    </SessionProvider>
  );
}

function RootNavigator() {
  const { session, isLoading } = useSession();
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (isLoading || session) return;
    if (!DEMO_EMAIL || !DEMO_PASSWORD) {
      setError('Demo account details are missing from the .env file.');
      return;
    }
    setError(null);
    supabase.auth
      .signInWithPassword({ email: DEMO_EMAIL, password: DEMO_PASSWORD })
      .then(({ error }) => error && setError(error.message))
      .catch((e) => setError(String(e?.message ?? e)));
  }, [isLoading, session, attempt]);

  if (!session) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24, backgroundColor: colors.paper }}>
        <Text style={{ fontSize: 30, fontFamily: fonts.display, color: colors.ink }}>Wayknown</Text>
        {error ? (
          <>
            <Text style={{ color: colors.wrongText, textAlign: 'center' }}>Couldn't open the demo: {error}</Text>
            <Button label="Try again" onPress={() => setAttempt((n) => n + 1)} />
          </>
        ) : (
          <ActivityIndicator color={colors.teal} />
        )}
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.paper } }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen
        name="visit/[iso]"
        options={{ presentation: 'modal', headerShown: true, title: 'Add a trip', headerTintColor: colors.ink,
          headerStyle: { backgroundColor: colors.paper }, headerTitleStyle: { fontFamily: fonts.display } }}
      />
      <Stack.Screen name="light" options={{ presentation: 'fullScreenModal', headerShown: false }} />
      <Stack.Screen
        name="trips"
        options={{ headerShown: true, title: 'Where have you been?', headerTintColor: colors.ink,
          headerStyle: { backgroundColor: colors.paper }, headerTitleStyle: { fontFamily: fonts.display } }}
      />
    </Stack>
  );
}
