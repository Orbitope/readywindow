import type {
  MenuItemGroundTruth,
  MenuItemStatic,
  MenuProfileId,
  ModelId,
  ModelMeta,
  ModifierGroundTruth,
  ModifierStatic,
  StationId,
} from './types';

export const STATIONS: Record<
  StationId,
  {
    id: StationId;
    name: string;
    shortName: string;
    nominalServers: number;
    categoryPriorMeanMin: number;
    /** Hidden ground-truth within-station batching overhead per extra item (0 = perfect batch, 1 = purely sequential). */
    trueBatchBeta: number;
    /** Nominal static recipe-book batching assumption (used by Full-Info Parametric). */
    nominalBatchBeta: number;
  }
> = {
  grill: {
    id: 'grill',
    name: 'Grill & Plancha',
    shortName: 'Grill',
    nominalServers: 5,
    categoryPriorMeanMin: 8.5,
    trueBatchBeta: 0.3,
    nominalBatchBeta: 0.45,
  },
  fryer: {
    id: 'fryer',
    name: 'Fryer & Deck Oven',
    shortName: 'Fryer/Oven',
    nominalServers: 5,
    categoryPriorMeanMin: 6.5,
    trueBatchBeta: 0.42,
    nominalBatchBeta: 0.45,
  },
  cold: {
    id: 'cold',
    name: 'Garde Manger / Cold',
    shortName: 'Cold/Prep',
    nominalServers: 3,
    categoryPriorMeanMin: 4.2,
    trueBatchBeta: 0.72,
    nominalBatchBeta: 0.45,
  },
};

export const STATION_ORDER: StationId[] = ['grill', 'fryer', 'cold'];

/**
 * Hidden ground-truth menu parameters (14 items across 3 cooking stations).
 * Only the discrete-event simulator and Oracle read `trueMeanMin` & `trueCv`.
 * Full-Info Staffing+Queue reads `nominalRecipeMin` (simulating realistic static KDS recipe tables
 * with ~10-15% operational drift from kitchen reality).
 */
export const MENU_GROUND_TRUTH: MenuItemGroundTruth[] = [
  // Grill & Plancha
  {
    id: 'smash_burger',
    name: 'Double Smash Burger',
    categoryId: 'grill_mains',
    categoryName: 'Grill Mains',
    station: 'grill',
    popularityWeight: 18,
    trueMeanMin: 7.4,
    trueCv: 0.19,
    nominalRecipeMin: 7.0,
  },
  {
    id: 'ribeye_steak',
    name: 'Charred Ribeye Frites',
    categoryId: 'grill_mains',
    categoryName: 'Grill Mains',
    station: 'grill',
    popularityWeight: 6,
    trueMeanMin: 12.6,
    trueCv: 0.22,
    nominalRecipeMin: 11.4,
  },
  {
    id: 'chicken_sando',
    name: 'Grilled Chicken Melt',
    categoryId: 'grill_mains',
    categoryName: 'Grill Mains',
    station: 'grill',
    popularityWeight: 13,
    trueMeanMin: 8.2,
    trueCv: 0.18,
    nominalRecipeMin: 8.9,
  },
  {
    id: 'salmon_plate',
    name: 'Seared King Salmon',
    categoryId: 'grill_mains',
    categoryName: 'Grill Mains',
    station: 'grill',
    popularityWeight: 4, // Rare item — tests hierarchical pooling!
    trueMeanMin: 10.8,
    trueCv: 0.21,
    nominalRecipeMin: 11.8,
  },
  {
    id: 'veggie_burger',
    name: 'Mushroom Patty Melt',
    categoryId: 'grill_mains',
    categoryName: 'Grill Mains',
    station: 'grill',
    popularityWeight: 5,
    trueMeanMin: 7.1,
    trueCv: 0.18,
    nominalRecipeMin: 8.0,
  },
  // Fryer & Deck Oven
  {
    id: 'hot_wings',
    name: 'Crispy Chili Wings',
    categoryId: 'fryer_oven',
    categoryName: 'Fryer & Oven',
    station: 'fryer',
    popularityWeight: 15,
    trueMeanMin: 8.6,
    trueCv: 0.17,
    nominalRecipeMin: 8.0,
  },
  {
    id: 'truffle_fries',
    name: 'Herb Parmesan Fries',
    categoryId: 'fryer_oven',
    categoryName: 'Fryer & Oven',
    station: 'fryer',
    popularityWeight: 17,
    trueMeanMin: 4.5,
    trueCv: 0.16,
    nominalRecipeMin: 5.0,
  },
  {
    id: 'margherita_flat',
    name: 'Blistered Flatbread',
    categoryId: 'fryer_oven',
    categoryName: 'Fryer & Oven',
    station: 'fryer',
    popularityWeight: 11,
    trueMeanMin: 7.9,
    trueCv: 0.19,
    nominalRecipeMin: 8.5,
  },
  {
    id: 'crispy_cauli',
    name: 'Tempura Cauliflower',
    categoryId: 'fryer_oven',
    categoryName: 'Fryer & Oven',
    station: 'fryer',
    popularityWeight: 6,
    trueMeanMin: 6.4,
    trueCv: 0.18,
    nominalRecipeMin: 5.8,
  },
  {
    id: 'fried_calamari',
    name: 'Salt & Pepper Calamari',
    categoryId: 'fryer_oven',
    categoryName: 'Fryer & Oven',
    station: 'fryer',
    popularityWeight: 3, // Rare item — tests hierarchical pooling!
    trueMeanMin: 5.9,
    trueCv: 0.2,
    nominalRecipeMin: 6.6,
  },
  // Garde Manger / Cold
  {
    id: 'caesar_bowl',
    name: 'Little Gem Caesar',
    categoryId: 'cold_prep',
    categoryName: 'Cold & Bowls',
    station: 'cold',
    popularityWeight: 12,
    trueMeanMin: 3.6,
    trueCv: 0.2,
    nominalRecipeMin: 4.1,
  },
  {
    id: 'harvest_grain',
    name: 'Roasted Harvest Bowl',
    categoryId: 'cold_prep',
    categoryName: 'Cold & Bowls',
    station: 'cold',
    popularityWeight: 10,
    trueMeanMin: 4.8,
    trueCv: 0.21,
    nominalRecipeMin: 4.4,
  },
  {
    id: 'burrata_plate',
    name: 'Heirloom Burrata Plate',
    categoryId: 'cold_prep',
    categoryName: 'Cold & Bowls',
    station: 'cold',
    popularityWeight: 4,
    trueMeanMin: 4.1,
    trueCv: 0.18,
    nominalRecipeMin: 4.6,
  },
  {
    id: 'tuna_crudo',
    name: 'Citrus Hamachi Crudo',
    categoryId: 'cold_prep',
    categoryName: 'Cold & Bowls',
    station: 'cold',
    popularityWeight: 3,
    trueMeanMin: 5.4,
    trueCv: 0.22,
    nominalRecipeMin: 5.0,
  },
];

