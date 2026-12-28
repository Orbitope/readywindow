var ReadyWindowEngine = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // src/engine/browserEntry.ts
  var browserEntry_exports = {};
  __export(browserEntry_exports, {
    MENU_GROUND_TRUTH: () => MENU_GROUND_TRUTH,
    MODEL_METADATA: () => MODEL_METADATA,
    MODEL_ORDER: () => MODEL_ORDER,
    MODIFIERS_GROUND_TRUTH: () => MODIFIERS_GROUND_TRUTH,
    SCENARIO_LIST: () => SCENARIO_LIST,
    SCENARIO_PRESETS: () => SCENARIO_PRESETS,
    STATIONS: () => STATIONS,
    STATION_ORDER: () => STATION_ORDER,
    computeModelParetoFrontier: () => computeModelParetoFrontier,
    fitOfflineJointBayesianModel: () => fitOfflineJointBayesianModel,
    getMenuCatalog: () => getMenuCatalog,
    runScalingSweep: () => runScalingSweep,
    runSimulationBundle: () => runSimulationBundle
  });

  // src/engine/menu.ts
  var STATIONS = {
    grill: {
      id: "grill",
      name: "Grill & Plancha",
      shortName: "Grill",
      nominalServers: 5,
      categoryPriorMeanMin: 8.5,
      trueBatchBeta: 0.3,
      nominalBatchBeta: 0.45
    },
    fryer: {
      id: "fryer",
      name: "Fryer & Deck Oven",
      shortName: "Fryer/Oven",
      nominalServers: 5,
      categoryPriorMeanMin: 6.5,
      trueBatchBeta: 0.42,
      nominalBatchBeta: 0.45
    },
    cold: {
      id: "cold",
      name: "Garde Manger / Cold",
      shortName: "Cold/Prep",
      nominalServers: 3,
      categoryPriorMeanMin: 4.2,
      trueBatchBeta: 0.72,
      nominalBatchBeta: 0.45
    }
  };
  var STATION_ORDER = ["grill", "fryer", "cold"];
  var MENU_GROUND_TRUTH = [
    // Grill & Plancha
    {
      id: "smash_burger",
      name: "Double Smash Burger",
      categoryId: "grill_mains",
      categoryName: "Grill Mains",
      station: "grill",
      popularityWeight: 18,
      trueMeanMin: 7.4,
      trueCv: 0.19,
      nominalRecipeMin: 7
    },
    {
      id: "ribeye_steak",
      name: "Charred Ribeye Frites",
      categoryId: "grill_mains",
      categoryName: "Grill Mains",
      station: "grill",
      popularityWeight: 6,
      trueMeanMin: 12.6,
      trueCv: 0.22,
      nominalRecipeMin: 11.4
    },
    {
      id: "chicken_sando",
      name: "Grilled Chicken Melt",
      categoryId: "grill_mains",
      categoryName: "Grill Mains",
      station: "grill",
      popularityWeight: 13,
      trueMeanMin: 8.2,
      trueCv: 0.18,
      nominalRecipeMin: 8.9
    },
    {
      id: "salmon_plate",
      name: "Seared King Salmon",
      categoryId: "grill_mains",
      categoryName: "Grill Mains",
      station: "grill",
      popularityWeight: 4,
      // Rare item — tests hierarchical pooling!
      trueMeanMin: 10.8,
      trueCv: 0.21,
      nominalRecipeMin: 11.8
    },
    {
      id: "veggie_burger",
      name: "Mushroom Patty Melt",
      categoryId: "grill_mains",
      categoryName: "Grill Mains",
      station: "grill",
      popularityWeight: 5,
      trueMeanMin: 7.1,
      trueCv: 0.18,
      nominalRecipeMin: 8
    },
    // Fryer & Deck Oven
    {
      id: "hot_wings",
      name: "Crispy Chili Wings",
      categoryId: "fryer_oven",
      categoryName: "Fryer & Oven",
      station: "fryer",
      popularityWeight: 15,
      trueMeanMin: 8.6,
      trueCv: 0.17,
      nominalRecipeMin: 8
    },
    {
      id: "truffle_fries",
      name: "Herb Parmesan Fries",
      categoryId: "fryer_oven",
      categoryName: "Fryer & Oven",
      station: "fryer",
      popularityWeight: 17,
      trueMeanMin: 4.5,
      trueCv: 0.16,
      nominalRecipeMin: 5
    },
    {
      id: "margherita_flat",
      name: "Blistered Flatbread",
      categoryId: "fryer_oven",
      categoryName: "Fryer & Oven",
      station: "fryer",
      popularityWeight: 11,
      trueMeanMin: 7.9,
      trueCv: 0.19,
      nominalRecipeMin: 8.5
    },
    {
      id: "crispy_cauli",
      name: "Tempura Cauliflower",
      categoryId: "fryer_oven",
      categoryName: "Fryer & Oven",
      station: "fryer",
      popularityWeight: 6,
      trueMeanMin: 6.4,
      trueCv: 0.18,
      nominalRecipeMin: 5.8
    },
    {
      id: "fried_calamari",
      name: "Salt & Pepper Calamari",
      categoryId: "fryer_oven",
      categoryName: "Fryer & Oven",
      station: "fryer",
      popularityWeight: 3,
      // Rare item — tests hierarchical pooling!
      trueMeanMin: 5.9,
      trueCv: 0.2,
      nominalRecipeMin: 6.6
    },
    // Garde Manger / Cold
    {
      id: "caesar_bowl",
      name: "Little Gem Caesar",
      categoryId: "cold_prep",
      categoryName: "Cold & Bowls",
      station: "cold",
      popularityWeight: 12,
      trueMeanMin: 3.6,
      trueCv: 0.2,
      nominalRecipeMin: 4.1
    },
    {
      id: "harvest_grain",
      name: "Roasted Harvest Bowl",
      categoryId: "cold_prep",
      categoryName: "Cold & Bowls",
      station: "cold",
      popularityWeight: 10,
      trueMeanMin: 4.8,
      trueCv: 0.21,
      nominalRecipeMin: 4.4
    },
    {
      id: "burrata_plate",
      name: "Heirloom Burrata Plate",
      categoryId: "cold_prep",
      categoryName: "Cold & Bowls",
      station: "cold",
      popularityWeight: 4,
      trueMeanMin: 4.1,
      trueCv: 0.18,
      nominalRecipeMin: 4.6
    },
    {
      id: "tuna_crudo",
      name: "Citrus Hamachi Crudo",
      categoryId: "cold_prep",
      categoryName: "Cold & Bowls",
      station: "cold",
      popularityWeight: 3,
      trueMeanMin: 5.4,
      trueCv: 0.22,
      nominalRecipeMin: 5
    }
  ];
  var MODIFIERS_GROUND_TRUTH = [
    {
      id: "well_done",
      name: "Well Done",
      appliesToStations: ["grill"],
      frequency: 0.18,
      trueAddMin: 3.6,
      nominalAddMin: 2.5
    },
    {
      id: "gf_crust",
      name: "Gluten-Free Prep",
      appliesToStations: ["grill", "fryer"],
      frequency: 0.11,
      trueAddMin: 4.1,
      nominalAddMin: 2.8
    },
    {
      id: "extra_crispy",
      name: "Extra Crispy",
      appliesToStations: ["fryer"],
      frequency: 0.19,
      trueAddMin: 2.3,
      nominalAddMin: 2
    },
    {
      id: "double_protein",
      name: "Double Protein",
      appliesToStations: ["grill", "cold"],
      frequency: 0.14,
      trueAddMin: 1.9,
      nominalAddMin: 2.4
    },
    {
      id: "split_plate",
      name: "Split / Separate Pack",
      appliesToStations: ["grill", "fryer", "cold"],
      frequency: 0.12,
      trueAddMin: 1.1,
      nominalAddMin: 1.5
    },
    {
      id: "no_garnish",
      name: "No Onion / Sauce Side",
      appliesToStations: ["grill", "fryer", "cold"],
      frequency: 0.22,
      trueAddMin: 0.1,
      // Essentially neutral — tests zero-shrinkage!
      nominalAddMin: 0.5
    }
  ];
  var CORE_SUBCATEGORY_REMAP = {
    smash_burger: { categoryId: "grill_burgers", categoryName: "Burgers & Melts" },
    chicken_sando: { categoryId: "grill_burgers", categoryName: "Burgers & Melts" },
    veggie_burger: { categoryId: "grill_burgers", categoryName: "Burgers & Melts" },
    ribeye_steak: { categoryId: "grill_steaks", categoryName: "Steaks & Chops" },
    salmon_plate: { categoryId: "grill_seafood", categoryName: "Grilled Seafood" },
    truffle_fries: { categoryId: "fryer_sides", categoryName: "Fryer Sides" },
    crispy_cauli: { categoryId: "fryer_sides", categoryName: "Fryer Sides" },
    hot_wings: { categoryId: "fryer_mains", categoryName: "Fryer Mains" },
    fried_calamari: { categoryId: "fryer_mains", categoryName: "Fryer Mains" },
    margherita_flat: { categoryId: "oven_flatbreads", categoryName: "Deck Oven Flatbreads" },
    caesar_bowl: { categoryId: "cold_salads", categoryName: "Salads & Bowls" },
    harvest_grain: { categoryId: "cold_salads", categoryName: "Salads & Bowls" },
    burrata_plate: { categoryId: "cold_raw_plates", categoryName: "Crudo & Cold Plates" },
    tuna_crudo: { categoryId: "cold_raw_plates", categoryName: "Crudo & Cold Plates" }
  };
  var EXTRA_LONGTAIL_ITEMS = [
    // --- Grill: Burgers & Melts (3 extra) ---
    { id: "bacon_cheeseburger", name: "Smoked Bacon Burger", categoryId: "grill_burgers", categoryName: "Burgers & Melts", station: "grill", popularityWeight: 6.5, trueMeanMin: 7.9, trueCv: 0.19, nominalRecipeMin: 7.3 },
    { id: "lamb_kofta_wrap", name: "Charred Lamb Wrap", categoryId: "grill_burgers", categoryName: "Burgers & Melts", station: "grill", popularityWeight: 2.4, trueMeanMin: 8.6, trueCv: 0.2, nominalRecipeMin: 9.4 },
    { id: "wagyu_sliders", name: "Wagyu Mini Sliders", categoryId: "grill_burgers", categoryName: "Burgers & Melts", station: "grill", popularityWeight: 1.1, trueMeanMin: 7.5, trueCv: 0.2, nominalRecipeMin: 8.4 },
    // --- Grill: Steaks & Chops (6 extra — slow, mostly mid/long tail) ---
    { id: "hangar_steak", name: "Chimichurri Hangar Steak", categoryId: "grill_steaks", categoryName: "Steaks & Chops", station: "grill", popularityWeight: 4, trueMeanMin: 11.4, trueCv: 0.21, nominalRecipeMin: 10.4 },
    { id: "ny_strip", name: "Peppercorn NY Strip", categoryId: "grill_steaks", categoryName: "Steaks & Chops", station: "grill", popularityWeight: 2.2, trueMeanMin: 12.9, trueCv: 0.22, nominalRecipeMin: 11.8 },
    { id: "berkshire_chop", name: "Grilled Berkshire Pork Chop", categoryId: "grill_steaks", categoryName: "Steaks & Chops", station: "grill", popularityWeight: 1.4, trueMeanMin: 11.8, trueCv: 0.21, nominalRecipeMin: 12.9 },
    { id: "lamb_lollipops", name: "Herb Rack of Lamb Chops", categoryId: "grill_steaks", categoryName: "Steaks & Chops", station: "grill", popularityWeight: 0.85, trueMeanMin: 12.2, trueCv: 0.22, nominalRecipeMin: 11 },
    { id: "skirt_fajitas", name: "Sizzling Skirt Steak Skillet", categoryId: "grill_steaks", categoryName: "Steaks & Chops", station: "grill", popularityWeight: 0.65, trueMeanMin: 10.6, trueCv: 0.2, nominalRecipeMin: 11.7 },
    { id: "tomahawk_special", name: "Dry-Aged Bone-In Ribeye", categoryId: "grill_steaks", categoryName: "Steaks & Chops", station: "grill", popularityWeight: 0.35, trueMeanMin: 14.2, trueCv: 0.23, nominalRecipeMin: 12.8 },
    // --- Grill: Grilled Seafood & Skewers (5 extra) ---
    { id: "grilled_branzino", name: "Whole Herb Branzino", categoryId: "grill_seafood", categoryName: "Grilled Seafood", station: "grill", popularityWeight: 2.6, trueMeanMin: 11.2, trueCv: 0.21, nominalRecipeMin: 10.3 },
    { id: "garlic_shrimp_skewers", name: "Lemon Garlic Shrimp Skewers", categoryId: "grill_seafood", categoryName: "Grilled Seafood", station: "grill", popularityWeight: 2.1, trueMeanMin: 8.9, trueCv: 0.19, nominalRecipeMin: 9.7 },
    { id: "miso_black_cod", name: "Caramelized Miso Black Cod", categoryId: "grill_seafood", categoryName: "Grilled Seafood", station: "grill", popularityWeight: 0.9, trueMeanMin: 11.5, trueCv: 0.21, nominalRecipeMin: 10.5 },
    { id: "charred_octopus", name: "Wood-Charred Octopus", categoryId: "grill_seafood", categoryName: "Grilled Seafood", station: "grill", popularityWeight: 0.55, trueMeanMin: 10.4, trueCv: 0.22, nominalRecipeMin: 11.4 },
    { id: "seared_scallops", name: "Brown-Butter Sea Scallops", categoryId: "grill_seafood", categoryName: "Grilled Seafood", station: "grill", popularityWeight: 0.45, trueMeanMin: 9.6, trueCv: 0.2, nominalRecipeMin: 10.6 },
    // --- Fryer: Sides (5 extra) ---
    { id: "sweet_potato_fries", name: "Maple Sweet Potato Fries", categoryId: "fryer_sides", categoryName: "Fryer Sides", station: "fryer", popularityWeight: 7.2, trueMeanMin: 4.8, trueCv: 0.17, nominalRecipeMin: 5.3 },
    { id: "onion_rings", name: "Beer-Battered Onion Rings", categoryId: "fryer_sides", categoryName: "Fryer Sides", station: "fryer", popularityWeight: 4.2, trueMeanMin: 5.1, trueCv: 0.17, nominalRecipeMin: 4.6 },
    { id: "crispy_brussels", name: "Flash-Fried Brussels Sprouts", categoryId: "fryer_sides", categoryName: "Fryer Sides", station: "fryer", popularityWeight: 3.1, trueMeanMin: 5.6, trueCv: 0.18, nominalRecipeMin: 6.2 },
    { id: "blistered_shishito", name: "Yuzu Salt Shishito Peppers", categoryId: "fryer_sides", categoryName: "Fryer Sides", station: "fryer", popularityWeight: 1.3, trueMeanMin: 4.3, trueCv: 0.18, nominalRecipeMin: 4.9 },
    { id: "saffron_arancini", name: "Saffron Fontina Arancini", categoryId: "fryer_sides", categoryName: "Fryer Sides", station: "fryer", popularityWeight: 0.7, trueMeanMin: 6.2, trueCv: 0.19, nominalRecipeMin: 5.6 },
    // --- Fryer: Mains (4 extra) ---
    { id: "buttermilk_tenders", name: "Buttermilk Chicken Tenders", categoryId: "fryer_mains", categoryName: "Fryer Mains", station: "fryer", popularityWeight: 6, trueMeanMin: 7.4, trueCv: 0.18, nominalRecipeMin: 6.8 },
    { id: "fish_and_chips", name: "Crisp Cod Fish & Chips", categoryId: "fryer_mains", categoryName: "Fryer Mains", station: "fryer", popularityWeight: 3.4, trueMeanMin: 8.8, trueCv: 0.19, nominalRecipeMin: 9.6 },
    { id: "nashville_hot", name: "Nashville Hot Chicken Plate", categoryId: "fryer_mains", categoryName: "Fryer Mains", station: "fryer", popularityWeight: 1.5, trueMeanMin: 9.1, trueCv: 0.19, nominalRecipeMin: 8.2 },
    { id: "soft_shell_crab", name: "Crispy Soft-Shell Crab", categoryId: "fryer_mains", categoryName: "Fryer Mains", station: "fryer", popularityWeight: 0.5, trueMeanMin: 7.8, trueCv: 0.21, nominalRecipeMin: 8.6 },
    // --- Deck Oven: Flatbreads & Bakes (6 extra) ---
    { id: "pepperoni_flat", name: "Hot Honey Pepperoni Pie", categoryId: "oven_flatbreads", categoryName: "Deck Oven Flatbreads", station: "fryer", popularityWeight: 6.8, trueMeanMin: 8.3, trueCv: 0.19, nominalRecipeMin: 7.6 },
    { id: "truffle_shroom_flat", name: "Wild Mushroom Truffle Pie", categoryId: "oven_flatbreads", categoryName: "Deck Oven Flatbreads", station: "fryer", popularityWeight: 3.6, trueMeanMin: 8.5, trueCv: 0.19, nominalRecipeMin: 9.3 },
    { id: "vodka_rigatoni_bake", name: "Baked Spicy Vodka Rigatoni", categoryId: "oven_flatbreads", categoryName: "Deck Oven Flatbreads", station: "fryer", popularityWeight: 2.3, trueMeanMin: 9.4, trueCv: 0.2, nominalRecipeMin: 8.6 },
    { id: "smoked_mac_bake", name: "Cast-Iron Smoked Gouda Mac", categoryId: "oven_flatbreads", categoryName: "Deck Oven Flatbreads", station: "fryer", popularityWeight: 1.6, trueMeanMin: 9, trueCv: 0.19, nominalRecipeMin: 9.8 },
    { id: "fig_prosciutto_flat", name: "Black Fig & Prosciutto Pie", categoryId: "oven_flatbreads", categoryName: "Deck Oven Flatbreads", station: "fryer", popularityWeight: 0.8, trueMeanMin: 8.1, trueCv: 0.19, nominalRecipeMin: 8.8 },
    { id: "duck_confit_flat", name: "Duck Confit & Gruyere Pie", categoryId: "oven_flatbreads", categoryName: "Deck Oven Flatbreads", station: "fryer", popularityWeight: 0.4, trueMeanMin: 9.8, trueCv: 0.21, nominalRecipeMin: 8.9 },
    // --- Cold: Salads & Bowls (4 extra) ---
    { id: "med_cobb", name: "Mediterranean Chopped Salad", categoryId: "cold_salads", categoryName: "Salads & Bowls", station: "cold", popularityWeight: 4.5, trueMeanMin: 4.2, trueCv: 0.2, nominalRecipeMin: 4.7 },
    { id: "spicy_tuna_poke", name: "Sesame Ahi Poke Bowl", categoryId: "cold_salads", categoryName: "Salads & Bowls", station: "cold", popularityWeight: 2.8, trueMeanMin: 5.1, trueCv: 0.21, nominalRecipeMin: 4.6 },
    { id: "kale_citrus_bowl", name: "Tuscan Kale & Pistachio", categoryId: "cold_salads", categoryName: "Salads & Bowls", station: "cold", popularityWeight: 1.5, trueMeanMin: 3.9, trueCv: 0.19, nominalRecipeMin: 4.4 },
    { id: "thai_crunch_bowl", name: "Thai Peanut Crunch Bowl", categoryId: "cold_salads", categoryName: "Salads & Bowls", station: "cold", popularityWeight: 0.75, trueMeanMin: 4.6, trueCv: 0.2, nominalRecipeMin: 5.1 },
    // --- Cold: Crudo & Cold Plates (3 extra) ---
    { id: "whipped_ricotta", name: "Whipped Ricotta & Sourdough", categoryId: "cold_raw_plates", categoryName: "Crudo & Cold Plates", station: "cold", popularityWeight: 2.4, trueMeanMin: 3.8, trueCv: 0.18, nominalRecipeMin: 4.3 },
    { id: "beef_tartare", name: "Hand-Cut Beef Tartare", categoryId: "cold_raw_plates", categoryName: "Crudo & Cold Plates", station: "cold", popularityWeight: 0.85, trueMeanMin: 5.8, trueCv: 0.22, nominalRecipeMin: 5.2 },
    { id: "peach_carpaccio", name: "Heirloom Peach Carpaccio", categoryId: "cold_raw_plates", categoryName: "Crudo & Cold Plates", station: "cold", popularityWeight: 0.45, trueMeanMin: 4.7, trueCv: 0.2, nominalRecipeMin: 5.2 },
    // --- Cold: Quick Grab-and-Go Desserts & Craft Drinks (4 extra — ultra-fast cold expo) ---
    { id: "basque_cheesecake", name: "Burnt Basque Cheesecake", categoryId: "cold_desserts", categoryName: "Desserts & Drinks", station: "cold", popularityWeight: 3.2, trueMeanMin: 2.1, trueCv: 0.17, nominalRecipeMin: 2.5 },
    { id: "house_tiramisu", name: "Espresso Mascarpone Tiramisu", categoryId: "cold_desserts", categoryName: "Desserts & Drinks", station: "cold", popularityWeight: 2.1, trueMeanMin: 2, trueCv: 0.17, nominalRecipeMin: 2.4 },
    { id: "yuzu_lemonade", name: "Sparkling Yuzu Lemonade", categoryId: "cold_desserts", categoryName: "Desserts & Drinks", station: "cold", popularityWeight: 3.8, trueMeanMin: 1.6, trueCv: 0.16, nominalRecipeMin: 2 },
    { id: "matcha_panna_cotta", name: "Matcha White-Choc Panna Cotta", categoryId: "cold_desserts", categoryName: "Desserts & Drinks", station: "cold", popularityWeight: 0.55, trueMeanMin: 2.3, trueCv: 0.18, nominalRecipeMin: 2.7 }
  ];
  var LONGTAIL_54_GROUND_TRUTH = [
    ...MENU_GROUND_TRUTH.map((item) => {
      const remap = CORE_SUBCATEGORY_REMAP[item.id];
      return remap ? { ...item, ...remap } : item;
    }),
    ...EXTRA_LONGTAIL_ITEMS
  ];
  function stripGroundTruth(items) {
    return items.map(({ id, name, categoryId, categoryName, station, popularityWeight }) => ({
      id,
      name,
      categoryId,
      categoryName,
      station,
      popularityWeight
    }));
  }
  var MENU_STATIC = stripGroundTruth(MENU_GROUND_TRUTH);
  var LONGTAIL_54_STATIC = stripGroundTruth(LONGTAIL_54_GROUND_TRUTH);
  var MODIFIERS_STATIC = MODIFIERS_GROUND_TRUTH.map(
    ({ id, name, appliesToStations, frequency }) => ({
      id,
      name,
      appliesToStations,
      frequency
    })
  );
  var CATALOG_COMPACT_14 = {
    id: "compact_14",
    label: "Core Menu (14 SKUs)",
    groundTruth: MENU_GROUND_TRUTH,
    staticItems: MENU_STATIC,
    gtMap: new Map(MENU_GROUND_TRUTH.map((m) => [m.id, m])),
    staticMap: new Map(MENU_STATIC.map((m) => [m.id, m]))
  };
  var CATALOG_LONGTAIL_54 = {
    id: "longtail_54",
    label: "Long-Tail POS (54 SKUs)",
    groundTruth: LONGTAIL_54_GROUND_TRUTH,
    staticItems: LONGTAIL_54_STATIC,
    gtMap: new Map(LONGTAIL_54_GROUND_TRUTH.map((m) => [m.id, m])),
    staticMap: new Map(LONGTAIL_54_STATIC.map((m) => [m.id, m]))
  };
  function getMenuCatalog(profile = "compact_14", messyPosCategories = false) {
    const base = profile === "longtail_54" ? CATALOG_LONGTAIL_54 : CATALOG_COMPACT_14;
    if (!messyPosCategories) return base;
    return profile === "longtail_54" ? CATALOG_LONGTAIL_54_MESSY : CATALOG_COMPACT_14_MESSY;
  }
  var DINER_POS_CATEGORY_BY_ITEM = {
    // Shareables & Starters (huge 3.6m - 10.4m cook-time spread!)
    hot_wings: { categoryId: "pos_shareables", categoryName: "Shareables & Starters" },
    crispy_cauli: { categoryId: "pos_shareables", categoryName: "Shareables & Starters" },
    fried_calamari: { categoryId: "pos_shareables", categoryName: "Shareables & Starters" },
    burrata_plate: { categoryId: "pos_shareables", categoryName: "Shareables & Starters" },
    tuna_crudo: { categoryId: "pos_shareables", categoryName: "Shareables & Starters" },
    charred_octopus: { categoryId: "pos_shareables", categoryName: "Shareables & Starters" },
    seared_scallops: { categoryId: "pos_shareables", categoryName: "Shareables & Starters" },
    saffron_arancini: { categoryId: "pos_shareables", categoryName: "Shareables & Starters" },
    blistered_shishito: { categoryId: "pos_shareables", categoryName: "Shareables & Starters" },
    whipped_ricotta: { categoryId: "pos_shareables", categoryName: "Shareables & Starters" },
    beef_tartare: { categoryId: "pos_shareables", categoryName: "Shareables & Starters" },
    peach_carpaccio: { categoryId: "pos_shareables", categoryName: "Shareables & Starters" },
    wagyu_sliders: { categoryId: "pos_shareables", categoryName: "Shareables & Starters" },
    lamb_lollipops: { categoryId: "pos_shareables", categoryName: "Shareables & Starters" },
    soft_shell_crab: { categoryId: "pos_shareables", categoryName: "Shareables & Starters" },
    // Sides, Salads & Greens (mixes 3.6m salads with 6m fryer sides and 9m cast-iron mac!)
    truffle_fries: { categoryId: "pos_sides_greens", categoryName: "Sides & Greens" },
    caesar_bowl: { categoryId: "pos_sides_greens", categoryName: "Sides & Greens" },
    harvest_grain: { categoryId: "pos_sides_greens", categoryName: "Sides & Greens" },
    sweet_potato_fries: { categoryId: "pos_sides_greens", categoryName: "Sides & Greens" },
    onion_rings: { categoryId: "pos_sides_greens", categoryName: "Sides & Greens" },
    crispy_brussels: { categoryId: "pos_sides_greens", categoryName: "Sides & Greens" },
    med_cobb: { categoryId: "pos_sides_greens", categoryName: "Sides & Greens" },
    kale_citrus_bowl: { categoryId: "pos_sides_greens", categoryName: "Sides & Greens" },
    thai_crunch_bowl: { categoryId: "pos_sides_greens", categoryName: "Sides & Greens" },
    smoked_mac_bake: { categoryId: "pos_sides_greens", categoryName: "Sides & Greens" },
    // Sweets & Drinks (plus a couple of light cold bowls misfiled under "Light Fare & Sweets")
    basque_cheesecake: { categoryId: "pos_sweets_light", categoryName: "Light Fare & Sweets" },
    house_tiramisu: { categoryId: "pos_sweets_light", categoryName: "Light Fare & Sweets" },
    yuzu_lemonade: { categoryId: "pos_sweets_light", categoryName: "Light Fare & Sweets" },
    matcha_panna_cotta: { categoryId: "pos_sweets_light", categoryName: "Light Fare & Sweets" },
    spicy_tuna_poke: { categoryId: "pos_sweets_light", categoryName: "Light Fare & Sweets" }
  };
  var MISROUTED_POS_STATION = {
    vodka_rigatoni_bake: "grill",
    smoked_mac_bake: "grill",
    margherita_flat: "grill",
    charred_octopus: "fryer",
    lamb_kofta_wrap: "fryer",
    crispy_brussels: "cold",
    harvest_grain: "fryer",
    soft_shell_crab: "grill"
  };
  function buildMessyCatalog(base) {
    const staticItems = base.staticItems.map((item) => {
      const dinerCat = DINER_POS_CATEGORY_BY_ITEM[item.id] ?? {
        categoryId: "pos_mains",
        categoryName: "House Mains & Pies"
      };
      const obsStation = MISROUTED_POS_STATION[item.id] ?? item.station;
      return {
        ...item,
        categoryId: dinerCat.categoryId,
        categoryName: dinerCat.categoryName,
        station: obsStation
      };
    });
    return {
      id: base.id,
      label: `${base.label} (Messy POS)`,
      groundTruth: base.groundTruth,
      staticItems,
      gtMap: base.gtMap,
      staticMap: new Map(staticItems.map((m) => [m.id, m]))
    };
  }
  var CATALOG_COMPACT_14_MESSY = buildMessyCatalog(CATALOG_COMPACT_14);
  var CATALOG_LONGTAIL_54_MESSY = buildMessyCatalog(CATALOG_LONGTAIL_54);
  function getPhysicalStationServers(adversarialRealism, dayVariationIndex) {
    if (!adversarialRealism) {
      return {
        grill: STATIONS.grill.nominalServers,
        fryer: STATIONS.fryer.nominalServers,
        cold: STATIONS.cold.nominalServers
      };
    }
    if (dayVariationIndex !== void 0) {
      const patterns = [
        { grill: 4, fryer: 4, cold: 2 },
        { grill: 4, fryer: 5, cold: 3 },
        { grill: 5, fryer: 4, cold: 2 },
        { grill: 6, fryer: 5, cold: 3 },
        { grill: 4, fryer: 4, cold: 3 }
      ];
      return patterns[Math.abs(dayVariationIndex) % patterns.length];
    }
    return { grill: 4, fryer: 4, cold: 3 };
  }
  var MENU_GT_MAP = CATALOG_LONGTAIL_54.gtMap;
  var MENU_STATIC_MAP = CATALOG_LONGTAIL_54.staticMap;
  var MOD_GT_MAP = new Map(MODIFIERS_GROUND_TRUTH.map((m) => [m.id, m]));
  var MOD_STATIC_MAP = new Map(MODIFIERS_STATIC.map((m) => [m.id, m]));
  var MODEL_METADATA = {
    static: {
      id: "static",
      name: "Static Fixed Quote (16m)",
      shortName: "Static 16m",
      tier: "naive",
      tierLabel: "Naive POS Rule",
      color: "#64748B",
      strokeDash: "3 4",
      description: "Constant default 3P prep time quote blind to menu mix, queues, and staffing.",
      inputsSummary: "None (fixed constant)"
    },
    rolling_mean: {
      id: "rolling_mean",
      name: "Global Rolling Mean",
      shortName: "Rolling Mean",
      tier: "naive",
      tierLabel: "Naive POS Rule",
      color: "#94A3B8",
      strokeDash: "6 4",
      description: "Trailing 20-order moving average of recent bump times; reacts late to rush bursts.",
      inputsSummary: "Completed bump timestamps only"
    },
    item_sum: {
      id: "item_sum",
      name: "Additive Item-Sum (No Queue)",
      shortName: "Item Sum",
      tier: "naive",
      tierLabel: "Naive POS Rule",
      color: "#CBD5E1",
      strokeDash: "2 3",
      description: "Sums per-item historical averages linearly, ignoring station max() parallelism and queue backlog.",
      inputsSummary: "POS items + bump times (no queue)"
    },
    bayesian_queue: {
      id: "bayesian_queue",
      name: "ReadyWindow Bayesian + Queue",
      shortName: "ReadyWindow",
      tier: "zero_config",
      tierLabel: "Zero-Config POS Inference",
      color: "#F59E0B",
      description: "Hierarchical item/modifier posteriors + virtual station queue max() + latent throughput s_t Kalman filter.",
      inputsSummary: "POS arrival/bump timestamps + static categories"
    },
    full_info_staffing: {
      id: "full_info_staffing",
      name: "Full-Info Staffing + Station Queue",
      shortName: "Full-Info Staff+Q",
      tier: "full_info",
      tierLabel: "Full-Information Telemetry",
      color: "#06B6D4",
      description: "Privileged live cook headcount (s_t) + real-time physical per-station queue sensors + nominal KDS recipe times.",
      inputsSummary: "Live shift roster + station KDS queues + recipe table"
    },
    oracle: {
      id: "oracle",
      name: "Theoretical Oracle (Aleatoric Floor)",
      shortName: "Oracle Floor",
      tier: "full_info",
      tierLabel: "Full-Information Telemetry",
      color: "#A78BFA",
      strokeDash: "8 3",
      description: "Exact ground-truth item/modifier distributions + physical station queues + live s_t; irreducible variance floor.",
      inputsSummary: "Exact hidden physics + live queues + live s_t"
    }
  };
  var MODEL_ORDER = [
    "static",
    "rolling_mean",
    "item_sum",
    "bayesian_queue",
    "full_info_staffing",
    "oracle"
  ];

  // src/engine/scenarios.ts
  var SCENARIO_PRESETS = {
    friday_3p_rush: {
      id: "friday_3p_rush",
      name: "Friday 3P Delivery Rush",
      shortName: "Friday 3P Rush",
      tagline: "Heavy DoorDash/UberEats dinner wave (2.5\xD7 burst) with realistic refires, late bumps, and occasional premature KDS gaming.",
      config: {
        presetId: "friday_3p_rush",
        seed: 4219,
        totalProspectiveOrders: 210,
        baseArrivalRatePerHr: 32,
        onlineShare: 0.64,
        burstIntensity: 2.5,
        burstStartFrac: 0.3,
        burstEndFrac: 0.6,
        shiftDropFactor: 0.85,
        shiftDropStartFrac: 0.36,
        shiftDropEndFrac: 0.68,
        modifierIntensity: 1.15,
        cookNoiseMultiplier: 1.25,
        refireRate: 0.04,
        kdsBumpNoiseRate: 0.1,
        prematureBumpRate: 0.04,
        adversarialRealism: false,
        throttleEnabled: true,
        pauseThresholdMin: 22,
        resumeRatio: 0.82,
        triggerModel: "bayesian_p80",
        quoteQuantile: "p80",
        menuProfile: "compact_14",
        useOfflinePriors: false,
        offlineHistoryDays: 14
      }
    },
    adversarial_pos: {
      id: "adversarial_pos",
      name: "Adversarial Real-World POS",
      shortName: "Adversarial POS",
      tagline: "Breaks all clean assumptions: 54-SKU messy diner categories, ~15% misrouted stations, unknown server counts (4/4/3 vs 5/5/3), station-specific bottlenecks, item\xD7mod interactions, free-text holds, cross-ticket batching, & two-sided KDS gaming.",
      config: {
        presetId: "adversarial_pos",
        seed: 6183,
        totalProspectiveOrders: 210,
        baseArrivalRatePerHr: 26,
        onlineShare: 0.62,
        burstIntensity: 1.95,
        burstStartFrac: 0.3,
        burstEndFrac: 0.62,
        shiftDropFactor: 0.76,
        shiftDropStartFrac: 0.35,
        shiftDropEndFrac: 0.68,
        modifierIntensity: 1.35,
        cookNoiseMultiplier: 1.45,
        refireRate: 0.06,
        kdsBumpNoiseRate: 0.14,
        prematureBumpRate: 0.09,
        adversarialRealism: true,
        throttleEnabled: true,
        pauseThresholdMin: 26,
        resumeRatio: 0.82,
        triggerModel: "bayesian_p80",
        quoteQuantile: "p80",
        menuProfile: "longtail_54",
        useOfflinePriors: true,
        offlineHistoryDays: 14
      }
    },
    cook_walkout: {
      id: "cook_walkout",
      name: "Unobserved Cook Walkout",
      shortName: "Cook Walkout",
      tagline: "Mid-shift throughput abruptly drops to 52% without anyone updating the POS or 3P tablets.",
      config: {
        presetId: "cook_walkout",
        seed: 7741,
        totalProspectiveOrders: 200,
        baseArrivalRatePerHr: 34,
        onlineShare: 0.6,
        burstIntensity: 1.4,
        burstStartFrac: 0.25,
        burstEndFrac: 0.65,
        shiftDropFactor: 0.52,
        shiftDropStartFrac: 0.34,
        shiftDropEndFrac: 0.72,
        modifierIntensity: 1,
        cookNoiseMultiplier: 1.2,
        refireRate: 0.03,
        kdsBumpNoiseRate: 0.09,
        prematureBumpRate: 0.04,
        adversarialRealism: false,
        throttleEnabled: true,
        pauseThresholdMin: 23,
        resumeRatio: 0.82,
        triggerModel: "bayesian_p80",
        quoteQuantile: "p80",
        menuProfile: "compact_14",
        useOfflinePriors: false,
        offlineHistoryDays: 14
      }
    },
    messy_kds_night: {
      id: "messy_kds_night",
      name: "Messy Scratch Kitchen & KDS",
      shortName: "Messy KDS Night",
      tagline: "High scratch-cook variance (1.6\xD7), 7% refires, 16% forgotten/batch bumps, and 10% premature screen gaming.",
      config: {
        presetId: "messy_kds_night",
        seed: 9317,
        totalProspectiveOrders: 230,
        baseArrivalRatePerHr: 31,
        onlineShare: 0.62,
        burstIntensity: 2,
        burstStartFrac: 0.32,
        burstEndFrac: 0.6,
        shiftDropFactor: 0.85,
        shiftDropStartFrac: 0.38,
        shiftDropEndFrac: 0.66,
        modifierIntensity: 1.25,
        cookNoiseMultiplier: 1.6,
        refireRate: 0.07,
        kdsBumpNoiseRate: 0.16,
        prematureBumpRate: 0.1,
        adversarialRealism: false,
        throttleEnabled: true,
        pauseThresholdMin: 26,
        resumeRatio: 0.82,
        triggerModel: "bayesian_p80",
        quoteQuantile: "p80",
        menuProfile: "compact_14",
        useOfflinePriors: false,
        offlineHistoryDays: 14
      }
    },
    cold_start: {
      id: "cold_start",
      name: "Cold-Start Day 1 Launch",
      shortName: "Cold Start",
      tagline: "Zero historical ticket data across 260 orders; tests hierarchical pooling & per-station batching \u03B2_s discovery.",
      config: {
        presetId: "cold_start",
        seed: 1031,
        totalProspectiveOrders: 260,
        baseArrivalRatePerHr: 32,
        onlineShare: 0.55,
        burstIntensity: 1.9,
        burstStartFrac: 0.44,
        burstEndFrac: 0.68,
        shiftDropFactor: 0.9,
        shiftDropStartFrac: 0.46,
        shiftDropEndFrac: 0.72,
        modifierIntensity: 1.1,
        cookNoiseMultiplier: 1.2,
        refireRate: 0.03,
        kdsBumpNoiseRate: 0.07,
        prematureBumpRate: 0.03,
        adversarialRealism: false,
        throttleEnabled: false,
        pauseThresholdMin: 24,
        resumeRatio: 0.82,
        triggerModel: "bayesian_p80",
        quoteQuantile: "p80",
        menuProfile: "compact_14",
        useOfflinePriors: false,
        offlineHistoryDays: 14
      }
    },
    modifier_heavy: {
      id: "modifier_heavy",
      name: "Heavy Modifier & Family Bags",
      shortName: "Modifier Mix",
      tagline: "High Well-Done / Gluten-Free / Extra-Crispy customization load and multi-item station batching.",
      config: {
        presetId: "modifier_heavy",
        seed: 8825,
        totalProspectiveOrders: 195,
        baseArrivalRatePerHr: 30,
        onlineShare: 0.68,
        burstIntensity: 2.1,
        burstStartFrac: 0.3,
        burstEndFrac: 0.58,
        shiftDropFactor: 0.88,
        shiftDropStartFrac: 0.36,
        shiftDropEndFrac: 0.64,
        modifierIntensity: 2.1,
        cookNoiseMultiplier: 1.25,
        refireRate: 0.03,
        kdsBumpNoiseRate: 0.08,
        prematureBumpRate: 0.03,
        adversarialRealism: false,
        throttleEnabled: true,
        pauseThresholdMin: 24,
        resumeRatio: 0.82,
        triggerModel: "bayesian_p80",
        quoteQuantile: "p80",
        menuProfile: "compact_14",
        useOfflinePriors: false,
        offlineHistoryDays: 14
      }
    },
    normal_service: {
      id: "normal_service",
      name: "Balanced Dinner Service",
      shortName: "Normal Service",
      tagline: "Steady staffing (1.0\xD7), low noise, and gentle evening rise; clean calibration baseline.",
      config: {
        presetId: "normal_service",
        seed: 2048,
        totalProspectiveOrders: 180,
        baseArrivalRatePerHr: 30,
        onlineShare: 0.52,
        burstIntensity: 1.35,
        burstStartFrac: 0.35,
        burstEndFrac: 0.62,
        shiftDropFactor: 1,
        shiftDropStartFrac: 0.4,
        shiftDropEndFrac: 0.6,
        modifierIntensity: 1,
        cookNoiseMultiplier: 1,
        refireRate: 0.01,
        kdsBumpNoiseRate: 0.03,
        prematureBumpRate: 0.01,
        adversarialRealism: false,
        throttleEnabled: false,
        pauseThresholdMin: 22,
        resumeRatio: 0.82,
        triggerModel: "bayesian_p80",
        quoteQuantile: "p80",
        menuProfile: "compact_14",
        useOfflinePriors: false,
        offlineHistoryDays: 14
      }
    }
  };
  var SCENARIO_LIST = [
    SCENARIO_PRESETS.friday_3p_rush,
    SCENARIO_PRESETS.adversarial_pos,
    SCENARIO_PRESETS.cook_walkout,
    SCENARIO_PRESETS.messy_kds_night,
    SCENARIO_PRESETS.cold_start,
    SCENARIO_PRESETS.modifier_heavy,
    SCENARIO_PRESETS.normal_service
  ];

  // src/engine/rng.ts
  var SeededRng = class _SeededRng {
    constructor(seed) {
      this.state = seed >>> 0 || 1;
    }
    /** Uniform [0, 1) */
    next() {
      let t = this.state += 1831565813;
      t = Math.imul(t ^ t >>> 15, t | 1);
      t ^= t + Math.imul(t ^ t >>> 7, t | 61);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    }
    /** Standard normal N(0, 1) via Box-Muller */
    normal() {
      const u1 = Math.max(1e-12, this.next());
      const u2 = this.next();
      return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    }
    /** Positive right-skewed LogNormal with exact target mean and coefficient of variation */
    logNormal(mean, cv) {
      const safeMean = Math.max(0.1, mean);
      const safeCv = Math.max(0.02, cv);
      const sigma2 = Math.log(1 + safeCv * safeCv);
      const sigma = Math.sqrt(sigma2);
      const mu = Math.log(safeMean) - 0.5 * sigma2;
      return Math.exp(mu + sigma * this.normal());
    }
    /** Exponential inter-arrival draw with rate lambda (events per minute) */
    exponential(ratePerMin) {
      const u = Math.max(1e-12, 1 - this.next());
      return -Math.log(u) / Math.max(1e-6, ratePerMin);
    }
    /** Weighted categorical pick */
    weightedPick(items, weights) {
      let total = 0;
      for (let i = 0; i < weights.length; i++) total += weights[i];
      let r = this.next() * total;
      for (let i = 0; i < items.length; i++) {
        r -= weights[i];
        if (r <= 0) return items[i];
      }
      return items[items.length - 1];
    }
    /** Integer in [min, max] inclusive */
    intRange(min, max) {
      return min + Math.floor(this.next() * (max - min + 1));
    }
    /** Deterministic hash derivation for independent sub-streams */
    fork(salt) {
      const mixed = Math.imul(this.state ^ salt, 2654435761) >>> 0;
      return new _SeededRng(mixed || 17);
    }
  };
  function quantileSorted(sorted, q) {
    if (sorted.length === 0) return 0;
    if (sorted.length === 1) return sorted[0];
    const idx = Math.max(0, Math.min(sorted.length - 1, q * (sorted.length - 1)));
    const lo = Math.floor(idx);
    const hi = Math.ceil(idx);
    if (lo === hi) return sorted[lo];
    const frac = idx - lo;
    return sorted[lo] * (1 - frac) + sorted[hi] * frac;
  }

  // src/engine/offlineBayesian.ts
  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }
  function invertMatrix(A) {
    const n = A.length;
    const M = Array.from({ length: n }, (_, i) => [
      ...A[i],
      ...Array.from({ length: n }, (_2, j) => i === j ? 1 : 0)
    ]);
    for (let col = 0; col < n; col++) {
      let pivotRow = col;
      let maxAbs = Math.abs(M[col][col]);
      for (let r = col + 1; r < n; r++) {
        const v = Math.abs(M[r][col]);
        if (v > maxAbs) {
          maxAbs = v;
          pivotRow = r;
        }
      }
      if (pivotRow !== col) {
        const tmp = M[col];
        M[col] = M[pivotRow];
        M[pivotRow] = tmp;
      }
      const pivot = Math.abs(M[col][col]) < 1e-10 ? 1e-10 : M[col][col];
      for (let j = col; j < 2 * n; j++) {
        M[col][j] /= pivot;
      }
      for (let r = 0; r < n; r++) {
        if (r === col) continue;
        const factor = M[r][col];
        if (Math.abs(factor) < 1e-14) continue;
        for (let j = col; j < 2 * n; j++) {
          M[r][j] -= factor * M[col][j];
        }
      }
    }
    return M.map((row) => row.slice(n));
  }
  function computePhysicalModifierAdd(modId, itemTrueMeanMin, adversarialRealism) {
    const base = MOD_GT_MAP.get(modId)?.trueAddMin ?? 0;
    if (!adversarialRealism || base <= 0.2) return base;
    if (modId === "well_done") {
      return base * clamp(0.42 + 0.088 * itemTrueMeanMin, 0.55, 1.85);
    }
    if (modId === "gf_crust" || modId === "extra_crispy") {
      return base * clamp(0.72 + 0.038 * itemTrueMeanMin, 0.78, 1.42);
    }
    return base;
  }
  function generateHistoricalPosCorpus(seed, catalog, historyDays, cookNoiseMultiplier, refireRate, kdsBumpNoiseRate, prematureBumpRate, adversarialRealism) {
    const rng = new SeededRng(
      seed * 2654435761 ^ historyDays * 97531 ^ (catalog.id === "longtail_54" ? 21673 : 5289) ^ (adversarialRealism ? 44497 : 0)
    );
    const ticketsPerDay = historyDays === 3 ? 115 : historyDays === 7 ? 115 : historyDays === 14 ? 112 : 106;
    const itemWeights = catalog.groundTruth.map((m) => m.popularityWeight);
    const obs = [];
    const holdoutDays = Math.max(1, Math.round(historyDays * 0.2));
    const holdoutStartDay = historyDays - holdoutDays;
    let globalIdx = 0;
    for (let day = 0; day < historyDays; day++) {
      const dayGlobalSpeed = clamp(
        1 + rng.normal() * (adversarialRealism ? 0.14 : 0.085),
        adversarialRealism ? 0.72 : 0.82,
        adversarialRealism ? 1.28 : 1.18
      );
      const dayStationSpeed = adversarialRealism ? {
        grill: clamp(dayGlobalSpeed * (1 + rng.normal() * 0.13), 0.62, 1.32),
        fryer: clamp(dayGlobalSpeed * (1 + rng.normal() * 0.13), 0.65, 1.32),
        cold: clamp(dayGlobalSpeed * (1 + rng.normal() * 0.11), 0.7, 1.32)
      } : { grill: dayGlobalSpeed, fryer: dayGlobalSpeed, cold: dayGlobalSpeed };
      const physServers = getPhysicalStationServers(adversarialRealism, day + seed);
      const serverFree = {
        grill: Array(physServers.grill).fill(0),
        fryer: Array(physServers.fryer).fill(0),
        cold: Array(physServers.cold).fill(0)
      };
      const lastSkuDropAt = {};
      let t = 1;
      let lastPosBumpMin = -10;
      for (let k = 0; k < ticketsPerDay; k++) {
        globalIdx += 1;
        const frac = k / ticketsPerDay;
        const wave = 0.78 + 0.88 * Math.sin(Math.PI * frac) ** 1.3;
        const ratePerMin = 29 / 60 * wave;
        t += rng.exponential(ratePerMin);
        const channel = rng.next() < 0.55 ? "delivery_3p" : rng.next() < 0.78 ? "pickup_online" : "dine_in";
        const uSize = rng.next();
        const numLines = uSize < 0.28 ? 1 : uSize < 0.68 ? 2 : uSize < 0.9 ? 3 : 4;
        const obsItems = [];
        const used = /* @__PURE__ */ new Set();
        const stationDraws = { grill: [], fryer: [], cold: [] };
        const stationSkuIds = { grill: [], fryer: [], cold: [] };
        for (let li = 0; li < numLines; li++) {
          let picked = rng.weightedPick(catalog.groundTruth, itemWeights);
          if (used.has(picked.id) && li < 3) {
            picked = rng.weightedPick(catalog.groundTruth, itemWeights);
          }
          used.add(picked.id);
          const qty = rng.next() < 0.18 ? 2 : 1;
          const modifiers = [];
          for (const mod of MODIFIERS_GROUND_TRUTH) {
            if (!mod.appliesToStations.includes(picked.station)) continue;
            if (rng.next() < mod.frequency * 1.05 && modifiers.length < 2) {
              modifiers.push(mod.id);
            }
          }
          const staticMeta = catalog.staticMap.get(picked.id);
          obsItems.push({
            itemId: picked.id,
            categoryId: staticMeta.categoryId,
            station: staticMeta.station,
            quantity: qty,
            modifiers
          });
          let modAdd = 0;
          for (const mId of modifiers) {
            modAdd += computePhysicalModifierAdd(mId, picked.trueMeanMin, adversarialRealism);
          }
          for (let q = 0; q < qty; q++) {
            let draw = rng.logNormal(picked.trueMeanMin + modAdd, picked.trueCv * cookNoiseMultiplier);
            if (adversarialRealism && picked.station !== "cold" && lastSkuDropAt[picked.id] !== void 0 && t - lastSkuDropAt[picked.id] <= 1.8) {
              draw *= 0.68;
            }
            stationDraws[picked.station].push(draw);
            stationSkuIds[picked.station].push(picked.id);
          }
          lastSkuDropAt[picked.id] = t;
        }
        const stationBaseWork = { grill: 0, fryer: 0, cold: 0 };
        for (const st of STATION_ORDER) {
          const arr = stationDraws[st];
          if (arr.length === 0) continue;
          arr.sort((a, b) => b - a);
          let work = arr[0];
          const beta = STATIONS[st].trueBatchBeta;
          for (let j = 1; j < arr.length; j++) work += beta * arr[j];
          stationBaseWork[st] = work;
        }
        let trueGoverningStation = "grill";
        let maxRelFinish = -1;
        let govPrep = 0;
        for (const st of STATION_ORDER) {
          const baseWork = stationBaseWork[st];
          if (baseWork <= 0) continue;
          const servers = serverFree[st];
          let minIdx = 0;
          for (let s = 1; s < servers.length; s++) {
            if (servers[s] < servers[minIdx]) minIdx = s;
          }
          const startAt = Math.max(t, servers[minIdx]);
          const prep = baseWork / dayStationSpeed[st];
          const finishAbs = startAt + prep;
          servers[minIdx] = finishAbs;
          if (finishAbs - t > maxRelFinish) {
            maxRelFinish = finishAbs - t;
            trueGoverningStation = st;
            govPrep = prep;
          }
        }
        const totalQty = obsItems.reduce((a, it) => a + it.quantity, 0);
        const passMean = (adversarialRealism ? 2.1 : 1.8) + 0.25 * totalQty + (channel === "delivery_3p" ? adversarialRealism ? 0.65 : 0.35 : 0);
        const passDur = rng.logNormal(passMean, adversarialRealism ? 0.35 : 0.24);
        let unobservedNoteHold = 0;
        if (adversarialRealism) {
          if (rng.next() < 0.085) {
            unobservedNoteHold += 2.5 + rng.next() * 4.5;
          }
          if (channel === "dine_in" && numLines >= 2 && rng.next() < 0.1) {
            unobservedNoteHold += 4 + rng.next() * 5;
          }
        }
        const refireAdded = refireRate > 0 && rng.next() < refireRate ? rng.logNormal(6.5, 0.34) : 0;
        const trueCompletedAt = t + maxRelFinish + refireAdded + unobservedNoteHold + passDur;
        const trueActiveMin = govPrep + refireAdded + unobservedNoteHold;
        let posBumpAt = trueCompletedAt;
        let anomalyKind = refireAdded > 0.5 ? "refire" : "clean";
        const uKds = rng.next();
        if (prematureBumpRate > 0 && uKds < prematureBumpRate) {
          const trueDur = trueCompletedAt - t;
          const earlyFactor = 0.36 + rng.next() * 0.28;
          posBumpAt = t + Math.max(2, trueDur * earlyFactor);
          anomalyKind = "kds_premature";
        } else if (kdsBumpNoiseRate > 0 && uKds < prematureBumpRate + kdsBumpNoiseRate) {
          let kdsDelay = 0;
          let isBatchBump = false;
          if (rng.next() < 0.62) {
            kdsDelay = 3.5 + rng.next() * 6.5;
          } else {
            isBatchBump = true;
            kdsDelay = 1.6 + rng.next() * 3.4;
          }
          posBumpAt = trueCompletedAt + kdsDelay;
          if (isBatchBump && lastPosBumpMin >= trueCompletedAt && lastPosBumpMin - trueCompletedAt <= 5.5) {
            posBumpAt = lastPosBumpMin + 0.08;
          }
          anomalyKind = "kds_late";
        }
        const isBatchBumpBurst = Math.abs(posBumpAt - lastPosBumpMin) < 0.25;
        lastPosBumpMin = posBumpAt;
        obs.push({
          orderId: `HIST-${String(globalIdx).padStart(4, "0")}`,
          dayIndex: day,
          isHoldout: day >= holdoutStartDay,
          // STRICT forward temporal holdout!
          arrivedAtMin: t,
          observedPosBumpAtMin: posBumpAt,
          observedPosTotalMin: Math.max(1.5, posBumpAt - t),
          channel,
          items: obsItems,
          isBatchBumpBurst,
          trueGoverningStation,
          trueActiveMin,
          anomalyKind
        });
      }
    }
    return { obs, holdoutDays };
  }
  function fitOfflineJointBayesianModel(params) {
    const tStart = typeof performance !== "undefined" ? performance.now() : Date.now();
    const {
      seed,
      menuProfile = "compact_14",
      historyDays,
      cookNoiseMultiplier,
      refireRate,
      kdsBumpNoiseRate,
      prematureBumpRate = 0.04,
      adversarialRealism = false
    } = params;
    const catalog = getMenuCatalog(menuProfile, adversarialRealism);
    const { obs: corpus, holdoutDays } = generateHistoricalPosCorpus(
      seed,
      catalog,
      historyDays,
      cookNoiseMultiplier,
      refireRate,
      kdsBumpNoiseRate,
      prematureBumpRate,
      adversarialRealism
    );
    const trainObs = corpus.filter((o) => !o.isHoldout);
    const holdoutObs = corpus.filter((o) => o.isHoldout);
    const nItems = catalog.staticItems.length;
    const nMods = MODIFIERS_STATIC.length;
    const nStations = STATION_ORDER.length;
    const P = nItems + nMods + nStations;
    const itemIdx = /* @__PURE__ */ new Map();
    catalog.staticItems.forEach((m, i) => itemIdx.set(m.id, i));
    const modIdx = /* @__PURE__ */ new Map();
    MODIFIERS_STATIC.forEach((m, i) => modIdx.set(m.id, nItems + i));
    const stIdx = /* @__PURE__ */ new Map();
    STATION_ORDER.forEach((st, i) => stIdx.set(st, nItems + nMods + i));
    const theta = new Array(P).fill(0);
    for (let i = 0; i < nItems; i++) theta[i] = 6.8;
    for (let m = 0; m < nMods; m++) theta[nItems + m] = 0;
    for (let s = 0; s < nStations; s++) theta[nItems + nMods + s] = 0.45;
    const uniqueCats = Array.from(new Set(catalog.staticItems.map((m) => m.categoryId)));
    const catMeans = {};
    const catVars = {};
    for (const c of uniqueCats) {
      catMeans[c] = 6.8;
      catVars[c] = 4.5;
    }
    const evalObs = (o, curTheta, curCv) => {
      let bestSt = "grill";
      let bestWork = -1;
      let secondWork = 0;
      const stUnits = { grill: [], fryer: [], cold: [] };
      const stationWork = { grill: 0, fryer: 0, cold: 0 };
      for (const line of o.items) {
        const iI = itemIdx.get(line.itemId);
        const mIndices = line.modifiers.map((mId) => modIdx.get(mId)).filter((x) => x !== void 0);
        let d = curTheta[iI];
        for (const mi of mIndices) d += curTheta[mi];
        d = Math.max(1.4, d);
        for (let q = 0; q < line.quantity; q++) {
          stUnits[line.station].push({ itemI: iI, modIndices: mIndices, dur: d });
        }
      }
      for (const st of STATION_ORDER) {
        const arr = stUnits[st];
        if (arr.length === 0) continue;
        arr.sort((a, b) => b.dur - a.dur);
        const beta2 = curTheta[stIdx.get(st)];
        let w = arr[0].dur;
        for (let j = 1; j < arr.length; j++) w += beta2 * arr[j].dur;
        stationWork[st] = w;
        if (w > bestWork) {
          secondWork = bestWork > 0 ? bestWork : secondWork;
          bestWork = w;
          bestSt = st;
        } else if (w > secondWork) {
          secondWork = w;
        }
      }
      const units = stUnits[bestSt];
      const bIdx = stIdx.get(bestSt);
      const beta = curTheta[bIdx];
      const grad = new Array(P).fill(0);
      if (units.length === 0) {
        return {
          pred: 6,
          govSt: bestSt,
          stationWork,
          grad,
          isMulti: false,
          dominantItemIndex: 0,
          singleStationClean: false
        };
      }
      const d1 = units[0].dur;
      const d2 = units.length > 1 ? units[1].dur : 0;
      const closeness = d2 / Math.max(1.5, d1);
      const orderStatShift = units.length > 1 && closeness > 0.5 ? 0.44 * curCv * (1 - beta) * d2 * Math.min(1, (closeness - 0.45) / 0.55) : 0;
      let extraSum = 0;
      grad[units[0].itemI] += 1;
      for (const mi of units[0].modIndices) grad[mi] += 1;
      for (let j = 1; j < units.length; j++) {
        extraSum += units[j].dur;
        grad[units[j].itemI] += beta;
        for (const mi of units[j].modIndices) grad[mi] += beta;
      }
      if (units.length > 1) {
        const dOrderStatDBeta = closeness > 0.5 ? -0.44 * curCv * d2 * Math.min(1, (closeness - 0.45) / 0.55) : 0;
        grad[bIdx] = extraSum + dOrderStatDBeta;
      }
      const pred = d1 + beta * extraSum + orderStatShift;
      const singleStationClean = secondWork === 0 || bestWork >= secondWork + 1.2;
      return {
        pred,
        govSt: bestSt,
        stationWork,
        grad,
        isMulti: units.length > 1,
        dominantItemIndex: units[0].itemI,
        singleStationClean
      };
    };
    const estimateObservableActiveTimes = (subset, curTheta, curCv) => {
      const estQueueWait = new Array(subset.length).fill(0);
      const impliedActivePos = new Array(subset.length).fill(0);
      const byDay = /* @__PURE__ */ new Map();
      for (let idx = 0; idx < subset.length; idx++) {
        const d = subset[idx].dayIndex;
        const list = byDay.get(d);
        if (list) list.push(idx);
        else byDay.set(d, [idx]);
      }
      for (const dayIndices of byDay.values()) {
        const serverFree = {
          grill: Array(STATIONS.grill.nominalServers).fill(0),
          fryer: Array(STATIONS.fryer.nominalServers).fill(0),
          cold: Array(STATIONS.cold.nominalServers).fill(0)
        };
        for (const idx of dayIndices) {
          const o = subset[idx];
          const ev = evalObs(o, curTheta, curCv);
          const totalQty = o.items.reduce((a, it) => a + it.quantity, 0);
          const genericPassEst = 2 + 0.18 * totalQty;
          let govWaitEst = 0;
          for (const st of STATION_ORDER) {
            const w = ev.stationWork[st];
            if (w <= 0) continue;
            const servers = serverFree[st];
            let minIdx = 0;
            for (let s = 1; s < servers.length; s++) {
              if (servers[s] < servers[minIdx]) minIdx = s;
            }
            const startAt = Math.max(o.arrivedAtMin, servers[minIdx]);
            const wait = startAt - o.arrivedAtMin;
            const nominalFinish = startAt + w;
            const bumpMinusPass = o.observedPosBumpAtMin - genericPassEst;
            const clampedFinish = clamp(
              bumpMinusPass,
              startAt + w * 0.55,
              startAt + w * 1.85 + 3
            );
            servers[minIdx] = st === ev.govSt ? clampedFinish : Math.min(nominalFinish, clampedFinish);
            if (st === ev.govSt) {
              govWaitEst = wait;
            }
          }
          estQueueWait[idx] = govWaitEst;
          impliedActivePos[idx] = Math.max(
            1.2,
            o.observedPosTotalMin - genericPassEst - govWaitEst
          );
        }
      }
      return { estQueueWait, impliedActivePos };
    };
    const numIters = 10;
    let inferredCv = 0.25;
    let lastWeights = new Array(trainObs.length).fill(1);
    let lastHessianInv = Array.from(
      { length: P },
      (_, i) => Array.from({ length: P }, (_2, j) => i === j ? 1 : 0)
    );
    const obsCountByParam = new Array(P).fill(0);
    let trainDeconv = estimateObservableActiveTimes(trainObs, theta, inferredCv);
    for (let iter = 0; iter < numIters; iter++) {
      if (iter === 3 || iter === 6) {
        trainDeconv = estimateObservableActiveTimes(trainObs, theta, inferredCv);
      }
      if (iter >= 2) {
        for (const c of uniqueCats) {
          const members = catalog.staticItems.filter((m) => m.categoryId === c);
          let wSum = 0;
          let meanNum = 0;
          for (const m of members) {
            const i = itemIdx.get(m.id);
            const prec = 1 / Math.max(0.15, lastHessianInv[i][i]);
            wSum += prec;
            meanNum += prec * theta[i];
          }
          const mean = wSum > 0 ? meanNum / wSum : 6.8;
          let vNum = 0;
          for (const m of members) {
            const i = itemIdx.get(m.id);
            const prec = 1 / Math.max(0.15, lastHessianInv[i][i]);
            vNum += prec * (theta[i] - mean) ** 2;
          }
          const vBetween = wSum > 0 ? vNum / wSum : 2.5;
          catMeans[c] = clamp(mean, 1.4, 15);
          const minVar = menuProfile === "longtail_54" && !adversarialRealism ? 0.9 : 1.6;
          const maxVar = adversarialRealism ? 11 : menuProfile === "longtail_54" ? 3.5 : 8;
          catVars[c] = clamp(vBetween + 0.65, minVar, maxVar);
        }
      }
      const H = Array.from({ length: P }, () => new Array(P).fill(0));
      const g = new Array(P).fill(0);
      const priorCenter = new Array(P).fill(0);
      const priorPrec = new Array(P).fill(0);
      for (let i = 0; i < nItems; i++) {
        const catId = catalog.staticItems[i].categoryId;
        priorCenter[i] = catMeans[catId];
        priorPrec[i] = 1 / Math.max(0.8, catVars[catId]);
      }
      for (let m = 0; m < nMods; m++) {
        priorCenter[nItems + m] = 0;
        priorPrec[nItems + m] = 1 / (2.5 * 2.5);
      }
      for (let s = 0; s < nStations; s++) {
        priorCenter[nItems + nMods + s] = 0.45;
        priorPrec[nItems + nMods + s] = 1 / (0.22 * 0.22);
      }
      for (let p = 0; p < P; p++) {
        H[p][p] += priorPrec[p];
        g[p] -= priorPrec[p] * (theta[p] - priorCenter[p]);
      }
      const absRelErrs = [];
      const curWeights = new Array(trainObs.length).fill(1);
      if (iter === numIters - 1) obsCountByParam.fill(0);
      for (let idx = 0; idx < trainObs.length; idx++) {
        const o = trainObs[idx];
        const obsActive = trainDeconv.impliedActivePos[idx];
        const qEst = trainDeconv.estQueueWait[idx];
        const ev = evalObs(o, theta, inferredCv);
        const resid = obsActive - ev.pred;
        const sigmaK = Math.max(
          1.15,
          Math.sqrt((inferredCv * Math.max(3.5, ev.pred)) ** 2 + (0.38 * qEst) ** 2 + 0.5)
        );
        const stdResid = resid / sigmaK;
        const nu = 4;
        const knee = stdResid > 0 ? 1.2 : 1.3;
        let wStudent = Math.abs(stdResid) > knee ? (nu + 1) / (nu + stdResid * stdResid) : 1;
        if (o.isBatchBumpBurst) wStudent *= 0.25;
        const domWeight = ev.singleStationClean ? 1 : 0.45;
        const qWeight = 1 / (1 + 0.22 * qEst);
        const totalPrecision = wStudent * domWeight * qWeight / (sigmaK * sigmaK);
        curWeights[idx] = wStudent;
        if (wStudent > 0.72 && !o.isBatchBumpBurst && qEst < 1.5 && ev.singleStationClean) {
          absRelErrs.push(Math.abs(resid) / Math.max(4, ev.pred));
        }
        if (iter === numIters - 1 && wStudent > 0.45) {
          for (let p = 0; p < P; p++) {
            if (Math.abs(ev.grad[p]) > 0.05) obsCountByParam[p] += 1;
          }
        }
        const nonZeroIdx = [];
        for (let p = 0; p < P; p++) {
          if (Math.abs(ev.grad[p]) > 1e-6) nonZeroIdx.push(p);
        }
        for (const a of nonZeroIdx) {
          const ga = ev.grad[a];
          g[a] += totalPrecision * ga * resid;
          for (const b of nonZeroIdx) {
            H[a][b] += totalPrecision * ga * ev.grad[b];
          }
        }
      }
      lastWeights = curWeights;
      if (absRelErrs.length >= 25) {
        absRelErrs.sort((a, b) => a - b);
        const medAbsRel = absRelErrs[Math.floor(absRelErrs.length * 0.5)];
        inferredCv = clamp(medAbsRel / 0.675, 0.14, 0.48);
      }
      const Hinv = invertMatrix(H);
      lastHessianInv = Hinv;
      const stepScale = iter < 3 ? 0.75 : 0.9;
      for (let p = 0; p < P; p++) {
        let step = 0;
        for (let q = 0; q < P; q++) step += Hinv[p][q] * g[q];
        theta[p] += stepScale * step;
        if (p < nItems) {
          theta[p] = clamp(theta[p], 1.2, 18);
        } else if (p < nItems + nMods) {
          theta[p] = clamp(theta[p], -0.6, 7.5);
        } else {
          theta[p] = clamp(theta[p], 0.08, 0.96);
        }
      }
    }
    const rawItemSum = new Array(nItems).fill(0);
    const rawItemCnt = new Array(nItems).fill(0);
    for (let idx = 0; idx < trainObs.length; idx++) {
      const o = trainObs[idx];
      if (o.items.length === 1 && o.items[0].quantity === 1 && o.items[0].modifiers.length === 0 && trainDeconv.estQueueWait[idx] < 2) {
        const iI = itemIdx.get(o.items[0].itemId);
        rawItemSum[iI] += trainDeconv.impliedActivePos[idx];
        rawItemCnt[iI] += 1;
      }
    }
    const parameters = [];
    const priorItems = {};
    const priorMods = {};
    const priorBetas = {
      grill: { mean: 0.45, variance: 0.04, observations: 0 },
      fryer: { mean: 0.45, variance: 0.04, observations: 0 },
      cold: { mean: 0.45, variance: 0.04, observations: 0 }
    };
    let itemAbsErrSum = 0;
    let itemSqErrSum = 0;
    let longTailCount = 0;
    let longTailBayesErrSum = 0;
    let longTailRawErrSum = 0;
    let missingRawItemsCount = 0;
    let modAbsErrSum = 0;
    let betaAbsErrSum = 0;
    let insideCiCount = 0;
    const studentTCovScale = adversarialRealism ? 1.85 : 1.55;
    const itemDispFloor = adversarialRealism ? 0.14 : 0.06;
    for (let i = 0; i < nItems; i++) {
      const meta = catalog.staticItems[i];
      const gt = catalog.gtMap.get(meta.id);
      const mean = theta[i];
      const variance = Math.max(0.08, lastHessianInv[i][i] * studentTCovScale + itemDispFloor);
      const sd = Math.sqrt(variance);
      const ciLow = Math.max(1, mean - 1.645 * sd);
      const ciHigh = mean + 1.645 * sd;
      const absErr = Math.abs(mean - gt.trueMeanMin);
      const inside = gt.trueMeanMin >= ciLow && gt.trueMeanMin <= ciHigh;
      if (inside) insideCiCount += 1;
      itemAbsErrSum += absErr;
      itemSqErrSum += absErr * absErr;
      const rawEmp = rawItemCnt[i] > 0 ? rawItemSum[i] / rawItemCnt[i] : null;
      if (rawEmp === null) missingRawItemsCount += 1;
      const isLongTail = obsCountByParam[i] <= 12 || rawEmp === null;
      if (isLongTail) {
        longTailCount += 1;
        longTailBayesErrSum += absErr;
        const rawEst = rawEmp ?? 6.8;
        longTailRawErrSum += Math.abs(rawEst - gt.trueMeanMin);
      }
      priorItems[meta.id] = { mean, variance, observations: obsCountByParam[i] };
      parameters.push({
        kind: "item",
        id: meta.id,
        name: meta.name,
        categoryOrStation: menuProfile === "longtail_54" || adversarialRealism ? `${STATIONS[meta.station].shortName} \xB7 ${meta.categoryName}` : STATIONS[meta.station].shortName,
        unit: "min",
        observations: obsCountByParam[i],
        priorMean: 6.8,
        priorSd: 3,
        rawEmpiricalMean: rawEmp,
        posteriorMean: mean,
        posteriorSd: sd,
        ciLow,
        ciHigh,
        trueValue: gt.trueMeanMin,
        absError: absErr,
        insideCi90: inside
      });
    }
    for (let m = 0; m < nMods; m++) {
      const p = nItems + m;
      const meta = MODIFIERS_STATIC[m];
      const gt = MOD_GT_MAP.get(meta.id);
      const mean = theta[p];
      const variance = Math.max(0.05, lastHessianInv[p][p] * studentTCovScale + 0.04);
      const sd = Math.sqrt(variance);
      const ciLow = mean - 1.645 * sd;
      const ciHigh = mean + 1.645 * sd;
      const absErr = Math.abs(mean - gt.trueAddMin);
      const inside = gt.trueAddMin >= ciLow && gt.trueAddMin <= ciHigh;
      if (inside) insideCiCount += 1;
      modAbsErrSum += absErr;
      priorMods[meta.id] = { mean, variance, observations: obsCountByParam[p] };
      parameters.push({
        kind: "modifier",
        id: meta.id,
        name: meta.name,
        categoryOrStation: meta.appliesToStations.map((s) => STATIONS[s].shortName).join(" / "),
        unit: "min",
        observations: obsCountByParam[p],
        priorMean: 0,
        priorSd: 2.5,
        rawEmpiricalMean: null,
        posteriorMean: mean,
        posteriorSd: sd,
        ciLow,
        ciHigh,
        trueValue: gt.trueAddMin,
        absError: absErr,
        insideCi90: inside
      });
    }
    for (let s = 0; s < nStations; s++) {
      const st = STATION_ORDER[s];
      const p = nItems + nMods + s;
      const trueBeta = STATIONS[st].trueBatchBeta;
      const mean = theta[p];
      const variance = Math.max(18e-4, lastHessianInv[p][p] * studentTCovScale + 1e-3);
      const sd = Math.sqrt(variance);
      const ciLow = clamp(mean - 1.645 * sd, 0.05, 0.98);
      const ciHigh = clamp(mean + 1.645 * sd, 0.05, 0.98);
      const absErr = Math.abs(mean - trueBeta);
      const inside = trueBeta >= ciLow && trueBeta <= ciHigh;
      if (inside) insideCiCount += 1;
      betaAbsErrSum += absErr;
      priorBetas[st] = { mean, variance, observations: obsCountByParam[p] };
      parameters.push({
        kind: "batching",
        id: `beta_${st}`,
        name: `${STATIONS[st].shortName} Batching (\u03B2_${st[0]})`,
        categoryOrStation: STATIONS[st].name,
        unit: "ratio",
        observations: obsCountByParam[p],
        priorMean: 0.45,
        priorSd: 0.22,
        rawEmpiricalMean: null,
        posteriorMean: mean,
        posteriorSd: sd,
        ciLow,
        ciHigh,
        trueValue: trueBeta,
        absError: absErr,
        insideCi90: inside
      });
    }
    let trueAnomalies = 0;
    let prematureBumpsInTrain = 0;
    let flaggedAnomalies = 0;
    let truePositives = 0;
    for (let idx = 0; idx < trainObs.length; idx++) {
      const isAnom = trainObs[idx].anomalyKind !== "clean";
      if (trainObs[idx].anomalyKind === "kds_premature") prematureBumpsInTrain += 1;
      const isFlagged = lastWeights[idx] < 0.65;
      if (isAnom) trueAnomalies += 1;
      if (isFlagged) flaggedAnomalies += 1;
      if (isAnom && isFlagged) truePositives += 1;
    }
    const holdoutDeconv = estimateObservableActiveTimes(holdoutObs, theta, inferredCv);
    const rawTheta = [...theta];
    for (let i = 0; i < nItems; i++) {
      rawTheta[i] = rawItemCnt[i] > 0 ? rawItemSum[i] / rawItemCnt[i] : 6.8;
    }
    for (let m = 0; m < nMods; m++) rawTheta[nItems + m] = 0;
    for (let s = 0; s < nStations; s++) rawTheta[nItems + nMods + s] = 0.45;
    let holdoutCleanErrSum = 0;
    let holdoutRawErrSum = 0;
    let holdoutCleanCount = 0;
    const residuals = [];
    for (let idx = 0; idx < holdoutObs.length; idx++) {
      const o = holdoutObs[idx];
      const obsActive = holdoutDeconv.impliedActivePos[idx];
      const qEst = holdoutDeconv.estQueueWait[idx];
      const ev = evalObs(o, theta, inferredCv);
      const evRaw = evalObs(o, rawTheta, inferredCv);
      const resid = obsActive - ev.pred;
      const sigmaK = Math.max(
        1.15,
        Math.sqrt((inferredCv * Math.max(3.5, ev.pred)) ** 2 + (0.38 * qEst) ** 2 + 0.5)
      );
      const stdR = resid / sigmaK;
      const nu = 4;
      const knee = stdR > 0 ? 1.2 : 1.3;
      let wS = Math.abs(stdR) > knee ? (nu + 1) / (nu + stdR * stdR) : 1;
      if (o.isBatchBumpBurst) wS *= 0.25;
      if (o.anomalyKind === "clean") {
        holdoutCleanErrSum += Math.abs(o.trueActiveMin - ev.pred);
        holdoutRawErrSum += Math.abs(o.trueActiveMin - evRaw.pred);
        holdoutCleanCount += 1;
      }
      if (residuals.length < 180) {
        residuals.push({
          orderId: o.orderId,
          governingStation: o.trueGoverningStation,
          predictedActiveMin: ev.pred,
          observedPosActiveMin: obsActive,
          trueActiveMin: o.trueActiveMin,
          studentTWeight: wS,
          anomalyKind: o.anomalyKind
        });
      }
    }
    const paramLabels = [
      ...catalog.staticItems.map((m) => m.name),
      ...MODIFIERS_STATIC.map((m) => m.name),
      ...STATION_ORDER.map((st) => `\u03B2_${st}`)
    ];
    const corrs = [];
    for (let i = 0; i < P; i++) {
      for (let j = i + 1; j < P; j++) {
        const denom = Math.sqrt(Math.max(1e-9, lastHessianInv[i][i] * lastHessianInv[j][j]));
        const c = lastHessianInv[i][j] / denom;
        if (Math.abs(c) > 0.08) {
          corrs.push({ paramA: paramLabels[i], paramB: paramLabels[j], corr: c });
        }
      }
    }
    corrs.sort((a, b) => Math.abs(b.corr) - Math.abs(a.corr));
    const trueAvgCv = catalog.groundTruth.reduce((a, m) => a + m.trueCv, 0) / catalog.groundTruth.length * cookNoiseMultiplier;
    const fitTimeMs = Math.max(
      1,
      (typeof performance !== "undefined" ? performance.now() : Date.now()) - tStart
    );
    return {
      seed,
      menuProfile,
      historyDays,
      cookNoiseMultiplier,
      refireRate,
      kdsBumpNoiseRate,
      prematureBumpRate,
      adversarialRealism,
      priorBundle: {
        historyDays,
        trainingTickets: trainObs.length,
        inferredCv,
        categoryMeans: catMeans,
        categoryVars: catVars,
        items: priorItems,
        modifiers: priorMods,
        batchBeta: priorBetas
      },
      parameters,
      residuals,
      metrics: {
        totalHistoricalTickets: corpus.length,
        trainTickets: trainObs.length,
        holdoutTickets: holdoutObs.length,
        temporalHoldoutDays: holdoutDays,
        solverIterations: numIters,
        fitTimeMs,
        itemMaeMin: itemAbsErrSum / nItems,
        itemRmseMin: Math.sqrt(itemSqErrSum / nItems),
        longTailItemCount: longTailCount,
        longTailBayesMaeMin: longTailCount > 0 ? longTailBayesErrSum / longTailCount : itemAbsErrSum / nItems,
        longTailRawMaeMin: longTailCount > 0 ? longTailRawErrSum / longTailCount : itemAbsErrSum / nItems,
        missingRawItemsCount,
        modifierMaeMin: modAbsErrSum / nMods,
        batchBetaMaePp: betaAbsErrSum / nStations * 100,
        ci90CoveragePct: insideCiCount / P * 100,
        holdoutCleanMaeMin: holdoutCleanErrSum / Math.max(1, holdoutCleanCount),
        holdoutRawUnpooledMaeMin: holdoutRawErrSum / Math.max(1, holdoutCleanCount),
        inferredCv,
        trueAvgCv,
        trueAnomaliesInTrain: trueAnomalies,
        prematureBumpsInTrain,
        flaggedDownweightedInTrain: flaggedAnomalies,
        outlierRecallPct: trueAnomalies > 0 ? truePositives / trueAnomalies * 100 : 100,
        outlierPrecisionPct: flaggedAnomalies > 0 ? truePositives / flaggedAnomalies * 100 : 100
      },
      topCorrelations: corrs.slice(0, 6)
    };
  }

  // src/engine/estimators.ts
  function clamp2(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }
  function normalQuantiles(mean, sd) {
    const safeSd = Math.max(0.4, sd);
    return {
      p50: Math.max(2, mean),
      p70: Math.max(2, mean + 0.524 * safeSd),
      p80: Math.max(2, mean + 0.842 * safeSd),
      p90: Math.max(2, mean + 1.282 * safeSd),
      p95: Math.max(2, mean + 1.645 * safeSd)
    };
  }
  var StaticQuoteEstimator = class {
    constructor(fixedQuoteMin = 16) {
      this.fixedQuoteMin = fixedQuoteMin;
    }
    predict() {
      const q = this.fixedQuoteMin;
      return {
        modelId: "static",
        pointMin: q,
        p50: q,
        p70: q,
        p80: q,
        p90: q,
        p95: q,
        meanMin: q,
        sdMin: 0
      };
    }
  };
  var RollingMeanEstimator = class {
    constructor(windowSize = 20) {
      this.history = [];
      this.windowSize = windowSize;
    }
    observeBump(bump) {
      this.history.push(bump.actualDurationMin);
      if (this.history.length > this.windowSize) {
        this.history.shift();
      }
    }
    getCurrentMean() {
      if (this.history.length === 0) return 14;
      let sum = 0;
      for (let i = 0; i < this.history.length; i++) sum += this.history[i];
      return sum / this.history.length;
    }
    predict() {
      const mean = this.getCurrentMean();
      let sd = 3.8;
      if (this.history.length >= 3) {
        let sq = 0;
        for (let i = 0; i < this.history.length; i++) {
          const d = this.history[i] - mean;
          sq += d * d;
        }
        sd = Math.max(1.2, Math.sqrt(sq / (this.history.length - 1)));
      }
      const qs = normalQuantiles(mean, sd);
      return {
        modelId: "rolling_mean",
        pointMin: mean,
        ...qs,
        meanMin: mean,
        sdMin: sd
      };
    }
  };
  var AdditiveItemSumEstimator = class {
    constructor() {
      this.itemSum = /* @__PURE__ */ new Map();
      this.itemCount = /* @__PURE__ */ new Map();
      this.globalItemMean = 6.2;
      this.globalCount = 0;
      this.openOrders = /* @__PURE__ */ new Map();
    }
    observeArrival(arrival) {
      this.openOrders.set(arrival.orderId, arrival);
    }
    observeBump(bump) {
      const order = this.openOrders.get(bump.orderId);
      if (!order) return;
      this.openOrders.delete(bump.orderId);
      const totalQty = order.items.reduce((acc, it) => acc + it.quantity, 0);
      const sharePerUnit = bump.actualDurationMin / Math.max(1, totalQty);
      this.globalCount += 1;
      this.globalItemMean += (sharePerUnit - this.globalItemMean) / Math.min(40, this.globalCount + 2);
      for (const line of order.items) {
        const prevSum = this.itemSum.get(line.itemId) ?? 0;
        const prevN = this.itemCount.get(line.itemId) ?? 0;
        this.itemSum.set(line.itemId, prevSum + sharePerUnit * line.quantity);
        this.itemCount.set(line.itemId, prevN + line.quantity);
      }
    }
    predict(arrival) {
      let total = 2;
      for (const line of arrival.items) {
        const n = this.itemCount.get(line.itemId) ?? 0;
        const emp = n > 0 ? (this.itemSum.get(line.itemId) ?? 0) / n : this.globalItemMean;
        const shrunk = (2 * this.globalItemMean + n * emp) / (2 + n);
        total += shrunk * line.quantity;
      }
      const sd = Math.max(2, total * 0.24);
      const qs = normalQuantiles(total, sd);
      return {
        modelId: "item_sum",
        pointMin: total,
        ...qs,
        meanMin: total,
        sdMin: sd
      };
    }
  };
  var ReadyWindowBayesianEstimator = class {
    constructor(seed, offlinePriors, menuProfile = "compact_14", messyPosCategories = false) {
      // Hierarchical category posteriors (start at generic uninformative prior ~6.8m)
      this.categoryPost = /* @__PURE__ */ new Map();
      // Item-level observations (hierarchically shrunk toward category posterior or offline joint prior)
      this.itemObsSum = /* @__PURE__ */ new Map();
      this.itemObsCount = /* @__PURE__ */ new Map();
      this.itemPriorMean = /* @__PURE__ */ new Map();
      this.itemOfflinePriorWeight = /* @__PURE__ */ new Map();
      this.itemOfflinePriorVar = /* @__PURE__ */ new Map();
      // Modifier additive posteriors (zero-centered hierarchical shrinkage)
      this.modMean = /* @__PURE__ */ new Map();
      this.modVar = /* @__PURE__ */ new Map();
      this.modCount = /* @__PURE__ */ new Map();
      // Per-station inferred batching overhead beta_s (prior ~0.45 across all stations)
      this.batchBeta = /* @__PURE__ */ new Map();
      // Adaptive inferred aleatoric cooking CV (adapts upward in noisy scratch kitchens)
      this.inferredCv = 0.215;
      // Latent kitchen speed filter state: log(s_t), where s_t = 1.0 is nominal
      this.logS = 0;
      this.pLogS = 0.035;
      this.lastFilterTimeMin = 0;
      this.lastBumpTimeMin = -10;
      this.completedCount = 0;
      this.robustDownweightedCount = 0;
      // Observable open tickets (arrived, not yet bumped)
      this.openOrders = /* @__PURE__ */ new Map();
      // Observable recently bumped tickets (last 22m) so virtual station queues remember line occupancy
      this.recentBumped = [];
      this.rng = new SeededRng(seed ^ 5351347);
      this.catalog = getMenuCatalog(menuProfile, messyPosCategories);
      this.isWarmStarted = Boolean(offlinePriors);
      const uniqueCats = new Set(this.catalog.staticItems.map((m) => m.categoryId));
      for (const catId of uniqueCats) {
        if (offlinePriors && offlinePriors.categoryMeans[catId] !== void 0) {
          this.categoryPost.set(catId, {
            mean: offlinePriors.categoryMeans[catId],
            variance: Math.max(0.6, offlinePriors.categoryVars[catId] ?? 2),
            obsCount: 30
          });
        } else {
          this.categoryPost.set(catId, { mean: 6.8, variance: 9, obsCount: 0 });
        }
      }
      for (const item of this.catalog.staticItems) {
        this.itemObsSum.set(item.id, 0);
        this.itemObsCount.set(item.id, 0);
        const offItem = offlinePriors?.items[item.id];
        if (offItem) {
          this.itemPriorMean.set(item.id, offItem.mean);
          this.itemOfflinePriorWeight.set(item.id, clamp2(3.5 / Math.max(0.18, offItem.variance), 5, 24));
          this.itemOfflinePriorVar.set(item.id, Math.max(0.08, offItem.variance));
        } else {
          this.itemPriorMean.set(item.id, 6.8);
          this.itemOfflinePriorWeight.set(item.id, 0);
          this.itemOfflinePriorVar.set(item.id, 9);
        }
      }
      for (const mod of MODIFIERS_STATIC) {
        const offMod = offlinePriors?.modifiers[mod.id];
        if (offMod) {
          this.modMean.set(mod.id, offMod.mean);
          this.modVar.set(mod.id, clamp2(offMod.variance, 0.08, 1.2));
          this.modCount.set(mod.id, Math.min(25, Math.round(offMod.observations * 0.25)));
        } else {
          this.modMean.set(mod.id, 0);
          this.modVar.set(mod.id, 2.8);
          this.modCount.set(mod.id, 0);
        }
      }
      for (const st of STATION_ORDER) {
        const offBeta = offlinePriors?.batchBeta[st];
        if (offBeta) {
          this.batchBeta.set(st, {
            mean: offBeta.mean,
            variance: clamp2(offBeta.variance, 25e-4, 0.03),
            obsCount: Math.min(30, Math.round(offBeta.observations * 0.25))
          });
        } else {
          this.batchBeta.set(st, { mean: 0.45, variance: 0.055, obsCount: 0 });
        }
      }
      if (offlinePriors) {
        this.inferredCv = clamp2(offlinePriors.inferredCv, 0.16, 0.38);
      }
    }
    getRobustDownweightedCount() {
      return this.robustDownweightedCount;
    }
    getItemPosterior(itemId) {
      const meta = this.catalog.staticMap.get(itemId);
      const cat = this.categoryPost.get(meta?.categoryId ?? "grill_mains") ?? {
        mean: 6.8,
        variance: 9,
        obsCount: 0
      };
      const obsN = this.itemObsCount.get(itemId) ?? 0;
      const obsSum = this.itemObsSum.get(itemId) ?? 0;
      if (this.isWarmStarted) {
        const offW = this.itemOfflinePriorWeight.get(itemId) ?? 8;
        const offMean = this.itemPriorMean.get(itemId) ?? cat.mean;
        const offVar = this.itemOfflinePriorVar.get(itemId) ?? 0.6;
        const mean2 = clamp2((offW * offMean + obsSum) / (offW + obsN), 1.8, 22);
        const epistemicVar2 = offVar / (1 + obsN * 0.15) + 0.06;
        return { mean: mean2, sd: Math.sqrt(epistemicVar2), obs: obsN };
      }
      const priorWeight = 3.2;
      const mean = clamp2((priorWeight * cat.mean + obsSum) / (priorWeight + obsN), 1.8, 22);
      const epistemicVar = cat.variance / (1 + obsN * 0.65) + 0.25;
      return { mean, sd: Math.sqrt(epistemicVar), obs: obsN };
    }
    getModifierPosterior(modId) {
      const mean = this.modMean.get(modId) ?? 0;
      const v = this.modVar.get(modId) ?? 2.8;
      const obs = this.modCount.get(modId) ?? 0;
      return { mean, sd: Math.sqrt(Math.max(0.08, v)), obs };
    }
    getBatchBetaPosterior(st) {
      return this.batchBeta.get(st) ?? { mean: 0.45, variance: 0.055, obsCount: 0 };
    }
    /** Compute inferred nominal station workload (at s_t = 1.0) using inferred per-station beta_s. */
    inferNominalStationWork(items) {
      const stationItems = { grill: [], fryer: [], cold: [] };
      const stationEpistemicVar = { grill: 0, fryer: 0, cold: 0 };
      for (const line of items) {
        const itemP = this.getItemPosterior(line.itemId);
        let modAdd = 0;
        let modVar = 0;
        for (const mId of line.modifiers) {
          const mp = this.getModifierPosterior(mId);
          modAdd += mp.mean;
          modVar += mp.sd * mp.sd;
        }
        const singleMean = Math.max(1.5, itemP.mean + modAdd);
        for (let q = 0; q < line.quantity; q++) {
          stationItems[line.station].push(singleMean);
        }
        stationEpistemicVar[line.station] += itemP.sd * itemP.sd + modVar;
      }
      const stationWork = { grill: 0, fryer: 0, cold: 0 };
      const stationMaxItem = { grill: 0, fryer: 0, cold: 0 };
      const stationExtraSum = { grill: 0, fryer: 0, cold: 0 };
      const activeStations = [];
      for (const st of STATION_ORDER) {
        const arr = stationItems[st];
        if (arr.length === 0) continue;
        activeStations.push(st);
        arr.sort((a, b) => b - a);
        const maxItem = arr[0];
        let extraSum = 0;
        for (let i = 1; i < arr.length; i++) extraSum += arr[i];
        const betaP = this.getBatchBetaPosterior(st);
        stationMaxItem[st] = maxItem;
        stationExtraSum[st] = extraSum;
        stationWork[st] = maxItem + betaP.mean * extraSum;
        if (extraSum > 0) {
          stationEpistemicVar[st] += betaP.variance * extraSum * extraSum * 0.45;
        }
      }
      return { stationWork, stationMaxItem, stationExtraSum, stationEpistemicVar, activeStations };
    }
    /**
     * Right-censored early warning from overdue open tickets.
     */
    getEffectiveSpeedEstimate(nowMin) {
      const dt = Math.max(0, nowMin - this.lastFilterTimeMin);
      const predVar = Math.min(0.28, this.pLogS + 24e-4 * dt);
      let overduePressure = 0;
      let overdueCount = 0;
      for (const open of this.openOrders.values()) {
        const elapsed = nowMin - open.arrival.arrivedAtMin;
        if (elapsed > open.predictedP80AtArrival + 1.2 && elapsed < open.predictedP80AtArrival * 2.4) {
          const excessRatio = Math.log(elapsed / Math.max(4, open.predictedP80AtArrival));
          overduePressure += clamp2(excessRatio, 0, 0.5);
          overdueCount += 1;
        }
      }
      const censoringShift = overdueCount >= 2 ? -clamp2(overduePressure / Math.max(2, overdueCount) * 0.5, 0, 0.32) : 0;
      const effectiveLogS = clamp2(this.logS + censoringShift, -0.95, 0.45);
      return {
        speed: Math.exp(effectiveLogS),
        logS: effectiveLogS,
        logSSd: Math.sqrt(predVar)
      };
    }
    /**
     * Infer virtual multi-server queue wait purely from observable POS history.
     */
    estimateVirtualStationQueues(nowMin, effSpeed) {
      const serverFree = {
        grill: Array(STATIONS.grill.nominalServers).fill(0),
        fryer: Array(STATIONS.fryer.nominalServers).fill(0),
        cold: Array(STATIONS.cold.nominalServers).fill(0)
      };
      const replay = [];
      for (const r of this.recentBumped) {
        if (nowMin - r.completedAtMin <= 22) {
          replay.push({
            arrivedAtMin: r.arrivedAtMin,
            bumpedAtMin: r.completedAtMin,
            nominalStationWork: r.nominalStationWork,
            governingStation: r.governingStation,
            predictedP80: 25
          });
        }
      }
      for (const open of this.openOrders.values()) {
        const elapsed = nowMin - open.arrival.arrivedAtMin;
        if (elapsed > open.predictedP80AtArrival * 2.2 + 8) continue;
        replay.push({
          arrivedAtMin: open.arrival.arrivedAtMin,
          bumpedAtMin: null,
          nominalStationWork: open.nominalStationWork,
          governingStation: open.governingStationAtArrival,
          predictedP80: open.predictedP80AtArrival
        });
      }
      replay.sort((a, b) => a.arrivedAtMin - b.arrivedAtMin);
      for (const tix of replay) {
        const tArr = tix.arrivedAtMin;
        for (const st of STATION_ORDER) {
          const nomWork = tix.nominalStationWork[st];
          if (nomWork <= 0) continue;
          const servers = serverFree[st];
          let minIdx = 0;
          for (let i = 1; i < servers.length; i++) {
            if (servers[i] < servers[minIdx]) minIdx = i;
          }
          const startAt = Math.max(tArr, servers[minIdx]);
          const estDur = nomWork / effSpeed;
          let finishAt = startAt + estDur;
          if (tix.bumpedAtMin !== null) {
            const maxPlausibleStationDone = startAt + estDur * 1.9 + 3.5;
            const approxStationDone = Math.min(
              maxPlausibleStationDone,
              Math.max(tArr + 1.5, tix.bumpedAtMin - 2.1)
            );
            if (st === tix.governingStation) {
              finishAt = approxStationDone;
            } else {
              finishAt = Math.min(finishAt, approxStationDone);
            }
          } else if (st === tix.governingStation && finishAt < nowMin + 0.65) {
            finishAt = nowMin + Math.min(2.2, 0.65 + 0.14 * Math.max(0, nowMin - finishAt));
          }
          servers[minIdx] = finishAt;
        }
      }
      const waitByStation = { grill: 0, fryer: 0, cold: 0 };
      for (const st of STATION_ORDER) {
        const earliestFree = Math.min(...serverFree[st]);
        const rawWait = Math.max(0, earliestFree - nowMin);
        waitByStation[st] = rawWait > 0.3 ? rawWait * 1.07 + 0.25 : rawWait;
      }
      return waitByStation;
    }
    predict(arrival, registerArrival = false) {
      const nowMin = arrival.arrivedAtMin;
      const { speed: effSpeed, logS: effLogS, logSSd } = this.getEffectiveSpeedEstimate(nowMin);
      const virtualWait = this.estimateVirtualStationQueues(nowMin, effSpeed);
      const {
        stationWork,
        stationMaxItem,
        stationExtraSum,
        stationEpistemicVar,
        activeStations
      } = this.inferNominalStationWork(arrival.items);
      const totalQty = arrival.items.reduce((acc, it) => acc + it.quantity, 0);
      const passBase = 2 + 0.19 * totalQty + (arrival.channel === "delivery_3p" ? 0.3 : 0);
      const passExpected = passBase / Math.sqrt(effSpeed);
      const sampleRng = this.rng.fork(arrival.orderNumber * 7919 + 131);
      const numSamples = 48;
      const samples = new Array(numSamples);
      let governingStation = activeStations[0] ?? "grill";
      let maxExpectedStationFinish = -1;
      for (const st of activeStations) {
        const stFinish = virtualWait[st] + stationWork[st] / effSpeed;
        if (stFinish > maxExpectedStationFinish) {
          maxExpectedStationFinish = stFinish;
          governingStation = st;
        }
      }
      const aleatoricCv = this.inferredCv;
      for (let m = 0; m < numSamples; m++) {
        const sDraw = clamp2(Math.exp(effLogS + logSSd * sampleRng.normal()), 0.35, 1.65);
        let maxFinish = 0;
        for (const st of activeStations) {
          const wMean = virtualWait[st];
          const wNoise = wMean > 0.15 ? sampleRng.normal() * (0.34 * wMean + 0.85) : 0;
          const wDraw = Math.max(0, wMean * (effSpeed / sDraw) * 0.55 + wMean * 0.45 + wNoise);
          const baseNom = stationWork[st];
          const epiSd = Math.sqrt(stationEpistemicVar[st]) * 0.58;
          const nomDraw = Math.max(1.2, baseNom + epiSd * sampleRng.normal());
          const prepDraw = sampleRng.logNormal(nomDraw / sDraw, aleatoricCv);
          const finish = wDraw + prepDraw;
          if (finish > maxFinish) maxFinish = finish;
        }
        const passDraw = sampleRng.logNormal(passBase / Math.sqrt(sDraw), 0.22);
        samples[m] = Math.max(2.5, maxFinish + passDraw);
      }
      samples.sort((a, b) => a - b);
      let mean = 0;
      for (let i = 0; i < numSamples; i++) mean += samples[i];
      mean /= numSamples;
      let sq = 0;
      for (let i = 0; i < numSamples; i++) sq += (samples[i] - mean) ** 2;
      const sd = Math.sqrt(sq / (numSamples - 1));
      const p50 = quantileSorted(samples, 0.5);
      const p70 = quantileSorted(samples, 0.7);
      const p80 = quantileSorted(samples, 0.8);
      const p90 = quantileSorted(samples, 0.9);
      const p95 = quantileSorted(samples, 0.95);
      const inferredQueueWaitMin = virtualWait[governingStation] ?? 0;
      const inferredPrepBottleneckMin = (stationWork[governingStation] ?? 6) / effSpeed;
      const epistemicSdMin = Math.sqrt(
        stationEpistemicVar[governingStation] * 0.28 + (logSSd * inferredPrepBottleneckMin) ** 2
      );
      const aleatoricSdMin = Math.max(
        0.8,
        Math.sqrt(Math.max(0.4, sd * sd - epistemicSdMin * epistemicSdMin))
      );
      if (registerArrival) {
        this.openOrders.set(arrival.orderId, {
          arrival,
          nominalStationWork: stationWork,
          stationMaxItem,
          stationExtraSum,
          predictedP80AtArrival: p80,
          inferredQueueWaitAtArrival: inferredQueueWaitMin,
          inferredPassAtArrival: passExpected,
          governingStationAtArrival: governingStation,
          speedAtArrival: effSpeed
        });
      }
      return {
        modelId: "bayesian_queue",
        pointMin: p50,
        p50,
        p70,
        p80,
        p90,
        p95,
        meanMin: mean,
        sdMin: sd,
        diagnostics: {
          inferredQueueWaitMin,
          inferredPrepBottleneckMin,
          inferredPassMin: passExpected,
          inferredSpeed: effSpeed,
          inferredSpeedLow: Math.exp(effLogS - 1.645 * logSSd),
          inferredSpeedHigh: Math.exp(effLogS + 1.645 * logSSd),
          governingStation,
          epistemicSdMin,
          aleatoricSdMin
        }
      };
    }
    predictTypicalOnlineQuote(nowMin, probeIndex) {
      const burgerMeta = this.catalog.staticMap.get("smash_burger");
      const friesMeta = this.catalog.staticMap.get("truffle_fries");
      const probeOrder = {
        orderId: `probe_${probeIndex}`,
        orderNumber: 9e4 + probeIndex,
        arrivedAtMin: nowMin,
        channel: "delivery_3p",
        platform: "DoorDash",
        items: [
          {
            itemId: "smash_burger",
            categoryId: burgerMeta?.categoryId ?? "grill_mains",
            station: burgerMeta?.station ?? "grill",
            quantity: 1,
            modifiers: []
          },
          {
            itemId: "truffle_fries",
            categoryId: friesMeta?.categoryId ?? "fryer_oven",
            station: friesMeta?.station ?? "fryer",
            quantity: 1,
            modifiers: []
          }
        ]
      };
      const fc = this.predict(probeOrder, false);
      return { p50: fc.p50, p80: fc.p80, p90: fc.p90 };
    }
    /**
     * Robust online Bayesian update on POS bump:
     *  - Detects KDS batch-bump bursts (<0.25m between bumps)
     *  - Applies Student-t (nu=4) robust weighting to resist forgotten KDS bumps & refire spikes
     *  - Updates latent speed log(s_t), adaptive aleatoric CV, hierarchical item/category/modifier posteriors,
     *    and per-station batching overhead beta_s!
     */
    observeBump(bump) {
      const open = this.openOrders.get(bump.orderId);
      if (!open) return;
      this.openOrders.delete(bump.orderId);
      this.completedCount += 1;
      const nowMin = bump.completedAtMin;
      const isSuspectedBatchBump = this.completedCount > 2 && Math.abs(nowMin - this.lastBumpTimeMin) < 0.25;
      this.lastBumpTimeMin = nowMin;
      this.recentBumped.push({
        arrivedAtMin: open.arrival.arrivedAtMin,
        completedAtMin: bump.completedAtMin,
        nominalStationWork: open.nominalStationWork,
        governingStation: open.governingStationAtArrival
      });
      if (this.recentBumped.length > 35) {
        this.recentBumped.shift();
      }
      const dt = Math.max(0.05, nowMin - this.lastFilterTimeMin);
      this.lastFilterTimeMin = nowMin;
      const qProcess = 28e-4;
      this.pLogS = Math.min(0.22, this.pLogS + qProcess * dt);
      const govSt = open.governingStationAtArrival;
      const nomPrep = Math.max(2, open.nominalStationWork[govSt]);
      const nomWaitAtS1 = open.inferredQueueWaitAtArrival * open.speedAtArrival;
      const expectedAtS1 = nomWaitAtS1 + nomPrep + open.inferredPassAtArrival;
      const zLogS = clamp2(Math.log(expectedAtS1 / Math.max(2.5, bump.actualDurationMin)), -1.1, 0.55);
      const coldStartNoise = this.isWarmStarted ? 0 : this.completedCount < 25 ? 0.12 : 0;
      const baseRObs = 0.085 + coldStartNoise + Math.max(0, this.inferredCv - 0.2) * 0.25;
      const innov = zLogS - this.logS;
      const physLogSd = Math.max(0.22, Math.sqrt(this.pLogS + this.inferredCv * this.inferredCv));
      const stdSurprise = Math.abs(innov) / physLogSd;
      const nu = 4;
      const surpriseKnee = innov < 0 ? 1.25 : 1.35;
      let robustWeight = stdSurprise > surpriseKnee ? (nu + 1) / (nu + stdSurprise * stdSurprise) : 1;
      if (isSuspectedBatchBump) {
        robustWeight *= 0.32;
      }
      if (robustWeight < 0.78) {
        this.robustDownweightedCount += 1;
      }
      if (this.isWarmStarted || this.completedCount >= 4) {
        const rEff = baseRObs / Math.max(0.08, robustWeight);
        const kalmanGain = this.pLogS / (this.pLogS + rEff);
        const clippedInnov = clamp2(innov, -0.55, 0.45);
        this.logS = clamp2(this.logS + kalmanGain * clippedInnov, -0.95, 0.45);
        this.pLogS = Math.max(4e-3, (1 - kalmanGain) * this.pLogS);
      }
      if (this.completedCount >= 12 && !isSuspectedBatchBump && stdSurprise < 2.6) {
        const expectedNow = expectedAtS1 / Math.exp(this.logS);
        const relErr = Math.abs(bump.actualDurationMin - expectedNow) / Math.max(4, expectedNow);
        const impliedCv = clamp2(relErr / 0.82, 0.14, 0.42);
        this.inferredCv = clamp2(this.inferredCv * 0.94 + impliedCv * 0.06, 0.16, 0.38);
      }
      const currentSpeed = Math.exp(this.logS);
      const estActivePrep = Math.max(
        1.8,
        (bump.actualDurationMin - open.inferredQueueWaitAtArrival - open.inferredPassAtArrival) * currentSpeed
      );
      const govLines = open.arrival.items.filter((it) => it.station === govSt);
      if (govLines.length === 0) return;
      const curUnitDurs = [];
      let dominantLine = govLines[0];
      let dominantScore = -1;
      for (const line of govLines) {
        const itemMean = this.getItemPosterior(line.itemId).mean;
        let modAdd = 0;
        for (const mId of line.modifiers) {
          modAdd += this.modMean.get(mId) ?? 0;
        }
        const unitDur = Math.max(1.5, itemMean + modAdd);
        if (unitDur > dominantScore) {
          dominantScore = unitDur;
          dominantLine = line;
        }
        for (let q = 0; q < line.quantity; q++) {
          curUnitDurs.push(unitDur);
        }
      }
      curUnitDurs.sort((a, b) => b - a);
      const curMaxItem = curUnitDurs[0] ?? 6;
      const curSecondItem = curUnitDurs[1] ?? 0;
      let curExtraSum = 0;
      for (let j = 1; j < curUnitDurs.length; j++) curExtraSum += curUnitDurs[j];
      const hasMods = dominantLine.modifiers.length > 0;
      const itemMeta = this.catalog.staticMap.get(dominantLine.itemId);
      const catId = itemMeta?.categoryId ?? dominantLine.categoryId;
      const cat = this.categoryPost.get(catId);
      const betaPost = this.getBatchBetaPosterior(govSt);
      const isMultiItemOnStation = curUnitDurs.length > 1 && curExtraSum > 1.2;
      const otherStationsWork = STATION_ORDER.filter((st) => st !== govSt).reduce(
        (maxW, st) => Math.max(maxW, open.nominalStationWork[st]),
        0
      );
      const clearlyDominates = otherStationsWork === 0 || open.nominalStationWork[govSt] >= otherStationsWork + 1.5;
      const queueCleanWeight = 1 / (1 + 0.25 * open.inferredQueueWaitAtArrival);
      const expectedGovCur = curMaxItem + betaPost.mean * curExtraSum;
      const residual = clamp2(estActivePrep - expectedGovCur, -6.5, 8.5) * robustWeight * queueCleanWeight;
      const catObs = cat?.obsCount ?? 0;
      const domObs = this.itemObsCount.get(dominantLine.itemId) ?? 0;
      const speedStable = Math.abs(currentSpeed - open.speedAtArrival) < 0.14;
      if (isMultiItemOnStation && clearlyDominates && robustWeight > 0.85 && !isSuspectedBatchBump && open.inferredQueueWaitAtArrival < 4 && speedStable && (catObs >= 3.5 || domObs >= 2.5)) {
        const closeness = curSecondItem / Math.max(1.5, curMaxItem);
        const orderStatShift = closeness > 0.5 ? 0.45 * this.inferredCv * (1 - betaPost.mean) * curSecondItem * Math.min(1, (closeness - 0.45) / 0.55) : 0;
        const yBeta = clamp2(
          (estActivePrep - curMaxItem - orderStatShift) / Math.max(1.2, curExtraSum),
          0.05,
          0.98
        );
        const signalScale = clamp2(curExtraSum / 4.5, 0.5, 2.2);
        const rBeta = 0.14 / signalScale * (1 + 0.35 * open.inferredQueueWaitAtArrival);
        const gBeta = betaPost.variance / (betaPost.variance + rBeta);
        betaPost.mean = clamp2(betaPost.mean + gBeta * (yBeta - betaPost.mean), 0.12, 0.92);
        betaPost.variance = Math.max(25e-4, (1 - gBeta) * betaPost.variance);
        betaPost.obsCount += 1;
      }
      const batchDivisor = 1 + betaPost.mean * (curExtraSum / Math.max(2, curMaxItem));
      const modSumExpected = dominantLine.modifiers.reduce(
        (acc, mId) => acc + (this.modMean.get(mId) ?? 0),
        0
      );
      const itemShareFrac = hasMods ? 0.58 : isMultiItemOnStation ? 0.55 : 1;
      const impliedItemDur = clamp2(
        (expectedGovCur + residual * itemShareFrac) / Math.max(1, batchDivisor) - modSumExpected,
        1.8,
        19
      );
      const prevN = this.itemObsCount.get(dominantLine.itemId) ?? 0;
      const prevSum = this.itemObsSum.get(dominantLine.itemId) ?? 0;
      const obsWeight = (isMultiItemOnStation ? 0.45 : 1) * robustWeight * queueCleanWeight;
      if (obsWeight > 0.12) {
        this.itemObsCount.set(dominantLine.itemId, prevN + obsWeight);
        this.itemObsSum.set(dominantLine.itemId, prevSum + impliedItemDur * obsWeight);
      }
      if (cat && obsWeight > 0.18) {
        const nextCatN = cat.obsCount + obsWeight;
        const lr = obsWeight / Math.min(24, nextCatN + 1.4);
        cat.mean = clamp2(cat.mean + lr * (impliedItemDur - cat.mean), 2, 16);
        cat.variance = Math.max(0.8, cat.variance * 0.96 + 0.04 * (impliedItemDur - cat.mean) ** 2);
        cat.obsCount = nextCatN;
      }
      if (hasMods && robustWeight > 0.35 && queueCleanWeight > 0.35) {
        const modResidualPerMod = residual * 0.72 / dominantLine.modifiers.length;
        for (const mId of dominantLine.modifiers) {
          const curMean = this.modMean.get(mId) ?? 0;
          const curVar = this.modVar.get(mId) ?? 2.8;
          const curN = this.modCount.get(mId) ?? 0;
          const obsVar = 2.1 / Math.max(0.25, robustWeight * queueCleanWeight);
          const gain = curVar / (curVar + obsVar);
          const nextMean = clamp2(curMean + gain * modResidualPerMod, -0.4, 7.5);
          this.modMean.set(mId, nextMean);
          this.modVar.set(mId, Math.max(0.14, (1 - gain) * curVar));
          this.modCount.set(mId, curN + 1);
        }
      }
    }
    getLatentSpeedState(nowMin) {
      const { speed, logS, logSSd } = this.getEffectiveSpeedEstimate(nowMin);
      return {
        speed,
        low: Math.exp(logS - 1.645 * logSSd),
        high: Math.exp(logS + 1.645 * logSSd)
      };
    }
    getPosteriorSnapshot() {
      const rows = [];
      for (const item of this.catalog.staticItems) {
        const gt = this.catalog.gtMap.get(item.id);
        const post = this.getItemPosterior(item.id);
        const ciHalf = 1.645 * post.sd * 0.65;
        rows.push({
          kind: "item",
          id: item.id,
          name: item.name,
          categoryOrStation: this.catalog.id === "longtail_54" ? `${STATIONS[item.station].shortName} \xB7 ${item.categoryName}` : STATIONS[item.station].shortName,
          observations: Math.round(post.obs),
          trueMeanMin: gt.trueMeanMin,
          inferredMeanMin: post.mean,
          ciLowMin: Math.max(1, post.mean - ciHalf),
          ciHighMin: post.mean + ciHalf,
          absErrorMin: Math.abs(post.mean - gt.trueMeanMin),
          priorMeanMin: this.itemPriorMean.get(item.id) ?? 6.8,
          unit: "min"
        });
      }
      for (const mod of MODIFIERS_STATIC) {
        const gt = MOD_GT_MAP.get(mod.id);
        const post = this.getModifierPosterior(mod.id);
        const ciHalf = 1.645 * post.sd;
        rows.push({
          kind: "modifier",
          id: mod.id,
          name: mod.name,
          categoryOrStation: "Modifier",
          observations: post.obs,
          trueMeanMin: gt.trueAddMin,
          inferredMeanMin: post.mean,
          ciLowMin: Math.max(-0.5, post.mean - ciHalf),
          ciHighMin: post.mean + ciHalf,
          absErrorMin: Math.abs(post.mean - gt.trueAddMin),
          priorMeanMin: 0,
          unit: "min"
        });
      }
      for (const st of STATION_ORDER) {
        const meta = STATIONS[st];
        const post = this.getBatchBetaPosterior(st);
        const ciHalf = 1.645 * Math.sqrt(post.variance);
        rows.push({
          kind: "batching",
          id: `beta_${st}`,
          name: `${meta.name} (\u03B2_${st})`,
          categoryOrStation: meta.shortName,
          observations: post.obsCount,
          trueMeanMin: meta.trueBatchBeta,
          inferredMeanMin: post.mean,
          ciLowMin: Math.max(0, post.mean - ciHalf),
          ciHighMin: Math.min(1.1, post.mean + ciHalf),
          absErrorMin: Math.abs(post.mean - meta.trueBatchBeta),
          priorMeanMin: 0.45,
          unit: "ratio"
        });
      }
      return rows;
    }
  };
  var FullInfoStaffingQueueEstimator = class {
    constructor(seed) {
      this.rng = new SeededRng(seed ^ 10368889);
    }
    predict(arrival, telemetry) {
      const stationItems = { grill: [], fryer: [], cold: [] };
      for (const line of arrival.items) {
        const gt = MENU_GT_MAP.get(line.itemId);
        let modAdd = 0;
        for (const mId of line.modifiers) {
          modAdd += MOD_GT_MAP.get(mId)?.nominalAddMin ?? 0;
        }
        const nomItem = gt.nominalRecipeMin + modAdd;
        for (let q = 0; q < line.quantity; q++) {
          stationItems[gt.station].push(nomItem);
        }
      }
      const activeStations = [];
      const nomStationWork = { grill: 0, fryer: 0, cold: 0 };
      for (const st of STATION_ORDER) {
        const arr = stationItems[st];
        if (arr.length === 0) continue;
        activeStations.push(st);
        arr.sort((a, b) => b - a);
        let work = arr[0];
        const nomBeta = STATIONS[st].nominalBatchBeta;
        for (let i = 1; i < arr.length; i++) work += nomBeta * arr[i];
        nomStationWork[st] = work;
      }
      const s = telemetry.trueSpeedMultiplier;
      const stSpeed = (st) => telemetry.stationSpeedMultiplier?.[st] ?? s;
      const totalQty = arrival.items.reduce((acc, it) => acc + it.quantity, 0);
      const passBase = 1.8 + 0.25 * totalQty + (arrival.channel === "delivery_3p" ? 0.35 : 0);
      const sampleRng = this.rng.fork(arrival.orderNumber * 6151 + 71);
      const numSamples = 40;
      const samples = new Array(numSamples);
      let govSt = activeStations[0] ?? "grill";
      let bestFinish = -1;
      for (const st of activeStations) {
        const f = telemetry.stationQueueWaitMin[st] + nomStationWork[st] / stSpeed(st);
        if (f > bestFinish) {
          bestFinish = f;
          govSt = st;
        }
      }
      for (let m = 0; m < numSamples; m++) {
        let maxFinish = 0;
        for (const st of activeStations) {
          const qWait = telemetry.stationQueueWaitMin[st];
          const prepDraw = sampleRng.logNormal(nomStationWork[st] / stSpeed(st), 0.24);
          const f = qWait + prepDraw;
          if (f > maxFinish) maxFinish = f;
        }
        const passDraw = sampleRng.logNormal(passBase / Math.sqrt(s), 0.24);
        samples[m] = Math.max(2, maxFinish + passDraw);
      }
      samples.sort((a, b) => a - b);
      let mean = 0;
      for (let i = 0; i < numSamples; i++) mean += samples[i];
      mean /= numSamples;
      let sq = 0;
      for (let i = 0; i < numSamples; i++) sq += (samples[i] - mean) ** 2;
      const sd = Math.sqrt(sq / (numSamples - 1));
      const p50 = quantileSorted(samples, 0.5);
      return {
        modelId: "full_info_staffing",
        pointMin: p50,
        p50,
        p70: quantileSorted(samples, 0.7),
        p80: quantileSorted(samples, 0.8),
        p90: quantileSorted(samples, 0.9),
        p95: quantileSorted(samples, 0.95),
        meanMin: mean,
        sdMin: sd,
        diagnostics: {
          inferredQueueWaitMin: telemetry.stationQueueWaitMin[govSt],
          inferredPrepBottleneckMin: nomStationWork[govSt] / s,
          inferredPassMin: passBase / Math.sqrt(s),
          inferredSpeed: s,
          inferredSpeedLow: s,
          inferredSpeedHigh: s,
          governingStation: govSt,
          epistemicSdMin: 0.4,
          aleatoricSdMin: sd
        }
      };
    }
    predictTypicalOnlineQuote(telemetry, probeIndex) {
      const probeOrder = {
        orderId: `fi_probe_${probeIndex}`,
        orderNumber: 95e3 + probeIndex,
        arrivedAtMin: telemetry.timestampMin,
        channel: "delivery_3p",
        platform: "DoorDash",
        items: [
          { itemId: "smash_burger", categoryId: "grill_mains", station: "grill", quantity: 1, modifiers: [] },
          { itemId: "truffle_fries", categoryId: "fryer_oven", station: "fryer", quantity: 1, modifiers: [] }
        ]
      };
      const fc = this.predict(probeOrder, telemetry);
      return { p50: fc.p50, p80: fc.p80 };
    }
  };
  var TheoreticalOracleEstimator = class {
    constructor(seed, cookNoiseMultiplier = 1, refireRate = 0, adversarialRealism = false) {
      this.rng = new SeededRng(seed ^ 3960563);
      this.cookNoiseMultiplier = cookNoiseMultiplier;
      this.refireRate = refireRate;
      this.adversarialRealism = adversarialRealism;
    }
    predict(arrival, telemetry) {
      const stationItems = {
        grill: [],
        fryer: [],
        cold: []
      };
      for (const line of arrival.items) {
        const gt = MENU_GT_MAP.get(line.itemId);
        let modAdd = 0;
        for (const mId of line.modifiers) {
          modAdd += computePhysicalModifierAdd(mId, gt.trueMeanMin, this.adversarialRealism);
        }
        const trueMean = gt.trueMeanMin + modAdd;
        const trueCv = gt.trueCv * this.cookNoiseMultiplier;
        for (let q = 0; q < line.quantity; q++) {
          stationItems[gt.station].push({ mean: trueMean, cv: trueCv });
        }
      }
      const activeStations = [];
      for (const st of STATION_ORDER) {
        if (stationItems[st].length > 0) activeStations.push(st);
      }
      const s = telemetry.trueSpeedMultiplier;
      const stSpeed = (st) => telemetry.stationSpeedMultiplier?.[st] ?? s;
      const totalQty = arrival.items.reduce((acc, it) => acc + it.quantity, 0);
      const passBase = (this.adversarialRealism ? 2.1 : 1.8) + 0.25 * totalQty + (arrival.channel === "delivery_3p" ? this.adversarialRealism ? 0.65 : 0.35 : 0);
      const sampleRng = this.rng.fork(arrival.orderNumber * 8191 + 29);
      const numSamples = 48;
      const samples = new Array(numSamples);
      for (let m = 0; m < numSamples; m++) {
        let maxFinish = 0;
        for (const st of activeStations) {
          const list = stationItems[st];
          const draws = list.map((x) => sampleRng.logNormal(x.mean, x.cv));
          draws.sort((a, b) => b - a);
          let work = draws[0];
          const trueBeta = STATIONS[st].trueBatchBeta;
          for (let i = 1; i < draws.length; i++) work += trueBeta * draws[i];
          const finish = telemetry.stationQueueWaitMin[st] + work / stSpeed(st);
          if (finish > maxFinish) maxFinish = finish;
        }
        const refireDraw = this.refireRate > 0 && sampleRng.next() < this.refireRate ? sampleRng.logNormal(6.5, 0.34) : 0;
        let noteHold = 0;
        if (this.adversarialRealism) {
          if (sampleRng.next() < 0.085) noteHold += 2.5 + sampleRng.next() * 4.5;
          if (arrival.channel === "dine_in" && arrival.items.length >= 2 && sampleRng.next() < 0.1) {
            noteHold += 4 + sampleRng.next() * 5;
          }
        }
        const passDraw = sampleRng.logNormal(
          passBase / Math.sqrt(s),
          this.adversarialRealism ? 0.35 : 0.24
        );
        samples[m] = Math.max(2, maxFinish + refireDraw + noteHold + passDraw);
      }
      samples.sort((a, b) => a - b);
      let mean = 0;
      for (let i = 0; i < numSamples; i++) mean += samples[i];
      mean /= numSamples;
      let sq = 0;
      for (let i = 0; i < numSamples; i++) sq += (samples[i] - mean) ** 2;
      const sd = Math.sqrt(sq / (numSamples - 1));
      const p50 = quantileSorted(samples, 0.5);
      return {
        modelId: "oracle",
        pointMin: p50,
        p50,
        p70: quantileSorted(samples, 0.7),
        p80: quantileSorted(samples, 0.8),
        p90: quantileSorted(samples, 0.9),
        p95: quantileSorted(samples, 0.95),
        meanMin: mean,
        sdMin: sd
      };
    }
  };

  // src/engine/simulator.ts
  function getTrueSpeedAtTime(tMin, shiftStartMin, shiftEndMin, shiftDropFactor) {
    if (Math.abs(shiftDropFactor - 1) < 5e-3) return 1;
    if (tMin < shiftStartMin) return 1;
    if (tMin < shiftStartMin + 2.5) {
      const u = (tMin - shiftStartMin) / 2.5;
      return 1 + (shiftDropFactor - 1) * u;
    }
    if (tMin <= shiftEndMin) return shiftDropFactor;
    if (tMin < shiftEndMin + 6) {
      const u = (tMin - shiftEndMin) / 6;
      return shiftDropFactor + (1 - shiftDropFactor) * u;
    }
    return 1;
  }
  function getTrueStationSpeedsAtTime(tMin, shiftStartMin, shiftEndMin, shiftDropFactor, adversarialRealism) {
    const baseS = getTrueSpeedAtTime(tMin, shiftStartMin, shiftEndMin, shiftDropFactor);
    if (!adversarialRealism) {
      return { grill: baseS, fryer: baseS, cold: baseS };
    }
    const dropMag = 1 - baseS;
    const waveG = 0.07 * Math.sin(tMin * 0.055);
    const waveF = 0.07 * Math.cos(tMin * 0.047 + 1.1);
    const waveC = 0.05 * Math.sin(tMin * 0.062 + 2.4);
    return {
      grill: Math.max(0.45, Math.min(1.22, 1 - dropMag * 1.45 + waveG)),
      fryer: Math.max(0.52, Math.min(1.22, 1 - dropMag * 0.72 + waveF)),
      cold: Math.max(0.75, Math.min(1.25, 1.04 - dropMag * 0.12 + waveC))
    };
  }
  function generateDemandTape(config) {
    const rng = new SeededRng(config.seed);
    const avgRatePerMin = config.baseArrivalRatePerHr / 60 * (1 + 0.35 * (config.burstIntensity - 1));
    const approxHorizonMin = Math.max(90, config.totalProspectiveOrders / Math.max(0.25, avgRatePerMin));
    const burstStartMin = approxHorizonMin * config.burstStartFrac;
    const burstEndMin = approxHorizonMin * config.burstEndFrac;
    const shiftStartMin = approxHorizonMin * config.shiftDropStartFrac;
    const shiftEndMin = approxHorizonMin * config.shiftDropEndFrac;
    const catalog = getMenuCatalog(config.menuProfile, config.adversarialRealism);
    const itemWeights = catalog.groundTruth.map((m) => m.popularityWeight);
    const tape = [];
    const lastSkuDropAt = {};
    let t = 0.8;
    for (let i = 0; i < config.totalProspectiveOrders; i++) {
      const inBurst = t >= burstStartMin && t <= burstEndMin;
      let mult = 1;
      if (inBurst) {
        const mid = 0.5 * (burstStartMin + burstEndMin);
        const halfSpan = Math.max(1, 0.5 * (burstEndMin - burstStartMin));
        const dist = Math.abs(t - mid) / halfSpan;
        mult = 1 + (config.burstIntensity - 1) * (0.55 + 0.45 * Math.cos(dist * Math.PI * 0.5));
      }
      const ratePerMin = config.baseArrivalRatePerHr / 60 * mult;
      t += rng.exponential(ratePerMin);
      const uCh = rng.next();
      let channel;
      let platform;
      if (uCh < config.onlineShare * 0.68) {
        channel = "delivery_3p";
        platform = rng.next() < 0.56 ? "DoorDash" : "UberEats";
      } else if (uCh < config.onlineShare) {
        channel = "pickup_online";
        platform = "Direct Online";
      } else {
        channel = "dine_in";
        platform = "Dine-In";
      }
      const uSize = rng.next();
      const numLines = uSize < 0.22 ? 1 : uSize < 0.64 ? 2 : uSize < 0.89 ? 3 : 4;
      const items = [];
      const usedIds = /* @__PURE__ */ new Set();
      const stationDraws = { grill: [], fryer: [], cold: [] };
      let itemTrueSumMin = 0;
      let modifierTrueAddMin = 0;
      for (let k = 0; k < numLines; k++) {
        let picked = rng.weightedPick(catalog.groundTruth, itemWeights);
        if (usedIds.has(picked.id) && k < 3) {
          picked = rng.weightedPick(catalog.groundTruth, itemWeights);
        }
        usedIds.add(picked.id);
        const qty = rng.next() < 0.16 ? 2 : 1;
        const modifiers = [];
        for (const mod of MODIFIERS_GROUND_TRUTH) {
          if (!mod.appliesToStations.includes(picked.station)) continue;
          const pAttach = Math.min(0.65, mod.frequency * config.modifierIntensity);
          if (rng.next() < pAttach && modifiers.length < 2) {
            modifiers.push(mod.id);
          }
        }
        const staticMeta = catalog.staticMap.get(picked.id);
        items.push({
          itemId: picked.id,
          categoryId: staticMeta.categoryId,
          station: staticMeta.station,
          quantity: qty,
          modifiers
        });
        let modAdd = 0;
        for (const mId of modifiers) {
          modAdd += computePhysicalModifierAdd(mId, picked.trueMeanMin, config.adversarialRealism);
        }
        itemTrueSumMin += picked.trueMeanMin * qty;
        modifierTrueAddMin += modAdd * qty;
        for (let q = 0; q < qty; q++) {
          let draw = rng.logNormal(
            picked.trueMeanMin + modAdd,
            picked.trueCv * config.cookNoiseMultiplier
          );
          if (config.adversarialRealism && picked.station !== "cold" && lastSkuDropAt[picked.id] !== void 0 && t - lastSkuDropAt[picked.id] <= 1.8) {
            draw *= 0.68;
          }
          stationDraws[picked.station].push(draw);
        }
        lastSkuDropAt[picked.id] = t;
      }
      const stationBaseWorkMin = { grill: 0, fryer: 0, cold: 0 };
      for (const st of STATION_ORDER) {
        const arr = stationDraws[st];
        if (arr.length === 0) continue;
        arr.sort((a, b) => b - a);
        let work = arr[0];
        const trueBeta = STATIONS[st].trueBatchBeta;
        for (let j = 1; j < arr.length; j++) work += trueBeta * arr[j];
        stationBaseWorkMin[st] = work;
      }
      const totalQty = items.reduce((acc, it) => acc + it.quantity, 0);
      const passMean = (config.adversarialRealism ? 2.1 : 1.8) + 0.25 * totalQty + (channel === "delivery_3p" ? config.adversarialRealism ? 0.65 : 0.35 : 0);
      const passBaseWorkMin = rng.logNormal(passMean, config.adversarialRealism ? 0.35 : 0.24);
      let unobservedNoteHoldMin = 0;
      if (config.adversarialRealism) {
        if (rng.next() < 0.085) {
          unobservedNoteHoldMin += 2.5 + rng.next() * 4.5;
        }
        if (channel === "dine_in" && numLines >= 2 && rng.next() < 0.1) {
          unobservedNoteHoldMin += 4 + rng.next() * 5;
        }
      }
      const refireAddedMin = config.refireRate > 0 && rng.next() < config.refireRate ? rng.logNormal(6.5, 0.34) : 0;
      let kdsBumpDelayMin = 0;
      let kdsWasBatchBumped = false;
      let kdsWasPrematureBump = false;
      let kdsPrematureFactor = 1;
      const uKds = rng.next();
      if (config.prematureBumpRate > 0 && uKds < config.prematureBumpRate) {
        kdsWasPrematureBump = true;
        kdsPrematureFactor = 0.36 + rng.next() * 0.28;
      } else if (config.kdsBumpNoiseRate > 0 && uKds < config.prematureBumpRate + config.kdsBumpNoiseRate) {
        if (rng.next() < 0.62) {
          kdsBumpDelayMin = 3.5 + rng.next() * 6.5;
        } else {
          kdsWasBatchBumped = true;
          kdsBumpDelayMin = 1.6 + rng.next() * 3.4;
        }
      }
      tape.push({
        rawIndex: i,
        orderId: `ORD-${String(1001 + i)}`,
        arrivedAtMin: t,
        channel,
        platform,
        items,
        stationBaseWorkMin,
        passBaseWorkMin,
        itemTrueSumMin,
        modifierTrueAddMin,
        refireAddedMin,
        unobservedNoteHoldMin,
        kdsBumpDelayMin,
        kdsWasBatchBumped,
        kdsWasPrematureBump,
        kdsPrematureFactor
      });
    }
    return {
      tape,
      burstWindowMin: [burstStartMin, burstEndMin],
      shiftDropWindowMin: [shiftStartMin, shiftEndMin],
      approxHorizonMin
    };
  }
  function buildErrorAttribution(actualMin, bayesianForecast, gt, oracleP50, orderNumber) {
    const totalResidualMin = actualMin - bayesianForecast.p50;
    const diag = bayesianForecast.diagnostics;
    if (!diag) {
      return {
        totalResidualMin,
        staffingShiftErrorMin: 0,
        queueBurstErrorMin: 0,
        itemModUncertaintyMin: 0,
        irreducibleNoiseMin: totalResidualMin,
        primaryCause: "On Target",
        narrative: "Prediction aligned closely with realized completion time."
      };
    }
    const irreducibleNoiseMin = actualMin - oracleP50;
    const systematicGap = oracleP50 - bayesianForecast.p50;
    const govSt = gt.governingStation;
    const truePrepAtTrueS = gt.stationPrepMin[govSt];
    const speedRatioDiff = diag.inferredSpeed / Math.max(0.3, gt.trueSpeedAvgDuringCook) - 1;
    const rawStaffErr = truePrepAtTrueS * speedRatioDiff;
    const rawQueueErr = gt.stationWaitMin[govSt] - diag.inferredQueueWaitMin;
    const rawItemErr = systematicGap - rawStaffErr - rawQueueErr;
    const rawSum = rawStaffErr + rawQueueErr + rawItemErr;
    const adj = Math.abs(rawSum) > 0.01 ? systematicGap / rawSum : 1;
    const staffingShiftErrorMin = Math.abs(rawStaffErr) > 0.05 ? rawStaffErr * Math.min(1.5, Math.max(0.5, adj)) : rawStaffErr;
    const queueBurstErrorMin = Math.abs(rawQueueErr) > 0.05 ? rawQueueErr * Math.min(1.5, Math.max(0.5, adj)) : rawQueueErr;
    const itemModUncertaintyMin = systematicGap - staffingShiftErrorMin - queueBurstErrorMin;
    const absRes = Math.abs(totalResidualMin);
    if (absRes < 1.35) {
      return {
        totalResidualMin,
        staffingShiftErrorMin,
        queueBurstErrorMin,
        itemModUncertaintyMin,
        irreducibleNoiseMin,
        primaryCause: "On Target",
        narrative: `Landed within ${absRes.toFixed(1)}m of P50 median; ${STATIONS[govSt].shortName} governed completion cleanly.`
      };
    }
    const candidates = [
      {
        cause: "Staffing / Speed Shift",
        mag: Math.abs(staffingShiftErrorMin),
        text: `Kitchen throughput was ${Math.round(gt.trueSpeedAvgDuringCook * 100)}% while ReadyWindow inferred ${Math.round(diag.inferredSpeed * 100)}%, shifting cook time by ${staffingShiftErrorMin >= 0 ? "+" : ""}${staffingShiftErrorMin.toFixed(1)}m.`
      },
      {
        cause: "Arrival Burst / Queue",
        mag: Math.abs(queueBurstErrorMin),
        text: `Physical ${STATIONS[govSt].shortName} queue wait (${gt.stationWaitMin[govSt].toFixed(1)}m) diverged from inferred virtual backlog (${diag.inferredQueueWaitMin.toFixed(1)}m) during concurrent ticket congestion.`
      },
      {
        cause: "Item & Modifier Cold-Start",
        mag: Math.abs(itemModUncertaintyMin),
        text: orderNumber < 35 ? `Early cold-start ticket (#${orderNumber}): item & modifier posteriors were still converging from category priors.` : `Modifier or multi-item prep estimate on ${STATIONS[govSt].shortName} diverged by ${itemModUncertaintyMin >= 0 ? "+" : ""}${itemModUncertaintyMin.toFixed(1)}m.`
      },
      {
        cause: "Cooking Variance",
        mag: Math.abs(irreducibleNoiseMin),
        text: gt.refireAddedMin > 0.5 ? `Mid-cook refire / dropped-plate anomaly added +${gt.refireAddedMin.toFixed(1)}m on ${STATIONS[govSt].shortName}, creating a heavy-tailed surprise beyond even the Oracle floor.` : `Intrinsic right-skewed cooking and expediting variance on ${STATIONS[govSt].shortName} accounted for ${irreducibleNoiseMin >= 0 ? "+" : ""}${irreducibleNoiseMin.toFixed(1)}m beyond even the Oracle floor.`
      }
    ];
    candidates.sort((a, b) => b.mag - a.mag);
    const top = candidates[0];
    return {
      totalResidualMin,
      staffingShiftErrorMin,
      queueBurstErrorMin,
      itemModUncertaintyMin,
      irreducibleNoiseMin,
      primaryCause: top.cause,
      narrative: top.text
    };
  }
  function runClosedLoopSimulation(tape, config, burstWindowMin, shiftDropWindowMin, throttleOverride, recordFullTrace = true, offlinePriors) {
    const throttleEnabled = throttleOverride ? throttleOverride.enabled : config.throttleEnabled;
    const triggerModel = throttleOverride ? throttleOverride.triggerModel : config.triggerModel;
    const pauseThresholdMin = throttleOverride ? throttleOverride.pauseThresholdMin : config.pauseThresholdMin;
    const resumeThresholdMin = pauseThresholdMin * config.resumeRatio;
    const physServers = getPhysicalStationServers(config.adversarialRealism);
    const stationServerFree = {
      grill: Array(physServers.grill).fill(0),
      fryer: Array(physServers.fryer).fill(0),
      cold: Array(physServers.cold).fill(0)
    };
    const staticEst = new StaticQuoteEstimator(16);
    const rollingEst = new RollingMeanEstimator(20);
    const itemSumEst = new AdditiveItemSumEstimator();
    const bayesianEst = new ReadyWindowBayesianEstimator(
      config.seed,
      config.useOfflinePriors ? offlinePriors : void 0,
      config.menuProfile,
      config.adversarialRealism
    );
    const fullInfoEst = new FullInfoStaffingQueueEstimator(config.seed);
    const oracleEst = new TheoreticalOracleEstimator(
      config.seed,
      config.cookNoiseMultiplier,
      config.refireRate,
      config.adversarialRealism
    );
    const pendingBumps = [];
    const orders = [];
    const throttledOrders = [];
    const pauseWindows = [];
    const posEventLog = [];
    const throughputSeries = [];
    let isOnlinePaused = false;
    let currentPauseStartMin = 0;
    let currentPauseTriggerQuote = 0;
    let currentPauseDiverted = 0;
    let acceptedCount = 0;
    let maxBacklog = 0;
    let probeCounter = 0;
    const getTelemetrySnapshot = (tMin) => {
      const stSpeeds = getTrueStationSpeedsAtTime(
        tMin,
        shiftDropWindowMin[0],
        shiftDropWindowMin[1],
        config.shiftDropFactor,
        config.adversarialRealism
      );
      const avgSpeed = stSpeeds.grill * 0.44 + stSpeeds.fryer * 0.38 + stSpeeds.cold * 0.18;
      const stationQueueWaitMin = { grill: 0, fryer: 0, cold: 0 };
      const stationActiveCount = { grill: 0, fryer: 0, cold: 0 };
      for (const st of STATION_ORDER) {
        const servers = stationServerFree[st];
        stationQueueWaitMin[st] = Math.max(0, Math.min(...servers) - tMin);
        stationActiveCount[st] = servers.filter((freeT) => freeT > tMin).length;
      }
      return {
        timestampMin: tMin,
        trueSpeedMultiplier: avgSpeed,
        stationSpeedMultiplier: stSpeeds,
        stationQueueWaitMin,
        stationActiveCount,
        stationServers: { ...physServers }
      };
    };
    const evaluateGateQuote = (tMin, telemetry) => {
      probeCounter += 1;
      if (triggerModel === "rolling_mean") {
        return rollingEst.predict().p50;
      }
      if (triggerModel === "full_info_p80") {
        return fullInfoEst.predictTypicalOnlineQuote(telemetry, probeCounter).p80;
      }
      const bayesProbe = bayesianEst.predictTypicalOnlineQuote(tMin, probeCounter);
      return triggerModel === "bayesian_p50" ? bayesProbe.p50 : bayesProbe.p80;
    };
    const flushBumpsUpTo = (tLimit) => {
      pendingBumps.sort((a, b) => a.observedBumpedAtMin - b.observedBumpedAtMin);
      while (pendingBumps.length > 0 && pendingBumps[0].observedBumpedAtMin <= tLimit) {
        const bump = pendingBumps.shift();
        const posBump = {
          orderId: bump.orderId,
          completedAtMin: bump.observedBumpedAtMin,
          actualDurationMin: bump.observedPosDurationMin
        };
        rollingEst.observeBump(posBump);
        itemSumEst.observeBump(posBump);
        bayesianEst.observeBump(posBump);
        if (recordFullTrace) {
          const delay = bump.observedBumpedAtMin - bump.trueCompletedAtMin;
          posEventLog.push({
            eventType: "order_bumped",
            timestampMin: bump.observedBumpedAtMin,
            orderId: bump.orderId,
            detail: delay < -0.5 ? `POS bumped in ${bump.observedPosDurationMin.toFixed(1)}m (Premature KDS ${delay.toFixed(1)}m)` : delay > 0.25 ? `POS bumped in ${bump.observedPosDurationMin.toFixed(1)}m (KDS delayed +${delay.toFixed(1)}m)` : `Bumped in ${bump.observedPosDurationMin.toFixed(1)}m`
          });
        }
      }
    };
    let lastSampledTime = -5;
    const sampleTelemetryTimeline = (tMin) => {
      if (!recordFullTrace || tMin - lastSampledTime < 1.8) return;
      lastSampledTime = tMin;
      const telemetry = getTelemetrySnapshot(tMin);
      const latent = bayesianEst.getLatentSpeedState(tMin);
      probeCounter += 1;
      const bayesProbe = bayesianEst.predictTypicalOnlineQuote(tMin, probeCounter);
      const fiProbe = fullInfoEst.predictTypicalOnlineQuote(telemetry, probeCounter);
      throughputSeries.push({
        timeMin: tMin,
        trueSpeed: telemetry.trueSpeedMultiplier,
        inferredSpeed: latent.speed,
        inferredSpeedLow: latent.low,
        inferredSpeedHigh: latent.high,
        activeBacklog: pendingBumps.length,
        liveBayesianP80Min: bayesProbe.p80,
        liveBayesianP50Min: bayesProbe.p50,
        liveRollingMeanMin: rollingEst.predict().p50,
        liveFullInfoP80Min: fiProbe.p80,
        isOnlinePaused
      });
    };
    for (let i = 0; i < tape.length; i++) {
      const raw = tape[i];
      const tArr = raw.arrivedAtMin;
      flushBumpsUpTo(tArr);
      const telemetry = getTelemetrySnapshot(tArr);
      if (throttleEnabled) {
        const gateQuote = evaluateGateQuote(tArr, telemetry);
        if (!isOnlinePaused && gateQuote >= pauseThresholdMin) {
          isOnlinePaused = true;
          currentPauseStartMin = tArr;
          currentPauseTriggerQuote = gateQuote;
          currentPauseDiverted = 0;
          if (recordFullTrace) {
            posEventLog.push({
              eventType: "online_paused",
              timestampMin: tArr,
              detail: `Online intake paused (${triggerModel} quote ${gateQuote.toFixed(1)}m \u2265 ${pauseThresholdMin}m)`
            });
          }
        } else if (isOnlinePaused && tArr - currentPauseStartMin >= 6 && gateQuote <= resumeThresholdMin) {
          isOnlinePaused = false;
          pauseWindows.push({
            startMin: currentPauseStartMin,
            endMin: tArr,
            triggerQuoteAtStartMin: currentPauseTriggerQuote,
            ordersDiverted: currentPauseDiverted
          });
          if (recordFullTrace) {
            posEventLog.push({
              eventType: "online_resumed",
              timestampMin: tArr,
              detail: `Online intake resumed (${gateQuote.toFixed(1)}m \u2264 ${resumeThresholdMin.toFixed(1)}m)`
            });
          }
        }
      }
      if (throttleEnabled && isOnlinePaused && raw.channel !== "dine_in") {
        currentPauseDiverted += 1;
        const triggerQuoteMin = evaluateGateQuote(tArr, telemetry);
        throttledOrders.push({
          orderId: raw.orderId,
          arrivedAtMin: tArr,
          channel: raw.channel,
          platform: raw.platform,
          items: raw.items,
          triggerQuoteMin,
          thresholdMin: pauseThresholdMin,
          reason: `Paused (${triggerQuoteMin.toFixed(1)}m quote exceeded ${pauseThresholdMin}m threshold)`
        });
        if (recordFullTrace) {
          posEventLog.push({
            eventType: "online_throttled",
            timestampMin: tArr,
            orderId: raw.orderId,
            channel: raw.channel,
            platform: raw.platform,
            detail: `${raw.platform} order diverted while online intake paused`
          });
        }
        sampleTelemetryTimeline(tArr);
        continue;
      }
      acceptedCount += 1;
      const posArrival = {
        orderId: raw.orderId,
        orderNumber: acceptedCount,
        arrivedAtMin: tArr,
        channel: raw.channel,
        platform: raw.platform,
        items: raw.items
      };
      if (recordFullTrace) {
        posEventLog.push({
          eventType: "order_arrived",
          timestampMin: tArr,
          orderId: raw.orderId,
          channel: raw.channel,
          platform: raw.platform,
          detail: `${raw.platform} \xB7 ${raw.items.length} item${raw.items.length > 1 ? "s" : ""}`
        });
      }
      const fcStatic = staticEst.predict();
      const fcRolling = rollingEst.predict();
      const fcItemSum = itemSumEst.predict(posArrival);
      const fcBayesian = bayesianEst.predict(posArrival, true);
      const fcFullInfo = fullInfoEst.predict(posArrival, telemetry);
      const fcOracle = oracleEst.predict(posArrival, telemetry);
      itemSumEst.observeArrival(posArrival);
      const forecasts = {
        static: fcStatic,
        rolling_mean: fcRolling,
        item_sum: fcItemSum,
        bayesian_queue: fcBayesian,
        full_info_staffing: fcFullInfo,
        oracle: fcOracle
      };
      const activeBacklogAtArrival = pendingBumps.length;
      if (activeBacklogAtArrival + 1 > maxBacklog) maxBacklog = activeBacklogAtArrival + 1;
      const stationWaitMin = { grill: 0, fryer: 0, cold: 0 };
      const stationPrepMin = { grill: 0, fryer: 0, cold: 0 };
      const stationFinishRelMin = { grill: 0, fryer: 0, cold: 0 };
      let maxStationFinishAbs = tArr;
      let governingStation = "grill";
      let maxStationRel = -1;
      let avgSpeedDuringCook = telemetry.trueSpeedMultiplier;
      for (const st of STATION_ORDER) {
        const baseWork = raw.stationBaseWorkMin[st];
        if (baseWork <= 0) continue;
        const servers = stationServerFree[st];
        let minIdx = 0;
        for (let sIdx = 1; sIdx < servers.length; sIdx++) {
          if (servers[sIdx] < servers[minIdx]) minIdx = sIdx;
        }
        const startAt = Math.max(tArr, servers[minIdx]);
        const wait = startAt - tArr;
        const sStart = getTrueStationSpeedsAtTime(
          startAt,
          shiftDropWindowMin[0],
          shiftDropWindowMin[1],
          config.shiftDropFactor,
          config.adversarialRealism
        )[st];
        const approxEnd = startAt + baseWork / Math.max(0.35, sStart);
        const sEnd = getTrueStationSpeedsAtTime(
          approxEnd,
          shiftDropWindowMin[0],
          shiftDropWindowMin[1],
          config.shiftDropFactor,
          config.adversarialRealism
        )[st];
        const sEff = 0.6 * sStart + 0.4 * sEnd;
        const prep = baseWork / Math.max(0.35, sEff);
        const finishAbs = startAt + prep;
        servers[minIdx] = finishAbs;
        stationWaitMin[st] = wait;
        stationPrepMin[st] = prep;
        stationFinishRelMin[st] = finishAbs - tArr;
        if (finishAbs - tArr > maxStationRel) {
          maxStationRel = finishAbs - tArr;
          governingStation = st;
          maxStationFinishAbs = finishAbs;
          avgSpeedDuringCook = sEff;
        }
      }
      const sPass = getTrueSpeedAtTime(
        maxStationFinishAbs,
        shiftDropWindowMin[0],
        shiftDropWindowMin[1],
        config.shiftDropFactor
      );
      const passHandoffMin = raw.passBaseWorkMin / Math.sqrt(Math.max(0.4, sPass));
      const completedAtMin = maxStationFinishAbs + raw.refireAddedMin + raw.unobservedNoteHoldMin + passHandoffMin;
      const actualDurationMin = completedAtMin - tArr;
      let observedBumpedAtMin = completedAtMin + raw.kdsBumpDelayMin;
      if (raw.kdsWasPrematureBump) {
        observedBumpedAtMin = tArr + Math.max(2, actualDurationMin * raw.kdsPrematureFactor);
      } else if (raw.kdsWasBatchBumped && pendingBumps.length > 0) {
        const anchor = pendingBumps[pendingBumps.length - 1].observedBumpedAtMin;
        if (anchor >= completedAtMin && anchor - completedAtMin <= 6.5) {
          observedBumpedAtMin = anchor + 0.08;
        }
      }
      const observedPosDurationMin = observedBumpedAtMin - tArr;
      pendingBumps.push({
        orderId: raw.orderId,
        trueCompletedAtMin: completedAtMin,
        observedBumpedAtMin,
        observedPosDurationMin
      });
      const publishedQuoteMin = fcBayesian[config.quoteQuantile];
      const quoteSignedErrorMin = actualDurationMin - publishedQuoteMin;
      const courierWaitMin = Math.max(0, quoteSignedErrorMin);
      const coldHoldMin = Math.max(0, -quoteSignedErrorMin);
      const groundTruth = {
        stationWaitMin,
        stationPrepMin,
        stationFinishRelMin,
        governingStation,
        passHandoffMin,
        totalDurationMin: actualDurationMin,
        trueSpeedAtArrival: telemetry.trueSpeedMultiplier,
        trueSpeedAvgDuringCook: avgSpeedDuringCook,
        activeBacklogAtArrival,
        itemTrueSumMin: raw.itemTrueSumMin,
        modifierTrueAddMin: raw.modifierTrueAddMin,
        refireAddedMin: raw.refireAddedMin,
        unobservedNoteHoldMin: raw.unobservedNoteHoldMin,
        kdsBumpDelayMin: observedBumpedAtMin - completedAtMin,
        kdsWasBatchBumped: raw.kdsWasBatchBumped,
        kdsWasPrematureBump: raw.kdsWasPrematureBump,
        observedPosDurationMin
      };
      const attribution = recordFullTrace ? buildErrorAttribution(actualDurationMin, fcBayesian, groundTruth, fcOracle.p50, acceptedCount) : {
        totalResidualMin: actualDurationMin - fcBayesian.p50,
        staffingShiftErrorMin: 0,
        queueBurstErrorMin: 0,
        itemModUncertaintyMin: 0,
        irreducibleNoiseMin: 0,
        primaryCause: "On Target",
        narrative: ""
      };
      orders.push({
        orderId: raw.orderId,
        orderNumber: acceptedCount,
        arrivedAtMin: tArr,
        completedAtMin,
        actualDurationMin,
        channel: raw.channel,
        platform: raw.platform,
        items: raw.items,
        publishedQuoteMin,
        quoteSignedErrorMin,
        courierWaitMin,
        coldHoldMin,
        isLateAtQuote: actualDurationMin > publishedQuoteMin,
        forecasts,
        groundTruth,
        attribution
      });
      sampleTelemetryTimeline(tArr);
    }
    const finalTime = pendingBumps.length > 0 ? Math.max(...pendingBumps.map((b) => b.observedBumpedAtMin)) + 1 : (tape[tape.length - 1]?.arrivedAtMin ?? 60) + 15;
    if (isOnlinePaused) {
      pauseWindows.push({
        startMin: currentPauseStartMin,
        endMin: finalTime,
        triggerQuoteAtStartMin: currentPauseTriggerQuote,
        ordersDiverted: currentPauseDiverted
      });
    }
    flushBumpsUpTo(finalTime + 10);
    sampleTelemetryTimeline(finalTime);
    return {
      orders,
      throttledOrders,
      pauseWindows,
      posEventLog,
      throughputSeries,
      posteriorSnapshot: bayesianEst.getPosteriorSnapshot(),
      serviceEndMin: finalTime,
      maxBacklog,
      robustDownweightedCount: bayesianEst.getRobustDownweightedCount()
    };
  }
  function computeBenchmarkMetrics(orders, shiftDropWindowMin) {
    const shockOrders = orders.filter(
      (o) => o.arrivedAtMin >= shiftDropWindowMin[0] && o.arrivedAtMin <= shiftDropWindowMin[0] + 18
    );
    const offPremiseOrders = orders.filter((o) => o.channel !== "dine_in");
    const rawMetrics = {};
    for (const mId of MODEL_ORDER) {
      const n = Math.max(1, orders.length);
      let absErrSum = 0;
      let sqErrSum = 0;
      let lateSumWhenLate = 0;
      let lateCount = 0;
      let holdP50Sum = 0;
      let holdP80Sum = 0;
      let onTime50 = 0;
      let onTime80 = 0;
      let onTime90 = 0;
      const lateResiduals = [];
      for (const o of orders) {
        const fc = o.forecasts[mId];
        const err = o.actualDurationMin - fc.p50;
        absErrSum += Math.abs(err);
        sqErrSum += err * err;
        if (err > 0) {
          lateSumWhenLate += err;
          lateCount += 1;
          lateResiduals.push(err);
        } else {
          holdP50Sum += -err;
          lateResiduals.push(0);
        }
        if (o.actualDurationMin <= fc.p50) onTime50 += 1;
        if (o.actualDurationMin <= fc.p80) onTime80 += 1;
        if (o.actualDurationMin <= fc.p90) onTime90 += 1;
        holdP80Sum += Math.max(0, fc.p80 - o.actualDurationMin);
      }
      lateResiduals.sort((a, b) => a - b);
      const shockMae = shockOrders.length > 0 ? shockOrders.reduce((acc, o) => acc + Math.abs(o.actualDurationMin - o.forecasts[mId].p50), 0) / shockOrders.length : absErrSum / n;
      const offPremMae = offPremiseOrders.length > 0 ? offPremiseOrders.reduce((acc, o) => acc + Math.abs(o.actualDurationMin - o.forecasts[mId].p50), 0) / offPremiseOrders.length : absErrSum / n;
      const onTimeAtP80Pct = onTime80 / n * 100;
      rawMetrics[mId] = {
        modelId: mId,
        maeMin: absErrSum / n,
        rmseMin: Math.sqrt(sqErrSum / n),
        p95LateMin: quantileSorted(lateResiduals, 0.95),
        meanLateWhenLateMin: lateCount > 0 ? lateSumWhenLate / lateCount : 0,
        meanColdHoldAtP50Min: holdP50Sum / n,
        meanColdHoldAtP80Min: holdP80Sum / n,
        onTimeAtP50Pct: onTime50 / n * 100,
        onTimeAtP80Pct,
        onTimeAtP90Pct: onTime90 / n * 100,
        p80CalibrationErrorPct: Math.abs(onTimeAtP80Pct - 80),
        oracleGapRecoveredPct: 0,
        // filled below
        shiftShockMaeMin: shockMae,
        offPremiseMaeMin: offPremMae
      };
    }
    const baselineMae = rawMetrics.rolling_mean.maeMin;
    const oracleMae = rawMetrics.oracle.maeMin;
    const denom = Math.max(0.15, baselineMae - oracleMae);
    for (const mId of MODEL_ORDER) {
      const recovered = (baselineMae - rawMetrics[mId].maeMin) / denom * 100;
      rawMetrics[mId].oracleGapRecoveredPct = Math.max(-50, Math.min(100, recovered));
    }
    return rawMetrics;
  }
  function computeConvergenceSeries(orders) {
    const series = [];
    const rollWindow = 18;
    const cumSums = {
      static: 0,
      rolling_mean: 0,
      item_sum: 0,
      bayesian_queue: 0,
      full_info_staffing: 0,
      oracle: 0
    };
    const rollQueues = {
      static: [],
      rolling_mean: [],
      item_sum: [],
      bayesian_queue: [],
      full_info_staffing: [],
      oracle: []
    };
    for (let i = 0; i < orders.length; i++) {
      const o = orders[i];
      const rollingMae = {};
      const cumulativeMae = {};
      for (const mId of MODEL_ORDER) {
        const ae = Math.abs(o.actualDurationMin - o.forecasts[mId].p50);
        cumSums[mId] += ae;
        rollQueues[mId].push(ae);
        if (rollQueues[mId].length > rollWindow) rollQueues[mId].shift();
        const rSum = rollQueues[mId].reduce((a, b) => a + b, 0);
        rollingMae[mId] = rSum / rollQueues[mId].length;
        cumulativeMae[mId] = cumSums[mId] / (i + 1);
      }
      if (i < 10 || i % 2 === 0 || i === orders.length - 1) {
        series.push({
          orderIndex: i + 1,
          timeMin: o.arrivedAtMin,
          rollingMae,
          cumulativeMae
        });
      }
    }
    return series;
  }
  function computeCalibrationBins(orders) {
    const targets = [
      { key: "p50", nominal: 50, label: "P50" },
      { key: "p70", nominal: 70, label: "P70" },
      { key: "p80", nominal: 80, label: "P80" },
      { key: "p90", nominal: 90, label: "P90" },
      { key: "p95", nominal: 95, label: "P95" }
    ];
    const evalOrders = orders.slice(Math.min(15, Math.floor(orders.length * 0.1)));
    const n = Math.max(1, evalOrders.length);
    return targets.map((t) => {
      const empirical = {};
      for (const mId of MODEL_ORDER) {
        let covered = 0;
        for (const o of evalOrders) {
          if (o.actualDurationMin <= o.forecasts[mId][t.key]) covered += 1;
        }
        empirical[mId] = covered / n * 100;
      }
      return {
        nominal: t.nominal,
        label: t.label,
        empirical
      };
    });
  }
  function summarizeThrottleRun(policyId, label, tierLabel, run, totalOnlineDemand, quoteQuantile) {
    const offPrem = run.orders.filter((o) => o.channel !== "dine_in");
    const dineIn = run.orders.filter((o) => o.channel === "dine_in");
    const offDurs = offPrem.map((o) => o.actualDurationMin).sort((a, b) => a - b);
    const dineDurs = dineIn.map((o) => o.actualDurationMin).sort((a, b) => a - b);
    const allDurs = run.orders.map((o) => o.actualDurationMin);
    const quoteModel = policyId === "rolling_mean" ? "rolling_mean" : policyId === "full_info_p80" ? "full_info_staffing" : "bayesian_queue";
    let offLateCount = 0;
    let offCourierWaitSum = 0;
    for (const o of offPrem) {
      const quote = o.forecasts[quoteModel][quoteQuantile];
      const wait = Math.max(0, o.actualDurationMin - quote);
      if (wait > 0) offLateCount += 1;
      offCourierWaitSum += wait;
    }
    const totalPauseMin = run.pauseWindows.reduce((acc, w) => acc + (w.endMin - w.startMin), 0);
    return {
      policyId,
      label,
      tierLabel,
      onlineDemandTotal: totalOnlineDemand,
      onlineAccepted: offPrem.length,
      onlineThrottled: run.throttledOrders.length,
      onlineRetainedPct: totalOnlineDemand > 0 ? offPrem.length / totalOnlineDemand * 100 : 100,
      totalPauseMin,
      pauseWindowCount: run.pauseWindows.length,
      offPremiseAvgDurationMin: offPrem.length > 0 ? offDurs.reduce((a, b) => a + b, 0) / offPrem.length : 0,
      offPremiseP95DurationMin: quantileSorted(offDurs, 0.95),
      offPremiseLateRatePct: offPrem.length > 0 ? offLateCount / offPrem.length * 100 : 0,
      offPremiseAvgCourierWaitMin: offPrem.length > 0 ? offCourierWaitSum / offPrem.length : 0,
      dineInAvgDurationMin: dineIn.length > 0 ? dineDurs.reduce((a, b) => a + b, 0) / dineIn.length : 0,
      dineInP95DurationMin: quantileSorted(dineDurs, 0.95),
      maxBacklogTickets: run.maxBacklog,
      maxDurationMin: allDurs.length > 0 ? Math.max(...allDurs) : 0
    };
  }
  function computeModelParetoFrontier(orders, modelId, lateCostWeight, offPremiseOnly = true) {
    const subset = offPremiseOnly ? orders.filter((o) => o.channel !== "dine_in") : orders;
    const evalSet = subset.length > 0 ? subset : orders;
    const n = Math.max(1, evalSet.length);
    const quantiles = [
      { q: 0.4, label: "P40", z: -0.253 },
      { q: 0.5, label: "P50", z: 0 },
      { q: 0.6, label: "P60", z: 0.253 },
      { q: 0.7, label: "P70", z: 0.524 },
      { q: 0.75, label: "P75", z: 0.674 },
      { q: 0.8, label: "P80", z: 0.842 },
      { q: 0.85, label: "P85", z: 1.036 },
      { q: 0.9, label: "P90", z: 1.282 },
      { q: 0.95, label: "P95", z: 1.645 }
    ];
    const getQuoteAtQ = (fc, q, z) => {
      if (modelId === "static") return fc.p50;
      if (q === 0.5) return fc.p50;
      if (q === 0.7) return fc.p70;
      if (q === 0.8) return fc.p80;
      if (q === 0.9) return fc.p90;
      if (q === 0.95) return fc.p95;
      if (q < 0.5) return Math.max(2, fc.p50 + z * fc.sdMin);
      if (q < 0.7) return fc.p50 + (q - 0.5) / 0.2 * (fc.p70 - fc.p50);
      if (q < 0.8) return fc.p70 + (q - 0.7) / 0.1 * (fc.p80 - fc.p70);
      if (q < 0.9) return fc.p80 + (q - 0.8) / 0.1 * (fc.p90 - fc.p80);
      return fc.p90 + (q - 0.9) / 0.05 * (fc.p95 - fc.p90);
    };
    return quantiles.map(({ q, label, z }) => {
      let lateCount = 0;
      let lateSum = 0;
      let coldSum = 0;
      for (const o of evalSet) {
        const quote = getQuoteAtQ(o.forecasts[modelId], q, z);
        const diff = o.actualDurationMin - quote;
        if (diff > 0) {
          lateCount += 1;
          lateSum += diff;
        } else {
          coldSum += -diff;
        }
      }
      const meanLateMin = lateSum / n;
      const meanColdHoldMin = coldSum / n;
      return {
        quantileLabel: label,
        quantileValue: q,
        lateRatePct: lateCount / n * 100,
        meanColdHoldMin,
        meanLateMin,
        compositeCost: lateCostWeight * meanLateMin + meanColdHoldMin
      };
    });
  }
  function runSimulationBundle(config, offlinePriors) {
    const { tape, burstWindowMin, shiftDropWindowMin } = generateDemandTape(config);
    const totalOnlineDemand = tape.filter((o) => o.channel !== "dine_in").length;
    const primary = runClosedLoopSimulation(
      tape,
      config,
      burstWindowMin,
      shiftDropWindowMin,
      void 0,
      true,
      offlinePriors
    );
    const cfNone = runClosedLoopSimulation(
      tape,
      config,
      burstWindowMin,
      shiftDropWindowMin,
      { enabled: false, triggerModel: "bayesian_p80", pauseThresholdMin: config.pauseThresholdMin },
      false,
      offlinePriors
    );
    const cfRolling = runClosedLoopSimulation(
      tape,
      config,
      burstWindowMin,
      shiftDropWindowMin,
      { enabled: true, triggerModel: "rolling_mean", pauseThresholdMin: config.pauseThresholdMin },
      false,
      offlinePriors
    );
    const cfBayesian = runClosedLoopSimulation(
      tape,
      config,
      burstWindowMin,
      shiftDropWindowMin,
      { enabled: true, triggerModel: "bayesian_p80", pauseThresholdMin: config.pauseThresholdMin },
      false,
      offlinePriors
    );
    const cfFullInfo = runClosedLoopSimulation(
      tape,
      config,
      burstWindowMin,
      shiftDropWindowMin,
      { enabled: true, triggerModel: "full_info_p80", pauseThresholdMin: config.pauseThresholdMin },
      false,
      offlinePriors
    );
    const throttleCounterfactuals = [
      summarizeThrottleRun(
        "none",
        "No Throttling (Accept All)",
        "Unprotected Baseline",
        cfNone,
        totalOnlineDemand,
        config.quoteQuantile
      ),
      summarizeThrottleRun(
        "rolling_mean",
        "Naive Rolling-Mean Gate",
        "Naive POS Rule",
        cfRolling,
        totalOnlineDemand,
        config.quoteQuantile
      ),
      summarizeThrottleRun(
        "bayesian_p80",
        "ReadyWindow P80 Gate",
        "Zero-Config POS Inference",
        cfBayesian,
        totalOnlineDemand,
        config.quoteQuantile
      ),
      summarizeThrottleRun(
        "full_info_p80",
        "Full-Info Staffing + Q Gate",
        "Full-Information Telemetry",
        cfFullInfo,
        totalOnlineDemand,
        config.quoteQuantile
      )
    ];
    const benchmarks = computeBenchmarkMetrics(primary.orders, shiftDropWindowMin);
    const convergenceSeries = computeConvergenceSeries(primary.orders);
    const calibrationBins = computeCalibrationBins(primary.orders);
    const noiseDiagnostics = {
      refireCount: primary.orders.filter((o) => o.groundTruth.refireAddedMin > 0.5).length,
      corruptedBumpCount: primary.orders.filter((o) => o.groundTruth.kdsBumpDelayMin > 0.25).length,
      batchBumpCount: primary.orders.filter((o) => o.groundTruth.kdsWasBatchBumped).length,
      prematureBumpCount: primary.orders.filter((o) => o.groundTruth.kdsWasPrematureBump).length,
      unobservedNoteCount: primary.orders.filter((o) => o.groundTruth.unobservedNoteHoldMin > 0.5).length,
      robustDownweightedCount: primary.robustDownweightedCount
    };
    return {
      config,
      serviceEndMin: primary.serviceEndMin,
      burstWindowMin,
      shiftDropWindowMin,
      orders: primary.orders,
      throttledOrders: primary.throttledOrders,
      pauseWindows: primary.pauseWindows,
      posEventLog: primary.posEventLog,
      throughputSeries: primary.throughputSeries,
      convergenceSeries,
      calibrationBins,
      posteriorSnapshot: primary.posteriorSnapshot,
      benchmarks,
      throttleCounterfactuals,
      noiseDiagnostics
    };
  }

  // src/engine/scalingSweep.ts
  var SWEEP_HISTORY_DAYS = [3, 7, 14, 30];
  var SWEEP_MENU_PROFILES = ["compact_14", "longtail_54"];
  var SWEEP_CACHE = /* @__PURE__ */ new Map();
  function getScalingSweepCacheKey(config) {
    return [
      config.presetId,
      config.seed,
      config.totalProspectiveOrders,
      config.baseArrivalRatePerHr,
      config.burstIntensity.toFixed(2),
      config.onlineShare.toFixed(2),
      config.shiftDropFactor.toFixed(2),
      config.cookNoiseMultiplier.toFixed(2),
      config.refireRate.toFixed(3),
      config.kdsBumpNoiseRate.toFixed(3),
      config.prematureBumpRate.toFixed(3),
      config.adversarialRealism ? 1 : 0,
      config.throttleEnabled ? 1 : 0,
      config.pauseThresholdMin,
      config.triggerModel,
      config.quoteQuantile
    ].join("|");
  }
  function calcFirstNMae(orders, n) {
    const slice = orders.slice(0, Math.min(n, orders.length));
    if (slice.length === 0) return 0;
    return slice.reduce(
      (acc, o) => acc + Math.abs(o.actualDurationMin - o.forecasts.bayesian_queue.p50),
      0
    ) / slice.length;
  }
  function runScalingSweep(config) {
    const cacheKey = getScalingSweepCacheKey(config);
    const cached = SWEEP_CACHE.get(cacheKey);
    if (cached) return cached;
    const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
    const rowsByProfile = {
      compact_14: [],
      longtail_54: []
    };
    for (const menuProfile of SWEEP_MENU_PROFILES) {
      const paramCount = menuProfile === "longtail_54" ? 63 : 23;
      const cold = runSimulationBundle({
        ...config,
        menuProfile,
        useOfflinePriors: false
      });
      const oracleMaeMin = cold.benchmarks.oracle.maeMin;
      rowsByProfile[menuProfile].push({
        menuProfile,
        historyDays: 0,
        trainTickets: 0,
        paramCount,
        fitTimeMs: null,
        itemMaeMin: null,
        modifierMaeMin: null,
        batchBetaMaePp: null,
        ci90CoveragePct: null,
        longTailItemCount: menuProfile === "longtail_54" ? 54 : 14,
        missingRawItemsCount: menuProfile === "longtail_54" ? 54 : 14,
        longTailBayesMaeMin: null,
        longTailRawMaeMin: null,
        holdoutCleanMaeMin: null,
        holdoutRawUnpooledMaeMin: null,
        liveShiftMaeMin: cold.benchmarks.bayesian_queue.maeMin,
        first40MaeMin: calcFirstNMae(cold.orders, 40),
        oracleMaeMin,
        oracleGapClosedPct: cold.benchmarks.bayesian_queue.oracleGapRecoveredPct
      });
      for (const historyDays of SWEEP_HISTORY_DAYS) {
        const offline = fitOfflineJointBayesianModel({
          seed: config.seed,
          historyDays,
          menuProfile,
          cookNoiseMultiplier: config.cookNoiseMultiplier,
          refireRate: config.refireRate,
          kdsBumpNoiseRate: config.kdsBumpNoiseRate,
          prematureBumpRate: config.prematureBumpRate,
          adversarialRealism: config.adversarialRealism
        });
        const warm = runSimulationBundle(
          {
            ...config,
            menuProfile,
            offlineHistoryDays: historyDays,
            useOfflinePriors: true
          },
          offline.priorBundle
        );
        const m = offline.metrics;
        rowsByProfile[menuProfile].push({
          menuProfile,
          historyDays,
          trainTickets: m.trainTickets,
          paramCount: offline.parameters.length,
          fitTimeMs: m.fitTimeMs,
          itemMaeMin: m.itemMaeMin,
          modifierMaeMin: m.modifierMaeMin,
          batchBetaMaePp: m.batchBetaMaePp,
          ci90CoveragePct: m.ci90CoveragePct,
          longTailItemCount: m.longTailItemCount,
          missingRawItemsCount: m.missingRawItemsCount,
          longTailBayesMaeMin: m.longTailItemCount > 0 ? m.longTailBayesMaeMin : null,
          longTailRawMaeMin: m.longTailItemCount > 0 ? m.longTailRawMaeMin : null,
          holdoutCleanMaeMin: m.holdoutCleanMaeMin,
          holdoutRawUnpooledMaeMin: m.holdoutRawUnpooledMaeMin,
          liveShiftMaeMin: warm.benchmarks.bayesian_queue.maeMin,
          first40MaeMin: calcFirstNMae(warm.orders, 40),
          oracleMaeMin: warm.benchmarks.oracle.maeMin,
          oracleGapClosedPct: warm.benchmarks.bayesian_queue.oracleGapRecoveredPct
        });
      }
    }
    const totalSweepMs = Math.max(
      1,
      (typeof performance !== "undefined" ? performance.now() : Date.now()) - t0
    );
    const report = {
      cacheKey,
      presetId: config.presetId,
      seed: config.seed,
      rowsByProfile,
      allRows: [...rowsByProfile.compact_14, ...rowsByProfile.longtail_54],
      totalSweepMs
    };
    if (SWEEP_CACHE.size > 16) {
      const oldest = SWEEP_CACHE.keys().next().value;
      if (oldest) SWEEP_CACHE.delete(oldest);
    }
    SWEEP_CACHE.set(cacheKey, report);
    return report;
  }
  return __toCommonJS(browserEntry_exports);
})();
