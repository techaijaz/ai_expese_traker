/** "₹500 left" or "₹12,000 over". */
export const leftText = (b, formatAmount) => {
  const left = b.budgetAmount - b.spentAmount;
  return left < 0 ? `${formatAmount(-left)} over` : `${formatAmount(left)} left`;
};