export const MODIFIERS_GROUND_TRUTH: ModifierGroundTruth[] = [
  {
    id: 'well_done',
    name: 'Well Done',
    appliesToStations: ['grill'],
    frequency: 0.18,
    trueAddMin: 3.6,
    nominalAddMin: 2.5,
  },
  {
    id: 'gf_crust',
    name: 'Gluten-Free Prep',
    appliesToStations: ['grill', 'fryer'],
    frequency: 0.11,
    trueAddMin: 4.1,
    nominalAddMin: 2.8,
  },
  {
    id: 'extra_crispy',
    name: 'Extra Crispy',
    appliesToStations: ['fryer'],
    frequency: 0.19,
    trueAddMin: 2.3,
    nominalAddMin: 2.0,
  },
  {
    id: 'double_protein',
    name: 'Double Protein',
    appliesToStations: ['grill', 'cold'],
    frequency: 0.14,
    trueAddMin: 1.9,
    nominalAddMin: 2.4,
  },
  {
    id: 'split_plate',
    name: 'Split / Separate Pack',
    appliesToStations: ['grill', 'fryer', 'cold'],
    frequency: 0.12,
    trueAddMin: 1.1,
    nominalAddMin: 1.5,
  },
  {
    id: 'no_garnish',
    name: 'No Onion / Sauce Side',
    appliesToStations: ['grill', 'fryer', 'cold'],
    frequency: 0.22,
    trueAddMin: 0.1, // Essentially neutral — tests zero-shrinkage!
    nominalAddMin: 0.5,
  },
];

/**
 * Extended 54-item realistic restaurant POS catalog with steep power-law (Zipf) popularity
 * and 9 POS menu subcategories (Burgers, Steaks, Grilled Seafood, Fryer Sides, Fryer Mains,
 * Deck Oven Flatbreads, Salads & Bowls, Cold Plates/Crudo, Grab-and-Go Desserts/Drinks).
 * Top ~14 staples drive ~64% of volume; bottom 24 long-tail SKUs drive ~12%.
 */
