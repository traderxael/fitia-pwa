/* Catálogo verificado de alimentos saludables (por 100 g) + búsqueda en Open Food Facts. */
(function (global) {
  'use strict';

  const FOODS = [
    // --- Desayuno / Lácteos / Huevos ---
    { id: 'huevo', name: 'Huevo entero', emoji: '🥚', category: 'Proteínas', qty: 100, kcal: 148, p: 12.6, c: 0.8, g: 10.6, fiber: 0, sugar: 0.4, sodium: 140, nova: 1, units: [{ label: 'unidad', grams: 50 }, { label: '2 unidades', grams: 100 }, { label: 'gramos', grams: 1 }] },
    { id: 'clara-huevo', name: 'Claras de huevo', emoji: '🍳', category: 'Proteínas', qty: 120, kcal: 52, p: 10.9, c: 0.7, g: 0.2, fiber: 0, sugar: 0.7, sodium: 166, nova: 1, units: [{ label: 'clara', grams: 33 }, { label: 'taza', grams: 240 }, { label: 'gramos', grams: 1 }] },
    { id: 'avena', name: 'Avena en hojuelas', emoji: '🥣', category: 'Carbohidratos', qty: 50, kcal: 379, p: 13.2, c: 67.7, g: 6.5, fiber: 10.1, sugar: 1.0, sodium: 6, nova: 1, units: [{ label: 'cucharada', grams: 10 }, { label: '½ taza', grams: 45 }, { label: 'taza', grams: 90 }, { label: 'gramos', grams: 1 }] },
    { id: 'avena-leche', name: 'Avena cocida con leche', emoji: '🥣', category: 'Desayuno', qty: 220, kcal: 116, p: 6.5, c: 15.2, g: 3.1, fiber: 2.2, sugar: 4.5, sodium: 48, nova: 1, units: [{ label: 'taza', grams: 220 }, { label: 'porción', grams: 200 }, { label: 'gramos', grams: 1 }] },
    { id: 'yogur', name: 'Yogur griego natural sin azúcar', emoji: '🥛', category: 'Lácteos', qty: 150, kcal: 61, p: 10.2, c: 3.6, g: 0.4, fiber: 0, sugar: 3.2, sodium: 36, nova: 1, units: [{ label: 'envase', grams: 150 }, { label: 'taza', grams: 220 }, { label: 'cucharada', grams: 20 }, { label: 'gramos', grams: 1 }] },
    { id: 'yogur-entero', name: 'Yogur natural entero', emoji: '🥛', category: 'Lácteos', qty: 150, kcal: 66, p: 3.8, c: 4.9, g: 3.3, fiber: 0, sugar: 4.7, sodium: 46, nova: 1, units: [{ label: 'envase', grams: 150 }, { label: 'taza', grams: 220 }, { label: 'gramos', grams: 1 }] },
    { id: 'leche-descremada', name: 'Leche descremada', emoji: '🥛', category: 'Lácteos', qty: 250, kcal: 35, p: 3.4, c: 5.0, g: 0.2, fiber: 0, sugar: 5.0, sodium: 44, nova: 1, units: [{ label: 'vaso', grams: 250 }, { label: 'taza', grams: 200 }, { label: 'ml / g', grams: 1 }] },
    { id: 'leche-entera', name: 'Leche entera', emoji: '🥛', category: 'Lácteos', qty: 250, kcal: 61, p: 3.2, c: 4.8, g: 3.3, fiber: 0, sugar: 4.8, sodium: 43, nova: 1, units: [{ label: 'vaso', grams: 250 }, { label: 'taza', grams: 200 }, { label: 'ml / g', grams: 1 }] },
    { id: 'bebida-almendra', name: 'Bebida de almendras sin azúcar', emoji: '🌰', category: 'Bebidas', qty: 250, kcal: 15, p: 0.5, c: 0.6, g: 1.2, fiber: 0.3, sugar: 0, sodium: 65, nova: 3, units: [{ label: 'vaso', grams: 250 }, { label: 'ml / g', grams: 1 }] },
    { id: 'queso', name: 'Queso fresco bajo en grasa', emoji: '🧀', category: 'Lácteos', qty: 60, kcal: 174, p: 17.5, c: 3.1, g: 10.2, fiber: 0, sugar: 2.5, sodium: 320, nova: 3, units: [{ label: 'rebanada', grams: 30 }, { label: 'porción', grams: 60 }, { label: 'gramos', grams: 1 }] },
    { id: 'ricotta', name: 'Ricotta / Requesón', emoji: '🧀', category: 'Lácteos', qty: 80, kcal: 138, p: 11.4, c: 3.0, g: 7.9, fiber: 0, sugar: 0.3, sodium: 84, nova: 1, units: [{ label: 'cucharada', grams: 25 }, { label: 'porción', grams: 80 }, { label: 'gramos', grams: 1 }] },
    { id: 'pan-integral', name: 'Pan integral 100%', emoji: '🍞', category: 'Carbohidratos', qty: 60, kcal: 247, p: 12.5, c: 41.3, g: 3.4, fiber: 6.8, sugar: 4.2, sodium: 430, nova: 3, units: [{ label: 'rebanada', grams: 30 }, { label: '2 rebanadas', grams: 60 }, { label: 'gramos', grams: 1 }] },
    { id: 'pan-palta', name: 'Tostada integral con palta', emoji: '🥑', category: 'Desayuno', qty: 120, kcal: 185, p: 6.1, c: 19.2, g: 9.8, fiber: 5.8, sugar: 1.5, sodium: 210, nova: 1, units: [{ label: 'tostada', grams: 90 }, { label: '2 tostadas', grams: 180 }, { label: 'gramos', grams: 1 }] },

    // --- Proteínas magras y pescados ---
    { id: 'pollo', name: 'Pechuga de pollo a la plancha', emoji: '🍗', category: 'Proteínas', qty: 150, kcal: 165, p: 31.0, c: 0, g: 3.6, fiber: 0, sugar: 0, sodium: 74, nova: 1, units: [{ label: 'filete mediano', grams: 150 }, { label: 'filete grande', grams: 200 }, { label: 'gramos', grams: 1 }] },
    { id: 'muslo-pollo', name: 'Muslo de pollo sin piel', emoji: '🍗', category: 'Proteínas', qty: 140, kcal: 179, p: 24.8, c: 0, g: 8.2, fiber: 0, sugar: 0, sodium: 89, nova: 1, units: [{ label: 'pieza', grams: 120 }, { label: 'porción', grams: 150 }, { label: 'gramos', grams: 1 }] },
    { id: 'pavo', name: 'Pechuga de pavo', emoji: '🦃', category: 'Proteínas', qty: 150, kcal: 135, p: 29.0, c: 0, g: 1.5, fiber: 0, sugar: 0, sodium: 55, nova: 1, units: [{ label: 'filete', grams: 150 }, { label: 'feta/loncha', grams: 25 }, { label: 'gramos', grams: 1 }] },
    { id: 'carne-magra', name: 'Carne de res magra (lomo/posta)', emoji: '🥩', category: 'Proteínas', qty: 150, kcal: 182, p: 26.5, c: 0, g: 8.0, fiber: 0, sugar: 0, sodium: 65, nova: 1, units: [{ label: 'bife mediano', grams: 150 }, { label: 'bife grande', grams: 220 }, { label: 'gramos', grams: 1 }] },
    { id: 'lomo-cerdo', name: 'Lomo de cerdo magro', emoji: '🥩', category: 'Proteínas', qty: 150, kcal: 143, p: 26.2, c: 0, g: 3.5, fiber: 0, sugar: 0, sodium: 58, nova: 1, units: [{ label: 'filete', grams: 150 }, { label: 'gramos', grams: 1 }] },
    { id: 'atun', name: 'Atún al natural (escurrido)', emoji: '🐟', category: 'Proteínas', qty: 120, kcal: 116, p: 25.5, c: 0, g: 0.8, fiber: 0, sugar: 0, sodium: 290, nova: 3, units: [{ label: 'lata escurrida', grams: 110 }, { label: 'porción', grams: 120 }, { label: 'gramos', grams: 1 }] },
    { id: 'salmon', name: 'Salmón a la plancha', emoji: '🍣', category: 'Proteínas', qty: 150, kcal: 208, p: 20.4, c: 0, g: 13.4, fiber: 0, sugar: 0, sodium: 59, nova: 1, units: [{ label: 'filete', grams: 150 }, { label: 'gramos', grams: 1 }] },
    { id: 'merluza', name: 'Pescado blanco (merluza / tilapia)', emoji: '🐟', category: 'Proteínas', qty: 160, kcal: 96, p: 20.1, c: 0, g: 1.5, fiber: 0, sugar: 0, sodium: 81, nova: 1, units: [{ label: 'filete', grams: 160 }, { label: 'gramos', grams: 1 }] },
    { id: 'sardinas', name: 'Sardinas en aceite escurridas', emoji: '🐟', category: 'Proteínas', qty: 90, kcal: 208, p: 24.6, c: 0, g: 11.4, fiber: 0, sugar: 0, sodium: 307, nova: 3, units: [{ label: 'lata escurrida', grams: 90 }, { label: 'gramos', grams: 1 }] },
    { id: 'tofu', name: 'Tofu firme', emoji: '🧈', category: 'Proteínas', qty: 150, kcal: 144, p: 15.8, c: 2.8, g: 8.7, fiber: 2.3, sugar: 0.6, sodium: 14, nova: 1, units: [{ label: 'porción', grams: 150 }, { label: 'gramos', grams: 1 }] },
    { id: 'whey', name: 'Proteína whey en polvo', emoji: '🥤', category: 'Proteínas', qty: 30, kcal: 390, p: 78.0, c: 7.5, g: 5.0, fiber: 0, sugar: 4.0, sodium: 180, nova: 4, units: [{ label: 'scoop (30 g)', grams: 30 }, { label: 'gramos', grams: 1 }] },

    // --- Carbohidratos complejos y legumbres ---
    { id: 'arroz-blanco', name: 'Arroz blanco cocido', emoji: '🍚', category: 'Carbohidratos', qty: 150, kcal: 130, p: 2.7, c: 28.2, g: 0.3, fiber: 0.4, sugar: 0.1, sodium: 1, nova: 1, units: [{ label: '½ taza', grams: 90 }, { label: 'taza', grams: 180 }, { label: 'porción', grams: 150 }, { label: 'gramos', grams: 1 }] },
    { id: 'arroz-integral', name: 'Arroz integral cocido', emoji: '🍚', category: 'Carbohidratos', qty: 150, kcal: 123, p: 2.7, c: 25.6, g: 1.0, fiber: 1.8, sugar: 0.2, sodium: 4, nova: 1, units: [{ label: '½ taza', grams: 90 }, { label: 'taza', grams: 180 }, { label: 'porción', grams: 150 }, { label: 'gramos', grams: 1 }] },
    { id: 'quinoa', name: 'Quinoa cocida', emoji: '🌾', category: 'Carbohidratos', qty: 150, kcal: 120, p: 4.4, c: 21.3, g: 1.9, fiber: 2.8, sugar: 0.9, sodium: 7, nova: 1, units: [{ label: '½ taza', grams: 90 }, { label: 'taza', grams: 185 }, { label: 'gramos', grams: 1 }] },
    { id: 'pasta-integral', name: 'Pasta integral cocida', emoji: '🍝', category: 'Carbohidratos', qty: 180, kcal: 124, p: 5.3, c: 26.5, g: 0.5, fiber: 3.9, sugar: 0.8, sodium: 3, nova: 1, units: [{ label: 'taza', grams: 140 }, { label: 'plato', grams: 200 }, { label: 'gramos', grams: 1 }] },
    { id: 'pasta-blanca', name: 'Pasta cocida', emoji: '🍝', category: 'Carbohidratos', qty: 180, kcal: 158, p: 5.8, c: 30.9, g: 0.9, fiber: 1.8, sugar: 0.6, sodium: 1, nova: 1, units: [{ label: 'taza', grams: 140 }, { label: 'plato', grams: 200 }, { label: 'gramos', grams: 1 }] },
    { id: 'papa', name: 'Papa cocida o al horno', emoji: '🥔', category: 'Carbohidratos', qty: 200, kcal: 87, p: 1.9, c: 20.1, g: 0.1, fiber: 1.8, sugar: 0.9, sodium: 4, nova: 1, units: [{ label: 'papa mediana', grams: 170 }, { label: 'gramos', grams: 1 }] },
    { id: 'camote', name: 'Camote / Boniato / Batata asada', emoji: '🍠', category: 'Carbohidratos', qty: 180, kcal: 90, p: 2.0, c: 20.7, g: 0.2, fiber: 3.3, sugar: 6.5, sodium: 36, nova: 1, units: [{ label: 'unidad mediana', grams: 150 }, { label: 'gramos', grams: 1 }] },
    { id: 'lentejas', name: 'Lentejas cocidas', emoji: '🫘', category: 'Carbohidratos', qty: 180, kcal: 116, p: 9.0, c: 20.1, g: 0.4, fiber: 7.9, sugar: 1.8, sodium: 2, nova: 1, units: [{ label: '½ taza', grams: 100 }, { label: 'taza', grams: 198 }, { label: 'plato', grams: 250 }, { label: 'gramos', grams: 1 }] },
    { id: 'garbanzos', name: 'Garbanzos cocidos', emoji: '🫘', category: 'Carbohidratos', qty: 150, kcal: 164, p: 8.9, c: 27.4, g: 2.6, fiber: 7.6, sugar: 4.8, sodium: 7, nova: 1, units: [{ label: '½ taza', grams: 82 }, { label: 'taza', grams: 164 }, { label: 'gramos', grams: 1 }] },
    { id: 'frijoles', name: 'Frijoles negros / Porotos cocidos', emoji: '🫘', category: 'Carbohidratos', qty: 150, kcal: 132, p: 8.9, c: 23.7, g: 0.5, fiber: 8.7, sugar: 0.3, sodium: 1, nova: 1, units: [{ label: '½ taza', grams: 86 }, { label: 'taza', grams: 172 }, { label: 'gramos', grams: 1 }] },
    { id: 'arroz-frijoles', name: 'Arroz con frijoles', emoji: '🍚', category: 'Platos', qty: 250, kcal: 146, p: 5.8, c: 27.5, g: 1.2, fiber: 4.1, sugar: 0.4, sodium: 120, nova: 1, units: [{ label: 'porción', grams: 250 }, { label: 'taza', grams: 180 }, { label: 'gramos', grams: 1 }] },
    { id: 'tortilla-maiz', name: 'Tortilla de maíz', emoji: '🫓', category: 'Carbohidratos', qty: 60, kcal: 218, p: 5.7, c: 44.6, g: 2.9, fiber: 6.3, sugar: 0.9, sodium: 45, nova: 1, units: [{ label: 'tortilla', grams: 30 }, { label: '2 tortillas', grams: 60 }, { label: 'gramos', grams: 1 }] },
    { id: 'tortilla', name: 'Tortilla de harina', emoji: '🫓', category: 'Carbohidratos', qty: 60, kcal: 306, p: 8.1, c: 51.0, g: 7.6, fiber: 2.4, sugar: 2.1, sodium: 540, nova: 3, units: [{ label: 'tortilla mediana', grams: 45 }, { label: 'tortilla grande', grams: 65 }, { label: 'gramos', grams: 1 }] },
    { id: 'arepa', name: 'Arepa de maíz asada', emoji: '🫓', category: 'Carbohidratos', qty: 110, kcal: 195, p: 4.2, c: 41.0, g: 1.5, fiber: 3.1, sugar: 0.5, sodium: 190, nova: 1, units: [{ label: 'unidad', grams: 110 }, { label: 'gramos', grams: 1 }] },
    { id: 'galleta-arroz', name: 'Tortitas / Galletas de arroz inflado', emoji: '🍘', category: 'Snacks', qty: 20, kcal: 387, p: 8.2, c: 81.5, g: 2.8, fiber: 4.2, sugar: 0.9, sodium: 220, nova: 3, units: [{ label: 'unidad', grams: 9 }, { label: '2 unidades', grams: 18 }, { label: 'gramos', grams: 1 }] },

    // --- Frutas (isProduce: true) ---
    { id: 'platano', name: 'Plátano / Banana', emoji: '🍌', category: 'Frutas', isProduce: true, qty: 120, kcal: 89, p: 1.1, c: 22.8, g: 0.3, fiber: 2.6, sugar: 12.2, sodium: 1, nova: 1, units: [{ label: 'unidad mediana', grams: 120 }, { label: 'unidad pequeña', grams: 90 }, { label: 'gramos', grams: 1 }] },
    { id: 'manzana', name: 'Manzana', emoji: '🍎', category: 'Frutas', isProduce: true, qty: 180, kcal: 52, p: 0.3, c: 13.8, g: 0.2, fiber: 2.4, sugar: 10.4, sodium: 1, nova: 1, units: [{ label: 'unidad mediana', grams: 180 }, { label: 'gramos', grams: 1 }] },
    { id: 'naranja', name: 'Naranja entera', emoji: '🍊', category: 'Frutas', isProduce: true, qty: 160, kcal: 47, p: 0.9, c: 11.8, g: 0.1, fiber: 2.4, sugar: 9.4, sodium: 0, nova: 1, units: [{ label: 'unidad mediana', grams: 160 }, { label: 'gramos', grams: 1 }] },
    { id: 'fresas', name: 'Fresas / Frutillas', emoji: '🍓', category: 'Frutas', isProduce: true, qty: 150, kcal: 32, p: 0.7, c: 7.7, g: 0.3, fiber: 2.0, sugar: 4.9, sodium: 1, nova: 1, units: [{ label: 'taza', grams: 150 }, { label: 'gramos', grams: 1 }] },
    { id: 'arandanos', name: 'Arándanos', emoji: '🫐', category: 'Frutas', isProduce: true, qty: 100, kcal: 57, p: 0.7, c: 14.5, g: 0.3, fiber: 2.4, sugar: 10.0, sodium: 1, nova: 1, units: [{ label: 'puñado / ½ taza', grams: 75 }, { label: 'taza', grams: 148 }, { label: 'gramos', grams: 1 }] },
    { id: 'kiwi', name: 'Kiwi', emoji: '🥝', category: 'Frutas', isProduce: true, qty: 80, kcal: 61, p: 1.1, c: 14.7, g: 0.5, fiber: 3.0, sugar: 9.0, sodium: 3, nova: 1, units: [{ label: 'unidad', grams: 75 }, { label: '2 unidades', grams: 150 }, { label: 'gramos', grams: 1 }] },
    { id: 'mandarina', name: 'Mandarina', emoji: '🍊', category: 'Frutas', isProduce: true, qty: 100, kcal: 53, p: 0.8, c: 13.3, g: 0.3, fiber: 1.8, sugar: 10.6, sodium: 2, nova: 1, units: [{ label: 'unidad', grams: 90 }, { label: '2 unidades', grams: 180 }, { label: 'gramos', grams: 1 }] },
    { id: 'mango', name: 'Mango', emoji: '🥭', category: 'Frutas', isProduce: true, qty: 165, kcal: 60, p: 0.8, c: 15.0, g: 0.4, fiber: 1.6, sugar: 13.7, sodium: 1, nova: 1, units: [{ label: 'taza en cubos', grams: 165 }, { label: 'gramos', grams: 1 }] },
    { id: 'pina', name: 'Piña / Ananá natural', emoji: '🍍', category: 'Frutas', isProduce: true, qty: 165, kcal: 50, p: 0.5, c: 13.1, g: 0.1, fiber: 1.4, sugar: 9.9, sodium: 1, nova: 1, units: [{ label: 'rodaja', grams: 85 }, { label: 'taza', grams: 165 }, { label: 'gramos', grams: 1 }] },
    { id: 'sandia', name: 'Sandía', emoji: '🍉', category: 'Frutas', isProduce: true, qty: 200, kcal: 30, p: 0.6, c: 7.6, g: 0.2, fiber: 0.4, sugar: 6.2, sodium: 1, nova: 1, units: [{ label: 'porción', grams: 200 }, { label: 'taza', grams: 152 }, { label: 'gramos', grams: 1 }] },
    { id: 'pera', name: 'Pera', emoji: '🍐', category: 'Frutas', isProduce: true, qty: 170, kcal: 57, p: 0.4, c: 15.2, g: 0.1, fiber: 3.1, sugar: 9.8, sodium: 1, nova: 1, units: [{ label: 'unidad mediana', grams: 178 }, { label: 'gramos', grams: 1 }] },

    // --- Verduras (isProduce: true) ---
    { id: 'ensalada', name: 'Ensalada mixta (hojas, tomate, pepino)', emoji: '🥗', category: 'Verduras', isProduce: true, qty: 250, kcal: 24, p: 1.4, c: 4.2, g: 0.3, fiber: 2.1, sugar: 2.0, sodium: 18, nova: 1, units: [{ label: 'plato chico', grams: 150 }, { label: 'bowl grande', grams: 250 }, { label: 'gramos', grams: 1 }] },
    { id: 'brocoli', name: 'Brócoli cocido al vapor', emoji: '🥦', category: 'Verduras', isProduce: true, qty: 150, kcal: 35, p: 2.4, c: 7.2, g: 0.4, fiber: 3.3, sugar: 1.4, sodium: 41, nova: 1, units: [{ label: 'taza', grams: 156 }, { label: 'porción', grams: 150 }, { label: 'gramos', grams: 1 }] },
    { id: 'espinaca', name: 'Espinaca fresca o salteada', emoji: '🥬', category: 'Verduras', isProduce: true, qty: 100, kcal: 23, p: 2.9, c: 3.6, g: 0.4, fiber: 2.2, sugar: 0.4, sodium: 79, nova: 1, units: [{ label: 'taza cruda', grams: 30 }, { label: 'porción cocida', grams: 120 }, { label: 'gramos', grams: 1 }] },
    { id: 'tomate', name: 'Tomate fresco', emoji: '🍅', category: 'Verduras', isProduce: true, qty: 125, kcal: 18, p: 0.9, c: 3.9, g: 0.2, fiber: 1.2, sugar: 2.6, sodium: 5, nova: 1, units: [{ label: 'unidad mediana', grams: 125 }, { label: 'gramos', grams: 1 }] },
    { id: 'zanahoria', name: 'Zanahoria', emoji: '🥕', category: 'Verduras', isProduce: true, qty: 100, kcal: 41, p: 0.9, c: 9.6, g: 0.2, fiber: 2.8, sugar: 4.7, sodium: 69, nova: 1, units: [{ label: 'unidad mediana', grams: 70 }, { label: 'taza rallada', grams: 110 }, { label: 'gramos', grams: 1 }] },
    { id: 'pepino', name: 'Pepino', emoji: '🥒', category: 'Verduras', isProduce: true, qty: 120, kcal: 15, p: 0.7, c: 3.6, g: 0.1, fiber: 0.5, sugar: 1.7, sodium: 2, nova: 1, units: [{ label: '½ unidad', grams: 100 }, { label: 'unidad', grams: 200 }, { label: 'gramos', grams: 1 }] },
    { id: 'pimiento', name: 'Pimiento / Morrón', emoji: '🫑', category: 'Verduras', isProduce: true, qty: 100, kcal: 26, p: 1.0, c: 6.0, g: 0.3, fiber: 2.1, sugar: 4.2, sodium: 4, nova: 1, units: [{ label: 'unidad mediana', grams: 120 }, { label: 'gramos', grams: 1 }] },
    { id: 'calabacin', name: 'Calabacín / Zapallito / Zucchini', emoji: '🥬', category: 'Verduras', isProduce: true, qty: 150, kcal: 17, p: 1.2, c: 3.1, g: 0.3, fiber: 1.0, sugar: 2.5, sodium: 8, nova: 1, units: [{ label: 'unidad mediana', grams: 180 }, { label: 'gramos', grams: 1 }] },
    { id: 'champinones', name: 'Champiñones salteados', emoji: '🍄', category: 'Verduras', isProduce: true, qty: 100, kcal: 22, p: 3.1, c: 3.3, g: 0.3, fiber: 1.0, sugar: 2.0, sodium: 5, nova: 1, units: [{ label: 'taza laminados', grams: 70 }, { label: 'gramos', grams: 1 }] },
    { id: 'palta', name: 'Palta / Aguacate', emoji: '🥑', category: 'Grasas', isProduce: true, qty: 75, kcal: 160, p: 2.0, c: 8.5, g: 14.7, fiber: 6.7, sugar: 0.7, sodium: 7, nova: 1, units: [{ label: '½ unidad', grams: 75 }, { label: 'unidad mediana', grams: 150 }, { label: 'cucharada', grams: 20 }, { label: 'gramos', grams: 1 }] },

    // --- Grasas saludables y frutos secos ---
    { id: 'aceite', name: 'Aceite de oliva extra virgen', emoji: '🫒', category: 'Grasas', qty: 10, kcal: 884, p: 0, c: 0, g: 100, fiber: 0, sugar: 0, sodium: 2, nova: 2, units: [{ label: 'cucharada', grams: 10 }, { label: 'cucharadita', grams: 5 }, { label: 'gramos', grams: 1 }] },
    { id: 'almendras', name: 'Almendras naturales', emoji: '🌰', category: 'Grasas', qty: 28, kcal: 579, p: 21.2, c: 21.6, g: 49.9, fiber: 12.5, sugar: 4.4, sodium: 1, nova: 1, units: [{ label: 'puñado (28 g)', grams: 28 }, { label: '10 unidades', grams: 12 }, { label: 'gramos', grams: 1 }] },
    { id: 'nueces', name: 'Nueces', emoji: '🌰', category: 'Grasas', qty: 30, kcal: 654, p: 15.2, c: 13.7, g: 65.2, fiber: 6.7, sugar: 2.6, sodium: 2, nova: 1, units: [{ label: 'puñado (30 g)', grams: 30 }, { label: 'gramos', grams: 1 }] },
    { id: 'mani-crema', name: 'Mantequilla de maní 100% natural', emoji: '🥜', category: 'Grasas', qty: 16, kcal: 588, p: 25.1, c: 20.0, g: 50.4, fiber: 6.0, sugar: 3.5, sodium: 17, nova: 1, units: [{ label: 'cucharada', grams: 16 }, { label: '2 cucharadas', grams: 32 }, { label: 'gramos', grams: 1 }] },
    { id: 'chia', name: 'Semillas de chía', emoji: '🌱', category: 'Grasas', qty: 15, kcal: 486, p: 16.5, c: 42.1, g: 30.7, fiber: 34.4, sugar: 0, sodium: 16, nova: 1, units: [{ label: 'cucharada', grams: 12 }, { label: 'gramos', grams: 1 }] },
    { id: 'chocolate-85', name: 'Chocolate amargo 85% cacao', emoji: '🍫', category: 'Snacks', qty: 20, kcal: 598, p: 8.8, c: 24.0, g: 48.0, fiber: 11.0, sugar: 14.0, sodium: 20, nova: 3, units: [{ label: '2 cuadritos', grams: 20 }, { label: 'onza', grams: 28 }, { label: 'gramos', grams: 1 }] },

    // --- Platos preparados, snacks y bebidas ---
    { id: 'yogur-nueces', name: 'Yogur griego con nueces y miel', emoji: '🥜', category: 'Snacks', qty: 180, kcal: 148, p: 10.5, c: 11.2, g: 6.8, fiber: 1.2, sugar: 8.5, sodium: 35, nova: 1, units: [{ label: 'bowl', grams: 180 }, { label: 'gramos', grams: 1 }] },
    { id: 'plato-pollo', name: 'Pasta integral con pollo y salsa tomate', emoji: '🍝', category: 'Platos', qty: 280, kcal: 152, p: 13.5, c: 19.2, g: 2.3, fiber: 2.8, sugar: 2.4, sodium: 220, nova: 1, units: [{ label: 'plato mediano', grams: 280 }, { label: 'plato grande', grams: 380 }, { label: 'gramos', grams: 1 }] },
    { id: 'papas-atun', name: 'Papas cocidas con atún y oliva', emoji: '🥔', category: 'Platos', qty: 280, kcal: 122, p: 10.8, c: 12.1, g: 3.4, fiber: 1.4, sugar: 0.7, sodium: 165, nova: 1, units: [{ label: 'plato', grams: 280 }, { label: 'gramos', grams: 1 }] },
    { id: 'ceviche', name: 'Ceviche de pescado con camote y maíz', emoji: '🍋', category: 'Platos', qty: 260, kcal: 105, p: 13.8, c: 9.2, g: 1.3, fiber: 1.4, sugar: 1.8, sodium: 310, nova: 1, units: [{ label: 'plato', grams: 260 }, { label: 'gramos', grams: 1 }] },
    { id: 'cafe-negro', name: 'Café negro / Americano sin azúcar', emoji: '☕', category: 'Bebidas', qty: 240, kcal: 2, p: 0.3, c: 0, g: 0, fiber: 0, sugar: 0, sodium: 2, nova: 1, units: [{ label: 'taza', grams: 240 }, { label: 'espresso', grams: 40 }, { label: 'ml / g', grams: 1 }] },
    { id: 'cafe-leche', name: 'Café con leche semidescremada', emoji: '☕', category: 'Bebidas', qty: 250, kcal: 36, p: 2.2, c: 3.6, g: 1.3, fiber: 0, sugar: 3.5, sodium: 32, nova: 1, units: [{ label: 'taza', grams: 250 }, { label: 'ml / g', grams: 1 }] },
    { id: 'te-verde', name: 'Té verde / Infusión sin azúcar', emoji: '🍵', category: 'Bebidas', qty: 250, kcal: 1, p: 0, c: 0.2, g: 0, fiber: 0, sugar: 0, sodium: 1, nova: 1, units: [{ label: 'taza', grams: 250 }, { label: 'ml / g', grams: 1 }] },
    { id: 'gaseosa-zero', name: 'Bebida sin azúcar / Soda zero', emoji: '🥤', category: 'Bebidas', qty: 355, kcal: 0, p: 0, c: 0, g: 0, fiber: 0, sugar: 0, sodium: 15, nova: 4, units: [{ label: 'lata', grams: 355 }, { label: 'vaso', grams: 250 }, { label: 'ml / g', grams: 1 }] },
    { id: 'gaseosa', name: 'Gaseosa azucarada regular', emoji: '🥤', category: 'Bebidas', qty: 355, kcal: 42, p: 0, c: 10.6, g: 0, fiber: 0, sugar: 10.6, sodium: 10, nova: 4, units: [{ label: 'lata', grams: 355 }, { label: 'vaso', grams: 250 }, { label: 'ml / g', grams: 1 }] },
    { id: 'empanada-horno', name: 'Empanada de carne horneada', emoji: '🥟', category: 'Platos', qty: 110, kcal: 235, p: 10.5, c: 25.0, g: 10.2, fiber: 1.5, sugar: 1.5, sodium: 420, nova: 3, units: [{ label: 'unidad', grams: 110 }, { label: '2 unidades', grams: 220 }, { label: 'gramos', grams: 1 }] },
    { id: 'pizza-muzza', name: 'Pizza muzzarella', emoji: '🍕', category: 'Platos', qty: 120, kcal: 266, p: 11.4, c: 30.2, g: 10.8, fiber: 1.8, sugar: 2.9, sodium: 580, nova: 4, units: [{ label: 'porción / slice', grams: 120 }, { label: '2 porciones', grams: 240 }, { label: 'gramos', grams: 1 }] },
    { id: 'hamburguesa-casera', name: 'Hamburguesa casera en pan integral', emoji: '🍔', category: 'Platos', qty: 240, kcal: 198, p: 15.2, c: 17.5, g: 7.4, fiber: 2.3, sugar: 2.4, sodium: 390, nova: 3, units: [{ label: 'unidad', grams: 240 }, { label: 'gramos', grams: 1 }] }
  ];

  const FOOD_CATEGORIES = ['Todos', 'Proteínas', 'Carbohidratos', 'Frutas', 'Verduras', 'Lácteos', 'Grasas', 'Snacks', 'Platos', 'Bebidas'];

  const HEALTHY_MEAL_TEMPLATES = [
    {
      id: 'tpl-desayuno-proteico',
      name: 'Desayuno proteico de avena, huevo y fruta',
      meal: 'desayuno',
      desc: 'Energía sostenida + proteína + fibra soluble para saciedad matinal.',
      items: [
        { id: 'avena', grams: 50 },
        { id: 'leche-descremada', grams: 200 },
        { id: 'huevo', grams: 100 },
        { id: 'platano', grams: 120 }
      ]
    },
    {
      id: 'tpl-almuerzo-plato',
      name: 'Plato saludable: Pollo, arroz integral y brócoli',
      meal: 'almuerzo',
      desc: 'Regla 50/25/25: proteína magra, carbohidrato integral y vegetales.',
      items: [
        { id: 'pollo', grams: 160 },
        { id: 'arroz-integral', grams: 160 },
        { id: 'brocoli', grams: 160 },
        { id: 'ensalada', grams: 150 },
        { id: 'aceite', grams: 10 }
      ]
    },
    {
      id: 'tpl-cena-ligera',
      name: 'Cena ligera de salmón, ensalada y palta',
      meal: 'cena',
      desc: 'Alta en omega-3, proteína y micronutrientes; ligera para dormir mejor.',
      items: [
        { id: 'salmon', grams: 150 },
        { id: 'ensalada', grams: 250 },
        { id: 'palta', grams: 60 }
      ]
    },
    {
      id: 'tpl-snack-saciante',
      name: 'Snack saciante: Yogur griego, arándanos y almendras',
      meal: 'snack1',
      desc: '~18g de proteína + antioxidantes + grasas buenas para evitar picoteos.',
      items: [
        { id: 'yogur', grams: 150 },
        { id: 'arandanos', grams: 75 },
        { id: 'almendras', grams: 15 }
      ]
    },
    {
      id: 'tpl-desayuno-vegano',
      name: 'Desayuno vegano: Avena con bebida de almendra, plátano y chía',
      meal: 'desayuno',
      desc: 'Vegetariano y vegano. Fibra soluble + omega-3 vegetal para empezar con energía.',
      items: [
        { id: 'avena', grams: 50 },
        { id: 'bebida-almendra', grams: 250 },
        { id: 'platano', grams: 120 },
        { id: 'chia', grams: 12 }
      ]
    },
    {
      id: 'tpl-almuerzo-vegano',
      name: 'Almuerzo vegano: Garbanzos con quinoa, brócoli y palta',
      meal: 'almuerzo',
      desc: 'Vegetariano y vegano. Proteína vegetal completa, fibra alta y grasas saludables.',
      items: [
        { id: 'garbanzos', grams: 150 },
        { id: 'quinoa', grams: 160 },
        { id: 'brocoli', grams: 160 },
        { id: 'ensalada', grams: 150 },
        { id: 'palta', grams: 50 }
      ]
    }
  ];

  function parseNum(v) {
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  }

  function mapOpenFoodProduct(p) {
    if (!p || !p.product_name) return null;
    const nu = p.nutriments || {};
    let kcal = parseNum(nu['energy-kcal_100g'] ?? nu['energy-kcal']);
    if (!kcal && (nu['energy-kj_100g'] || nu.energy_100g)) {
      kcal = Math.round(parseNum(nu['energy-kj_100g'] || nu.energy_100g) / 4.184);
    }
    const pVal = Math.round(parseNum(nu.proteins_100g ?? nu.proteins) * 10) / 10;
    const cVal = Math.round(parseNum(nu.carbohydrates_100g ?? nu.carbohydrates) * 10) / 10;
    const gVal = Math.round(parseNum(nu.fat_100g ?? nu.fat) * 10) / 10;
    if (!kcal && !pVal && !cVal && !gVal) return null;
    if (!kcal) kcal = Math.round(pVal * 4 + cVal * 4 + gVal * 9);

    const fiber = Math.round(parseNum(nu.fiber_100g ?? nu.fiber) * 10) / 10;
    const sugar = Math.round(parseNum(nu.sugars_100g ?? nu.sugars) * 10) / 10;
    const sodiumG = parseNum(nu.sodium_100g ?? nu.sodium);
    const sodium = Math.round(sodiumG * 1000);

    const brand = Array.isArray(p.brands) ? p.brands[0]?.replace(/^xx:/, '') : (p.brands || '');
    const code = String(p.code || Date.now());
    const servingMatch = String(p.serving_size || '').match(/(\d+(?:\.\d+)?)\s*(g|ml)/i);
    const servingGrams = servingMatch ? Math.max(5, Math.min(1000, Math.round(Number(servingMatch[1])))) : 100;

    return {
      id: 'off-' + code,
      code,
      source: 'OpenFoodFacts',
      name: String(p.product_name).trim().slice(0, 64),
      brand: String(brand).trim().slice(0, 32),
      emoji: '🏷️',
      category: 'Empaquetados',
      photo: p.image_small_url || null,
      qty: servingGrams,
      kcal: Math.round(kcal),
      p: pVal,
      c: cVal,
      g: gVal,
      fiber,
      sugar,
      sodium,
      nutriscore: p.nutriscore_grade && /^[a-e]$/i.test(p.nutriscore_grade) ? p.nutriscore_grade.toUpperCase() : null,
      nova: Number(p.nova_group) >= 1 && Number(p.nova_group) <= 4 ? Number(p.nova_group) : null,
      units: servingGrams !== 100
        ? [{ label: `porción (${servingGrams} g)`, grams: servingGrams }, { label: 'gramos', grams: 1 }]
        : [{ label: '100 g', grams: 100 }, { label: 'gramos', grams: 1 }]
    };
  }

  async function searchOpenFoodFacts(query) {
    const clean = String(query || '').trim();
    if (clean.length < 2) return [];
    const fields = 'code,product_name,brands,nutriments,nutriscore_grade,nova_group,serving_size,image_small_url';
    const url = `https://search.openfoodfacts.org/search?q=${encodeURIComponent(clean)}&page_size=12&fields=${fields}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    try {
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      const hits = Array.isArray(data.hits) ? data.hits : [];
      return hits.map(mapOpenFoodProduct).filter(Boolean);
    } finally {
      clearTimeout(timer);
    }
  }

  async function lookupBarcode(barcode) {
    const clean = String(barcode || '').replace(/\D/g, '');
    if (clean.length < 6) throw new Error('Código de barras inválido');
    const fields = 'code,product_name,brands,nutriments,nutriscore_grade,nova_group,serving_size,image_small_url';
    const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(clean)}?fields=${fields}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    try {
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) throw new Error('Producto no encontrado');
      const data = await res.json();
      if (!data || data.status === 0 || !data.product) return null;
      const mapped = mapOpenFoodProduct({ ...data.product, code: data.code || clean });
      return mapped;
    } finally {
      clearTimeout(timer);
    }
  }

  /* Etiquetas de exclusión dietética por alimento (solo los que excluyen algo). */
  const FOOD_TAGS = {
    'huevo': ['egg'], 'clara-huevo': ['egg'],
    'yogur': ['dairy'], 'yogur-entero': ['dairy'], 'leche-descremada': ['dairy'], 'leche-entera': ['dairy'],
    'queso': ['dairy'], 'ricotta': ['dairy'], 'whey': ['dairy'], 'cafe-leche': ['dairy'], 'avena-leche': ['dairy'],
    'yogur-nueces': ['dairy', 'honey'],
    'pan-integral': ['gluten'], 'pan-palta': ['gluten'], 'pasta-integral': ['gluten'], 'pasta-blanca': ['gluten'],
    'tortilla': ['gluten'],
    'empanada-horno': ['gluten', 'meat'], 'pizza-muzza': ['gluten', 'dairy'], 'hamburguesa-casera': ['gluten', 'meat'],
    'plato-pollo': ['gluten', 'meat'],
    'pollo': ['meat'], 'muslo-pollo': ['meat'], 'pavo': ['meat'], 'carne-magra': ['meat'], 'lomo-cerdo': ['meat'],
    'atun': ['fish'], 'salmon': ['fish'], 'merluza': ['fish'], 'sardinas': ['fish'], 'ceviche': ['fish'], 'papas-atun': ['fish']
  };

  const DIET_RULES = {
    'vegano': ['meat', 'fish', 'dairy', 'egg', 'honey'],
    'vegetariano': ['meat', 'fish'],
    'sin gluten': ['gluten'],
    'sin lactosa': ['dairy']
  };

  function dietAllows(food, diet) {
    if (!diet || diet === 'ninguna') return true;
    const banned = DIET_RULES[diet];
    if (!banned) return true;
    const tags = FOOD_TAGS[(food && food.id) || ''] || [];
    return !tags.some((t) => banned.includes(t));
  }

  function templateAllowed(tpl, diet) {
    if (!diet || diet === 'ninguna') return true;
    return (tpl && tpl.items ? tpl.items : []).every((item) => {
      const food = FOODS.find((f) => f.id === item.id);
      return !food || dietAllows(food, diet);
    });
  }

  global.APP_FOODS = {
    FOODS,
    FOOD_CATEGORIES,
    HEALTHY_MEAL_TEMPLATES,
    FOOD_TAGS,
    dietAllows,
    templateAllowed,
    searchOpenFoodFacts,
    lookupBarcode
  };
})(window);
