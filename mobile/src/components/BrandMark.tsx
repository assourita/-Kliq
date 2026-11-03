import { useId } from 'react';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

interface BrandMarkProps {
  size?: number;
}

/** Monogramme BlockTask : un « B » construit en blocs sur fond bleu nuit (identique au web). */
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
      <Path d="M15 7h4.6a4 4 0 0 1 0 8H15z" fill="#B7CCFF" />
      <Path d="M15 16.6h5.4a4.2 4.2 0 0 1 0 8.4H15z" fill="#2F6BFF" />
    </Svg>
  );
}
