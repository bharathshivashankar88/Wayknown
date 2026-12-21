import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Share, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';

import { DigLayers } from '@/components/DigLayers';
import { Body, Button, Card, Display, ErrorText } from '@/components/ui';
import { finishDig, getTodayDig, startDig, submitGuess, shareText, type DigFind, type DigStart, type DigSummary, type DigToday } from '@/lib/dig';
import { recompute } from '@/lib/data';
import { colors, fonts, radius } from '@/lib/theme';

type Phase = 'loading' | 'intro' | 'playing' | 'finishing' | 'results';

export default function DailyDig() {
  const [phase, setPhase] = useState<Phase>('loading');
  const [today, setToday] = useState<DigToday | null>(null);
  const [play, setPlay] = useState<DigStart | null>(null);
  const [finds, setFinds] = useState<DigFind[]>([]);
  const [lastId, setLastId] = useState<number | null>(null);
  const [guess, setGuess] = useState('');
  const [feedback, setFeedback] = useState<{ text: string; tone: 'good' | 'neutral' | 'bad' } | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [summary, setSummary] = useState<DigSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const finishing = useRef(false);

  const finish = useCallback(async (playId: number) => {
    if (finishing.current) return;
    finishing.current = true;
    setPhase('finishing');
    try {
      const s = await finishDig(playId);
      setSummary(s);
      setPhase('results');
      recompute().catch(() => {});
    } catch (e: any) {
      setError(e.message);
      finishing.current = false;
    }
  }, []);

  // Load today's Dig; resume or show results if already played
  useEffect(() => {
    getTodayDig()
      .then(async (t) => {
        setToday(t);
        if (t.status === 'new') return setPhase('intro');
        const p = await startDig();
        setPlay(p);
        setFinds(p.finds);
        const left = Math.floor((new Date(p.started_at).getTime() + p.seconds * 1000 - Date.now()) / 1000);
        if (p.finished || left <= 0) return finish(p.play_id);
        setSecondsLeft(left);
        setPhase('playing');
      })
      .catch((e) => setError(e.message));
  }, [finish]);

  // Countdown
  useEffect(() => {
    if (phase !== 'playing' || !play) return;
    const end = new Date(play.started_at).getTime() + play.seconds * 1000;
    const t = setInterval(() => {
      const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setSecondsLeft(left);
      if (left <= 0) { clearInterval(t); finish(play.play_id); }
    }, 250);
    return () => clearInterval(t);
  }, [phase, play, finish]);

  async function begin() {
    setError(null);
    try {
      const p = await startDig();
      setPlay(p);
      setFinds(p.finds);
      setSecondsLeft(p.seconds);
      setPhase('playing');
      setTimeout(() => inputRef.current?.focus(), 50);
    } catch (e: any) {
      setError(e.message);
    }
  }

  async function submit() {
    const g = guess.trim();
    if (!g || !play) return;
    setGuess('');
    inputRef.current?.focus();
    try {
      const r = await submitGuess(play.play_id, g);
      if (r.status === 'found') {
        setFinds((f) => [...f, r]);
        setLastId(r.answer_id);
        setFeedback({ text: `${r.answer} · ${r.layer_name} · +${r.points}`, tone: 'good' });
      } else if (r.status === 'duplicate') {
        setLastId(r.answer_id);
        setFeedback({ text: `Already found: ${r.answer}`, tone: 'neutral' });
      } else if (r.status === 'not_found') {
        setFeedback({ text: `"${g}" isn't on our list`, tone: 'bad' });
      } else {
        finish(play.play_id);
      }
    } catch (e: any) {
      setFeedback({ text: e.message, tone: 'bad' });
    }
  }

  async function share() {
    if (!summary || !today) return;
    const message = shareText(summary, today.country_name);
    try {
      await Share.share({ message });
    } catch {
      setFeedback({ text: 'Sharing is not available here', tone: 'neutral' });
    }
  }

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.top}>
        <Body size={14} weight="semibold" color={colors.muted}>Daily Dig{today ? ` · ${today.country_name}` : ''}</Body>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={close} style={styles.close}>
          <Body size={22} color={colors.ink}>×</Body>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <ErrorText>{error}</ErrorText>

        {phase === 'loading' && !error && <ActivityIndicator color={colors.teal} style={{ marginTop: 80 }} />}

        {phase === 'intro' && today && (
          <View style={{ gap: 18 }}>
            <Display size={34}>{today.prompt}</Display>
            <Body color={colors.body}>
              You have {today.seconds} seconds. Every correct answer counts; rarer answers dig deeper and score more.
            </Body>
            <DigLayers finds={[]} />
            <Button label="Start digging" onPress={begin} />
          </View>
        )}

        {phase === 'playing' && play && (
          <View style={{ gap: 14 }}>
            <View style={styles.playHead}>
              <Display size={26} style={{ flex: 1 }}>{play.prompt}</Display>
              <Timer left={secondsLeft} total={play.seconds} />
            </View>
            <View style={styles.inputRow}>
              <TextInput
                ref={inputRef}
                value={guess}
                onChangeText={setGuess}
                onSubmitEditing={submit}
                submitBehavior="submit"
                returnKeyType="send"
                autoCorrect={false}
                autoCapitalize="none"
                placeholder="Type an answer, press enter"
                placeholderTextColor={colors.muted}
                accessibilityLabel="Your answer"
                style={styles.input}
              />
              <Pressable accessibilityRole="button" accessibilityLabel="Submit answer" onPress={submit} style={styles.send}>
                <Body size={16} weight="bold" color={colors.paper}>↵</Body>
              </Pressable>
            </View>
            <View accessibilityLiveRegion="polite">
            <Body size={14} weight="medium"
              color={feedback?.tone === 'good' ? colors.tealDark : feedback?.tone === 'bad' ? colors.wrongText : colors.muted}>
              {feedback?.text ?? `${finds.length} found`}
            </Body>
            </View>
            <DigLayers finds={finds} highlight={lastId} />
            <Button label="Finish early" variant="outline" onPress={() => finish(play.play_id)} />
          </View>
        )}

        {phase === 'finishing' && <ActivityIndicator color={colors.teal} style={{ marginTop: 80 }} />}

        {phase === 'results' && summary && (
          <View style={{ gap: 16 }}>
            <View style={styles.result}>
              <Body size={13} color={colors.inkSoftOnDark}>{summary.prompt}</Body>
              <Display size={40} bold style={{ color: colors.paper }}>{summary.depth_name}</Display>
              <Body size={15} color={colors.paperMuted}>
                {summary.find_count} of {summary.answer_count} finds · {summary.points} points
              </Body>
            </View>
            <DigLayers finds={summary.finds} depth={summary.depth || undefined} />
            <Card>
              <Body size={13} color={colors.muted}>Your share grid (no answers shown)</Body>
              <Body size={15} style={{ fontFamily: fonts.body }}>{today ? shareText(summary, today.country_name) : ''}</Body>
            </Card>
            <Button label="Share" onPress={share} />
            <Button label="Done for today" variant="outline" onPress={close} />
            <Body size={13} color={colors.muted} style={{ textAlign: 'center' }}>A new Dig opens tomorrow.</Body>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function Timer({ left, total }: { left: number; total: number }) {
  const r = 24, c = 2 * Math.PI * r;
  const frac = Math.max(0, Math.min(1, left / total));
  return (
    <View style={{ width: 60, height: 60, alignItems: 'center', justifyContent: 'center' }}
      accessible accessibilityLabel={`${left} seconds left`}>
      <Svg width={60} height={60} style={{ position: 'absolute' }}>
        <Circle cx={30} cy={30} r={r} stroke={colors.line} strokeWidth={5} fill="none" />
        <Circle cx={30} cy={30} r={r} stroke={left <= 10 ? colors.wrongText : colors.teal} strokeWidth={5} fill="none"
          strokeDasharray={`${c} ${c}`} strokeDashoffset={c * (1 - frac)} strokeLinecap="round" rotation={-90} origin="30, 30" />
      </Svg>
      <Body size={16} weight="bold" color={colors.ink}>{left}</Body>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 4 },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 20, paddingTop: 8, gap: 16, paddingBottom: 40 },
  playHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  inputRow: { flexDirection: 'row', gap: 8 },
  input: { flex: 1, minHeight: 50, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, paddingHorizontal: 14, fontSize: 17, color: colors.ink, fontFamily: fonts.body },
  send: { width: 50, height: 50, borderRadius: radius.md, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  result: { backgroundColor: colors.ink, borderRadius: radius.lg, padding: 20, gap: 4 },
});