const CORE_SUBCATEGORY_REMAP: Record<string, { categoryId: string; categoryName: string }> = {
  smash_burger: { categoryId: 'grill_burgers', categoryName: 'Burgers & Melts' },
  chicken_sando: { categoryId: 'grill_burgers', categoryName: 'Burgers & Melts' },
  veggie_burger: { categoryId: 'grill_burgers', categoryName: 'Burgers & Melts' },
  ribeye_steak: { categoryId: 'grill_steaks', categoryName: 'Steaks & Chops' },
  salmon_plate: { categoryId: 'grill_seafood', categoryName: 'Grilled Seafood' },
  truffle_fries: { categoryId: 'fryer_sides', categoryName: 'Fryer Sides' },
  crispy_cauli: { categoryId: 'fryer_sides', categoryName: 'Fryer Sides' },
  hot_wings: { categoryId: 'fryer_mains', categoryName: 'Fryer Mains' },
  fried_calamari: { categoryId: 'fryer_mains', categoryName: 'Fryer Mains' },
  margherita_flat: { categoryId: 'oven_flatbreads', categoryName: 'Deck Oven Flatbreads' },
  caesar_bowl: { categoryId: 'cold_salads', categoryName: 'Salads & Bowls' },
  harvest_grain: { categoryId: 'cold_salads', categoryName: 'Salads & Bowls' },
  burrata_plate: { categoryId: 'cold_raw_plates', categoryName: 'Crudo & Cold Plates' },
  tuna_crudo: { categoryId: 'cold_raw_plates', categoryName: 'Crudo & Cold Plates' },
};

