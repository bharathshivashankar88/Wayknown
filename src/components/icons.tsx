import type { ColorValue } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

type P = { color: ColorValue; size?: number };

export function HomeIcon({ color, size = 24 }: P) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <Path d="M3 11.2 12 4l9 7.2V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
    </Svg>
  );
}

export function CompassIcon({ color, size = 24 }: P) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinejoin="round">
      <Circle cx="12" cy="12" r="9" />
      <Path d="M15.5 8.5 13.4 13.4 8.5 15.5 10.6 10.6z" />
    </Svg>
  );
}

export function BarsIcon({ color, size = 24 }: P) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <Rect x="4" y="13" width="4" height="7" rx="1" />
      <Rect x="10" y="8" width="4" height="12" rx="1" />
      <Rect x="16" y="4" width="4" height="16" rx="1" />
    </Svg>
  );
}

export function PlayIcon({ color, size = 16 }: P) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <Path d="M8 5v14l11-7z" />
    </Svg>
  );
}

export function CompassRose({ color, size = 20 }: P) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.4}>
      <Circle cx="12" cy="12" r="10" />
      <Path d="M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2z" fill={color} />
    </Svg>
  );
}

/** Wayknown mark: sun over mountains in a circle. */
export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Circle cx="20" cy="20" r="18" fill="none" stroke="#C9861F" strokeWidth={2} />
      <Circle cx="20" cy="17" r="6" fill="#E0A33B" />
      <Path d="M4 30l9-10 6 6 5-5 12 9z" fill="#1E2B35" />
      <Path d="M13 20l3 3-3 1-3-1z" fill="#F4EAD8" />
    </Svg>
  );
}

export function FlagIcon({ color, size = 26 }: P) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M5 21V3" stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Path d="M5 4h12l-2.5 4L17 12H5z" fill={color} />
    </Svg>
  );
}

export function BookIcon({ color, size = 26 }: P) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinejoin="round">
      <Path d="M3 5c3-1 6-1 9 1v14c-3-2-6-2-9-1z" />
      <Path d="M21 5c-3-1-6-1-9 1v14c3-2 6-2 9-1z" />
    </Svg>
  );
}
