import { describe, test, expect } from 'vitest';
import { sumLots, percentOf, groupLots, buildAssetPayload, isPricedByRate, rateOf, signedPercent, karatToPercent, percentToKarat, metalName } from './assetLots';

const when = new Date('2025-03-12T00:00:00.000Z');
const base = { type: 'GOLD', salePercent: '80', quantity: '10', pricePerUnit: '6200', unit: '', name: 'Gold 22K', initialValue: '62000', currentValue: '', description: '', acquiredAt: when, associatedAccountId: 'NONE' };

describe('totals of a section', () => {
  const lots = [
    { quantity: '5.0000', initialValue: '39500.00', currentValue: '39000.00' },
    { quantity: '8.0000', initialValue: '56000.00', currentValue: '57200.00' },
    { quantity: '10.0000', initialValue: '62000.00', currentValue: '71500.00' },
  ];

  test('adds grams, cost and worth, and gives the average price and the gain', () => {
    const t = sumLots(lots);
    expect(t.quantity).toBe(23);
    expect(t.invested).toBe(157500);
    expect(t.worth).toBe(167700);
    expect(t.profit).toBe(10200);
    expect(t.averagePrice).toBeCloseTo(6847.83, 2);
    expect(t.percent).toBeCloseTo(6.476, 2);
  });

  test('a gift that cost nothing has no percent and no divide by zero', () => {
    const t = sumLots([{ quantity: '2', initialValue: '0', currentValue: '15000' }]);
    expect(t.percent).toBeNull();
    expect(t.profit).toBe(15000);
    expect(percentOf(0, 100)).toBeNull();
    expect(signedPercent(null)).toBe('');
  });

  test('nothing at all gives zeros', () => {
    expect(sumLots([])).toMatchObject({ count: 0, quantity: 0, invested: 0, worth: 0, percent: null, averagePrice: 0 });
  });

  test('a loss is negative', () => {
    expect(signedPercent(percentOf(950000, 580000))).toBe('-38.9%');
  });
});

describe('sections', () => {
  test('one for each kind owned, in a fixed order, newest purchase first', () => {
    const groups = groupLots([
      { id: 1, type: 'VEHICLE', acquiredAt: '2020-01-01' },
      { id: 2, type: 'GOLD', acquiredAt: '2025-03-12' },
      { id: 3, type: 'GOLD', acquiredAt: '2025-11-14' },
    ]);
    expect(groups.map((g) => g.id)).toEqual(['GOLD', 'VEHICLE']);
    expect(groups[0].lots.map((l) => l.id)).toEqual([3, 2]);
  });

  test('rate lookup and which lots are priced by rate', () => {
    expect(rateOf([{ type: 'GOLD', variety: '24K', ratePerUnit: '7150.00' }], 'GOLD')).toBe(7150);
    expect(rateOf([{ type: 'SILVER', variety: '999', ratePerUnit: '98.00' }], 'SILVER')).toBe(98);
    expect(rateOf([], 'GOLD')).toBeNull();
    expect(isPricedByRate({ type: 'GOLD', salePercent: '80.00' })).toBe(true);
    expect(isPricedByRate({ type: 'GOLD', salePercent: null })).toBe(false);
    expect(isPricedByRate({ type: 'GOLD', salePercent: '' })).toBe(false);
    expect(isPricedByRate({ type: 'LAND', salePercent: '80' })).toBe(false);
  });

  test('karat and percent convert both ways, and 24 karat is 100 percent', () => {
    expect(karatToPercent(24)).toBe(100);
    expect(karatToPercent(18)).toBe(75);
    expect(karatToPercent(20)).toBe(83.33);
    expect(karatToPercent(22)).toBe(91.67);
    expect(percentToKarat(75)).toBe(18);
    expect(percentToKarat(100)).toBe(24);
    expect(percentToKarat(91.67)).toBe(22);
    expect(percentToKarat(80)).toBe(19.2);
    expect(metalName('GOLD', 'K', '22')).toBe('Gold 22K');
    expect(metalName('SILVER', 'P', '80')).toBe('Silver 80%');
  });
});

