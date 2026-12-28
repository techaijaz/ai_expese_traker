// Credit cards store no interest rate, so one is assumed, and the page says so.
export const CARD_APR = 40

/** A credit card as a debt, with the assumed rate. */
export const cardAsDebt = (name, balance) => ({ name, kind: 'Credit card', balance, apr: CARD_APR })

/** Debts in the order to clear them: highest rate first, as the cheapest order. Cards are flagged, their rate is assumed. */
export const orderDebts = (debts) =>
    [...debts]
        .sort((a, b) => b.apr - a.apr)
        .map((d, i) => ({ step: i + 1, name: d.name, kind: d.kind, balance: d.balance, apr: d.apr, assumed: d.kind === 'Credit card' }))

export default { cardAsDebt, orderDebts }
