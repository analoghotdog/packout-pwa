/**
 * Realistic international-travel sample dataset, used on first launch.
 * Demonstrates nesting (Small Satchel + Tech Pouch inside the Carry-On),
 * all three item states, per-mode packout assignment and per-mode targets
 * (e.g. "Move Power Bank & Passport from Carry-On -> Small Satchel for Walking Around").
 */
export function sampleDb() {
  const modes = [
    { id: 'mode-all', name: 'All Gear', emoji: '🧳', isAll: true },
    { id: 'mode-flight', name: 'Flight / Transit', emoji: '✈️', isAll: false },
    { id: 'mode-walk', name: 'Walking Around', emoji: '🚶', isAll: false },
    { id: 'mode-hotel', name: 'Hotel Room', emoji: '🏨', isAll: false },
  ];

  const containers = [
    { id: 'c-suitcase', name: 'Checked Suitcase', parentId: null, packouts: ['mode-flight', 'mode-hotel'], icon: '🧳', color: '#f59e0b' },
    { id: 'c-carryon', name: 'Carry-On Backpack', parentId: null, packouts: ['mode-flight'], icon: '🎒', color: '#0ea5e9' },
    { id: 'c-satchel', name: 'Small Satchel', parentId: 'c-carryon', packouts: ['mode-flight', 'mode-walk'], icon: '👝', color: '#8b5cf6' },
    { id: 'c-tech', name: 'Tech Pouch', parentId: 'c-carryon', packouts: ['mode-flight', 'mode-walk'], icon: '🔌', color: '#10b981' },
    { id: 'c-cube', name: 'Packing Cube — Clothes', parentId: 'c-suitcase', packouts: ['mode-flight', 'mode-hotel'], icon: '👕', color: '#ec4899' },
    { id: 'c-toiletry', name: 'Toiletry Bag', parentId: 'c-suitcase', packouts: ['mode-flight', 'mode-hotel'], icon: '🧴', color: '#f97316' },
  ];

  const items = [
    // --- Carry-On (directly) ---
    {
      id: 'i-passport',
      name: 'Passport',
      note: 'Check expiry > 6 months',
      containerId: 'c-carryon',
      state: 'packed',
      packouts: ['mode-flight', 'mode-walk'],
      modeTargets: { 'mode-walk': 'c-satchel' },
    },
    {
      id: 'i-powerbank',
      name: 'Power Bank 20000mAh',
      note: 'Must stay in carry-on (lithium rules)',
      containerId: 'c-carryon',
      state: 'packed',
      packouts: ['mode-flight', 'mode-walk'],
      modeTargets: { 'mode-walk': 'c-satchel' },
    },
    {
      id: 'i-headphones',
      name: 'Noise-Canceling Headphones',
      note: '',
      containerId: 'c-carryon',
      state: 'packed',
      packouts: ['mode-flight'],
      modeTargets: {},
    },
    {
      id: 'i-ereader',
      name: 'E-Reader',
      note: 'Charging on the desk',
      containerId: 'c-carryon',
      state: 'out',
      packouts: ['mode-flight', 'mode-hotel'],
      modeTargets: {},
    },
    {
      id: 'i-laptop',
      name: 'Laptop 14"',
      note: 'Take out at security',
      containerId: 'c-carryon',
      state: 'out',
      packouts: ['mode-flight', 'mode-hotel'],
      modeTargets: {},
    },
    {
      id: 'i-rainshell',
      name: 'Rain Shell',
      note: '',
      containerId: 'c-satchel',
      state: 'unpacked',
      packouts: ['mode-flight', 'mode-walk'],
      modeTargets: {},
    },
    {
      id: 'i-umbrella',
      name: 'Compact Umbrella',
      note: '',
      containerId: 'c-satchel',
      state: 'unpacked',
      packouts: ['mode-flight', 'mode-walk'],
      modeTargets: {},
    },

    // --- Small Satchel ---
    {
      id: 'i-boardingpass',
      name: 'Boarding Pass (printed)',
      note: 'Backup for dead phone',
      containerId: 'c-satchel',
      state: 'packed',
      packouts: ['mode-flight'],
      modeTargets: {},
    },
    {
      id: 'i-melatonin',
      name: 'Melatonin',
      note: '',
      containerId: 'c-satchel',
      state: 'unpacked',
      packouts: ['mode-flight', 'mode-hotel'],
      modeTargets: {},
    },
    {
      id: 'i-sunglasses',
      name: 'Sunglasses',
      note: '',
      containerId: 'c-satchel',
      state: 'unpacked',
      packouts: ['mode-walk'],
      modeTargets: {},
    },
    {
      id: 'i-lipbalm',
      name: 'Lip Balm + SPF',
      note: '',
      containerId: 'c-satchel',
      state: 'unpacked',
      packouts: ['mode-walk', 'mode-flight'],
      modeTargets: {},
    },
    {
      id: 'i-sanitizer',
      name: 'Hand Sanitizer',
      note: '',
      containerId: 'c-satchel',
      state: 'packed',
      packouts: ['mode-walk'],
      modeTargets: {},
    },

    // --- Tech Pouch ---
    {
      id: 'i-adapter',
      name: 'Universal Travel Adapter',
      note: 'US / EU / UK / AU',
      containerId: 'c-tech',
      state: 'unpacked',
      packouts: ['mode-flight', 'mode-walk'],
      modeTargets: {},
    },
    {
      id: 'i-usbc',
      name: 'USB-C Cable (2m)',
      note: '',
      containerId: 'c-tech',
      state: 'packed',
      packouts: ['mode-flight', 'mode-walk'],
      modeTargets: {},
    },
    {
      id: 'i-phonecharger',
      name: 'Phone Charger 30W',
      note: '',
      containerId: 'c-tech',
      state: 'unpacked',
      packouts: ['mode-flight'],
      modeTargets: {},
    },
    {
      id: 'i-laptopcharger',
      name: 'Laptop Charger',
      note: '',
      containerId: 'c-tech',
      state: 'unpacked',
      packouts: ['mode-flight', 'mode-hotel'],
      modeTargets: {},
    },
    {
      id: 'i-pen',
      name: 'Pen (for landing forms)',
      note: '',
      containerId: 'c-tech',
      state: 'packed',
      packouts: ['mode-flight'],
      modeTargets: {},
    },

    // --- Packing Cube ---
    { id: 'i-tshirts', name: 'T-Shirts ×4', note: '', containerId: 'c-cube', state: 'packed', packouts: ['mode-flight', 'mode-hotel'], modeTargets: {} },
    { id: 'i-socks', name: 'Socks ×5', note: '', containerId: 'c-cube', state: 'packed', packouts: ['mode-flight', 'mode-hotel'], modeTargets: {} },
    { id: 'i-underwear', name: 'Underwear ×5', note: '', containerId: 'c-cube', state: 'packed', packouts: ['mode-flight', 'mode-hotel'], modeTargets: {} },
    { id: 'i-jeans', name: 'Jeans', note: '', containerId: 'c-cube', state: 'unpacked', packouts: ['mode-flight', 'mode-hotel'], modeTargets: {} },
    { id: 'i-sleepwear', name: 'Sleepwear', note: '', containerId: 'c-cube', state: 'unpacked', packouts: ['mode-hotel'], modeTargets: {} },

    // --- Toiletry Bag ---
    { id: 'i-toothbrush', name: 'Toothbrush', note: '', containerId: 'c-toiletry', state: 'unpacked', packouts: ['mode-flight', 'mode-hotel'], modeTargets: {} },
    { id: 'i-toothpaste', name: 'Toothpaste', note: 'Travel size < 100ml', containerId: 'c-toiletry', state: 'unpacked', packouts: ['mode-flight', 'mode-hotel'], modeTargets: {} },
    { id: 'i-deodorant', name: 'Deodorant', note: '', containerId: 'c-toiletry', state: 'packed', packouts: ['mode-flight', 'mode-hotel'], modeTargets: {} },
    { id: 'i-sunscreen', name: 'Sunscreen SPF50', note: '', containerId: 'c-toiletry', state: 'unpacked', packouts: ['mode-walk', 'mode-hotel'], modeTargets: { 'mode-walk': 'c-satchel' } },
    { id: 'i-razor', name: 'Razor', note: '', containerId: 'c-toiletry', state: 'packed', packouts: ['mode-flight', 'mode-hotel'], modeTargets: {} },
    { id: 'i-meds', name: 'Prescription Meds', note: 'Keep in original packaging', containerId: 'c-toiletry', state: 'packed', packouts: ['mode-flight', 'mode-hotel', 'mode-walk'], modeTargets: { 'mode-walk': 'c-satchel' } },

    // --- Unassigned / brain dump ---
    { id: 'i-snacks', name: 'Trail Mix + Snacks', note: '', containerId: null, state: 'unpacked', packouts: ['mode-flight'], modeTargets: {} },
    { id: 'i-book', name: 'Paperback Book', note: '', containerId: null, state: 'unpacked', packouts: ['mode-flight', 'mode-hotel'], modeTargets: {} },
    { id: 'i-laundry', name: 'Laundry Bag', note: '', containerId: 'c-suitcase', state: 'unpacked', packouts: ['mode-hotel'], modeTargets: {} },
  ];

  return {
    schema: 1,
    sample: true,
    lastUpdated: new Date().toISOString(),
    activeModeId: 'mode-flight',
    modes,
    containers,
    items,
  };
}

/** Fresh, empty database keeping the default packout modes. */
export function emptyDb() {
  return {
    schema: 1,
    sample: false,
    lastUpdated: new Date().toISOString(),
    activeModeId: 'mode-all',
    modes: [
      { id: 'mode-all', name: 'All Gear', emoji: '🧳', isAll: true },
      { id: 'mode-flight', name: 'Flight / Transit', emoji: '✈️', isAll: false },
      { id: 'mode-walk', name: 'Walking Around', emoji: '🚶', isAll: false },
      { id: 'mode-hotel', name: 'Hotel Room', emoji: '🏨', isAll: false },
    ],
    containers: [],
    items: [],
  };
}
