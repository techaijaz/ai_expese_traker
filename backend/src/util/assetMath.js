// Gold and silver are bought in lots of grams. One rate a day, for pure metal (24K gold, 999 silver), prices them all;
// each lot keeps the share of it a sarafa pays back (salePercent). Everything else is valued by hand.
export const BASE_RATE = { GOLD: '24K', SILVER: '999' }

export const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100

/** A lot is priced from the day's rate only when it has a sale percent. Old rows have none, so they stay manual. */
export const isRateLot = (asset) => Boolean(BASE_RATE[asset.type]) && asset.salePercent != null

/** What the sarafa pays back: grams times the day's pure rate times the share he gives. */
export const lotWorth = (quantity, rate, salePercent) => round2((Number(quantity) * Number(rate) * Number(salePercent)) / 100)

/** Cost of a lot: the total if given, else quantity × price per unit, else nothing (a gift). */
export const lotCost = ({ quantity, pricePerUnit, initialValue }) => {
    if (initialValue !== undefined && initialValue !== null) return round2(initialValue)
    if (pricePerUnit !== undefined && pricePerUnit !== null) return round2(Number(quantity) * Number(pricePerUnit))
    return 0
}