const EXTRA_LONGTAIL_ITEMS: MenuItemGroundTruth[] = [
  // --- Grill: Burgers & Melts (3 extra) ---
  { id: 'bacon_cheeseburger', name: 'Smoked Bacon Burger', categoryId: 'grill_burgers', categoryName: 'Burgers & Melts', station: 'grill', popularityWeight: 6.5, trueMeanMin: 7.9, trueCv: 0.19, nominalRecipeMin: 7.3 },
  { id: 'lamb_kofta_wrap', name: 'Charred Lamb Wrap', categoryId: 'grill_burgers', categoryName: 'Burgers & Melts', station: 'grill', popularityWeight: 2.4, trueMeanMin: 8.6, trueCv: 0.2, nominalRecipeMin: 9.4 },
  { id: 'wagyu_sliders', name: 'Wagyu Mini Sliders', categoryId: 'grill_burgers', categoryName: 'Burgers & Melts', station: 'grill', popularityWeight: 1.1, trueMeanMin: 7.5, trueCv: 0.2, nominalRecipeMin: 8.4 },
  // --- Grill: Steaks & Chops (6 extra — slow, mostly mid/long tail) ---
  { id: 'hangar_steak', name: 'Chimichurri Hangar Steak', categoryId: 'grill_steaks', categoryName: 'Steaks & Chops', station: 'grill', popularityWeight: 4.0, trueMeanMin: 11.4, trueCv: 0.21, nominalRecipeMin: 10.4 },
  { id: 'ny_strip', name: 'Peppercorn NY Strip', categoryId: 'grill_steaks', categoryName: 'Steaks & Chops', station: 'grill', popularityWeight: 2.2, trueMeanMin: 12.9, trueCv: 0.22, nominalRecipeMin: 11.8 },
  { id: 'berkshire_chop', name: 'Grilled Berkshire Pork Chop', categoryId: 'grill_steaks', categoryName: 'Steaks & Chops', station: 'grill', popularityWeight: 1.4, trueMeanMin: 11.8, trueCv: 0.21, nominalRecipeMin: 12.9 },
  { id: 'lamb_lollipops', name: 'Herb Rack of Lamb Chops', categoryId: 'grill_steaks', categoryName: 'Steaks & Chops', station: 'grill', popularityWeight: 0.85, trueMeanMin: 12.2, trueCv: 0.22, nominalRecipeMin: 11.0 },
  { id: 'skirt_fajitas', name: 'Sizzling Skirt Steak Skillet', categoryId: 'grill_steaks', categoryName: 'Steaks & Chops', station: 'grill', popularityWeight: 0.65, trueMeanMin: 10.6, trueCv: 0.2, nominalRecipeMin: 11.7 },
  { id: 'tomahawk_special', name: 'Dry-Aged Bone-In Ribeye', categoryId: 'grill_steaks', categoryName: 'Steaks & Chops', station: 'grill', popularityWeight: 0.35, trueMeanMin: 14.2, trueCv: 0.23, nominalRecipeMin: 12.8 },
  // --- Grill: Grilled Seafood & Skewers (5 extra) ---
  { id: 'grilled_branzino', name: 'Whole Herb Branzino', categoryId: 'grill_seafood', categoryName: 'Grilled Seafood', station: 'grill', popularityWeight: 2.6, trueMeanMin: 11.2, trueCv: 0.21, nominalRecipeMin: 10.3 },
  { id: 'garlic_shrimp_skewers', name: 'Lemon Garlic Shrimp Skewers', categoryId: 'grill_seafood', categoryName: 'Grilled Seafood', station: 'grill', popularityWeight: 2.1, trueMeanMin: 8.9, trueCv: 0.19, nominalRecipeMin: 9.7 },
  { id: 'miso_black_cod', name: 'Caramelized Miso Black Cod', categoryId: 'grill_seafood', categoryName: 'Grilled Seafood', station: 'grill', popularityWeight: 0.9, trueMeanMin: 11.5, trueCv: 0.21, nominalRecipeMin: 10.5 },
  { id: 'charred_octopus', name: 'Wood-Charred Octopus', categoryId: 'grill_seafood', categoryName: 'Grilled Seafood', station: 'grill', popularityWeight: 0.55, trueMeanMin: 10.4, trueCv: 0.22, nominalRecipeMin: 11.4 },
  { id: 'seared_scallops', name: 'Brown-Butter Sea Scallops', categoryId: 'grill_seafood', categoryName: 'Grilled Seafood', station: 'grill', popularityWeight: 0.45, trueMeanMin: 9.6, trueCv: 0.2, nominalRecipeMin: 10.6 },

  // --- Fryer: Sides (5 extra) ---
  { id: 'sweet_potato_fries', name: 'Maple Sweet Potato Fries', categoryId: 'fryer_sides', categoryName: 'Fryer Sides', station: 'fryer', popularityWeight: 7.2, trueMeanMin: 4.8, trueCv: 0.17, nominalRecipeMin: 5.3 },
  { id: 'onion_rings', name: 'Beer-Battered Onion Rings', categoryId: 'fryer_sides', categoryName: 'Fryer Sides', station: 'fryer', popularityWeight: 4.2, trueMeanMin: 5.1, trueCv: 0.17, nominalRecipeMin: 4.6 },
  { id: 'crispy_brussels', name: 'Flash-Fried Brussels Sprouts', categoryId: 'fryer_sides', categoryName: 'Fryer Sides', station: 'fryer', popularityWeight: 3.1, trueMeanMin: 5.6, trueCv: 0.18, nominalRecipeMin: 6.2 },
  { id: 'blistered_shishito', name: 'Yuzu Salt Shishito Peppers', categoryId: 'fryer_sides', categoryName: 'Fryer Sides', station: 'fryer', popularityWeight: 1.3, trueMeanMin: 4.3, trueCv: 0.18, nominalRecipeMin: 4.9 },
  { id: 'saffron_arancini', name: 'Saffron Fontina Arancini', categoryId: 'fryer_sides', categoryName: 'Fryer Sides', station: 'fryer', popularityWeight: 0.7, trueMeanMin: 6.2, trueCv: 0.19, nominalRecipeMin: 5.6 },
  // --- Fryer: Mains (4 extra) ---
  { id: 'buttermilk_tenders', name: 'Buttermilk Chicken Tenders', categoryId: 'fryer_mains', categoryName: 'Fryer Mains', station: 'fryer', popularityWeight: 6.0, trueMeanMin: 7.4, trueCv: 0.18, nominalRecipeMin: 6.8 },
  { id: 'fish_and_chips', name: 'Crisp Cod Fish & Chips', categoryId: 'fryer_mains', categoryName: 'Fryer Mains', station: 'fryer', popularityWeight: 3.4, trueMeanMin: 8.8, trueCv: 0.19, nominalRecipeMin: 9.6 },
  { id: 'nashville_hot', name: 'Nashville Hot Chicken Plate', categoryId: 'fryer_mains', categoryName: 'Fryer Mains', station: 'fryer', popularityWeight: 1.5, trueMeanMin: 9.1, trueCv: 0.19, nominalRecipeMin: 8.2 },
  { id: 'soft_shell_crab', name: 'Crispy Soft-Shell Crab', categoryId: 'fryer_mains', categoryName: 'Fryer Mains', station: 'fryer', popularityWeight: 0.5, trueMeanMin: 7.8, trueCv: 0.21, nominalRecipeMin: 8.6 },
  // --- Deck Oven: Flatbreads & Bakes (6 extra) ---
  { id: 'pepperoni_flat', name: 'Hot Honey Pepperoni Pie', categoryId: 'oven_flatbreads', categoryName: 'Deck Oven Flatbreads', station: 'fryer', popularityWeight: 6.8, trueMeanMin: 8.3, trueCv: 0.19, nominalRecipeMin: 7.6 },
  { id: 'truffle_shroom_flat', name: 'Wild Mushroom Truffle Pie', categoryId: 'oven_flatbreads', categoryName: 'Deck Oven Flatbreads', station: 'fryer', popularityWeight: 3.6, trueMeanMin: 8.5, trueCv: 0.19, nominalRecipeMin: 9.3 },
  { id: 'vodka_rigatoni_bake', name: 'Baked Spicy Vodka Rigatoni', categoryId: 'oven_flatbreads', categoryName: 'Deck Oven Flatbreads', station: 'fryer', popularityWeight: 2.3, trueMeanMin: 9.4, trueCv: 0.2, nominalRecipeMin: 8.6 },
  { id: 'smoked_mac_bake', name: 'Cast-Iron Smoked Gouda Mac', categoryId: 'oven_flatbreads', categoryName: 'Deck Oven Flatbreads', station: 'fryer', popularityWeight: 1.6, trueMeanMin: 9.0, trueCv: 0.19, nominalRecipeMin: 9.8 },
  { id: 'fig_prosciutto_flat', name: 'Black Fig & Prosciutto Pie', categoryId: 'oven_flatbreads', categoryName: 'Deck Oven Flatbreads', station: 'fryer', popularityWeight: 0.8, trueMeanMin: 8.1, trueCv: 0.19, nominalRecipeMin: 8.8 },
  { id: 'duck_confit_flat', name: 'Duck Confit & Gruyere Pie', categoryId: 'oven_flatbreads', categoryName: 'Deck Oven Flatbreads', station: 'fryer', popularityWeight: 0.4, trueMeanMin: 9.8, trueCv: 0.21, nominalRecipeMin: 8.9 },

  // --- Cold: Salads & Bowls (4 extra) ---
  { id: 'med_cobb', name: 'Mediterranean Chopped Salad', categoryId: 'cold_salads', categoryName: 'Salads & Bowls', station: 'cold', popularityWeight: 4.5, trueMeanMin: 4.2, trueCv: 0.2, nominalRecipeMin: 4.7 },
  { id: 'spicy_tuna_poke', name: 'Sesame Ahi Poke Bowl', categoryId: 'cold_salads', categoryName: 'Salads & Bowls', station: 'cold', popularityWeight: 2.8, trueMeanMin: 5.1, trueCv: 0.21, nominalRecipeMin: 4.6 },
  { id: 'kale_citrus_bowl', name: 'Tuscan Kale & Pistachio', categoryId: 'cold_salads', categoryName: 'Salads & Bowls', station: 'cold', popularityWeight: 1.5, trueMeanMin: 3.9, trueCv: 0.19, nominalRecipeMin: 4.4 },
  { id: 'thai_crunch_bowl', name: 'Thai Peanut Crunch Bowl', categoryId: 'cold_salads', categoryName: 'Salads & Bowls', station: 'cold', popularityWeight: 0.75, trueMeanMin: 4.6, trueCv: 0.2, nominalRecipeMin: 5.1 },
  // --- Cold: Crudo & Cold Plates (3 extra) ---
  { id: 'whipped_ricotta', name: 'Whipped Ricotta & Sourdough', categoryId: 'cold_raw_plates', categoryName: 'Crudo & Cold Plates', station: 'cold', popularityWeight: 2.4, trueMeanMin: 3.8, trueCv: 0.18, nominalRecipeMin: 4.3 },
  { id: 'beef_tartare', name: 'Hand-Cut Beef Tartare', categoryId: 'cold_raw_plates', categoryName: 'Crudo & Cold Plates', station: 'cold', popularityWeight: 0.85, trueMeanMin: 5.8, trueCv: 0.22, nominalRecipeMin: 5.2 },
  { id: 'peach_carpaccio', name: 'Heirloom Peach Carpaccio', categoryId: 'cold_raw_plates', categoryName: 'Crudo & Cold Plates', station: 'cold', popularityWeight: 0.45, trueMeanMin: 4.7, trueCv: 0.2, nominalRecipeMin: 5.2 },
  // --- Cold: Quick Grab-and-Go Desserts & Craft Drinks (4 extra — ultra-fast cold expo) ---
  { id: 'basque_cheesecake', name: 'Burnt Basque Cheesecake', categoryId: 'cold_desserts', categoryName: 'Desserts & Drinks', station: 'cold', popularityWeight: 3.2, trueMeanMin: 2.1, trueCv: 0.17, nominalRecipeMin: 2.5 },
  { id: 'house_tiramisu', name: 'Espresso Mascarpone Tiramisu', categoryId: 'cold_desserts', categoryName: 'Desserts & Drinks', station: 'cold', popularityWeight: 2.1, trueMeanMin: 2.0, trueCv: 0.17, nominalRecipeMin: 2.4 },
  { id: 'yuzu_lemonade', name: 'Sparkling Yuzu Lemonade', categoryId: 'cold_desserts', categoryName: 'Desserts & Drinks', station: 'cold', popularityWeight: 3.8, trueMeanMin: 1.6, trueCv: 0.16, nominalRecipeMin: 2.0 },
  { id: 'matcha_panna_cotta', name: 'Matcha White-Choc Panna Cotta', categoryId: 'cold_desserts', categoryName: 'Desserts & Drinks', station: 'cold', popularityWeight: 0.55, trueMeanMin: 2.3, trueCv: 0.18, nominalRecipeMin: 2.7 },
];

