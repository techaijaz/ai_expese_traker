import { describe, test, expect } from 'vitest';
import { sumLots, percentOf, groupLots, buildAssetPayload, isPricedByRate, rateOf, signedPercent } from './assetLots';

const when = new Date('2025-03-12T00:00:00.000Z');
const base = { type: 'GOLD', variety: '22K', quantity: '10', pricePerUnit: '6200', unit: '', name: '', initialValue: '', currentValue: '', description: '', acquiredAt: when, associatedAccountId: 'NONE' };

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
    expect(rateOf([{ type: 'GOLD', variety: '22K', ratePerUnit: '7150.00' }], 'GOLD', '22K')).toBe(7150);
    expect(rateOf([], 'GOLD', '22K')).toBeNull();
    expect(isPricedByRate({ type: 'GOLD', variety: '22K' })).toBe(true);
    expect(isPricedByRate({ type: 'GOLD', variety: null })).toBe(false);
    expect(isPricedByRate({ type: 'LAND', variety: '22K' })).toBe(false);
  });
});

describe('what the popup sends', () => {
  test('gold: grams and price per gram, a name from the purity, and no worth (the rate sets it)', () => {
    const { payload } = buildAssetPayload(base);
    expect(payload).toMatchObject({ type: 'GOLD', name: 'Gold 22K', variety: '22K', quantity: 10, unit: 'g', pricePerUnit: 6200 });
    expect(payload).not.toHaveProperty('currentValue');
    expect(payload).not.toHaveProperty('associatedAccountId');
  });

  test('the paying account goes only on a new lot', () => {
    expect(buildAssetPayload({ ...base, associatedAccountId: 'acc-1' }).payload.associatedAccountId).toBe('acc-1');
    expect(buildAssetPayload({ ...base, name: 'Gold 22K', associatedAccountId: 'acc-1' }, { isEdit: true }).payload).not.toHaveProperty('associatedAccountId');
  });

  test('an old gold lot with no purity is valued by hand, so its worth is needed', () => {
    const r = buildAssetPayload({ ...base, variety: '', currentValue: '' });
    expect(r.errors.currentValue).toBeTruthy();
    expect(buildAssetPayload({ ...base, variety: '', currentValue: '70000' }).payload).toMatchObject({ variety: '', currentValue: 70000 });
  });

  test('land by the square foot with its own worth', () => {
    const { payload } = buildAssetPayload({ ...base, type: 'LAND', variety: '', name: 'Plot, Nashik', quantity: '2400', unit: 'sq ft', pricePerUnit: '1200', currentValue: '3240000' });
    expect(payload).toMatchObject({ type: 'LAND', name: 'Plot, Nashik', quantity: 2400, unit: 'sq ft', pricePerUnit: 1200, currentValue: 3240000 });
  });

  test('a flat or a car has a name, a total cost and a worth, and no quantity', () => {
    const { payload } = buildAssetPayload({ ...base, type: 'VEHICLE', variety: '', name: 'Honda City', initialValue: '950000', currentValue: '580000' });
    expect(payload).toMatchObject({ name: 'Honda City', initialValue: 950000, currentValue: 580000 });
    expect(payload).not.toHaveProperty('quantity');
  });

  test('says what is missing instead of sending it', () => {
    expect(buildAssetPayload({ ...base, quantity: '0' }).errors.quantity).toBeTruthy();
    expect(buildAssetPayload({ ...base, pricePerUnit: '' }).errors.pricePerUnit).toBeTruthy();
    expect(buildAssetPayload({ ...base, type: 'VEHICLE', variety: '', name: 'A', initialValue: '1', currentValue: '1' }).errors.name).toBeTruthy();
  });

  test('a gift costs 0 and is allowed', () => {
    expect(buildAssetPayload({ ...base, pricePerUnit: '0' }).payload.pricePerUnit).toBe(0);
  });

  test('editing keeps the name of a gold lot, so a note-only edit does not rename it or its expense', () => {
    const original = { name: 'Physical Gold (4g)', quantity: '1.0000', initialValue: '51690.00', variety: null };
    const { payload } = buildAssetPayload({ ...base, variety: '', name: 'Physical Gold (4g)', quantity: '1', pricePerUnit: '51690.00', currentValue: '51690.00' }, { isEdit: true, original });
    expect(payload.name).toBe('Physical Gold (4g)');
    // nothing was touched, so the saved cost goes back as it is and no unit is invented
    expect(payload).toMatchObject({ initialValue: 51690, unit: '' });
    expect(payload).not.toHaveProperty('pricePerUnit');
  });

  test('a cost that does not divide evenly is sent back exactly as saved', () => {
    const original = { name: 'Gold 22K', quantity: '3.0000', initialValue: '10000.00', variety: '22K' };
    const { payload } = buildAssetPayload({ ...base, name: 'Gold 22K', quantity: '3', pricePerUnit: '3333.33' }, { isEdit: true, original });
    expect(payload.initialValue).toBe(10000);
    expect(payload).not.toHaveProperty('pricePerUnit');
  });

  test('a changed quantity or price sends the price so the server works out the new cost', () => {
    const original = { name: 'Gold 22K', quantity: '10.0000', initialValue: '62000.00', variety: '22K' };
    const { payload } = buildAssetPayload({ ...base, name: 'Gold 22K', quantity: '12', pricePerUnit: '6200' }, { isEdit: true, original });
    expect(payload).toMatchObject({ quantity: 12, pricePerUnit: 6200 });
    expect(payload).not.toHaveProperty('initialValue');
  });
});
