import { useMemo, useState } from 'react';
import { View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';

import world from '@/lib/world-dots.json';
import { colors } from '@/lib/theme';

type Props = { been: Set<string>; know: Set<string> };

const data = world as { cols: number; rows: number; dots: [number, number, string | null][] };

/** Dotted world map: amber = been, teal = known, sand = not yet. */
export function DotMap({ been, know }: Props) {
  const [width, setWidth] = useState(0);
  const cell = width / data.cols;
  const height = cell * data.rows;

  const dots = useMemo(
    () =>
      data.dots.map(([c, r, iso]) => ({
        c, r,
        fill: iso && been.has(iso) ? colors.amber : iso && know.has(iso) ? colors.teal : colors.dot,
      })),
    [been, know],
  );

  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      accessible
      accessibilityRole="image"
      accessibilityLabel={`World map: ${been.size} countries visited, ${know.size} countries known`}>
      {width > 0 && (
        <Svg width={width} height={height}>
          {dots.map((d) => (
            <Rect key={`${d.c}-${d.r}`} x={d.c * cell + cell * 0.1} y={d.r * cell + cell * 0.1}
              width={cell * 0.8} height={cell * 0.8} rx={cell * 0.15} fill={d.fill} />
          ))}
        </Svg>
      )}
    </View>
  );
}