export const LONGTAIL_54_GROUND_TRUTH: MenuItemGroundTruth[] = [
  ...MENU_GROUND_TRUTH.map((item) => {
    const remap = CORE_SUBCATEGORY_REMAP[item.id];
    return remap ? { ...item, ...remap } : item;
  }),
  ...EXTRA_LONGTAIL_ITEMS,
];

function stripGroundTruth(items: MenuItemGroundTruth[]): MenuItemStatic[] {
  return items.map(({ id, name, categoryId, categoryName, station, popularityWeight }) => ({
    id,
    name,
    categoryId,
    categoryName,
    station,
    popularityWeight,
  }));
}

/** Strictly stripped static catalog for default 14-item menu. */
export const MENU_STATIC: MenuItemStatic[] = stripGroundTruth(MENU_GROUND_TRUTH);
export const LONGTAIL_54_STATIC: MenuItemStatic[] = stripGroundTruth(LONGTAIL_54_GROUND_TRUTH);

export const MODIFIERS_STATIC: ModifierStatic[] = MODIFIERS_GROUND_TRUTH.map(
  ({ id, name, appliesToStations, frequency }) => ({
    id,
    name,
    appliesToStations,
    frequency,
  }),
);

export interface MenuCatalog {
  id: MenuProfileId;
  label: string;
  groundTruth: MenuItemGroundTruth[];
  staticItems: MenuItemStatic[];
  gtMap: Map<string, MenuItemGroundTruth>;
  staticMap: Map<string, MenuItemStatic>;
}

