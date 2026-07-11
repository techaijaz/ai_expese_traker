import React from 'react';
import { View, Text } from 'react-native';
import Svg, { G, Circle, Path } from 'react-native-svg';

const COLORS = [
  '#FF6B6B',
  '#5B8DEF',
  '#2DD4A0',
  '#F5A623',
  '#A78BFA',
  '#22D3EE',
];

export default function SpendingDonut({ data, total, formatAmount }) {
  const hasData = data && data.length > 0 && total > 0;

  // Pie chart variables
  const radius = 38;
  const strokeWidth = 12;
  const circumference = 2 * Math.PI * radius;
  const center = 50;

  let accumulatedAngle = 0;

  return (
    <View className="bg-surface border border-border/40 rounded-2xl p-5 mb-5">
      <Text className="text-xs font-black text-text uppercase tracking-widest mb-4">
        Spending by Category
      </Text>

      <View className="items-center justify-center py-2">
        {hasData ? (
          <View style={{ width: 140, height: 140, position: 'relative' }} className="items-center justify-center">
            <Svg width="140" height="140" viewBox="0 0 100 100">
              <G rotation="-90" origin="50, 50">
                {data.map((item, index) => {
                  const percentage = (item.value / total) * 100;
                  const strokeDashoffset = circumference - (circumference * percentage) / 100;
                  const strokeRotation = accumulatedAngle;
                  accumulatedAngle += (percentage / 100) * 360;

                  return (
                    <Circle
                      key={index}
                      cx={center}
                      cy={center}
                      r={radius}
                      fill="none"
                      stroke={COLORS[index % COLORS.length]}
                      strokeWidth={strokeWidth}
                      strokeDasharray={`${circumference} ${circumference}`}
                      strokeDashoffset={strokeDashoffset}
                      rotation={strokeRotation}
                      origin="50, 50"
                    />
                  );
                })}
              </G>
            </Svg>

            {/* Inner Center Label */}
            <View className="absolute inset-0 items-center justify-center">
              <Text className="text-center font-bold text-[10px] text-text3 uppercase tracking-wider mb-0.5">
                Total
              </Text>
              <Text className="text-center font-black text-sm text-text">
                {formatAmount(total)}
              </Text>
            </View>
          </View>
        ) : (
          <View style={{ width: 140, height: 140, position: 'relative' }} className="items-center justify-center">
            <Svg width="140" height="140" viewBox="0 0 100 100">
              <Circle
                cx={center}
                cy={center}
                r={radius}
                fill="none"
                stroke="#1A1A25"
                strokeWidth={strokeWidth}
              />
            </Svg>
            <View className="absolute inset-0 items-center justify-center">
              <Text className="text-center font-black text-sm text-text3">
                {formatAmount(0)}
              </Text>
            </View>
          </View>
        )}
      </View>

      {/* Legend with list */}
      <View className="mt-4 border-t border-border/20 pt-4">
        {hasData ? (
          data.slice(0, 5).map((entry, index) => (
            <View key={index} className="flex-row items-center justify-between mb-2">
              <View className="flex-row items-center gap-2">
                <View
                  style={{ backgroundColor: COLORS[index % COLORS.length] }}
                  className="w-2.5 h-2.5 rounded-full"
                />
                <Text className="text-xs font-bold text-text2">
                  {entry.name}
                </Text>
              </View>
              <Text className="text-xs font-black text-text">
                {formatAmount(entry.value)}
              </Text>
            </View>
          ))
        ) : (
          <Text className="text-xs text-text3 text-center py-2">
            No spending data available
          </Text>
        )}
      </View>
    </View>
  );
}
