import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Button, Card, ErrorText, Field, Screen, Title } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { colors } from '@/lib/theme';

export default function SignIn() {
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    setError(null);
    setNotice(null);
    const creds = { email: email.trim(), password };
    const { data, error } =
      mode === 'in' ? await supabase.auth.signInWithPassword(creds) : await supabase.auth.signUp(creds);
    setBusy(false);
    if (error) return setError(error.message);
    if (mode === 'up' && !data.session) {
      setNotice('Account created. Check your email to confirm it, then sign in.');
      setMode('in');
    }
    // On success the session changes and the app moves to the main screens by itself.
  }

  return (
    <Screen>
      <View style={{ height: 40 }} />
      <Title eyebrow="How well do you know the world?">Wayknown</Title>
      <Card>
        <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
        <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete={mode === 'in' ? 'current-password' : 'new-password'} />
        <ErrorText>{error}</ErrorText>
        {notice ? <Text style={{ color: colors.tealDark, fontSize: 14 }}>{notice}</Text> : null}
        <Button label={mode === 'in' ? 'Sign in' : 'Create account'} onPress={submit} busy={busy} disabled={!email || password.length < 6} />
        <Pressable accessibilityRole="button" onPress={() => setMode(mode === 'in' ? 'up' : 'in')} style={{ padding: 8, alignItems: 'center' }}>
          <Text style={{ color: colors.ink, fontWeight: '600' }}>
            {mode === 'in' ? 'New here? Create an account' : 'Already have an account? Sign in'}
          </Text>
        </Pressable>
      </Card>
    </Screen>
  );
}
