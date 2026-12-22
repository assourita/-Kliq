import { useId } from 'react';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

interface BrandMarkProps {
  size?: number;
}

/** Monogramme Kliq : un « K » en blocs, comme un clic sur fond bleu nuit (identique au web). */
export function BrandMark({ size = 28 }: BrandMarkProps) {
  const gradId = `btMark${useId().replace(/[^a-zA-Z0-9]/g, '')}`;

  return (
    <Svg width={size} height={size} viewBox="0 0 32 32">
      <Defs>
        <LinearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0%" stopColor="#1D3466" />
          <Stop offset="100%" stopColor="#0B1B3F" />
        </LinearGradient>
      </Defs>
      <Rect width="32" height="32" rx="8" fill={`url(#${gradId})`} />
      <Rect x="8.5" y="7" width="5" height="18" rx="1.4" fill="#FFFFFF" />
      <Path d="M14.6 15.4L20.4 7h4.6l-6.4 9.2z" fill="#B7CCFF" />
      <Path d="M14.6 16.6l4-0.8L25.2 25h-4.8z" fill="#2F6BFF" />
    </Svg>
  );
}
