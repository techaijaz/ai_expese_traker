// Gold and silver are bought in lots of grams and priced by purity; everything else is valued by hand.
export const VARIETIES = {
    GOLD: ['24K', '22K', '21K', '18K', '14K'],
    SILVER: ['999', '925', '800']
}

export const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100

/** A lot is priced from the day's rate only when it has a purity. Old rows have none, so they stay manual. */
export const isRateLot = (asset) => Boolean(VARIETIES[asset.type] && asset.variety)

export const lotWorth = (quantity, rate) => round2(Number(quantity) * Number(rate))

/** Cost of a lot: the total if given, else quantity × price per unit, else nothing (a gift). */
export const lotCost = ({ quantity, pricePerUnit, initialValue }) => {
    if (initialValue !== undefined && initialValue !== null) return round2(initialValue)
    if (pricePerUnit !== undefined && pricePerUnit !== null) return round2(Number(quantity) * Number(pricePerUnit))
    return 0
}
