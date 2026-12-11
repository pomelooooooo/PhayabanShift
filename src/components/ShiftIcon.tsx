import React from 'react';
import {
  CloudSun,
  Coffee,
  Flower2,
  Moon,
  Sparkles,
  Star,
  Sun,
} from 'lucide-react';
import type { ShiftIconName } from '../types';

export interface ShiftIconProps {
  name?: ShiftIconName;
  size?: number;
  className?: string;
}

export const ShiftIcon: React.FC<ShiftIconProps> = ({
  name = 'sparkle',
  size = 14,
  className,
}) => {
  const props = { size, strokeWidth: 2.1, className, 'aria-hidden': true as const };

  switch (name) {
    case 'sun':
      return <Sun {...props} />;
    case 'cloudSun':
      return <CloudSun {...props} />;
    case 'moon':
      return <Moon {...props} />;
    case 'sparkle':
      return <Sparkles {...props} />;
    case 'cup':
      return <Coffee {...props} />;
    case 'flower':
      return <Flower2 {...props} />;
    case 'star':
    default:
      return <Star {...props} />;
  }
};
