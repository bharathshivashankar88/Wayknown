import type { PropsWithChildren } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, fonts, radius, shadow } from '@/lib/theme';

export function Screen({ children, scroll = true }: PropsWithChildren<{ scroll?: boolean }>) {
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {scroll ? (
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.content, { flex: 1 }]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

/** Serif display text. */
export function Display({ children, size = 30, bold, style }: PropsWithChildren<{ size?: number; bold?: boolean; style?: TextStyle }>) {
  return (
    <Text style={[{ fontFamily: bold ? fonts.displayBold : fonts.display, fontSize: size, lineHeight: Math.round(size * 1.22), color: colors.ink }, style]}>
      {children}
    </Text>
  );
}

export function Body({ children, size = 15, weight = 'body', color = colors.body, style }: PropsWithChildren<{ size?: number; weight?: keyof typeof fonts; color?: string; style?: TextStyle }>) {
  return <Text style={[{ fontFamily: fonts[weight], fontSize: size, lineHeight: Math.round(size * 1.4), color }, style]}>{children}</Text>;
}

export function Title({ children, eyebrow }: PropsWithChildren<{ eyebrow?: string }>) {
  return (
    <View style={{ gap: 4 }}>
      <Display size={32}>{children}</Display>
      {eyebrow ? <Body color={colors.muted}>{eyebrow}</Body> : null}
    </View>
  );
}

export function Card({ children, style }: PropsWithChildren<{ style?: ViewStyle }>) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Button({
  label, onPress, variant = 'primary', disabled, busy,
}: { label: string; onPress: () => void; variant?: 'primary' | 'outline'; disabled?: boolean; busy?: boolean }) {
  const primary = variant === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || busy}
      style={({ pressed }) => [
        styles.button,
        primary ? styles.buttonPrimary : styles.buttonOutline,
        (disabled || busy) && { opacity: 0.5 },
        pressed && { opacity: 0.85 },
      ]}>
      {busy ? <ActivityIndicator color={primary ? colors.white : colors.ink} /> : (
        <Text style={[styles.buttonText, { color: primary ? colors.paper : colors.ink }]}>{label}</Text>
      )}
    </Pressable>
  );
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Body size={13} color={colors.muted}>{label}</Body>
      <TextInput placeholderTextColor={colors.muted} style={styles.input} {...props} />
    </View>
  );
}

export function ErrorText({ children }: PropsWithChildren) {
  return children ? <Text style={styles.error}>{children}</Text> : null;
}

export function SectionHeader({ children, onPress }: PropsWithChildren<{ onPress?: () => void }>) {
  return (
    <Pressable accessibilityRole={onPress ? 'button' : undefined} onPress={onPress} disabled={!onPress}
      style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 44 }}>
      <Display size={22}>{children}</Display>
      {onPress ? <Display size={22} style={{ color: colors.muted }}>›</Display> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 20, gap: 18, paddingBottom: 40 },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, padding: 16, gap: 12, ...shadow },
  button: { minHeight: 50, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 22 },
  buttonPrimary: { backgroundColor: colors.ink },
  buttonOutline: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.ink },
  buttonText: { fontFamily: fonts.semibold, fontSize: 15 },
  input: { minHeight: 48, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, paddingHorizontal: 14, fontSize: 16, color: colors.ink, fontFamily: fonts.body },
  error: { color: colors.wrongText, backgroundColor: colors.wrongBg, padding: 12, borderRadius: radius.md, fontSize: 14, fontFamily: fonts.body },
});
