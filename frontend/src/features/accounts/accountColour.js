// Brand colour of the bank or app an account is named after. Dark enough for white text.
const BRANDS = [
  [/\bkotak\b/, '#D9151D'],
  [/\bsbi\b|state bank/, '#22409A'],
  [/\bicici\b/, '#AE282E'],
  [/\bhdfc\b/, '#004C8F'],
  [/\baxis\b/, '#97144D'],
  [/\bbob\b|baroda/, '#C8470A'],
  [/\bpnb\b|punjab national/, '#A20E37'],
  [/\bcanara\b/, '#0072B5'],
  [/\bubi\b|union bank/, '#0F5FA8'],
  [/\biob\b|indian overseas/, '#013CC8'],
  [/\bindian\b/, '#0A2F5C'],
  [/\bboi\b|bank of india/, '#0069AD'],
  [/\bindusind\b/, '#7A1F3D'],
  [/\byes bank\b/, '#0066B3'],
  [/\bidfc\b/, '#9C1D26'],
  [/\bzerodha\b/, '#2F6FBF'],
  [/\bgroww\b/, '#007A5A'],
  [/\bupstox\b/, '#5A2D91'],
  [/\bbitcoin\b|\bbtc\b/, '#9E5C00'],
];

/** The card background: the brand colour when the name says one, otherwise the colour chosen in Settings. */
export const cardBackground = (name = '') => {
  const brand = BRANDS.find(([re]) => re.test(String(name).toLowerCase()))?.[1];
  // The accent can be light, so it is darkened enough for white text
  const base = brand || 'color-mix(in srgb, var(--accent) 70%, black)';
  return `linear-gradient(135deg, color-mix(in srgb, ${base}, white 9%), ${base} 55%, color-mix(in srgb, ${base}, black 14%))`;
};
