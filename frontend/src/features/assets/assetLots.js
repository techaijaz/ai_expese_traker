// Everything the Assets page and the Add asset popup work out, kept free of React so it can be tested.

export const ASSET_TYPES = [
  { id: 'GOLD', label: 'Gold' },
  { id: 'SILVER', label: 'Silver' },
  { id: 'REAL_ESTATE', label: 'Real estate' },
  { id: 'LAND', label: 'Land' },
  { id: 'VEHICLE', label: 'Vehicle' },
  { id: 'OTHER', label: 'Other' },
];

export const typeLabel = (type) => ASSET_TYPES.find((t) => t.id === type)?.label || type;

export const VARIETIES = {
  GOLD: ['24K', '22K', '21K', '18K', '14K'],
  SILVER: ['999', '925', '800'],
};

/** Gold and silver are priced by the day's rate for their purity. */
export const isMetal = (type) => type === 'GOLD' || type === 'SILVER';
/** Metal and land are bought by the gram or the square foot. */
export const hasQuantity = (type) => isMetal(type) || type === 'LAND';
export const defaultUnit = (type) => (isMetal(type) ? 'g' : type === 'LAND' ? 'sq ft' : '');
/** A lot with a purity is worth grams times the rate; the rest are worth what the person says. */
export const isPricedByRate = (lot) => isMetal(lot.type) && Boolean(lot.variety);

const num = (v) => Number(v) || 0;

/** Gain or loss in percent of what it cost. Nothing to divide by for a gift, so no percent. */
export const percentOf = (cost, worth) => (num(cost) > 0 ? ((num(worth) - num(cost)) / num(cost)) * 100 : null);

export const sumLots = (lots) => {
  const quantity = lots.reduce((s, l) => s + num(l.quantity), 0);
  const invested = lots.reduce((s, l) => s + num(l.initialValue), 0);
  const worth = lots.reduce((s, l) => s + num(l.currentValue), 0);
  return {
    count: lots.length,
    quantity,
    invested,
    worth,
    profit: worth - invested,
    percent: percentOf(invested, worth),
    averagePrice: quantity > 0 ? invested / quantity : 0,
  };
};

/** One section for each kind the person owns, in a fixed order, newest purchase first. */
export const groupLots = (assets) =>
  ASSET_TYPES.map((t) => ({
    ...t,
    lots: assets
      .filter((a) => a.type === t.id)
      .sort((a, b) => new Date(b.acquiredAt || 0) - new Date(a.acquiredAt || 0)),
  })).filter((g) => g.lots.length > 0);

export const rateOf = (rates, type, variety) => {
  const found = rates.find((r) => r.type === type && r.variety === variety);
  return found ? Number(found.ratePerUnit) : null;
};

export const signedPercent = (p) => (p == null ? '' : `${p >= 0 ? '+' : ''}${p.toFixed(1)}%`);

const money = (text) => (text === '' || text == null ? NaN : Number(text));

/**
 * Turns what was typed into the body the server wants, or says what is wrong.
 * `v` holds the form's text fields; cost for gold, silver and land is quantity times price.
 */
export const buildAssetPayload = (v, { isEdit = false, original = null } = {}) => {
  const errors = {};
  const metal = isMetal(v.type);
  const byQuantity = hasQuantity(v.type);
  const payload = {
    type: v.type,
    acquiredAt: v.acquiredAt.toISOString(),
    description: v.description || '',
  };

  // A new gold or silver lot is named from its purity; an edit keeps the name the person sees
  const name = metal && !isEdit ? `${typeLabel(v.type)}${v.variety ? ` ${v.variety}` : ''}` : (v.name || '').trim();
  if (name.length < 2) errors.name = 'Enter a name';
  payload.name = name;

  if (byQuantity) {
    const quantity = money(v.quantity);
    if (!(quantity > 0)) errors.quantity = 'Enter how much you bought';
    payload.quantity = quantity;
    payload.unit = (v.unit || (metal && !v.variety ? '' : defaultUnit(v.type))).trim();
    const price = money(v.pricePerUnit);
    if (!(price >= 0)) errors.pricePerUnit = 'Enter the price, or 0 for a gift';
    // The box shows cost / quantity rounded, so untouched fields send the saved cost back, not a recomputed one
    const same = original && Number(original.quantity) === quantity && Math.round(price * 100) === Math.round((Number(original.initialValue) / Number(original.quantity)) * 100);
    if (same) payload.initialValue = Number(original.initialValue);
    else payload.pricePerUnit = price;
  } else {
    const cost = money(v.initialValue);
    if (!(cost >= 0)) errors.initialValue = 'Enter what it cost, or 0 for a gift';
    payload.initialValue = cost;
  }

  if (metal) payload.variety = v.variety || '';

  // Its worth comes from the rate when it has a purity; otherwise the person says
  if (!(metal && v.variety)) {
    const worth = money(v.currentValue);
    if (!(worth >= 0)) errors.currentValue = 'Enter what it is worth today';
    payload.currentValue = worth;
  }

  if (!isEdit && v.associatedAccountId && v.associatedAccountId !== 'NONE') payload.associatedAccountId = v.associatedAccountId;

  return Object.keys(errors).length ? { errors } : { payload };
};
