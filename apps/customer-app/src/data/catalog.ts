import type { Category, Product } from '@smartcart/types';

/**
 * MOCK CATALOG — Phase 02.
 *
 * Simulated supermarket data used until the Spring Boot backend lands in
 * Phase 05. Prices are in minor units (paise). Barcodes are realistic
 * EAN-13-shaped identifiers so the scanner flow is exercised end-to-end.
 * Product images are intentionally absent — UI renders a category-tinted
 * placeholder until real assets exist.
 */

export const MOCK_STORE_ID = 'store-freshmart-001';

export const MOCK_CATEGORIES: Category[] = [
  { id: 'dairy', name: 'Dairy & Eggs', icon: 'dairy', sortOrder: 1 },
  { id: 'bakery', name: 'Bakery', icon: 'bakery', sortOrder: 2 },
  { id: 'produce', name: 'Fresh Produce', icon: 'produce', sortOrder: 3 },
  { id: 'beverages', name: 'Beverages', icon: 'beverages', sortOrder: 4 },
  { id: 'snacks', name: 'Snacks', icon: 'snacks', sortOrder: 5 },
  { id: 'staples', name: 'Staples & Grains', icon: 'staples', sortOrder: 6 },
  { id: 'frozen', name: 'Frozen', icon: 'frozen', sortOrder: 7 },
  { id: 'household', name: 'Household & Care', icon: 'household', sortOrder: 8 },
];

