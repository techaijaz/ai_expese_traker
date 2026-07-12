import React from 'react';
import { View, Text, useWindowDimensions } from 'react-native';
import Svg, { Rect, G, Line, Text as SvgText } from 'react-native-svg';

const INCOME_COLOR = '#7C5CFC';
const EXPENSE_COLOR = '#EF4444';
const SAVINGS_COLOR = '#8B5CF6';

const showIncome = (tab) => ['Overview', 'Income', 'Cash Flow'].includes(tab);
const showExpense = (tab) => ['Overview', 'Expense', 'Cash Flow'].includes(tab);
const isSavingsTab = (tab) => tab === 'Savings';

const getLabel = (item) => {
  const raw = item.date || item.month || item.label || '';
  if (!raw) return '';
  if (raw.length <= 3) return raw;
  const parts = raw.split('-');
  if (parts.length === 3) return `${parts[2]}/${parts[1]}`;
  if (parts.length === 2) {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const m = parseInt(parts[1], 10);
    return months[m - 1] || parts[1];
  }
  return raw.slice(0, 6);
};

export default function ReportsTrendChart({ data = [], activeTab = 'Overview', period = 'monthly' }) {
  const { width: screenWidth } = useWindowDimensions();
  const hasData = data.length > 0;

  const chartWidth = Math.min(screenWidth - 72, 360);
  const chartHeight = 260;
  const paddingLeft = 40;
  const paddingRight = 12;
  const paddingTop = 16;
  const paddingBottom = 28;
  const contentWidth = chartWidth - paddingLeft - paddingRight;
  const contentHeight = chartHeight - paddingTop - paddingBottom;

  let maxValue = 10000;
  if (hasData) {
    data.forEach((d) => {
      const income = Number(d.income) || 0;
      const expense = Number(d.expense) || 0;
      const savings = income - expense;
      let val = 0;
      if (isSavingsTab(activeTab)) val = Math.abs(savings);
      else if (showIncome(activeTab) && showExpense(activeTab)) val = Math.max(income, expense);
      else if (showIncome(activeTab)) val = income;
      else val = expense;
      if (val > maxValue) maxValue = val;
    });
  }

  const yTicks = [0, maxValue * 0.33, maxValue * 0.66, maxValue];
  const barSize = period === 'monthly' ? 7 : 14;
  const gap = 2;

  return (
    <View className="bg-surface border border-border/40 rounded-2xl p-5 mb-5">
      <View className="border-b border-border/50 pb-4 mb-4">
        <Text className="text-base font-black text-text mb-2">{activeTab} Trend</Text>
        <View className="flex-row flex-wrap gap-3">
          {showIncome(activeTab) && !isSavingsTab(activeTab) && (
            <View className="flex-row items-center gap-1.5">
              <View className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: INCOME_COLOR }} />
              <Text className="text-[10px] font-black text-text3 uppercase tracking-wider">Income</Text>
            </View>
          )}
          {showExpense(activeTab) && !isSavingsTab(activeTab) && (
            <View className="flex-row items-center gap-1.5">
              <View className="w-2.5 h-2.5 rounded-full opacity-70" style={{ backgroundColor: EXPENSE_COLOR }} />
              <Text className="text-[10px] font-black text-text3 uppercase tracking-wider">Expense</Text>
            </View>
          )}
          {isSavingsTab(activeTab) && (
            <View className="flex-row items-center gap-1.5">
              <View className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: SAVINGS_COLOR }} />
              <Text className="text-[10px] font-black text-text3 uppercase tracking-wider">Savings</Text>
            </View>
          )}
        </View>
      </View>

      <View className="items-center">
        {hasData ? (
          <Svg width={chartWidth} height={chartHeight}>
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
                    {tick >= 1000 ? `${(tick / 1000).toFixed(0)}k` : Math.round(tick)}
                  </SvgText>
                </G>
              );
            })}

            {data.map((item, index) => {
              const slotWidth = contentWidth / data.length;
              const xCenter = paddingLeft + index * slotWidth + slotWidth / 2;
              const income = Number(item.income) || 0;
              const expense = Number(item.expense) || 0;
              const savings = income - expense;

              const renderBar = (value, color, offset) => {
                const h = (Math.abs(value) / maxValue) * contentHeight;
                const y = paddingTop + contentHeight - h;
                return (
                  <Rect
                    x={xCenter + offset}
                    y={y}
                    width={barSize}
                    height={Math.max(h, 2)}
                    fill={color}
                    rx="3"
                  />
                );
              };

              return (
                <G key={index}>
                  {isSavingsTab(activeTab) && renderBar(savings, SAVINGS_COLOR, -barSize / 2)}
                  {!isSavingsTab(activeTab) && showIncome(activeTab) && renderBar(income, INCOME_COLOR, showExpense(activeTab) ? -(barSize + gap / 2) : -barSize / 2)}
                  {!isSavingsTab(activeTab) && showExpense(activeTab) && renderBar(expense, EXPENSE_COLOR, showIncome(activeTab) ? gap / 2 : -barSize / 2)}
                  <SvgText
                    x={xCenter}
                    y={chartHeight - 6}
                    fill="#6B6B80"
                    fontSize="7"
                    fontWeight="bold"
                    textAnchor="middle"
                  >
                    {getLabel(item)}
                  </SvgText>
                </G>
              );
            })}
          </Svg>
        ) : (
          <Text className="text-xs text-text3 text-center py-10">No trend data for this period</Text>
        )}
      </View>
    </View>
  );
}
