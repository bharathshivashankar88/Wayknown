import { StyleSheet, Text, View } from 'react-native';

import { LAYERS, type DigFind } from '@/lib/dig';
import { fonts, radius } from '@/lib/theme';

type Props = { finds: DigFind[]; highlight?: number | null; depth?: number };

/** Cross-section of the five layers, each find placed at its depth. */
export function DigLayers({ finds, highlight, depth }: Props) {
  return (
    <View style={styles.wrap} accessible accessibilityLabel={describe(finds)}>
      {LAYERS.map((l) => {
        const here = finds.filter((f) => f.layer === l.n);
        const isDepth = depth === l.n;
        return (
          <View key={l.n} style={[styles.band, { backgroundColor: l.bg }, isDepth && styles.depthBand]}>
            <Text style={[styles.label, { color: l.fg }]}>{l.name}</Text>
            <View style={styles.gems}>
              {here.map((f) => (
                <View
                  key={f.answer_id}
                  style={[
                    styles.gem,
                    { borderColor: l.fg, backgroundColor: l.n >= 4 ? 'rgba(251,246,236,0.14)' : 'rgba(30,43,53,0.08)' },
                    highlight === f.answer_id && styles.gemNew,
                  ]}>
                  <Text style={[styles.gemText, { color: highlight === f.answer_id ? '#1E2B35' : l.fg }]}>{f.answer}</Text>
                </View>
              ))}
            </View>
          </View>
        );
      })}
    </View>
  );
}

function describe(finds: DigFind[]) {
  if (!finds.length) return 'Your dig: no finds yet';
  return 'Your dig: ' + LAYERS.map((l) => {
    const n = finds.filter((f) => f.layer === l.n).length;
    return n ? `${n} in ${l.name}` : null;
  }).filter(Boolean).join(', ');
}

const styles = StyleSheet.create({
  wrap: { borderRadius: radius.md, overflow: 'hidden' },
  band: { minHeight: 52, paddingHorizontal: 12, paddingVertical: 8, gap: 6 },
  depthBand: { borderTopWidth: 2, borderBottomWidth: 2, borderColor: '#E0A33B' },
  label: { fontFamily: fonts.semibold, fontSize: 12, letterSpacing: 0.3 },
  gems: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  gem: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3 },
  gemNew: { backgroundColor: '#E0A33B', borderColor: '#E0A33B' },
  gemText: { fontFamily: fonts.medium, fontSize: 13 },
});
