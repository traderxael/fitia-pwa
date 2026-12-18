/* Datos base, cálculo metabólico saludable y utilidades de fecha. */
(function (global) {
  'use strict';

  const FOODS = (global.APP_FOODS && global.APP_FOODS.FOODS) || [];
  const MEALS = [
    { id: 'desayuno', label: 'Desayuno', emoji: '🌅' },
    { id: 'almuerzo', label: 'Almuerzo', emoji: '☀️' },
    { id: 'cena', label: 'Cena', emoji: '🌙' },
    { id: 'snack1', label: 'Snack 1', emoji: '🍎' },
    { id: 'snack2', label: 'Snack 2', emoji: '🥜' }
  ];

  const SOCIAL_POSTS = [
    {
      id: 'p1', user: 'Camila R.', avatar: '🧑🏽‍🦱', time: 'hace 2 h',
      text: 'Hoy tocó entrenar pierna 🏋️‍♀️ Después de 3 semanas siguiendo la rutina y el plan de proteínas, ya subí 5 kg en sentadilla. ¡Vamos con todo!',
      tag: 'Ganancia muscular', likes: 24, comments: [{ user: 'Diego M.', text: '¡Excelente progreso! 💪' }]
    },
    {
      id: 'p2', user: 'Mateo G.', avatar: '🧔🏽', time: 'hace 5 h',
      text: 'El desayuno que más saciedad me da: tostada integral con palta y 2 huevos + café. Simple, rápido y llego sin hambre al almuerzo.',
      tag: 'Desayunos', likes: 17, comments: []
    },
    {
      id: 'p3', user: 'Lucía F.', avatar: '👩🏻‍🦰', time: 'ayer',
      text: 'Consejo para quienes empiezan: no se obsesionen con la báscula de un día. Sumar 8.000 pasos y mirar la tendencia semanal cambia todo ✅',
      tag: 'Hábitos', likes: 42, comments: [{ user: 'Ana P.', text: 'Totalmente cierto 🙌' }]
    }
  ];

  function keyOf(date) {
    const d = new Date(date);
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${m}-${day}`;
  }

  function fromKey(key) {
    const [y, m, d] = key.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function addDays(date, n) {
    const d = new Date(date);
    d.setDate(d.getDate() + n);
    return d;
  }

  function startOfWeek(date) {
    const d = new Date(date);
    const day = (d.getDay() + 6) % 7; // lunes = 0
    d.setDate(d.getDate() - day);
    d.setHours(0, 0, 0, 0);
    return d;
  }

  function calculateTargets(profile) {
    const weight = Math.max(30, Number(profile.weight) || 70);
    const height = Math.max(120, Number(profile.height) || 170);
    const age = Math.max(14, Number(profile.age) || 30);
    const sex = profile.sex === 'femenino' ? 'femenino' : profile.sex === 'otro' ? 'otro' : 'masculino';
    const activity = Number(profile.activity) || 1.375;
    const goal = profile.goal || 'mantenimiento';
    const weeklyRate = Math.max(0.1, Math.min(0.9, Number(profile.weeklyRate) || 0.5));
    const conds = Array.isArray(profile.conditions) ? profile.conditions : [];
    const safety = profile.safety || (conds.includes('embarazo') ? 'embarazo' : conds.includes('tca') ? 'tca' : null);

    const bmr = 10 * weight + 6.25 * height - 5 * age + (sex === 'femenino' ? -161 : sex === 'otro' ? -78 : 5);
    const tdee = bmr * activity;
    const minKcal = sex === 'femenino' || sex === 'otro' ? 1200 : 1500;

    let rawKcal = tdee;
    if (safety) {
      // Embarazo/lactancia o historial de TCA: mantenimiento, sin déficit ni superávit agresivo.
      rawKcal = tdee;
    } else if (goal === 'perdida') {
      const deficit = Math.min(750, Math.max(250, Math.round((weeklyRate * 7700) / 7)));
      rawKcal = tdee - deficit;
    } else if (goal === 'ganancia') {
      const surplus = Math.min(450, Math.max(180, Math.round((weeklyRate * 7700) / 7)));
      rawKcal = tdee + surplus;
    } else if (goal === 'recomposicion') {
      rawKcal = tdee - 150;
    }

    const clampedToFloor = !safety && goal !== 'ganancia' && rawKcal < minKcal;
    const kcal = Math.max(minKcal, Math.round(rawKcal / 10) * 10);

    const hM = height / 100;
    const bmi = weight / (hM * hM);
    const refWeight = bmi > 30 ? Math.min(weight, Math.round(25 * hM * hM * 1.1)) : weight;

    let proteinPerKg = goal === 'recomposicion' ? 2.0 : goal === 'perdida' ? 1.9 : goal === 'ganancia' ? 1.8 : 1.6;
    if (age >= 60) proteinPerKg = Math.max(proteinPerKg, 1.8);
    if (safety) proteinPerKg = Math.max(proteinPerKg, 1.8);
    const p = Math.round(refWeight * proteinPerKg);
    const minFat = Math.round(refWeight * 0.65);
    const targetFat = Math.max(minFat, Math.round((kcal * 0.26) / 9));
    const maxFatForCarbs = Math.max(minFat, Math.floor((kcal - p * 4 - 200) / 9));
    const g = Math.min(targetFat, maxFatForCarbs);
    const c = Math.max(50, Math.round((kcal - p * 4 - g * 9) / 4));
    const fiber = Math.max(25, Math.round((kcal / 1000) * 14));
    const waterGoal = Math.max(6, Math.min(14, Math.round((weight * 0.035) / 0.25)));

    return { kcal, p, c, g, fiber, waterGoal, bmr: Math.round(bmr), tdee: Math.round(tdee), clampedToFloor, safety };
  }

  function seededState() {
    const today = keyOf(new Date());
    const back = (n) => keyOf(addDays(new Date(), -n));

    return {
      version: 3,
      syncCode: null,
      updatedAt: 0,
      profile: {
        onboarded: false,
        demo: true,
        name: 'Alex',
        goal: 'Pérdida de Grasa Saludable',
        goalType: 'perdida',
        emoji: '🔥',
        startWeight: 78,
        targetWeight: 72,
        weeklyRate: 0.5,
        age: 30,
        height: 174,
        sex: 'masculino',
        activity: 1.375,
        trainDays: 3,
        stepsGoal: 8000,
        waterGoal: 9,
        reminders: false,
        reminderTime: '09:00',
        experience: 'principiante',
        place: 'casa',
        equipment: 'mancuernas',
        sessionMin: 30,
        injuries: ['ninguna'],
        sleepHours: '7a9',
        stress: 'medio',
        sedentary: false,
        diet: 'ninguna',
        allergies: '',
        conditions: ['ninguna'],
        waist: 84,
        hip: 98,
        mealsPerDay: 5,
        favoriteFoodIds: ['huevo', 'pollo', 'avena'],
        recommendedRoutineId: null,
        safety: null,
        motivations: ['salud', 'apariencia'],
        focusAreas: ['completo'],
        activityLevel: 'ligero',
        askOnOpen: true,
        targets: { kcal: 1950, p: 148, c: 198, g: 63, fiber: 27 }
      },
      gamification: { badges: {}, lastLevel: null },
      days: {
        [today]: {
          water: 5,
          steps: 5400,
          sleep: 7.5,
          habits: {},
          finished: false,
          workouts: [{ id: 'w-demo-0', name: 'Caminata rápida', type: 'cardio', durationMin: 30, kcal: 165 }],
          meals: {
            desayuno: [{ id: 'pan-palta', grams: 120, count: 1.3, unit: 'tostada' }, { id: 'huevo', grams: 100, count: 2, unit: 'unidad' }],
            almuerzo: [{ id: 'pollo', grams: 160, count: 1, unit: 'filete mediano' }, { id: 'arroz-integral', grams: 150, count: 1, unit: 'porción' }, { id: 'brocoli', grams: 150, count: 1, unit: 'porción' }],
            cena: [],
            snack1: [{ id: 'yogur', grams: 150, count: 1, unit: 'envase' }, { id: 'manzana', grams: 180, count: 1, unit: 'unidad mediana' }],
            snack2: []
          }
        },
        [back(1)]: {
          water: 8, steps: 8600, sleep: 8, habits: {}, finished: true,
          workouts: [{ id: 'w-demo-1', name: 'Fuerza Full Body (3 días/sem)', type: 'fuerza', durationMin: 45, kcal: 280 }],
          meals: {
            desayuno: [{ id: 'avena', grams: 50 }, { id: 'leche-descremada', grams: 250 }, { id: 'platano', grams: 120 }],
            almuerzo: [{ id: 'arroz-frijoles', grams: 250 }, { id: 'pollo', grams: 150 }, { id: 'ensalada', grams: 200 }],
            cena: [{ id: 'salmon', grams: 150 }, { id: 'ensalada', grams: 250 }],
            snack1: [{ id: 'almendras', grams: 28 }],
            snack2: []
          }
        },
        [back(2)]: {
          water: 7, steps: 7900, sleep: 7, habits: {}, finished: true,
          workouts: [],
          meals: {
            desayuno: [{ id: 'huevo', grams: 150 }, { id: 'pan-integral', grams: 60 }],
            almuerzo: [{ id: 'pollo', grams: 180 }, { id: 'papa', grams: 200 }, { id: 'tomate', grams: 150 }],
            cena: [{ id: 'lentejas', grams: 220 }, { id: 'espinaca', grams: 120 }],
            snack1: [{ id: 'platano', grams: 120 }],
            snack2: []
          }
        },
        [back(3)]: {
          water: 8, steps: 9200, sleep: 7.5, habits: {}, finished: true,
          workouts: [{ id: 'w-demo-2', name: 'Casa Sin Equipo (Full Body)', type: 'fuerza', durationMin: 30, kcal: 210 }],
          meals: {
            desayuno: [{ id: 'pan-palta', grams: 180 }],
            almuerzo: [{ id: 'atun', grams: 120 }, { id: 'quinoa', grams: 160 }, { id: 'ensalada', grams: 200 }],
            cena: [{ id: 'papas-atun', grams: 280 }],
            snack1: [{ id: 'yogur', grams: 150 }],
            snack2: []
          }
        }
      },
      weights: [
        { date: back(21), kg: 78.0 },
        { date: back(14), kg: 77.4 },
        { date: back(7), kg: 76.9 },
        { date: today, kg: 76.4 }
      ],
      workouts: [
        {
          id: 'w-demo-1',
          date: back(1),
          name: 'Fuerza Full Body (3 días/sem)',
          type: 'fuerza',
          durationMin: 45,
          kcal: 280,
          volumeKg: 3120,
          setsCompleted: 14,
          exercises: [
            { id: 'sentadilla-copa', name: 'Sentadilla goblet (mancuerna)', muscle: 'Piernas', sets: [{ weight: 16, reps: 12, done: true }, { weight: 16, reps: 12, done: true }, { weight: 18, reps: 10, done: true }] },
            { id: 'press-banca', name: 'Press de banca', muscle: 'Pecho', sets: [{ weight: 40, reps: 10, done: true }, { weight: 45, reps: 8, done: true }, { weight: 45, reps: 8, done: true }] },
            { id: 'jalon-pecho', name: 'Jalón al pecho en polea', muscle: 'Espalda', sets: [{ weight: 35, reps: 12, done: true }, { weight: 40, reps: 10, done: true }, { weight: 40, reps: 10, done: true }] }
          ]
        }
      ],
      customRoutines: [],
      activeWorkout: null,
      photos: [],
      customFoods: [],
      cachedFoods: [],
      favorites: ['huevo', 'pollo', 'avena'],
      recentFoods: ['pollo', 'huevo', 'yogur', 'platano'],
      posts: [],
      metrics: [{ id: 'm1', name: 'Cintura', value: '86', unit: 'cm', date: today }],
      social: { likes: {}, comments: {}, joined: {} },
      chat: [],
      bannerDismissed: false,
      lastCheckInAt: 0
    };
  }

  function realState(profile) {
    const today = keyOf(new Date());
    const conds = Array.isArray(profile.conditions) ? profile.conditions : ['ninguna'];
    const safety = conds.includes('embarazo') ? 'embarazo' : conds.includes('tca') ? 'tca' : null;
    const goal = safety ? 'mantenimiento' : (profile.goal || 'mantenimiento');
    const startWeight = Math.max(30, Number(profile.weight) || 70);
    const defaultTarget = goal === 'perdida'
      ? Math.max(40, Math.round((startWeight - 5) * 10) / 10)
      : goal === 'ganancia'
        ? Math.round((startWeight + 4) * 10) / 10
        : startWeight;
    const targetWeight = Number(profile.targetWeight) || defaultTarget;
    const weeklyRate = safety || goal === 'mantenimiento' || goal === 'recomposicion'
      ? 0.25
      : Math.max(0.25, Math.min(0.75, Number(profile.weeklyRate) || 0.5));
    const targets = calculateTargets({ ...profile, goal, weeklyRate, conditions: conds, safety });
    const goalLabels = {
      ganancia: 'Ganancia Muscular',
      perdida: 'Pérdida de Grasa',
      recomposicion: 'Recomposición Corporal',
      mantenimiento: 'Salud y Mantenimiento'
    };
    const goalEmojis = { ganancia: '💪', perdida: '🔥', recomposicion: '⚡', mantenimiento: '⚖️' };
    return {
      version: 3,
      syncCode: null,
      updatedAt: 0,
      profile: {
        onboarded: true,
        demo: false,
        name: String(profile.name || 'Tú').trim().slice(0, 20),
        goal: goalLabels[goal] || 'Salud y Mantenimiento',
        goalType: goal,
        emoji: goalEmojis[goal] || '⚖️',
        startWeight,
        targetWeight,
        weeklyRate,
        waterGoal: targets.waterGoal,
        stepsGoal: Math.max(3000, Number(profile.stepsGoal) || 8000),
        trainDays: Math.max(1, Math.min(7, Number(profile.trainDays) || 3)),
        reminders: false,
        reminderTime: '09:00',
        targets: { kcal: targets.kcal, p: targets.p, c: targets.c, g: targets.g, fiber: targets.fiber },
        age: Number(profile.age) || 30,
        height: Number(profile.height) || 170,
        sex: profile.sex || 'masculino',
        activity: Number(profile.activity) || 1.375,
        experience: profile.experience || 'principiante',
        place: profile.place || 'casa',
        equipment: profile.equipment || 'ninguno',
        sessionMin: Math.max(15, Math.min(120, Number(profile.sessionMin) || 30)),
        injuries: Array.isArray(profile.injuries) && profile.injuries.length ? profile.injuries : ['ninguna'],
        sleepHours: profile.sleepHours || '7a9',
        stress: profile.stress || 'medio',
        sedentary: !!profile.sedentary,
        diet: profile.diet || 'ninguna',
        allergies: String(profile.allergies || '').trim().slice(0, 80),
        conditions: conds.length ? conds : ['ninguna'],
        waist: profile.waist ? Math.max(30, Math.min(250, Number(profile.waist))) : null,
        hip: profile.hip ? Math.max(30, Math.min(250, Number(profile.hip))) : null,
        mealsPerDay: Math.min(5, Math.max(3, Number(profile.mealsPerDay) || 4)),
        favoriteFoodIds: Array.isArray(profile.favoriteFoodIds) ? profile.favoriteFoodIds : [],
        recommendedRoutineId: null,
        safety,
        motivations: Array.isArray(profile.motivations) ? profile.motivations : [],
        focusAreas: Array.isArray(profile.focusAreas) && profile.focusAreas.length ? profile.focusAreas : ['completo'],
        activityLevel: profile.activityLevel || 'ligero',
        askOnOpen: profile.askOnOpen !== false
      },
      gamification: { badges: {}, lastLevel: null },
      days: {},
      weights: [{ date: today, kg: startWeight }],
      workouts: [],
      customRoutines: [],
      activeWorkout: null,
      photos: [],
      customFoods: [],
      cachedFoods: [],
      favorites: [],
      recentFoods: [],
      posts: [],
      metrics: [],
      social: { likes: {}, comments: {}, joined: {} },
      chat: [],
      bannerDismissed: false,
      lastCheckInAt: 0
    };
  }

  function unitsFor(food) {
    if (food && Array.isArray(food.units) && food.units.length) {
      const hasGrams = food.units.some((u) => u.grams === 1);
      return hasGrams ? food.units : [...food.units, { label: 'gramos', grams: 1 }];
    }
    const baseQty = (food && food.qty) || 100;
    return [
      { label: 'porción', grams: baseQty },
      { label: 'gramos', grams: 1 },
      { label: 'cucharada', grams: 15 },
      { label: 'taza', grams: 200 }
    ];
  }

  global.APP_DATA = { FOODS, MEALS, SOCIAL_POSTS, seededState, realState, calculateTargets, unitsFor, keyOf, fromKey, addDays, startOfWeek };
})(window);