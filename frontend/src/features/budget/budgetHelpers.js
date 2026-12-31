/** The colour name of a budget: red only when it is over, whatever the rounded percent says. */
export const tone = ({ over, percent }) => (over ? 'red' : percent >= 80 ? 'amber' : 'accent');

/** Days left in the month, today included, so the page and the dashboard say the same. */
export const daysLeftIn = (day) => day.daysInMonth() - day.date() + 1;

/**
 * Why a category cannot get a budget (null when it can): one that counts the same money already exists.
 * ownCategoryId is the budget being edited, which never blocks itself.
 */
export const blockReason = (category, budgets, categories, ownCategoryId = null) => {
  const others = budgets.filter((b) => b.categoryId !== ownCategoryId);
  if (others.some((b) => b.categoryId === category.id)) return 'has a budget';
  const parent = category.parentId;
  if (parent && others.some((b) => b.categoryId === parent.publicId)) return `${parent.name} already counts it`;
  const child = categories.find((c) => c.parentId?.publicId === category.id && others.some((b) => b.categoryId === c.id));
  return child ? `${child.name} has its own budget` : null;
};

/** "₹500 left" or "₹12,000 over". */
export const leftText = (b, formatAmount) => {
  const left = b.budgetAmount - b.spentAmount;
  return left < 0 ? `${formatAmount(-left)} over` : `${formatAmount(left)} left`;
};
