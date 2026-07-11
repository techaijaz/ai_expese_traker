import React, { useState } from 'react';
import { View, TextInput, Text } from 'react-native';

/**
 * Input — extensible atomic input component (OCP).
 * Extend via props (label, error, icon, secureTextEntry) without modifying internals.
 *
 * Props:
 *  - label: string
 *  - error: string (validation message)
 *  - icon: React element (left icon)
 *  - All TextInput props are forwarded
 */
export default function Input({
  label,
  error,
  icon = null,
  className = '',
  containerClassName = '',
  ...rest
}) {
  const [isFocused, setIsFocused] = useState(false);

  return (
    <View className={`mb-4 ${containerClassName}`}>
      {label && (
        <Text className="text-[10px] font-bold uppercase tracking-widest text-text3 mb-2 ml-1">
          {label}
        </Text>
      )}
      <View
        className={`flex-row items-center bg-bg3 rounded-xl px-4 py-3 border ${
          error
            ? 'border-red/50'
            : isFocused
              ? 'border-accent/50'
              : 'border-border'
        }`}
      >
        {icon && <View className="mr-3">{icon}</View>}
        <TextInput
          className="flex-1 text-text text-sm"
          placeholderTextColor="#6B6B80"
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          {...rest}
        />
      </View>
      {error && (
        <Text className="text-[11px] font-medium text-red mt-1.5 ml-1">
          {error}
        </Text>
      )}
    </View>
  );
}