const CATALOG_COMPACT_14: MenuCatalog = {
  id: 'compact_14',
  label: 'Core Menu (14 SKUs)',
  groundTruth: MENU_GROUND_TRUTH,
  staticItems: MENU_STATIC,
  gtMap: new Map(MENU_GROUND_TRUTH.map((m) => [m.id, m])),
  staticMap: new Map(MENU_STATIC.map((m) => [m.id, m])),
};

const CATALOG_LONGTAIL_54: MenuCatalog = {
  id: 'longtail_54',
  label: 'Long-Tail POS (54 SKUs)',
  groundTruth: LONGTAIL_54_GROUND_TRUTH,
  staticItems: LONGTAIL_54_STATIC,
  gtMap: new Map(LONGTAIL_54_GROUND_TRUTH.map((m) => [m.id, m])),
  staticMap: new Map(LONGTAIL_54_STATIC.map((m) => [m.id, m])),
};

export function getMenuCatalog(
  profile: MenuProfileId = 'compact_14',
  messyPosCategories = false,
): MenuCatalog {
  const base = profile === 'longtail_54' ? CATALOG_LONGTAIL_54 : CATALOG_COMPACT_14;
  if (!messyPosCategories) return base;
  return profile === 'longtail_54' ? CATALOG_LONGTAIL_54_MESSY : CATALOG_COMPACT_14_MESSY;
}

/**
 * Realistic diner-facing Square/Toast POS menu groups (NOT aligned with kitchen cook times!).
 * E.g. "Shareables & Starters" mixes 4m Burrata, 5m Crudo, 8.6m Wings, and 10.4m Charred Octopus.
 * ~15% of SKUs also carry imperfect/ambiguous station routing in the static POS map.
 */
