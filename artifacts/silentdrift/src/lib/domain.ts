export const EQUIPMENT = [
  { key: 'refrigerator', label: 'Refrigerator', short: 'FRIDGE' },
  { key: 'oven', label: 'Oven', short: 'OVEN' },
  { key: 'air_compressor', label: 'Air compressor', short: 'COMPR' },
  { key: 'espresso_machine', label: 'Espresso machine', short: 'ESPR' },
] as const;

export const equipmentLabel = (k: string) =>
  EQUIPMENT.find((e) => e.key === k)?.label ?? k.replace(/_/g, ' ');

export const eur = (n: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
export const kwh = (n: number, d = 1) => `${n.toFixed(d)} kWh`;
export const pct = (n: number, d = 1) => `${n > 0 ? '+' : ''}${n.toFixed(d)}%`;
