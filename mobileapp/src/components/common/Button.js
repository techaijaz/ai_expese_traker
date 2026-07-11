import React from 'react';
import { TouchableOpacity, Text, ActivityIndicator, View } from 'react-native';

/**
 * Button — extensible atomic button component (OCP).
 * Extend via props (variant, size, icon) without modifying internals.
 *
 * Props:
 *  - variant: 'primary' | 'secondary' | 'outline' | 'destructive' | 'ghost'
 *  - size: 'sm' | 'md' | 'lg'
 *  - loading: boolean
 *  - disabled: boolean
 *  - icon: React element (left icon)
 *  - children: button label
 */

const VARIANT_STYLES = {
  primary: {
    container: 'bg-accent',
    text: 'text-white',
    pressed: 'opacity-80',
  },
  secondary: {
    container: 'bg-bg3',
    text: 'text-text',
    pressed: 'opacity-80',
  },
  outline: {
    container: 'bg-transparent border border-border',
    text: 'text-text',
    pressed: 'opacity-70',
  },
  destructive: {
    container: 'bg-red',
    text: 'text-white',
    pressed: 'opacity-80',
  },
  ghost: {
    container: 'bg-transparent',
    text: 'text-accent',
    pressed: 'opacity-60',
  },
};

const SIZE_STYLES = {
  sm: { container: 'px-3 py-2 rounded-lg', text: 'text-xs' },
  md: { container: 'px-5 py-3 rounded-xl', text: 'text-sm' },
  lg: { container: 'px-7 py-4 rounded-2xl', text: 'text-base' },
};

export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  icon = null,
  onPress,
  className = '',
  textClassName = '',
  ...rest
}) {
  const v = VARIANT_STYLES[variant] || VARIANT_STYLES.primary;
  const s = SIZE_STYLES[size] || SIZE_STYLES.md;
  const isDisabled = disabled || loading;

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={isDisabled}
      activeOpacity={0.8}
      className={`flex-row items-center justify-center ${s.container} ${v.container} ${isDisabled ? 'opacity-50' : ''} ${className}`}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator size="small" color="#FFFFFF" />
      ) : (
        <View className="flex-row items-center gap-2">
          {icon}
          <Text className={`font-bold uppercase tracking-wider ${s.text} ${v.text} ${textClassName}`}>
            {children}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );
}
