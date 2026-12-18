/* Estado de la app: persistencia híbrida (localStorage + IndexedDB media), cálculos adaptativos, nutrición y entreno. */
(function (global) {
  'use strict';

  const { FOODS, MEALS, keyOf, addDays, startOfWeek, seededState } = global.APP_DATA;
  const { EXERCISES, CARDIO_ACTIVITIES, ROUTINES } = global.APP_EXERCISES || { EXERCISES: [], CARDIO_ACTIVITIES: [], ROUTINES: [] };
  const STORAGE_KEY = 'nutriplan.state.v1';
  const MEDIA_DB = 'nutriplan-media';
  const MEDIA_STORE = 'files';

  const mediaCache = {};
  let dbPromise = null;

  function openMediaDB() {
    if (dbPromise) return dbPromise;
    if (!('indexedDB' in global)) return Promise.resolve(null);
    dbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(MEDIA_DB, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(MEDIA_STORE)) db.createObjectStore(MEDIA_STORE);
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch (e) {
        resolve(null);
      }
    });
    return dbPromise;
  }

  function putMedia(id, dataUrl) {
    if (!dataUrl || !String(dataUrl).startsWith('data:')) return dataUrl;
    const ref = 'media://' + id;
    mediaCache[ref] = dataUrl;
    openMediaDB().then((db) => {
      if (!db) return;
      try {
        const tx = db.transaction(MEDIA_STORE, 'readwrite');
        tx.objectStore(MEDIA_STORE).put(dataUrl, ref);
      } catch (e) {}
    });
    return ref;
  }

  function deleteMedia(ref) {
    if (!ref || !String(ref).startsWith('media://')) return;
    delete mediaCache[ref];
    openMediaDB().then((db) => {
      if (!db) return;
      try {
        const tx = db.transaction(MEDIA_STORE, 'readwrite');
        tx.objectStore(MEDIA_STORE).delete(ref);
      } catch (e) {}
    });
  }

  function resolveMedia(src) {
    if (!src) return '';
    const str = String(src);
    if (str.startsWith('media://')) return mediaCache[str] || '';
    return str;
  }

  let state = load();
  const listeners = [];

  function normalize(saved) {
    const seed = seededState();
    const s = saved || {};
    const profile = {
      ...seed.profile,
      ...(s.profile || {}),
      targets: { ...seed.profile.targets, ...((s.profile && s.profile.targets) || {}) }
    };
    if (!profile.targets.fiber) profile.targets.fiber = 25;
    if (!profile.stepsGoal) profile.stepsGoal = 8000;
    if (!profile.trainDays) profile.trainDays = 3;
    if (!profile.goalType) {
      profile.goalType = profile.targetWeight < profile.startWeight ? 'perdida' : profile.targetWeight > profile.startWeight ? 'ganancia' : 'mantenimiento';
    }
    return {
      ...seed,
      ...s,
      version: 3,
      syncCode: s.syncCode || null,
      updatedAt: s.updatedAt || 0,
      days: s.days || {},
      weights: Array.isArray(s.weights) ? s.weights : [],
      workouts: Array.isArray(s.workouts) ? s.workouts : [],
      customRoutines: Array.isArray(s.customRoutines) ? s.customRoutines : [],
      activeWorkout: s.activeWorkout || null,
      photos: Array.isArray(s.photos) ? s.photos : [],
      customFoods: Array.isArray(s.customFoods) ? s.customFoods : [],
      cachedFoods: Array.isArray(s.cachedFoods) ? s.cachedFoods : [],
      favorites: Array.isArray(s.favorites) ? s.favorites : [],
      recentFoods: Array.isArray(s.recentFoods) ? s.recentFoods : [],
      posts: Array.isArray(s.posts) ? s.posts : [],
      metrics: Array.isArray(s.metrics) ? s.metrics : [],
      chat: Array.isArray(s.chat) ? s.chat : [],
      profile,
      social: { ...seed.social, ...(s.social || {}) },
      gamification: {
        badges: (s.gamification && s.gamification.badges) || {},
        lastLevel: (s.gamification && typeof s.gamification.lastLevel === 'number') ? s.gamification.lastLevel : null
      }
    };
  }

  let pendingLevelUp = null;

  function gameCtx() {
    return { state, getDay, totalsFor, scoreFor, streak };
  }

  function gameProgress() {
    const G = global.APP_GAME;
    if (!G) return null;
    try { return G.progress(gameCtx()); } catch (error) { return null; }
  }

  function gameSync() {
    const G = global.APP_GAME;
    if (!G) return;
    if (!state.gamification) state.gamification = { badges: {}, lastLevel: null };
    const g = state.gamification;
    const prog = gameProgress();
    if (!prog) return;
    const today = keyOf(new Date());
    Object.keys(prog.unlocked || {}).forEach((id) => { if (!g.badges[id]) g.badges[id] = today; });
    if (g.lastLevel === null || g.lastLevel === undefined) {
      g.lastLevel = prog.level; // primera vez: sin celebración
    } else if (prog.level > g.lastLevel) {
      pendingLevelUp = { from: g.lastLevel, level: prog.level, title: prog.title };
      g.lastLevel = prog.level;
    } else if (prog.level < g.lastLevel) {
      g.lastLevel = prog.level;
    }
  }

  function consumeLevelUp() {
    const lu = pendingLevelUp;
    pendingLevelUp = null;
    return lu;
  }

  function offloadInlinePhotos() {
    let changed = false;
    state.photos.forEach((p) => {
      if (p.src && p.src.startsWith('data:')) {
        p.src = putMedia(p.id || ('ph-' + Date.now()), p.src);
        changed = true;
      }
    });
    state.posts.forEach((p) => {
      if (p.photo && p.photo.startsWith('data:')) {
        p.photo = putMedia(p.id || ('post-' + Date.now()), p.photo);
        changed = true;
      }
    });
    state.customFoods.forEach((f) => {
      if (f.photo && f.photo.startsWith('data:')) {
        f.photo = putMedia(f.id || ('food-' + Date.now()), f.photo);
        changed = true;
      }
    });
    return changed;
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? normalize(JSON.parse(raw)) : seededState();
    } catch (error) {
      console.warn('No se pudo leer el estado guardado:', error);
      return seededState();
    }
  }

  async function initMedia() {
    const db = await openMediaDB();
    if (!db) return;
    await new Promise((resolve) => {
      try {
        const tx = db.transaction(MEDIA_STORE, 'readonly');
        const store = tx.objectStore(MEDIA_STORE);
        const req = store.openCursor();
        req.onsuccess = (e) => {
          const cursor = e.target.result;
          if (cursor) {
            mediaCache[cursor.key] = cursor.value;
            cursor.continue();
          } else {
            resolve();
          }
        };
        req.onerror = () => resolve();
      } catch (e) {
        resolve();
      }
    });
    if (offloadInlinePhotos()) persistLocal();
    listeners.forEach((fn) => fn(state));
  }

  let syncTimer;

  function persistLocal() {
    try {
      offloadInlinePhotos();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (error) {
      console.warn('Error guardando estado en localStorage:', error);
      return false;
    }
  }

  function pushRemote() {
    if (!state.syncCode || !global.Api || !global.Api.enabled) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      global.Api.saveState(state.syncCode, state).catch(() => {});
    }, 900);
  }

  function save() {
    state.updatedAt = Date.now();
    gameSync();
    persistLocal();
    listeners.forEach((fn) => fn(state));
    pushRemote();
  }

  async function hydrate() {
    if (!state.syncCode || !global.Api || !global.Api.enabled) return false;
    try {
      const remote = await global.Api.getState(state.syncCode);
      if (remote && remote.state && (remote.updatedAt || 0) > (state.updatedAt || 0)) {
        state = normalize(remote.state);
        persistLocal();
        listeners.forEach((fn) => fn(state));
        return true;
      }
    } catch (error) {
      console.warn('Sincronización no disponible, se usa el estado local:', error.message);
    }
    return false;
  }

  function setSyncCode(code) {
    state.syncCode = code || null;
    save();
  }

  function useCode(code) {
    state.syncCode = code || null;
    persistLocal();
  }

  function replaceState(next) {
    state = normalize(next);
    save();
  }

  function subscribe(fn) {
    listeners.push(fn);
    return () => {
      const idx = listeners.indexOf(fn);
      if (idx >= 0) listeners.splice(idx, 1);
    };
  }

  function emptyDay() {
    return {
      water: 0,
      steps: 0,
      sleep: 0,
      habits: {},
      finished: false,
      workouts: [],
      meals: { desayuno: [], almuerzo: [], cena: [], snack1: [], snack2: [] }
    };
  }

  function getDay(key) {
    if (!state.days[key]) state.days[key] = emptyDay();
    const day = state.days[key];
    day.meals = day.meals || {};
    Object.keys(emptyDay().meals).forEach((meal) => { day.meals[meal] = day.meals[meal] || []; });
    day.workouts = day.workouts || [];
    day.habits = day.habits || {};
    day.steps = Number(day.steps) || 0;
    day.sleep = Number(day.sleep) || 0;
    day.water = Number(day.water) || 0;
    return day;
  }

  function foodById(id) {
    return FOODS.find((food) => food.id === id)
      || state.customFoods.find((food) => food.id === id)
      || state.cachedFoods.find((food) => food.id === id);
  }

  function cacheExternalFood(food) {
    if (!food || !food.id) return food;
    if (foodById(food.id)) return foodById(food.id);
    state.cachedFoods.unshift(food);
    if (state.cachedFoods.length > 80) state.cachedFoods = state.cachedFoods.slice(0, 80);
    save();
    return food;
  }

  function addCustomFood(food) {
    const grams = Math.max(1, Number(food.grams) || 100);
    const factor = 100 / grams;
    const id = 'custom-' + Date.now();
    const photoRef = food.photo ? putMedia(id, food.photo) : null;
    const custom = {
      id,
      name: String(food.name || 'Comida').trim().slice(0, 60),
      emoji: food.emoji || (photoRef ? '📷' : '🍽️'),
      category: food.category || 'Personalizados',
      qty: grams,
      photo: photoRef,
      kcal: Math.round((Number(food.kcal) || 0) * factor),
      p: Math.round((Number(food.p) || 0) * factor * 10) / 10,
      c: Math.round((Number(food.c) || 0) * factor * 10) / 10,
      g: Math.round((Number(food.g) || 0) * factor * 10) / 10,
      fiber: Math.round((Number(food.fiber) || 0) * factor * 10) / 10,
      nova: 1,
      units: grams !== 100 ? [{ label: `porción (${grams} g)`, grams }, { label: 'gramos', grams: 1 }] : [{ label: '100 g', grams: 100 }, { label: 'gramos', grams: 1 }]
    };
    state.customFoods.unshift(custom);
    save();
    return custom;
  }

  function itemNutrition(entry) {
    const food = foodById(entry.id);
    if (!food) return { kcal: 0, p: 0, c: 0, g: 0, fiber: 0, sugar: 0, produce: 0, ultraKcal: 0 };
    const factor = entry.grams / 100;
    const kcal = Math.round((food.kcal || 0) * factor);
    return {
      kcal,
      p: Math.round((food.p || 0) * factor * 10) / 10,
      c: Math.round((food.c || 0) * factor * 10) / 10,
      g: Math.round((food.g || 0) * factor * 10) / 10,
      fiber: Math.round((food.fiber || 0) * factor * 10) / 10,
      sugar: Math.round((food.sugar || 0) * factor * 10) / 10,
      produce: food.isProduce ? Math.round((entry.grams / 80) * 10) / 10 : 0,
      ultraKcal: food.nova === 4 ? kcal : 0
    };
  }

  function currentWeight() {
    if (state.weights.length) return state.weights[state.weights.length - 1].kg;
    return state.profile.startWeight || 70;
  }

  function exerciseBurnFor(key) {
    const day = getDay(key);
    const workoutKcal = (day.workouts || []).reduce((sum, w) => sum + (Number(w.kcal) || 0), 0);
    const weight = currentWeight();
    const stepsKcal = Math.round((day.steps || 0) * 0.04 * (weight / 70));
    return { workoutKcal, stepsKcal, total: workoutKcal + stepsKcal };
  }

  function totalsFor(key) {
    const day = getDay(key);
    const total = { kcal: 0, p: 0, c: 0, g: 0, fiber: 0, sugar: 0, produceServings: 0, ultraKcal: 0 };
    Object.values(day.meals).forEach((items) => {
      items.forEach((entry) => {
        const n = itemNutrition(entry);
        total.kcal += n.kcal;
        total.p += n.p;
        total.c += n.c;
        total.g += n.g;
        total.fiber += n.fiber;
        total.sugar += n.sugar;
        total.produceServings += n.produce;
        total.ultraKcal += n.ultraKcal;
      });
    });
    total.p = Math.round(total.p);
    total.c = Math.round(total.c);
    total.g = Math.round(total.g);
    total.fiber = Math.round(total.fiber);
    total.sugar = Math.round(total.sugar);
    total.produceServings = Math.round(total.produceServings * 10) / 10;
    const burn = exerciseBurnFor(key);
    total.exerciseKcal = burn.total;
    return total;
  }

  function scoreBreakdown(key) {
    const total = totalsFor(key);
    if (!total.kcal) return null;
    const t = state.profile.targets;
    const day = getDay(key);
    const kcalDiffRatio = Math.abs(total.kcal - t.kcal) / Math.max(1000, t.kcal);
    const kcalPts = Math.round(35 * Math.max(0, 1 - kcalDiffRatio * 1.8));
    const proteinRatio = Math.min(1.1, total.p / Math.max(40, t.p));
    const proteinPts = Math.round(30 * Math.min(1, proteinRatio));
    const fiberRatio = Math.min(1, total.fiber / Math.max(20, t.fiber || 25));
    const produceRatio = Math.min(1, total.produceServings / 5);
    const qualityPts = Math.round(20 * (fiberRatio * 0.55 + produceRatio * 0.45));
    const waterRatio = Math.min(1, day.water / Math.max(6, state.profile.waterGoal || 8));
    const moveRatio = Math.min(1, (day.steps / Math.max(4000, state.profile.stepsGoal || 8000)) + (day.workouts.length ? 0.5 : 0));
    const habitPts = Math.round(15 * (waterRatio * 0.5 + moveRatio * 0.5));
    const ultraRatio = total.ultraKcal / Math.max(1, total.kcal);
    const ultraPenalty = ultraRatio > 0.35 ? Math.round((ultraRatio - 0.35) * 20) : 0;
    const totalScore = Math.max(30, Math.min(100, kcalPts + proteinPts + qualityPts + habitPts - ultraPenalty));
    return {
      score: totalScore,
      kcalPts,
      proteinPts,
      qualityPts,
      habitPts,
      ultraPenalty,
      ultraPct: Math.round(ultraRatio * 100)
    };
  }

  function scoreFor(key) {
    const b = scoreBreakdown(key);
    return b ? b.score : null;
  }

  function weekDays(anchor) {
    const monday = startOfWeek(anchor || new Date());
    const names = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
    return names.map((label, i) => {
      const date = addDays(monday, i);
      const key = keyOf(date);
      return { key, label, num: date.getDate(), today: key === keyOf(new Date()), logged: hasLogs(key) };
    });
  }

  function mealsForPlan(dayKey) {
    const n = Math.min(5, Math.max(3, Number(state.profile.mealsPerDay) || 5));
    const order = {
      3: ['desayuno', 'almuerzo', 'cena'],
      4: ['desayuno', 'almuerzo', 'snack1', 'cena'],
      5: ['desayuno', 'almuerzo', 'cena', 'snack1', 'snack2']
    }[n];
    const ids = order.slice();
    const day = state.days[dayKey] || {};
    ['desayuno', 'almuerzo', 'cena', 'snack1', 'snack2'].forEach((meal) => {
      if (!ids.includes(meal) && day.meals && (day.meals[meal] || []).length) ids.push(meal);
    });
    return MEALS.filter((m) => ids.includes(m.id)).sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
  }

  function hasLogs(key) {
    const day = state.days[key];
    return !!day && Object.values(day.meals || {}).some((items) => items.length > 0);
  }

  function streak() {
    let count = 0;
    let cursor = new Date();
    if (!hasLogs(keyOf(cursor))) cursor = addDays(cursor, -1);
    while (hasLogs(keyOf(cursor))) {
      count++;
      cursor = addDays(cursor, -1);
    }
    return count;
  }

  function weeklySummary() {
    const days = weekDays().map((d) => ({ ...d, logged: hasLogs(d.key), kcal: totalsFor(d.key).kcal, p: totalsFor(d.key).p }));
    const logged = days.filter((d) => d.logged);
    const average = logged.length ? Math.round(logged.reduce((sum, d) => sum + d.kcal, 0) / logged.length) : 0;
    const avgProtein = logged.length ? Math.round(logged.reduce((sum, d) => sum + d.p, 0) / logged.length) : 0;
    return { days, average, avgProtein, loggedCount: logged.length };
  }

  function emaWeights() {
    const list = state.weights || [];
    if (!list.length) return [];
    let ema = list[0].kg;
    return list.map((w, i) => {
      ema = i === 0 ? w.kg : Math.round((ema * 0.72 + w.kg * 0.28) * 100) / 100;
      return { ...w, trend: Math.round(ema * 10) / 10 };
    });
  }

  function projection() {
    const p = state.profile;
    const ema = emaWeights();
    const current = ema.length ? ema[ema.length - 1].kg : p.startWeight;
    const trend = ema.length ? ema[ema.length - 1].trend : current;
    const goal = Number(p.targetWeight) || p.startWeight;
    const start = Number(p.startWeight) || current;
    const goalType = p.goalType || (goal < start ? 'perdida' : goal > start ? 'ganancia' : 'mantenimiento');
    const isLoss = goal < start || (goal === start && goalType === 'perdida');
    const isGain = goal > start || (goal === start && goalType === 'ganancia');

    const remaining = Math.abs(Math.round((goal - current) * 10) / 10);
    const reached = isLoss
      ? current <= goal + 0.1
      : isGain
        ? current >= goal - 0.1
        : Math.abs(current - goal) <= 0.4;

    let progress = 1;
    const span = Math.abs(goal - start);
    if (span >= 0.2) {
      if (isLoss) progress = Math.max(0, Math.min(1, (start - current) / (start - goal)));
      else if (isGain) progress = Math.max(0, Math.min(1, (current - start) / (goal - start)));
    }
    if (reached) progress = 1;

    const rate = Math.max(0.15, Number(p.weeklyRate) || 0.5);
    const weeks = reached ? 0 : Math.max(1, Math.ceil(remaining / rate));
    const eta = keyOf(addDays(new Date(), weeks * 7));
    const changeFromStart = Math.round((current - start) * 10) / 10;

    return { current, trend, remaining, weeks, eta, progress, goal, reached, isLoss, isGain, goalType, changeFromStart };
  }

  function adaptiveCheckIn() {
    const ema = emaWeights();
    const proj = projection();
    const p = state.profile;
    const today = new Date();
    let loggedDays = 0;
    let kcalSum = 0;
    for (let i = 0; i < 14; i++) {
      const k = keyOf(addDays(today, -i));
      const t = totalsFor(k);
      if (t.kcal > 400) {
        loggedDays++;
        kcalSum += t.kcal;
      }
    }
    if (loggedDays < 5 || ema.length < 2) {
      return {
        ready: false,
        loggedDays,
        weightEntries: ema.length,
        message: `Registra al menos 5 días de comidas (${loggedDays}/5) y 2 pesajes (${ema.length}/2) para activar el ajuste adaptativo.`
      };
    }
    const first = ema[Math.max(0, ema.length - 4)];
    const last = ema[ema.length - 1];
    const daysSpan = Math.max(1, Math.round((new Date(last.date + 'T12:00:00') - new Date(first.date + 'T12:00:00')) / 86400000));
    if (daysSpan < 6) {
      return {
        ready: false,
        loggedDays,
        weightEntries: ema.length,
        message: 'Aún no pasan 7 días desde tu referencia anterior. Sigue registrando constante para evaluar la tendencia real.'
      };
    }

    const avgIntake = Math.round(kcalSum / loggedDays);
    const observedRatePerWeek = Math.round(((last.trend - first.trend) / (daysSpan / 7)) * 100) / 100;
    const minKcal = p.sex === 'femenino' ? 1200 : 1500;
    const targetRate = proj.isLoss ? -(p.weeklyRate || 0.5) : proj.isGain ? (p.weeklyRate || 0.35) : 0;

    let recommendedKcal = p.targets.kcal;
    let status = 'ok';
    let title = 'Tu plan va al ritmo ideal';
    let detail = `Tendencia: ${observedRatePerWeek > 0 ? '+' : ''}${observedRatePerWeek} kg/sem con promedio de ${avgIntake} kcal/día. Mantén el rumbo actual.`;

    if (proj.isLoss) {
      if (observedRatePerWeek > -0.15 && p.targets.kcal > minKcal + 80) {
        recommendedKcal = Math.max(minKcal, p.targets.kcal - 120);
        status = 'adjust';
        title = 'Ritmo más lento de lo esperado';
        detail = `Tu tendencia cambió ${observedRatePerWeek} kg/sem en ${daysSpan} días. Sugerimos ajustar a ${recommendedKcal} kcal (-120 kcal) o sumar +1.500 pasos diarios.`;
      } else if (observedRatePerWeek < -(p.weeklyRate * 1.45)) {
        recommendedKcal = p.targets.kcal + 120;
        status = 'adjust';
        title = 'Estás bajando muy rápido';
        detail = `Bajar a ${observedRatePerWeek} kg/sem puede costar masa muscular. Sugerimos subir a ${recommendedKcal} kcal (+120 kcal) para proteger tu energía.`;
      }
    } else if (proj.isGain) {
      if (observedRatePerWeek < 0.1) {
        recommendedKcal = p.targets.kcal + 130;
        status = 'adjust';
        title = 'Necesitas un poco más de energía';
        detail = `Tu tendencia fue ${observedRatePerWeek} kg/sem. Sugerimos subir a ${recommendedKcal} kcal (+130 kcal) para impulsar la ganancia muscular.`;
      } else if (observedRatePerWeek > 0.65) {
        recommendedKcal = Math.max(minKcal, p.targets.kcal - 100);
        status = 'adjust';
        title = 'Subida rápida: moderemos el superávit';
        detail = `Subir a +${observedRatePerWeek} kg/sem puede acumular grasa extra. Sugerimos ajustar a ${recommendedKcal} kcal (-100 kcal).`;
      }
    }

    return {
      ready: true,
      status,
      title,
      detail,
      observedRatePerWeek,
      targetRate,
      avgIntake,
      recommendedKcal,
      canApply: status === 'adjust' && recommendedKcal !== p.targets.kcal
    };
  }

  function applyAdaptiveTargets(nextKcal) {
    const p = state.profile;
    const minKcal = p.sex === 'femenino' ? 1200 : 1500;
    const kcal = Math.max(minKcal, Math.round(Number(nextKcal) / 10) * 10);
    const t = p.targets;
    const delta = kcal - t.kcal;
    t.kcal = kcal;
    t.c = Math.max(50, t.c + Math.round(delta / 4));
    state.lastCheckInAt = Date.now();
    save();
    return kcal;
  }

  function addFood(dayKey, meal, foodId, grams, unit, count) {
    const entry = { id: foodId, grams: Math.max(1, Math.round(Number(grams) || 100)) };
    if (unit && unit !== 'gramos') entry.unit = unit;
    if (count && Number.isFinite(Number(count))) entry.count = Math.round(Number(count) * 10) / 10;
    getDay(dayKey).meals[meal].push(entry);
    state.recentFoods = [foodId, ...state.recentFoods.filter((id) => id !== foodId)].slice(0, 12);
    save();
  }

  function updateFoodGrams(dayKey, meal, index, grams, unit, count) {
    const list = getDay(dayKey).meals[meal];
    if (!list || !list[index]) return false;
    list[index].grams = Math.max(1, Math.round(Number(grams) || 100));
    if (unit) list[index].unit = unit === 'gramos' ? undefined : unit;
    if (count) list[index].count = Math.round(Number(count) * 10) / 10;
    save();
    return true;
  }

  function copyMealFromYesterday(dayKey, meal) {
    const d = new Date(dayKey + 'T12:00:00');
    const yKey = keyOf(addDays(d, -1));
    const prevItems = getDay(yKey).meals[meal] || [];
    if (!prevItems.length) return 0;
    const dest = getDay(dayKey).meals[meal];
    prevItems.forEach((item) => dest.push({ ...item }));
    save();
    return prevItems.length;
  }

  function applyMealTemplate(dayKey, template) {
    if (!template || !Array.isArray(template.items)) return 0;
    const meal = template.meal || 'almuerzo';
    template.items.forEach((item) => {
      if (foodById(item.id)) addFood(dayKey, meal, item.id, item.grams);
    });
    return template.items.length;
  }

  function toggleFavorite(foodId) {
    const list = state.favorites;
    const index = list.indexOf(foodId);
    if (index >= 0) list.splice(index, 1); else list.push(foodId);
    save();
    return index < 0;
  }

  function removeFood(dayKey, meal, index) {
    getDay(dayKey).meals[meal].splice(index, 1);
    save();
  }

  function setWater(dayKey, value) {
    getDay(dayKey).water = Math.max(0, Math.min(20, Number(value) || 0));
    save();
  }

  function setSteps(dayKey, steps) {
    getDay(dayKey).steps = Math.max(0, Math.min(100000, Math.round(Number(steps) || 0)));
    save();
  }

  function addSteps(dayKey, delta) {
    const d = getDay(dayKey);
    setSteps(dayKey, (d.steps || 0) + delta);
  }

  function setSleep(dayKey, hours) {
    getDay(dayKey).sleep = Math.max(0, Math.min(16, Math.round(Number(hours) * 10) / 10));
    save();
  }

  function toggleHabit(dayKey, habitId) {
    const d = getDay(dayKey);
    d.habits[habitId] = !d.habits[habitId];
    save();
    return d.habits[habitId];
  }

  function habitStatus(dayKey) {
    const d = getDay(dayKey);
    const t = totalsFor(dayKey);
    const p = state.profile;
    return {
      water: d.water >= (p.waterGoal || 8),
      steps: d.steps >= (p.stepsGoal || 8000),
      produce: t.produceServings >= 5 || !!d.habits.produce,
      fiber: t.fiber >= (p.targets.fiber || 25) || !!d.habits.fiber,
      workout: (d.workouts && d.workouts.length > 0) || !!d.habits.workout,
      sleep: (d.sleep >= 7) || !!d.habits.sleep
    };
  }

  function finishDay(dayKey) {
    getDay(dayKey).finished = true;
    save();
  }

  function addWeight(kg) {
    const value = Math.round(Number(kg) * 10) / 10;
    if (!value || value < 20 || value > 400) return false;
    const today = keyOf(new Date());
    const last = state.weights.find((w) => w.date === today);
    if (last) last.kg = value; else state.weights.push({ date: today, kg: value });
    state.weights.sort((a, b) => a.date.localeCompare(b.date));
    save();
    return true;
  }

  function addPhoto(dataUrl) {
    const id = 'f' + Date.now();
    const ref = putMedia(id, dataUrl);
    state.photos.unshift({ id, src: ref, date: keyOf(new Date()) });
    save();
  }

  function removePhoto(id) {
    const target = state.photos.find((p) => p.id === id);
    if (target) deleteMedia(target.src);
    state.photos = state.photos.filter((photo) => photo.id !== id);
    save();
  }

  function addMetric(name, value, unit) {
    if (!name || !value) return false;
    state.metrics.push({ id: 'm' + Date.now(), name: name.trim(), value: value.trim(), unit: (unit || '').trim(), date: keyOf(new Date()) });
    save();
    return true;
  }

  /* -------- Entrenamiento y Sobrecarga Progresiva -------- */
  function exerciseById(id) {
    return EXERCISES.find((e) => e.id === id) || (state.customExercises || []).find((e) => e.id === id);
  }

  function allRoutines() {
    return [...(state.customRoutines || []), ...ROUTINES];
  }

  function lastPerformanceFor(exerciseId) {
    for (let i = 0; i < state.workouts.length; i++) {
      const w = state.workouts[i];
      const ex = (w.exercises || []).find((e) => e.id === exerciseId);
      if (ex && ex.sets && ex.sets.length) {
        const doneSets = ex.sets.filter((s) => s.done && (Number(s.reps) > 0));
        const ref = doneSets[doneSets.length - 1] || ex.sets[0];
        const e1rm = Math.round((Number(ref.weight) || 0) * (1 + (Number(ref.reps) || 0) / 30));
        return { weight: Number(ref.weight) || 0, reps: Number(ref.reps) || 0, e1rm, date: w.date, sets: ex.sets };
      }
    }
    return null;
  }

  function startWorkout(routineId) {
    const routine = routineId ? allRoutines().find((r) => r.id === routineId) : null;
    const exIds = routine ? routine.exercises : [];
    const exercises = exIds.map((id) => {
      const ex = exerciseById(id);
      if (!ex) return null;
      const prev = lastPerformanceFor(id);
      const count = ex.defaultSets || 3;
      const sets = Array.from({ length: count }, (_, idx) => {
        const prevSet = prev && prev.sets && prev.sets[idx];
        return {
          weight: prevSet ? Number(prevSet.weight) || 0 : (ex.equipment === 'Peso corporal' ? 0 : 10),
          reps: prevSet ? Number(prevSet.reps) || ex.defaultReps : (ex.defaultReps || 10),
          done: false
        };
      });
      return { id: ex.id, name: ex.name, muscle: ex.muscle, equipment: ex.equipment, met: ex.met || 5.0, restSec: ex.restSec || 90, tip: ex.tip || '', sets };
    }).filter(Boolean);

    state.activeWorkout = {
      id: 'w-' + Date.now(),
      name: routine ? routine.name : 'Entreno Libre',
      startedAt: Date.now(),
      restEndsAt: 0,
      restDuration: 90,
      exercises
    };
    save();
    return state.activeWorkout;
  }

  function addExerciseToActive(exercise) {
    if (!state.activeWorkout || !exercise) return;
    const prev = lastPerformanceFor(exercise.id);
    const sets = Array.from({ length: exercise.defaultSets || 3 }, () => ({
      weight: prev ? prev.weight : (exercise.equipment === 'Peso corporal' ? 0 : 10),
      reps: prev ? prev.reps : (exercise.defaultReps || 10),
      done: false
    }));
    state.activeWorkout.exercises.push({
      id: exercise.id,
      name: exercise.name,
      muscle: exercise.muscle || 'General',
      equipment: exercise.equipment || 'Libre',
      met: exercise.met || 5.0,
      restSec: exercise.restSec || 90,
      tip: exercise.tip || '',
      sets
    });
    save();
  }

  function removeExerciseFromActive(exIndex) {
    if (!state.activeWorkout) return;
    state.activeWorkout.exercises.splice(exIndex, 1);
    save();
  }

  function addSetToActive(exIndex) {
    const ex = state.activeWorkout && state.activeWorkout.exercises[exIndex];
    if (!ex) return;
    const last = ex.sets[ex.sets.length - 1] || { weight: 0, reps: 10 };
    ex.sets.push({ weight: last.weight, reps: last.reps, done: false });
    save();
  }

  function updateActiveSet(exIndex, setIndex, patch) {
    const ex = state.activeWorkout && state.activeWorkout.exercises[exIndex];
    if (!ex || !ex.sets[setIndex]) return;
    Object.assign(ex.sets[setIndex], patch);
    if (patch.done === true) {
      const dur = ex.restSec || 90;
      state.activeWorkout.restDuration = dur;
      state.activeWorkout.restEndsAt = Date.now() + dur * 1000;
    }
    save();
  }

  function startRestTimer(seconds) {
    if (!state.activeWorkout) return;
    const dur = Math.max(10, Number(seconds) || 90);
    state.activeWorkout.restDuration = dur;
    state.activeWorkout.restEndsAt = Date.now() + dur * 1000;
    save();
  }

  function adjustRestTimer(deltaSec) {
    if (!state.activeWorkout || !state.activeWorkout.restEndsAt) return;
    state.activeWorkout.restEndsAt = Math.max(Date.now(), state.activeWorkout.restEndsAt + deltaSec * 1000);
    save();
  }

  function clearRestTimer() {
    if (!state.activeWorkout) return;
    state.activeWorkout.restEndsAt = 0;
    save();
  }

  function finishActiveWorkout(dayKey) {
    const aw = state.activeWorkout;
    if (!aw) return null;
    const elapsedMin = Math.max(10, Math.round((Date.now() - aw.startedAt) / 60000));
    let volumeKg = 0;
    let setsCompleted = 0;
    let prs = 0;
    const weight = currentWeight();

    const cleanExercises = aw.exercises.map((ex) => {
      const doneSets = ex.sets.filter((s) => s.done);
      const usedSets = doneSets.length ? doneSets : ex.sets;
      const prev = lastPerformanceFor(ex.id);
      let bestE1rm = 0;
      usedSets.forEach((s) => {
        const w = Math.max(0, Number(s.weight) || 0);
        const r = Math.max(0, Number(s.reps) || 0);
        if (s.done) setsCompleted++;
        volumeKg += Math.round((w || weight * 0.4) * r);
        const e1rm = w > 0 ? Math.round(w * (1 + r / 30)) : r;
        if (e1rm > bestE1rm) bestE1rm = e1rm;
      });
      if (prev && bestE1rm > prev.e1rm && doneSets.length) prs++;
      return { id: ex.id, name: ex.name, muscle: ex.muscle, sets: usedSets };
    }).filter((e) => e.sets.length > 0);

    const avgMet = 5.2;
    const kcal = Math.round(avgMet * weight * (elapsedMin / 60));
    const dateKey = dayKey || keyOf(new Date());
    const workout = {
      id: aw.id,
      date: dateKey,
      name: aw.name,
      type: 'fuerza',
      durationMin: elapsedMin,
      kcal,
      volumeKg: Math.round(volumeKg),
      setsCompleted,
      prs,
      exercises: cleanExercises
    };
    state.workouts.unshift(workout);
    getDay(dateKey).workouts.push({ id: workout.id, name: workout.name, type: 'fuerza', durationMin: elapsedMin, kcal });
    state.activeWorkout = null;
    save();
    return workout;
  }

  function discardActiveWorkout() {
    state.activeWorkout = null;
    save();
  }

  function logCardio(dayKey, activityId, minutes, customName) {
    const act = CARDIO_ACTIVITIES.find((a) => a.id === activityId) || { id: 'cardio', name: customName || 'Cardio', met: 5.5 };
    const mins = Math.max(5, Math.min(300, Math.round(Number(minutes) || 30)));
    const kcal = Math.round(act.met * currentWeight() * (mins / 60));
    const entry = {
      id: 'w-' + Date.now(),
      date: dayKey,
      name: customName ? customName.trim().slice(0, 40) : act.name,
      type: 'cardio',
      durationMin: mins,
      kcal,
      volumeKg: 0,
      setsCompleted: 0,
      exercises: []
    };
    getDay(dayKey).workouts.push({ id: entry.id, name: entry.name, type: 'cardio', durationMin: mins, kcal });
    state.workouts.unshift(entry);
    save();
    return entry;
  }

  function removeWorkoutFromDay(dayKey, workoutId) {
    const day = getDay(dayKey);
    day.workouts = day.workouts.filter((w) => w.id !== workoutId);
    state.workouts = state.workouts.filter((w) => w.id !== workoutId);
    save();
  }

  function saveCustomRoutine(name, exerciseIds) {
    if (!name || !exerciseIds.length) return null;
    const routine = {
      id: 'rt-custom-' + Date.now(),
      name: String(name).trim().slice(0, 40),
      level: 'Mi rutina',
      durationMin: Math.max(20, exerciseIds.length * 8),
      goal: 'Rutina personalizada',
      exercises: exerciseIds
    };
    state.customRoutines.unshift(routine);
    save();
    return routine;
  }

  function weeklyFitnessSummary() {
    const days = weekDays();
    let strengthSessions = 0;
    let activeMinutes = 0;
    let totalSteps = 0;
    let daysWithSteps = 0;
    let totalKcalBurned = 0;
    days.forEach((d) => {
      const day = getDay(d.key);
      (day.workouts || []).forEach((w) => {
        if (w.type === 'fuerza') strengthSessions++;
        activeMinutes += Number(w.durationMin) || 0;
      });
      if (day.steps > 0) {
        totalSteps += day.steps;
        daysWithSteps++;
      }
      totalKcalBurned += exerciseBurnFor(d.key).total;
    });
    return {
      strengthSessions,
      activeMinutes,
      totalSteps,
      avgSteps: daysWithSteps ? Math.round(totalSteps / daysWithSteps) : 0,
      totalKcalBurned,
      whoGoalMin: 150
    };
  }

  /* -------- Social & Chat -------- */
  function addPost(text, photo) {
    if (!text || !text.trim()) return false;
    const id = 'own-' + Date.now();
    const photoRef = photo ? putMedia(id, photo) : null;
    state.posts.unshift({
      id, user: state.profile.name || 'Tú',
      avatar: '🙂', time: 'ahora', text: text.trim().slice(0, 500),
      photo: photoRef, tag: 'Mi progreso', likes: 0, comments: [], own: true
    });
    save();
    return true;
  }

  function removePost(id) {
    const target = state.posts.find((p) => p.id === id);
    if (target && target.photo) deleteMedia(target.photo);
    state.posts = state.posts.filter((post) => post.id !== id);
    save();
  }

  function toggleLike(postId) {
    const likes = state.social.likes;
    likes[postId] = !likes[postId];
    save();
    return likes[postId];
  }

  function toggleJoin(postId) {
    const joined = state.social.joined;
    joined[postId] = !joined[postId];
    save();
    return joined[postId];
  }

  function addComment(postId, text) {
    if (!text || !text.trim()) return false;
    state.social.comments[postId] = state.social.comments[postId] || [];
    state.social.comments[postId].push({ user: 'Tú', text: text.trim() });
    save();
    return true;
  }

  function addChat(role, text, suggestion) {
    state.chat.push({ role, text, time: Date.now(), suggestion: suggestion || null });
    save();
  }

  function clearChat() {
    state.chat = [];
    save();
  }

  function dismissBanner() {
    state.bannerDismissed = true;
    save();
  }

  function reset() {
    state = seededState();
    save();
  }

  function importState(data) {
    if (!data || typeof data !== 'object' || !data.profile) return false;
    state = normalize(data);
    offloadInlinePhotos();
    save();
    return true;
  }

  function exportableState() {
    const copy = JSON.parse(JSON.stringify(state));
    copy.photos = (copy.photos || []).map((p) => ({ ...p, src: resolveMedia(p.src) }));
    copy.posts = (copy.posts || []).map((p) => ({ ...p, photo: p.photo ? resolveMedia(p.photo) : null }));
    copy.customFoods = (copy.customFoods || []).map((f) => ({ ...f, photo: f.photo ? resolveMedia(f.photo) : null }));
    return copy;
  }

  global.Store = {
    get state() { return state; },
    initMedia, resolveMedia, save, hydrate, setSyncCode, useCode, replaceState, subscribe,
    emptyDay, getDay, foodById, cacheExternalFood, itemNutrition, addCustomFood,
    totalsFor, exerciseBurnFor, scoreFor, scoreBreakdown, weekDays, mealsForPlan, projection, emaWeights,
    adaptiveCheckIn, applyAdaptiveTargets, streak, weeklySummary,
    gameProgress, consumeLevelUp,
    addFood, updateFoodGrams, copyMealFromYesterday, applyMealTemplate, toggleFavorite, removeFood,
    setWater, setSteps, addSteps, setSleep, toggleHabit, habitStatus, finishDay,
    addWeight, addPhoto, removePhoto, addMetric,
    exerciseById, allRoutines, lastPerformanceFor, startWorkout, addExerciseToActive,
    removeExerciseFromActive, addSetToActive, updateActiveSet, startRestTimer, adjustRestTimer,
    clearRestTimer, finishActiveWorkout, discardActiveWorkout, logCardio, removeWorkoutFromDay,
    saveCustomRoutine, weeklyFitnessSummary,
    addPost, removePost, toggleLike, toggleJoin, addComment,
    addChat, clearChat, dismissBanner, reset, importState, exportableState
  };
})(window);