describe('what the popup sends', () => {
  test('gold: grams, price per gram and a sale percent, and no worth (the rate sets it)', () => {
    const { payload } = buildAssetPayload({ ...base, name: 'Gold 22K' });
    expect(payload).toMatchObject({ type: 'GOLD', name: 'Gold 22K', salePercent: 80, quantity: 10, unit: 'g', pricePerUnit: 6200 });
    expect(payload).not.toHaveProperty('currentValue');
    expect(payload).not.toHaveProperty('associatedAccountId');
  });

  test('the paying account goes only on a new lot', () => {
    expect(buildAssetPayload({ ...base, associatedAccountId: 'acc-1' }).payload.associatedAccountId).toBe('acc-1');
    expect(buildAssetPayload({ ...base, name: 'Gold 22K', associatedAccountId: 'acc-1' }, { isEdit: true }).payload).not.toHaveProperty('associatedAccountId');
  });

  test('an old gold lot with no sale percent is valued by hand, so its worth is needed', () => {
    const r = buildAssetPayload({ ...base, name: 'Gold', salePercent: '', currentValue: '' });
    expect(r.errors.currentValue).toBeTruthy();
    expect(buildAssetPayload({ ...base, name: 'Gold', salePercent: '', currentValue: '70000' }).payload).toMatchObject({ salePercent: null, currentValue: 70000 });
  });

  test('a sale percent must be between 1 and 100', () => {
    expect(buildAssetPayload({ ...base, name: 'Gold', salePercent: '101' }).errors.salePercent).toBeTruthy();
    expect(buildAssetPayload({ ...base, name: 'Gold', salePercent: '0' }).errors.salePercent).toBeTruthy();
  });

  test('an old row with no weight cannot be given a percent without entering the grams', () => {
    const original = { name: 'Physical Gold (4g)', quantity: '1.0000', unit: null, initialValue: '51690.00' };
    // the form starts an old row with weight and price empty, so a saved cost is never multiplied by a new weight
    const old = { ...base, name: 'Physical Gold (4g)', quantity: '', pricePerUnit: '' };
    expect(buildAssetPayload(old, { isEdit: true, original }).errors.quantity).toBeTruthy();
    const { payload } = buildAssetPayload({ ...old, quantity: '4', pricePerUnit: '12922.38' }, { isEdit: true, original });
    expect(payload).toMatchObject({ quantity: 4, unit: 'g', salePercent: 80, pricePerUnit: 12922.38 });
    expect(payload).not.toHaveProperty('initialValue');
  });

  test('land by the square foot with its own worth', () => {
    const { payload } = buildAssetPayload({ ...base, type: 'LAND', salePercent: '', name: 'Plot, Nashik', quantity: '2400', unit: 'sq ft', pricePerUnit: '1200', currentValue: '3240000' });
    expect(payload).toMatchObject({ type: 'LAND', name: 'Plot, Nashik', quantity: 2400, unit: 'sq ft', pricePerUnit: 1200, currentValue: 3240000 });
  });

  test('a flat or a car has a name, a total cost and a worth, and no quantity', () => {
    const { payload } = buildAssetPayload({ ...base, type: 'VEHICLE', salePercent: '', name: 'Honda City', initialValue: '950000', currentValue: '580000' });
    expect(payload).toMatchObject({ name: 'Honda City', initialValue: 950000, currentValue: 580000 });
    expect(payload).not.toHaveProperty('quantity');
  });

  test('says what is missing instead of sending it', () => {
    expect(buildAssetPayload({ ...base, quantity: '0' }).errors.quantity).toBeTruthy();
    expect(buildAssetPayload({ ...base, pricePerUnit: '' }).errors.pricePerUnit).toBeTruthy();
    expect(buildAssetPayload({ ...base, type: 'VEHICLE', salePercent: '', name: 'A', initialValue: '1', currentValue: '1' }).errors.name).toBeTruthy();
  });

  test('a gift costs 0 and is allowed', () => {
    expect(buildAssetPayload({ ...base, pricePerUnit: '0' }).payload.pricePerUnit).toBe(0);
  });

  test('editing keeps the name of a gold lot, so a note-only edit does not rename it or its expense', () => {
    const original = { name: 'Physical Gold (4g)', quantity: '1.0000', initialValue: '51690.00', salePercent: null };
    const { payload } = buildAssetPayload({ ...base, salePercent: '', name: 'Physical Gold (4g)', quantity: '', pricePerUnit: '', currentValue: '51690.00' }, { isEdit: true, original });
    expect(payload.name).toBe('Physical Gold (4g)');
    // nothing was touched: weight, unit and cost are not sent, so they stay as saved
    expect(payload).toMatchObject({ currentValue: 51690 });
    for (const k of ['quantity', 'unit', 'initialValue', 'pricePerUnit']) expect(payload).not.toHaveProperty(k);
  });

  test('land: a changed quantity or price sends the price so the server works out the new cost', () => {
    const original = { name: 'Plot', quantity: '2400.0000', unit: 'sq ft', initialValue: '2880000.00' };
    const { payload } = buildAssetPayload({ ...base, type: 'LAND', salePercent: '', name: 'Plot', quantity: '2500', unit: 'sq ft', pricePerUnit: '1200', currentValue: '3000000' }, { isEdit: true, original });
    expect(payload).toMatchObject({ quantity: 2500, pricePerUnit: 1200 });
    expect(payload).not.toHaveProperty('initialValue');
  });

  test('a gold or silver lot with a weight but no sale percent still saves its unit, so it is not taken for an old row', () => {
    const original = { name: 'Silver', quantity: '1.0000', unit: null, initialValue: '75000.00' };
    const { payload } = buildAssetPayload({ ...base, type: 'SILVER', salePercent: '', name: 'Silver', quantity: '20', pricePerUnit: '219.6', currentValue: '3097' }, { isEdit: true, original });
    expect(payload).toMatchObject({ quantity: 20, unit: 'g', salePercent: null });
  });

  test('land: untouched weight and price send the saved cost back, not a recomputed one', () => {
    const original = { name: 'Plot', quantity: '3.0000', unit: 'sq ft', initialValue: '10000.00' };
    const { payload } = buildAssetPayload({ ...base, type: 'LAND', salePercent: '', name: 'Plot', quantity: '3', unit: 'sq ft', pricePerUnit: '3333.33', currentValue: '1' }, { isEdit: true, original });
    expect(payload.initialValue).toBe(10000);
    expect(payload).not.toHaveProperty('pricePerUnit');
  });

});
