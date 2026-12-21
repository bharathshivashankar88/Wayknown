import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Share, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';

import { RevealScene } from '@/components/RevealScene';
import { Body, Display } from '@/components/ui';
import { recompute } from '@/lib/data';
import { finishDig, getTodayDig, startDig, submitGuess, type DigFind, type DigStart, type DigSummary, type DigToday } from '@/lib/dig';
import { lightOf, nextStep, revealShareText, sceneFor, stageOf, STAGES } from '@/lib/reveal';
import { colors, fonts, radius } from '@/lib/theme';

type Phase = 'loading' | 'intro' | 'playing' | 'finishing' | 'results';
type Feedback = { text: string; tone: 'good' | 'neutral' | 'bad' };

export default function LightUp() {
  const [phase, setPhase] = useState<Phase>('loading');
  const [today, setToday] = useState<DigToday | null>(null);
  const [play, setPlay] = useState<DigStart | null>(null);
  const [finds, setFinds] = useState<DigFind[]>([]);
  const [guess, setGuess] = useState('');
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [unlocked, setUnlocked] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [summary, setSummary] = useState<DigSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const finishing = useRef(false);

  const shownFinds = summary ? summary.finds : finds;
  const stage = stageOf(shownFinds);
  const images = sceneFor(today?.country_iso);
  const country = today?.country_name ?? '';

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

  // Load today's game; resume it, or show the result if already played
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

  // Countdown from the server's start time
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

  // Announce a newly reached stage for a moment
  useEffect(() => {
    if (phase !== 'playing' || stage === 0) return;
    setUnlocked(STAGES[stage].name);
    const t = setTimeout(() => setUnlocked(null), 2200);
    return () => clearTimeout(t);
  }, [stage, phase]);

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
        setFeedback({ text: `${r.answer}  +${r.points} light${Number(r.share) <= 0.05 ? ' · rare' : ''}`, tone: 'good' });
      } else if (r.status === 'duplicate') {
        setFeedback({ text: `Already lit: ${r.answer}`, tone: 'neutral' });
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
    if (!summary) return;
    try {
      await Share.share({ message: revealShareText(summary.finds, country, summary.play_date) });
    } catch {
      setFeedback({ text: 'Sharing is not available here', tone: 'neutral' });
    }
  }

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const step = nextStep(shownFinds);

  return (
    <View style={styles.root}>
      <View style={styles.frame}>
        <RevealScene images={images} stage={stage} label={`${country} scene, lit to ${STAGES[stage].name}`} />

        <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
          {/* Top bar */}
          <View style={styles.top}>
            <View style={styles.pill}>
              <Body size={13} weight="semibold" color={colors.amberSoft}>LIGHT UP {country.toUpperCase()}</Body>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              {phase === 'playing' && play && <Timer left={secondsLeft} total={play.seconds} />}
              <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={close} style={styles.close}>
                <Body size={22} color={colors.paper}>×</Body>
              </Pressable>
            </View>
          </View>

          {unlocked && (
            <View style={styles.unlock} accessibilityLiveRegion="polite">
              <Body size={12} weight="semibold" color={colors.amberSoft}>NOW LIT</Body>
              <Display size={30} style={{ color: colors.paper }}>{unlocked}</Display>
            </View>
          )}

          <View style={{ flex: 1 }} />

          {/* Bottom panel */}
          <View style={styles.panel}>
            {error && <Body size={14} color="#FFB4A0">{error}</Body>}
            {(phase === 'loading' || phase === 'finishing') && !error && <ActivityIndicator color={colors.amber} />}

            {phase === 'intro' && today && (
              <>
                <Display size={28} style={{ color: colors.paper }}>{today.prompt}</Display>
                <Body size={15} color={colors.paperMuted}>
                  {today.seconds} seconds. Every answer brings light to {country}. The rarer the answer, the brighter it gets.
                </Body>
                <StageLadder stage={0} />
                <PrimaryButton label="Start" onPress={begin} />
              </>
            )}

            {phase === 'playing' && play && (
              <>
                <Body size={15} weight="semibold" color={colors.paper}>{play.prompt}</Body>
                <StageLadder stage={stage} />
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
                    placeholderTextColor="#8C93A3"
                    accessibilityLabel="Your answer"
                    style={styles.input}
                  />
                  <Pressable accessibilityRole="button" accessibilityLabel="Submit answer" onPress={submit} style={styles.send}>
                    <Body size={18} weight="bold" color={colors.ink}>↵</Body>
                  </Pressable>
                </View>
                <View accessibilityLiveRegion="polite" style={{ minHeight: 20 }}>
                  <Body size={14} weight="medium"
                    color={feedback?.tone === 'good' ? colors.amberSoft : feedback?.tone === 'bad' ? '#FFB4A0' : colors.inkSoftOnDark}>
                    {feedback?.text ?? step ?? ''}
                  </Body>
                </View>
                <FoundRow finds={finds} />
                <Pressable accessibilityRole="button" onPress={() => finish(play.play_id)} style={{ alignSelf: 'center', padding: 6 }}>
                  <Body size={14} color={colors.inkSoftOnDark}>Finish early</Body>
                </Pressable>
              </>
            )}

            {phase === 'results' && summary && (
              <>
                <Body size={13} weight="semibold" color={colors.amberSoft}>YOU LIT {country.toUpperCase()} TO</Body>
                <Display size={40} bold style={{ color: colors.paper }}>{STAGES[stage].name}</Display>
                <Body size={15} color={colors.paperMuted}>
                  {summary.find_count} of {summary.answer_count} answers · {lightOf(summary.finds)} light
                </Body>
                <StageLadder stage={stage} />
                <FoundRow finds={summary.finds} />
                <View style={styles.shareBox}>
                  <Body size={14} color={colors.paper} style={{ fontFamily: fonts.body }}>
                    {revealShareText(summary.finds, country, summary.play_date)}
                  </Body>
                </View>
                <PrimaryButton label="Share" onPress={share} />
                <Pressable accessibilityRole="button" onPress={close} style={{ alignSelf: 'center', padding: 6 }}>
                  <Body size={14} color={colors.inkSoftOnDark}>Done · a new country opens tomorrow</Body>
                </Pressable>
              </>
            )}
          </View>
        </SafeAreaView>
      </View>
    </View>
  );
}

