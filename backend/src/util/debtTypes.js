/** The directions a loan or repayment entry can have; REPAYMENT_* is the older spelling of REPAY_*. */
export const DEBT_TYPES = {
    debt: ['LENT', 'BORROWED'],
    repayment: ['REPAY_OUT', 'REPAY_IN', 'REPAYMENT_OUT', 'REPAYMENT_IN']
}

export const ALL_DEBT_TYPES = [...DEBT_TYPES.debt, ...DEBT_TYPES.repayment]