const DINER_POS_CATEGORY_BY_ITEM: Record<string, { categoryId: string; categoryName: string }> = {
  // Shareables & Starters (huge 3.6m - 10.4m cook-time spread!)
  hot_wings: { categoryId: 'pos_shareables', categoryName: 'Shareables & Starters' },
  crispy_cauli: { categoryId: 'pos_shareables', categoryName: 'Shareables & Starters' },
  fried_calamari: { categoryId: 'pos_shareables', categoryName: 'Shareables & Starters' },
  burrata_plate: { categoryId: 'pos_shareables', categoryName: 'Shareables & Starters' },
  tuna_crudo: { categoryId: 'pos_shareables', categoryName: 'Shareables & Starters' },
  charred_octopus: { categoryId: 'pos_shareables', categoryName: 'Shareables & Starters' },
  seared_scallops: { categoryId: 'pos_shareables', categoryName: 'Shareables & Starters' },
  saffron_arancini: { categoryId: 'pos_shareables', categoryName: 'Shareables & Starters' },
  blistered_shishito: { categoryId: 'pos_shareables', categoryName: 'Shareables & Starters' },
  whipped_ricotta: { categoryId: 'pos_shareables', categoryName: 'Shareables & Starters' },
  beef_tartare: { categoryId: 'pos_shareables', categoryName: 'Shareables & Starters' },
  peach_carpaccio: { categoryId: 'pos_shareables', categoryName: 'Shareables & Starters' },
  wagyu_sliders: { categoryId: 'pos_shareables', categoryName: 'Shareables & Starters' },
  lamb_lollipops: { categoryId: 'pos_shareables', categoryName: 'Shareables & Starters' },
  soft_shell_crab: { categoryId: 'pos_shareables', categoryName: 'Shareables & Starters' },

  // Sides, Salads & Greens (mixes 3.6m salads with 6m fryer sides and 9m cast-iron mac!)
  truffle_fries: { categoryId: 'pos_sides_greens', categoryName: 'Sides & Greens' },
  caesar_bowl: { categoryId: 'pos_sides_greens', categoryName: 'Sides & Greens' },
  harvest_grain: { categoryId: 'pos_sides_greens', categoryName: 'Sides & Greens' },
  sweet_potato_fries: { categoryId: 'pos_sides_greens', categoryName: 'Sides & Greens' },
  onion_rings: { categoryId: 'pos_sides_greens', categoryName: 'Sides & Greens' },
  crispy_brussels: { categoryId: 'pos_sides_greens', categoryName: 'Sides & Greens' },
  med_cobb: { categoryId: 'pos_sides_greens', categoryName: 'Sides & Greens' },
  kale_citrus_bowl: { categoryId: 'pos_sides_greens', categoryName: 'Sides & Greens' },
  thai_crunch_bowl: { categoryId: 'pos_sides_greens', categoryName: 'Sides & Greens' },
  smoked_mac_bake: { categoryId: 'pos_sides_greens', categoryName: 'Sides & Greens' },

  // Sweets & Drinks (plus a couple of light cold bowls misfiled under "Light Fare & Sweets")
  basque_cheesecake: { categoryId: 'pos_sweets_light', categoryName: 'Light Fare & Sweets' },
  house_tiramisu: { categoryId: 'pos_sweets_light', categoryName: 'Light Fare & Sweets' },
  yuzu_lemonade: { categoryId: 'pos_sweets_light', categoryName: 'Light Fare & Sweets' },
  matcha_panna_cotta: { categoryId: 'pos_sweets_light', categoryName: 'Light Fare & Sweets' },
  spicy_tuna_poke: { categoryId: 'pos_sweets_light', categoryName: 'Light Fare & Sweets' },
};

/** ~15% of SKUs have ambiguous/wrong static station tags in POS (e.g. baked pasta tagged Grill, warm bowl tagged Fryer). */
const MISROUTED_POS_STATION: Record<string, StationId> = {
  vodka_rigatoni_bake: 'grill',
  smoked_mac_bake: 'grill',
  margherita_flat: 'grill',
  charred_octopus: 'fryer',
  lamb_kofta_wrap: 'fryer',
  crispy_brussels: 'cold',
  harvest_grain: 'fryer',
  soft_shell_crab: 'grill',
};

function buildMessyCatalog(base: MenuCatalog): MenuCatalog {
  const staticItems: MenuItemStatic[] = base.staticItems.map((item) => {
    const dinerCat = DINER_POS_CATEGORY_BY_ITEM[item.id] ?? {
      categoryId: 'pos_mains',
      categoryName: 'House Mains & Pies',
    };
    const obsStation = MISROUTED_POS_STATION[item.id] ?? item.station;
    return {
      ...item,
      categoryId: dinerCat.categoryId,
      categoryName: dinerCat.categoryName,
      station: obsStation,
    };
  });

  return {
    id: base.id,
    label: `${base.label} (Messy POS)`,
    groundTruth: base.groundTruth,
    staticItems,
    gtMap: base.gtMap,
    staticMap: new Map(staticItems.map((m) => [m.id, m])),
  };
}

const CATALOG_COMPACT_14_MESSY = buildMessyCatalog(CATALOG_COMPACT_14);
const CATALOG_LONGTAIL_54_MESSY = buildMessyCatalog(CATALOG_LONGTAIL_54);

/**
 * Physical kitchen burner/basket capacity. Under Adversarial Realism, physical staffing
 * diverges from the Zero-Config estimator's assumed nominal slots (5 / 5 / 3).
 */