export const MOCK_PRODUCTS: Product[] = [
  // Dairy & Eggs -----------------------------------------------------------
  { id: 'p-001', sku: 'DRY-001', name: 'Amul Taaza Toned Milk', brand: 'Amul', categoryId: 'dairy', priceMinor: 6800, currency: 'INR', barcode: '8901001100015', inStock: true, stockCount: 40, tags: ['vegetarian'], nutrition: { calories: 120, proteinG: 3.2, carbsG: 4.8, fatG: 3.3, sugarG: 4.8, fiberG: 0 } },
  { id: 'p-002', sku: 'DRY-002', name: 'Amul Butter', brand: 'Amul', categoryId: 'dairy', priceMinor: 5850, currency: 'INR', barcode: '8901001100022', inStock: true, stockCount: 25, tags: ['vegetarian'], nutrition: { calories: 717, proteinG: 0.9, carbsG: 0.1, fatG: 81, sugarG: 0.1 } },
  { id: 'p-003', sku: 'DRY-003', name: 'Fresh Chicken Eggs (12)', brand: 'Keggs', categoryId: 'dairy', priceMinor: 8400, currency: 'INR', barcode: '8901001100039', inStock: true, stockCount: 30, tags: ['eggs', 'high-protein'], nutrition: { calories: 840, proteinG: 72, carbsG: 3.6, fatG: 60, sugarG: 3.6 } },
  { id: 'p-004', sku: 'DRY-004', name: 'Greek Yogurt Plain', brand: 'Epigamia', categoryId: 'dairy', priceMinor: 14500, currency: 'INR', barcode: '8901001100046', inStock: true, stockCount: 15, tags: ['high-protein', 'low-sugar', 'vegetarian'], nutrition: { calories: 590, proteinG: 55, carbsG: 30, fatG: 24, sugarG: 18 } },
  { id: 'p-005', sku: 'DRY-005', name: 'Paneer Block 200g', brand: 'Amul', categoryId: 'dairy', priceMinor: 9200, currency: 'INR', barcode: '8901001100053', inStock: true, stockCount: 20, tags: ['vegetarian', 'high-protein'] },
  { id: 'p-006', sku: 'DRY-006', name: 'Fresh Malai Cream 500ml', brand: 'Amul', categoryId: 'dairy', priceMinor: 6800, currency: 'INR', barcode: '8901001100060', inStock: false, stockCount: 0, tags: ['vegetarian'] },

  // Bakery -----------------------------------------------------------------
  { id: 'p-007', sku: 'BAK-001', name: 'Whole Wheat Bread', brand: 'Modern', categoryId: 'bakery', priceMinor: 4500, currency: 'INR', barcode: '8901001200019', inStock: true, stockCount: 18, tags: ['vegetarian', 'whole-grain'], nutrition: { calories: 265, proteinG: 13, carbsG: 49, fatG: 3.2, sugarG: 6, fiberG: 7 } },
  { id: 'p-008', sku: 'BAK-002', name: 'Butter Croissant', categoryId: 'bakery', priceMinor: 5500, currency: 'INR', barcode: '8901001200026', inStock: true, stockCount: 12, tags: ['vegetarian'], nutrition: { calories: 406, proteinG: 8.2, carbsG: 45, fatG: 21, sugarG: 11 } },
  { id: 'p-009', sku: 'BAK-003', name: 'Blueberry Muffin', categoryId: 'bakery', priceMinor: 6200, currency: 'INR', barcode: '8901001200033', inStock: true, stockCount: 10, tags: ['vegetarian'], nutrition: { calories: 439, proteinG: 7, carbsG: 57, fatG: 21, sugarG: 29 } },
  { id: 'p-010', sku: 'BAK-004', name: 'Sourdough Loaf', brand: 'The Baker\'s Dozen', categoryId: 'bakery', priceMinor: 32000, currency: 'INR', barcode: '8901001200040', inStock: true, stockCount: 6, tags: ['vegetarian', 'whole-grain', 'premium'], nutrition: { calories: 2100, proteinG: 70, carbsG: 400, fatG: 14, sugarG: 20, fiberG: 24 } },

  // Fresh Produce ----------------------------------------------------------
  { id: 'p-011', sku: 'PRO-001', name: 'Shine Muscat Grapes 500g', brand: 'Zespri', categoryId: 'produce', priceMinor: 24900, currency: 'INR', barcode: '8901001300012', inStock: true, stockCount: 8, tags: ['premium', 'vitamins'] },
  { id: 'p-012', sku: 'PRO-002', name: 'Hass Avocado', brand: 'Zespri', categoryId: 'produce', priceMinor: 18900, currency: 'INR', barcode: '8901001300029', inStock: true, stockCount: 14, tags: ['healthy-fats', 'vegan'], nutrition: { calories: 160, proteinG: 2, carbsG: 8.5, fatG: 14.7, sugarG: 0.7, fiberG: 6.7 } },
  { id: 'p-013', sku: 'PRO-003', name: 'Baby Spinach 200g', categoryId: 'produce', priceMinor: 8900, currency: 'INR', barcode: '8901001300036', inStock: true, stockCount: 22, tags: ['vegan', 'low-calorie'], nutrition: { calories: 46, proteinG: 4.3, carbsG: 3.6, fatG: 0.9, sugarG: 0.4, fiberG: 2.2 } },
  { id: 'p-014', sku: 'PRO-004', name: 'Tomatoes (loose, per kg)', categoryId: 'produce', priceMinor: 3200, currency: 'INR', barcode: '8901001300043', inStock: true, stockCount: 60, tags: ['vegan', 'local'], nutrition: { calories: 18, proteinG: 0.9, carbsG: 3.9, fatG: 0.2, sugarG: 2.6 } },
  { id: 'p-015', sku: 'PRO-005', name: 'Bananas (per dozen)', categoryId: 'produce', priceMinor: 6000, currency: 'INR', barcode: '8901001300050', inStock: true, stockCount: 35, tags: ['vegan', 'local', 'budget'], nutrition: { calories: 105, proteinG: 1.3, carbsG: 27, fatG: 0.4, sugarG: 14, fiberG: 3.1 } },

  // Beverages --------------------------------------------------------------
  { id: 'p-016', sku: 'BEV-001', name: 'Coca-Cola 750ml', brand: 'Coca-Cola', categoryId: 'beverages', priceMinor: 4500, currency: 'INR', barcode: '8901001400016', inStock: true, stockCount: 48, tags: ['cold-drink'], nutrition: { calories: 390, proteinG: 0, carbsG: 105, fatG: 0, sugarG: 105 } },
  { id: 'p-017', sku: 'BEV-002', name: 'Fresh Orange Juice 1L', brand: 'Real', categoryId: 'beverages', priceMinor: 16500, currency: 'INR', barcode: '8901001400023', inStock: true, stockCount: 16, tags: ['no-added-sugar', 'vitamin-c'], nutrition: { calories: 450, proteinG: 6, carbsG: 100, fatG: 1.5, sugarG: 90 } },
  { id: 'p-018', sku: 'BEV-003', name: 'Mineral Water 1L', brand: 'Kinley', categoryId: 'beverages', priceMinor: 2000, currency: 'INR', barcode: '8901001400030', inStock: true, stockCount: 80, tags: ['zero-calorie', 'budget'], nutrition: { calories: 0, proteinG: 0, carbsG: 0, fatG: 0, sugarG: 0 } },
  { id: 'p-019', sku: 'BEV-004', name: 'Cold Brew Coffee 200ml', brand: 'Sleepy Owl', categoryId: 'beverages', priceMinor: 18000, currency: 'INR', barcode: '8901001400047', inStock: true, stockCount: 10, tags: ['premium', 'caffeine'], nutrition: { calories: 30, proteinG: 1, carbsG: 4, fatG: 0.5, sugarG: 3 } },
  { id: 'p-020', sku: 'BEV-005', name: 'Masala Chai Latte 200ml', brand: 'Tata Tea', categoryId: 'beverages', priceMinor: 4500, currency: 'INR', barcode: '8901001400054', inStock: false, stockCount: 0, tags: ['budget'] },

  // Snacks -----------------------------------------------------------------
  { id: 'p-021', sku: 'SNK-001', name: 'Classic Potato Chips 150g', brand: 'Lay\'s', categoryId: 'snacks', priceMinor: 4000, currency: 'INR', barcode: '8901001500010', inStock: true, stockCount: 40, tags: ['vegetarian'], nutrition: { calories: 800, proteinG: 8, carbsG: 72, fatG: 48, sugarG: 4, fiberG: 4 } },
  { id: 'p-022', sku: 'SNK-002', name: 'Milk Chocolate Bar 50g', brand: 'Cadbury Dairy Milk', categoryId: 'snacks', priceMinor: 4500, currency: 'INR', barcode: '8901001500027', inStock: true, stockCount: 55, tags: ['vegetarian', 'indulgent'], nutrition: { calories: 270, proteinG: 4, carbsG: 30, fatG: 15, sugarG: 26 } },
  { id: 'p-023', sku: 'SNK-003', name: 'Roasted Almonds 200g', brand: 'Happilo', categoryId: 'snacks', priceMinor: 52000, currency: 'INR', barcode: '8901001500034', inStock: true, stockCount: 12, tags: ['high-protein', 'healthy-fats', 'vegan', 'premium'], nutrition: { calories: 1160, proteinG: 42, carbsG: 22, fatG: 100, sugarG: 4, fiberG: 12 } },
  { id: 'p-024', sku: 'SNK-004', name: 'Digestive Biscuits 300g', brand: 'Parle', categoryId: 'snacks', priceMinor: 3000, currency: 'INR', barcode: '8901001500041', inStock: true, stockCount: 34, tags: ['vegetarian', 'budget'], nutrition: { calories: 1550, proteinG: 20, carbsG: 230, fatG: 55, sugarG: 80 } },
  { id: 'p-025', sku: 'SNK-005', name: 'Popcorn Kernels 500g', brand: 'ACT II', categoryId: 'snacks', priceMinor: 2500, currency: 'INR', barcode: '8901001500058', inStock: true, stockCount: 26, tags: ['vegan', 'budget'], nutrition: { calories: 1725, proteinG: 40, carbsG: 375, fatG: 15, sugarG: 5 } },

  // Staples & Grains -------------------------------------------------------
  { id: 'p-026', sku: 'STP-001', name: 'Basmati Rice 1kg', brand: 'India Gate', categoryId: 'staples', priceMinor: 14500, currency: 'INR', barcode: '8901001600013', inStock: true, stockCount: 28, tags: ['vegan', 'gluten-free', 'staple'], nutrition: { calories: 3600, proteinG: 72, carbsG: 780, fatG: 6, sugarG: 0, fiberG: 12 } },
  { id: 'p-027', sku: 'STP-002', name: 'Whole Wheat Atta 5kg', brand: 'Aashirvaad', categoryId: 'staples', priceMinor: 26500, currency: 'INR', barcode: '8901001600020', inStock: true, stockCount: 20, tags: ['vegan', 'whole-grain', 'staple'], nutrition: { calories: 18500, proteinG: 500, carbsG: 3800, fatG: 250, sugarG: 100, fiberG: 300 } },
  { id: 'p-028', sku: 'STP-003', name: 'Toor Dal 1kg', brand: 'Tata Sampann', categoryId: 'staples', priceMinor: 16500, currency: 'INR', barcode: '8901001600037', inStock: true, stockCount: 24, tags: ['vegan', 'high-protein', 'staple'], nutrition: { calories: 3400, proteinG: 220, carbsG: 600, fatG: 15, sugarG: 30, fiberG: 60 } },
  { id: 'p-029', sku: 'STP-004', name: 'Sunflower Oil 1L', brand: 'Fortune', categoryId: 'staples', priceMinor: 17800, currency: 'INR', barcode: '8901001600044', inStock: true, stockCount: 32, tags: ['vegan', 'staple'], nutrition: { calories: 8840, proteinG: 0, carbsG: 0, fatG: 1000, sugarG: 0 } },
  { id: 'p-030', sku: 'STP-005', name: 'Raw Sugar 1kg', brand: 'Madhusudan', categoryId: 'staples', priceMinor: 4500, currency: 'INR', barcode: '8901001600051', inStock: true, stockCount: 40, tags: ['vegan', 'budget', 'staple'], nutrition: { calories: 3870, proteinG: 0, carbsG: 1000, fatG: 0, sugarG: 1000 } },

  // Frozen -----------------------------------------------------------------
  { id: 'p-031', sku: 'FRZ-001', name: 'Vanilla Ice Cream 500ml', brand: 'Vadilal', categoryId: 'frozen', priceMinor: 21000, currency: 'INR', barcode: '8901001700017', inStock: true, stockCount: 15, tags: ['vegetarian', 'indulgent'], nutrition: { calories: 1300, proteinG: 25, carbsG: 150, fatG: 65, sugarG: 120 } },
  { id: 'p-032', sku: 'FRZ-002', name: 'Green Peas (frozen) 500g', brand: 'Safal', categoryId: 'frozen', priceMinor: 7500, currency: 'INR', barcode: '8901001700024', inStock: true, stockCount: 18, tags: ['vegan', 'budget'], nutrition: { calories: 405, proteinG: 81, carbsG: 215, fatG: 4.5, sugarG: 30, fiberG: 54 } },
  { id: 'p-033', sku: 'FRZ-003', name: 'Margherita Pizza (frozen)', brand: 'ITC Master Chef', categoryId: 'frozen', priceMinor: 19900, currency: 'INR', barcode: '8901001700031', inStock: true, stockCount: 9, tags: ['vegetarian', 'frozen'], nutrition: { calories: 1330, proteinG: 55, carbsG: 165, fatG: 45, sugarG: 25 } },
  { id: 'p-034', sku: 'FRZ-004', name: 'Mango pulp 1kg', brand: 'Safal', categoryId: 'frozen', priceMinor: 8900, currency: 'INR', barcode: '8901001700048', inStock: false, stockCount: 0, tags: ['vegan'] },

  // Household & Care -------------------------------------------------------
  { id: 'p-035', sku: 'HLD-001', name: 'Detergent Powder 1kg', brand: 'Surf Excel', categoryId: 'household', priceMinor: 18900, currency: 'INR', barcode: '8901001800011', inStock: true, stockCount: 20, tags: ['household'] },
  { id: 'p-036', sku: 'HLD-002', name: 'Anti-Dandruff Shampoo 340ml', brand: 'Head & Shoulders', categoryId: 'household', priceMinor: 29500, currency: 'INR', barcode: '8901001800028', inStock: true, stockCount: 14, tags: ['personal-care'] },
  { id: 'p-037', sku: 'HLD-003', name: 'Bath Soap 100g', brand: 'Dove', categoryId: 'household', priceMinor: 7200, currency: 'INR', barcode: '8901001800035', inStock: true, stockCount: 30, tags: ['personal-care', 'budget'] },
  { id: 'p-038', sku: 'HLD-004', name: 'Facial Tissue 200 pulls', brand: 'Vogue', categoryId: 'household', priceMinor: 13500, currency: 'INR', barcode: '8901001800042', inStock: true, stockCount: 16, tags: ['household'] },
  { id: 'p-039', sku: 'HLD-005', name: 'Hand Sanitizer 250ml', brand: 'Dettol', categoryId: 'household', priceMinor: 19900, currency: 'INR', barcode: '8901001800059', inStock: true, stockCount: 11, tags: ['personal-care', 'hygiene'] },
  { id: 'p-040', sku: 'HLD-006', name: 'Garbage Bags (roll of 30)', brand: 'Breeze', categoryId: 'household', priceMinor: 3900, currency: 'INR', barcode: '8901001800066', inStock: true, stockCount: 22, tags: ['household', 'budget'] },
];