function StageLadder({ stage }: { stage: number }) {
  return (
    <View style={styles.ladder} accessible accessibilityLabel={`Stage ${stage + 1} of 5: ${STAGES[stage].name}`}>
      {STAGES.map((s, i) => (
        <View key={s.name} style={{ flex: 1, gap: 5 }}>
          <View style={[styles.bar, i <= stage && styles.barLit]} />
          <Body size={10} weight={i === stage ? 'bold' : 'medium'} color={i <= stage ? colors.amberSoft : '#7D8494'}>
            {s.name.toUpperCase()}
          </Body>
        </View>
      ))}
    </View>
  );
}

function FoundRow({ finds }: { finds: DigFind[] }) {
  if (!finds.length) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
      {finds.map((f) => {
        const rare = Number(f.share) <= 0.05;
        return (
          <View key={f.answer_id} style={[styles.chip, rare && styles.chipRare]}>
            <Body size={13} weight="semibold" color={rare ? colors.ink : colors.paper}>{f.answer}</Body>
            <Body size={12} color={rare ? colors.ink : colors.inkSoftOnDark}>+{f.points}</Body>
          </View>
        );
      })}
    </ScrollView>
  );
}

function PrimaryButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress}
      style={({ pressed }) => [styles.primary, pressed && { opacity: 0.85 }]}>
      <Body size={17} weight="bold" color={colors.ink}>{label}</Body>
    </Pressable>
  );
}

function Timer({ left, total }: { left: number; total: number }) {
  const r = 19, c = 2 * Math.PI * r;
  const frac = Math.max(0, Math.min(1, left / total));
  return (
    <View style={styles.timer} accessible accessibilityLabel={`${left} seconds left`}>
      <Svg width={48} height={48} style={{ position: 'absolute' }}>
        <Circle cx={24} cy={24} r={r} stroke="rgba(255,255,255,0.18)" strokeWidth={4} fill="none" />
        <Circle cx={24} cy={24} r={r} stroke={left <= 10 ? '#FF8A6B' : colors.amber} strokeWidth={4} fill="none"
          strokeDasharray={`${c} ${c}`} strokeDashoffset={c * (1 - frac)} strokeLinecap="round" rotation={-90} origin="24, 24" />
      </Svg>
      <Body size={15} weight="bold" color={colors.paper}>{left}</Body>
    </View>
  );
}

const glass = 'rgba(10, 18, 36, 0.78)';

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.night, alignItems: 'center' },
  frame: { flex: 1, width: '100%', maxWidth: 480, overflow: 'hidden' },
  safe: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 8 },
  pill: { backgroundColor: glass, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1, borderColor: 'rgba(224,163,59,0.45)' },
  close: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: glass },
  timer: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: glass },
  unlock: { alignSelf: 'center', marginTop: 24, backgroundColor: glass, borderRadius: radius.lg, paddingHorizontal: 22, paddingVertical: 12, alignItems: 'center', borderWidth: 1, borderColor: colors.amber },
  panel: { margin: 12, padding: 18, gap: 12, borderRadius: radius.lg, backgroundColor: glass, borderWidth: 1, borderColor: 'rgba(224,163,59,0.35)' },
  ladder: { flexDirection: 'row', gap: 4 },
  bar: { height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.16)' },
  barLit: { backgroundColor: colors.amber },
  inputRow: { flexDirection: 'row', gap: 8 },
  input: { flex: 1, minHeight: 50, borderRadius: radius.md, borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)', backgroundColor: 'rgba(255,255,255,0.08)', paddingHorizontal: 14, fontSize: 17, color: colors.paper, fontFamily: fonts.body },
  send: { width: 50, height: 50, borderRadius: radius.md, backgroundColor: colors.amber, alignItems: 'center', justifyContent: 'center' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.12)' },
  chipRare: { backgroundColor: colors.amberSoft },
  shareBox: { borderRadius: radius.md, padding: 12, backgroundColor: 'rgba(255,255,255,0.06)' },
  primary: { minHeight: 52, borderRadius: radius.pill, backgroundColor: colors.amber, alignItems: 'center', justifyContent: 'center' },
});
