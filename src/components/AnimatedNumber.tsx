import React, { useEffect } from 'react';
import { motion, useSpring, useTransform } from 'motion/react';

export interface AnimatedNumberProps {
  value: number;
  format: (n: number) => string;
  masked?: boolean;
  maskText?: string;
  className?: string;
}

export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  format,
  masked = false,
  maskText = '฿ ••••••',
  className = '',
}) => {
  const spring = useSpring(value, {
    stiffness: 260,
    damping: 28,
    mass: 0.7,
  });

  const display = useTransform(spring, (latest) => format(Math.round(latest * 10) / 10));

  useEffect(() => {
    spring.set(value);
  }, [value, spring]);

  return (
    <span className={`anim-num-wrap${masked ? ' is-masked' : ''}${className ? ` ${className}` : ''}`}>
      {masked ? maskText : <motion.span>{display}</motion.span>}
    </span>
  );
};
