import React from 'react';
import { View, Text } from 'react-native';
import Svg, { Rect, G, Line, Text as SvgText } from 'react-native-svg';

export default function CashFlowChart({ data, formatAmount }) {
  const hasData = data && data.length > 0;

  // Chart config
  const chartHeight = 130;
  const chartWidth = 320;
  const paddingLeft = 35;
  const paddingRight = 10;
  const paddingTop = 10;
  const paddingBottom = 20;

  const contentWidth = chartWidth - paddingLeft - paddingRight;
  const contentHeight = chartHeight - paddingTop - paddingBottom;

  // Find max value to scale the bars
  let maxValue = 10000; // default minimum scale
  if (hasData) {
    data.forEach((d) => {
      const maxVal = Math.max(Number(d.income) || 0, Number(d.expense) || 0);
      if (maxVal > maxValue) maxValue = maxVal;
    });
  }

  // 4 Y-ticks
  const yTicks = [0, maxValue * 0.33, maxValue * 0.66, maxValue];

  return (
    <View className="bg-surface border border-border/40 rounded-2xl p-5 mb-5">
      <View className="flex-row justify-between items-center mb-4">
        <View>
          <Text className="text-xs font-black text-text uppercase tracking-widest">
            Cash Flow
          </Text>
          <Text className="text-[10px] text-text3 font-medium uppercase mt-0.5">
            Income vs Expenses · Last 6 months · liquid
          </Text>
        </View>
        <View className="flex-row items-center gap-2">
          <View className="flex-row items-center gap-1">
            <View className="w-2.5 h-2.5 rounded-sm bg-[#5B8DEF]" />
            <Text className="text-[9px] font-black text-text3 uppercase">In</Text>
          </View>
          <View className="flex-row items-center gap-1">
            <View className="w-2.5 h-2.5 rounded-sm bg-[#FF6B6B]" />
            <Text className="text-[9px] font-black text-text3 uppercase">Out</Text>
          </View>
        </View>
      </View>

      <View className="items-center justify-center">
        {hasData ? (
          <Svg width={chartWidth} height={chartHeight}>
            {/* Gridlines & Y-Axis labels */}
            {yTicks.map((tick, index) => {
              const y = paddingTop + contentHeight - (tick / maxValue) * contentHeight;
              return (
                <G key={index}>
                  <Line
                    x1={paddingLeft}
                    y1={y}
                    x2={chartWidth - paddingRight}
                    y2={y}
                    stroke="#1A1A25"
                    strokeWidth="1"
                    strokeDasharray="3 3"
                  />
                  <SvgText
                    x={paddingLeft - 8}
                    y={y + 3}
                    fill="#6B6B80"
                    fontSize="8"
                    fontWeight="bold"
                    textAnchor="end"
                  >
                    {tick >= 1000 ? `${(tick / 1000).toFixed(0)}k` : tick}
                  </SvgText>
                </G>
              );
            })}

            {/* Bars & X-Axis labels */}
            {data.map((item, index) => {
              const barCount = data.length;
              const slotWidth = contentWidth / barCount;
              const barWidth = 8;
              const gap = 2;

              // Center of slot for this month
              const xCenter = paddingLeft + index * slotWidth + slotWidth / 2;

              const incHeight = ((Number(item.income) || 0) / maxValue) * contentHeight;
              const expHeight = ((Number(item.expense) || 0) / maxValue) * contentHeight;

              const incY = paddingTop + contentHeight - incHeight;
              const expY = paddingTop + contentHeight - expHeight;

              return (
                <G key={index}>
                  {/* Income Bar */}
                  <Rect
                    x={xCenter - barWidth - gap / 2}
                    y={incY}
                    width={barWidth}
                    height={Math.max(incHeight, 2)} // min height 2px to show active bar
                    fill="#5B8DEF"
                    rx="2"
                  />
                  {/* Expense Bar */}
                  <Rect
                    x={xCenter + gap / 2}
                    y={expY}
                    width={barWidth}
                    height={Math.max(expHeight, 2)}
                    fill="#FF6B6B"
                    rx="2"
                  />
                  {/* Month Label */}
                  <SvgText
                    x={xCenter}
                    y={chartHeight - 4}
                    fill="#6B6B80"
                    fontSize="8"
                    fontWeight="bold"
                    textAnchor="middle"
                  >
                    {item.month}
                  </SvgText>
                </G>
              );
            })}
          </Svg>
        ) : (
          <Text className="text-xs text-text3 text-center py-10">
            No Cash Flow trend logs found.
          </Text>
        )}
      </View>
    </View>
  );
}
