export interface DiamondPack {
  id: number;
  slug: string;
  label: string;
  diamonds: number;
  bonusDiamonds: number;
  priceInr: number;
  originalPriceInr: number;
  tag?: 'Popular' | 'Best Value' | 'Membership';
  kind: 'topup' | 'membership';
  subtitle: string;
}

export const DIAMOND_PACKS: DiamondPack[] = [
  {
    id: 9001,
    slug: 'ff-100-diamonds',
    label: '100 Diamonds',
    diamonds: 100,
    bonusDiamonds: 10,
    priceInr: 80,
    originalPriceInr: 90,
    kind: 'topup',
    subtitle: 'Starter top-up via Player UID',
  },
  {
    id: 9002,
    slug: 'ff-310-diamonds',
    label: '310 Diamonds',
    diamonds: 310,
    bonusDiamonds: 31,
    priceInr: 240,
    originalPriceInr: 265,
    kind: 'topup',
    subtitle: 'Fast UID delivery for events',
  },
  {
    id: 9003,
    slug: 'ff-520-diamonds',
    label: '520 Diamonds',
    diamonds: 520,
    bonusDiamonds: 52,
    priceInr: 390,
    originalPriceInr: 440,
    tag: 'Popular',
    kind: 'topup',
    subtitle: 'Most ordered pack for bundles & passes',
  },
  {
    id: 9004,
    slug: 'ff-1060-diamonds',
    label: '1,060 Diamonds',
    diamonds: 1060,
    bonusDiamonds: 106,
    priceInr: 780,
    originalPriceInr: 880,
    tag: 'Best Value',
    kind: 'topup',
    subtitle: 'Ideal for Evo gun tokens & incubators',
  },
  {
    id: 9005,
    slug: 'ff-2180-diamonds',
    label: '2,180 Diamonds',
    diamonds: 2180,
    bonusDiamonds: 218,
    priceInr: 1550,
    originalPriceInr: 1760,
    kind: 'topup',
    subtitle: 'Bulk top-up with bonus diamonds',
  },
  {
    id: 9006,
    slug: 'ff-5600-diamonds',
    label: '5,600 Diamonds',
    diamonds: 5600,
    bonusDiamonds: 560,
    priceInr: 3850,
    originalPriceInr: 4400,
    kind: 'topup',
    subtitle: 'Max squad pack for full spin events',
  },
  {
    id: 9007,
    slug: 'ff-weekly-membership',
    label: 'Weekly Membership',
    diamonds: 450,
    bonusDiamonds: 0,
    priceInr: 159,
    originalPriceInr: 185,
    tag: 'Membership',
    kind: 'membership',
    subtitle: 'Daily diamond claims for 7 days',
  },
  {
    id: 9008,
    slug: 'ff-monthly-membership',
    label: 'Monthly Membership',
    diamonds: 2600,
    bonusDiamonds: 0,
    priceInr: 799,
    originalPriceInr: 920,
    tag: 'Membership',
    kind: 'membership',
    subtitle: 'Daily diamond claims & perks for 30 days',
  },
];

export function findDiamondPackById(id: number): DiamondPack | undefined {
  return DIAMOND_PACKS.find((p) => p.id === id);
}