export function getPhysicalStationServers(
  adversarialRealism: boolean,
  dayVariationIndex?: number,
): Record<StationId, number> {
  if (!adversarialRealism) {
    return {
      grill: STATIONS.grill.nominalServers,
      fryer: STATIONS.fryer.nominalServers,
      cold: STATIONS.cold.nominalServers,
    };
  }
  if (dayVariationIndex !== undefined) {
    // Historical shifts rotate between leaner mid-week crews and heavier weekend crews
    const patterns: Record<StationId, number>[] = [
      { grill: 4, fryer: 4, cold: 2 },
      { grill: 4, fryer: 5, cold: 3 },
      { grill: 5, fryer: 4, cold: 2 },
      { grill: 6, fryer: 5, cold: 3 },
      { grill: 4, fryer: 4, cold: 3 },
    ];
    return patterns[Math.abs(dayVariationIndex) % patterns.length];
  }
  // Live shift physical capacity is leaner than the estimator's assumed 5 / 5 / 3!
  return { grill: 4, fryer: 4, cold: 3 };
}

/** Superset lookup maps covering all 54 SKUs for UI name rendering & ground truth lookups. */
export const MENU_GT_MAP = CATALOG_LONGTAIL_54.gtMap;
export const MENU_STATIC_MAP = CATALOG_LONGTAIL_54.staticMap;
export const MOD_GT_MAP = new Map(MODIFIERS_GROUND_TRUTH.map((m) => [m.id, m]));
export const MOD_STATIC_MAP = new Map(MODIFIERS_STATIC.map((m) => [m.id, m]));

/** Metadata for the 6-tier Benchmark Ladder. */
export const MODEL_METADATA: Record<ModelId, ModelMeta> = {
  static: {
    id: 'static',
    name: 'Static Fixed Quote (16m)',
    shortName: 'Static 16m',
    tier: 'naive',
    tierLabel: 'Naive POS Rule',
    color: '#64748B',
    strokeDash: '3 4',
    description: 'Constant default 3P prep time quote blind to menu mix, queues, and staffing.',
    inputsSummary: 'None (fixed constant)',
  },
  rolling_mean: {
    id: 'rolling_mean',
    name: 'Global Rolling Mean',
    shortName: 'Rolling Mean',
    tier: 'naive',
    tierLabel: 'Naive POS Rule',
    color: '#94A3B8',
    strokeDash: '6 4',
    description: 'Trailing 20-order moving average of recent bump times; reacts late to rush bursts.',
    inputsSummary: 'Completed bump timestamps only',
  },
  item_sum: {
    id: 'item_sum',
    name: 'Additive Item-Sum (No Queue)',
    shortName: 'Item Sum',
    tier: 'naive',
    tierLabel: 'Naive POS Rule',
    color: '#CBD5E1',
    strokeDash: '2 3',
    description: 'Sums per-item historical averages linearly, ignoring station max() parallelism and queue backlog.',
    inputsSummary: 'POS items + bump times (no queue)',
  },
  bayesian_queue: {
    id: 'bayesian_queue',
    name: 'ReadyWindow Bayesian + Queue',
    shortName: 'ReadyWindow',
    tier: 'zero_config',
    tierLabel: 'Zero-Config POS Inference',
    color: '#F59E0B',
    description:
      'Hierarchical item/modifier posteriors + virtual station queue max() + latent throughput s_t Kalman filter.',
    inputsSummary: 'POS arrival/bump timestamps + static categories',
  },
  full_info_staffing: {
    id: 'full_info_staffing',
    name: 'Full-Info Staffing + Station Queue',
    shortName: 'Full-Info Staff+Q',
    tier: 'full_info',
    tierLabel: 'Full-Information Telemetry',
    color: '#06B6D4',
    description:
      'Privileged live cook headcount (s_t) + real-time physical per-station queue sensors + nominal KDS recipe times.',
    inputsSummary: 'Live shift roster + station KDS queues + recipe table',
  },
  oracle: {
    id: 'oracle',
    name: 'Theoretical Oracle (Aleatoric Floor)',
    shortName: 'Oracle Floor',
    tier: 'full_info',
    tierLabel: 'Full-Information Telemetry',
    color: '#A78BFA',
    strokeDash: '8 3',
    description:
      'Exact ground-truth item/modifier distributions + physical station queues + live s_t; irreducible variance floor.',
    inputsSummary: 'Exact hidden physics + live queues + live s_t',
  },
};

export const MODEL_ORDER: ModelId[] = [
  'static',
  'rolling_mean',
  'item_sum',
  'bayesian_queue',
  'full_info_staffing',
  'oracle',
];
