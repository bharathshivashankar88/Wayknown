import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { PlayIcon } from '@/components/icons';

import { Body, Button, Card, Display, ErrorText, Screen, Title } from '@/components/ui';
import { recompute } from '@/lib/data';
import { supabase } from '@/lib/supabase';
import { colors, fonts, radius } from '@/lib/theme';
import type { ChallengeCountry, ChallengeQuestion, WorldScore } from '@/lib/types';

const SECONDS = 20;
type Result = { chosen: number; answer: number; correct: boolean };

export default function Challenge() {
  const [countries, setCountries] = useState<ChallengeCountry[]>([]);
  const [country, setCountry] = useState<ChallengeCountry | null>(null);
  const [questions, setQuestions] = useState<ChallengeQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(SECONDS);
  const [final, setFinal] = useState<WorldScore | null>(null);
  const [error, setError] = useState<string | null>(null);
  const startedAt = useRef(Date.now());

  useFocusEffect(
    useCallback(() => {
      supabase.rpc('challenge_countries').then(({ data, error }) => {
        if (error) setError(error.message);
        else setCountries((data ?? []) as ChallengeCountry[]);
      });
    }, []),
  );

  const question = questions[index];
  const finished = questions.length > 0 && index >= questions.length;

  // Countdown for the current question
  useEffect(() => {
    if (!question || result) return;
    startedAt.current = Date.now();
    setSecondsLeft(SECONDS);
    const t = setInterval(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearInterval(t);
  }, [question?.id, result]);

  useEffect(() => {
    if (question && !result && secondsLeft <= 0) answer(-1);
  }, [secondsLeft]);

  // When the round ends, recompute the score
  useEffect(() => {
    if (finished && !final) recompute().then(setFinal).catch((e) => setError(e.message));
  }, [finished]);

  async function start(c: ChallengeCountry) {
    setError(null);
    const { data, error } = await supabase.rpc('get_challenge', { p_country: c.iso2, p_count: 5 });
    if (error) return setError(error.message);
    if (!data?.length) return setError(`You've answered every ${c.name} question in the last 90 days. Try another country.`);
    setCountry(c);
    setQuestions(data as ChallengeQuestion[]);
    setIndex(0);
    setCorrectCount(0);
    setResult(null);
    setFinal(null);
  }

  async function answer(chosen: number) {
    if (!question || result) return;
    const { data, error } = await supabase.rpc('submit_answer', {
      p_question: question.id,
      p_chosen: chosen,
      p_ms: Date.now() - startedAt.current,
    });
    if (error) return setError(error.message);
    const r = data as { correct: boolean; answer_index: number };
    setResult({ chosen, answer: r.answer_index, correct: r.correct });
    if (r.correct) setCorrectCount((n) => n + 1);
  }

  function next() {
    setResult(null);
    setIndex((i) => i + 1);
  }

  function reset() {
    setCountry(null);
    setQuestions([]);
    setIndex(0);
    setFinal(null);
  }

  // 1. Pick a journey
  if (!country) {
    return (
      <Screen>
        <Title eyebrow="Short, fun challenges to grow your world knowledge.">Pick a Journey</Title>
        <ErrorText>{error}</ErrorText>
        {countries.length === 0 && <Body color={colors.muted}>No question packs are live yet.</Body>}
        {countries.map((c, i) => (
          <Pressable key={c.iso2} accessibilityRole="button" accessibilityLabel={`Start ${c.name} journey`} onPress={() => start(c)}>
            <Card style={styles.journey}>
              <View style={[styles.journeyArt, { backgroundColor: i % 2 ? colors.amberDeep : colors.teal }]}>
                <Display size={28} bold style={{ color: colors.paper }}>{c.iso2}</Display>
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <Display size={21}>{c.name}</Display>
                <Body size={13} color={colors.muted}>Culture, food, history, places and language.</Body>
                <Body size={12} weight="medium" color={colors.body}>5 Qs  ·  about 2 min  ·  {c.question_count} in pack</Body>
              </View>
              <View style={styles.play}><PlayIcon color={colors.paper} /></View>
            </Card>
          </Pressable>
        ))}
      </Screen>
    );
  }

  // 3. Round finished
  if (finished) {
    return (
      <Screen>
        <Title eyebrow={country.name}>Round complete</Title>
        <View style={styles.summary}>
          <Text style={styles.summaryBig}>{correctCount} / {questions.length}</Text>
          <Text style={styles.summaryText}>correct answers</Text>
          {final && <Text style={styles.summaryText}>World Score now {final.world_score} · {final.traveller_type}</Text>}
        </View>
        <ErrorText>{error}</ErrorText>
        <Button label="Play another country" onPress={reset} />
      </Screen>
    );
  }

  // 2. Question
  return (
    <Screen>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Title eyebrow={`Question ${index + 1} of ${questions.length}`}>{country.name}</Title>
        <View style={styles.timer}><Text style={styles.timerText}>0:{String(Math.max(secondsLeft, 0)).padStart(2, '0')}</Text></View>
      </View>

      <Card>
        <Text style={styles.chip}>{question.category} · {country.name}</Text>
        <Text style={styles.prompt}>{question.prompt}</Text>
        {question.options.map((opt, i) => {
          const isAnswer = result && i === result.answer;
          const isWrongPick = result && i === result.chosen && !result.correct;
          return (
            <Pressable
              key={i}
              accessibilityRole="button"
              disabled={!!result}
              onPress={() => answer(i)}
              style={[styles.option, isAnswer && styles.optionRight, isWrongPick && styles.optionWrong]}>
              <Text style={[styles.optionKey, isAnswer && { color: colors.white }]}>{String.fromCharCode(65 + i)}</Text>
              <Text style={[styles.optionText, isAnswer && { color: colors.white }, isWrongPick && { color: colors.wrongText }]}>{opt}</Text>
              {isAnswer ? <Text style={styles.tag}>Correct</Text> : isWrongPick ? <Text style={[styles.tag, { color: colors.wrongText }]}>Not quite</Text> : null}
            </Pressable>
          );
        })}
      </Card>

      <ErrorText>{error}</ErrorText>
      {result && (
        <>
          <Text style={styles.feedback}>
            {result.chosen === -1 ? 'Time ran out.' : result.correct ? 'Correct — Know points earned.' : 'Not quite.'}
          </Text>
          <Button label={index + 1 < questions.length ? 'Next question' : 'See results'} onPress={next} />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  journey: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 10 },
  journeyArt: { width: 96, height: 96, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  play: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  timer: { backgroundColor: colors.ink, borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 8 },
  timerText: { color: colors.paper, fontFamily: fonts.semibold, fontSize: 14 },
  chip: { alignSelf: 'flex-start', backgroundColor: colors.tealTint, color: colors.tealDark, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4, fontSize: 12, fontFamily: fonts.semibold, overflow: 'hidden', textTransform: 'capitalize' },
  prompt: { fontSize: 22, fontFamily: fonts.display, color: colors.ink, lineHeight: 30 },
  option: { minHeight: 52, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, paddingHorizontal: 14, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12 },
  optionRight: { backgroundColor: colors.teal, borderColor: colors.teal },
  optionWrong: { backgroundColor: colors.wrongBg, borderColor: '#D9824A' },
  optionKey: { width: 28, height: 28, borderRadius: 14, borderWidth: 1, borderColor: colors.line, textAlign: 'center', lineHeight: 26, fontFamily: fonts.bold, color: colors.ink },
  optionText: { flex: 1, fontSize: 15, color: colors.ink, fontFamily: fonts.body },
  tag: { fontSize: 12, fontFamily: fonts.bold, color: colors.white },
  feedback: { fontSize: 16, fontFamily: fonts.display, color: colors.ink, textAlign: 'center' },
  summary: { backgroundColor: colors.ink, borderRadius: radius.lg, padding: 24, alignItems: 'center', gap: 6 },
  summaryBig: { fontSize: 52, fontFamily: fonts.displayBold, color: colors.paper },
  summaryText: { color: '#E8E2D4', fontSize: 15, fontFamily: fonts.body },
});
