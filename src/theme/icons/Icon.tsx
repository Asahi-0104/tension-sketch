// Draws one of the 25 icons from the Figma file with react-native-svg.
// Usage: <Icon name="back" />  or  <Icon name="info" size={16} color={colors.ink2} />

import Svg, { Path } from 'react-native-svg';

import { colors, layout } from '../tokens';
import { ICONS, type IconName, type IconShape } from './iconData';

interface IconProps {
  name: IconName;
  /** Width and height in points. The icons are designed at 24. */
  size?: number;
  color?: string;
}

export function Icon({ name, size = 24, color = colors.ink1 }: IconProps) {
  const icon: IconShape = ICONS[name];
  // In Figma the line stays 1.8 thick when an icon is shown smaller than 24.
  // The viewBox scales everything, so the stroke is scaled back here.
  const strokeWidth = layout.iconStroke * (24 / size);
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {icon.paths.map((d, index) =>
        icon.mode === 'fill' ? (
          <Path key={index} d={d} fill={color} />
        ) : (
          <Path
            key={index}
            d={d}
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ),
      )}
    </Svg>
  );
}
