export const LOAN_TYPES = { HOME: 'Home', CAR: 'Car', PERSONAL: 'Personal', EDUCATION: 'Education', BUSINESS: 'Business', OTHER: 'Other' };

/** The monthly payment for a loan, as the bank works it out. */
export const emiOf = (principal, rate, months) => {
  const r = rate / 1200;
  if (!(principal > 0) || !(months > 0)) return 0;
  return r ? (principal * r * (1 + r) ** months) / ((1 + r) ** months - 1) : principal / months;
};
