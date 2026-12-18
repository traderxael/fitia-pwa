/* Sistema de juego: XP, niveles, títulos por etapa, misiones diarias y logros.
   Basado en mecánicas validadas (rachas intactas, insignias/medallas, niveles, progreso visible). */
(function (global) {
  'use strict';

  /* XP acumulado necesario para alcanzar cada nivel (nivel 1 = 0 XP). */
  const LEVELS = [0, 80, 200, 360, 560, 800, 1100, 1450, 1850, 2300, 2800, 3350, 3950, 4600, 5300, 6050, 6850, 7700, 8600, 9550];
  const TITLES = ['Recluta', 'Aprendiz', 'Explorador', 'Cazador de Hábitos', 'Guerrero Saludable', 'Guardián', 'Atleta', 'Campeón', 'Maestro', 'Leyenda', 'Titán', 'Mítico'];
  const STAGES = [
    { from: 1, name: 'Inicio', emoji: '🌱' },
    { from: 3, name: 'Constancia', emoji: '🔥' },
    { from: 5, name: 'Fuerza', emoji: '⚔️' },
    { from: 7, name: 'Maestría', emoji: '🏆' },
    { from: 10, name: 'Leyenda', emoji: '👑' }
  ];
  const BADGE_XP = 25;
  const DAY_CAP = 120;

  function keyOfDate(d) {
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${m}-${day}`;
  }

  function threshold(level) {
    if (level <= 1) return 0;
    if (level <= LEVELS.length) return LEVELS[level - 1];
    return LEVELS[LEVELS.length - 1] + (level - LEVELS.length) * 900;
  }

  function levelFor(xp) {
    let lvl = 1;
    while (lvl < 99 && threshold(lvl + 1) <= xp) lvl++;
    return lvl;
  }

  function titleFor(level) {
    return TITLES[Math.min(TITLES.length - 1, Math.max(0, level - 1))] || TITLES[0];
  }

  function stageFor(level) {
    let stage = STAGES[0];
    STAGES.forEach((s) => { if (level >= s.from) stage = s; });
    return stage;
  }

  /* Acciones saludables del día → XP. Devuelve TODAS con su estado y progreso. */
  function dayChecklist(ctx, dayKey) {
    const state = ctx.state;
    const profile = state.profile || {};
    const t = profile.targets || {};
    const day = ctx.getDay(dayKey);
    const totals = ctx.totalsFor(dayKey);
    const items = [];

    const mealsLogged = Object.values(day.meals || {}).filter((l) => Array.isArray(l) && l.length).length;
    const mealCount = Math.min(3, mealsLogged);
    items.push({ id: 'meals', icon: '🍽️', label: 'Registra 3 comidas', xp: 15, earned: mealCount * 5, done: mealCount >= 3, progress: `${mealCount}/3`, ratio: mealCount / 3 });

    const pGoal = Math.max(20, Math.round((t.p || 100) * 0.85));
    items.push({ id: 'protein', icon: '🥩', label: `Proteína ≥85% (${pGoal} g)`, xp: 10, earned: totals.p >= pGoal ? 10 : 0, done: totals.p >= pGoal, progress: `${Math.round(totals.p)}/${pGoal} g`, ratio: totals.p / pGoal });

    const fGoal = t.fiber || 25;
    items.push({ id: 'fiber', icon: '🌿', label: `Fibra ${fGoal} g`, xp: 10, earned: totals.fiber >= fGoal ? 10 : 0, done: totals.fiber >= fGoal, progress: `${totals.fiber}/${fGoal} g`, ratio: totals.fiber / fGoal });

    items.push({ id: 'produce', icon: '🥦', label: '5 frutas y verduras', xp: 8, earned: totals.produceServings >= 5 ? 8 : 0, done: totals.produceServings >= 5, progress: `${totals.produceServings}/5`, ratio: totals.produceServings / 5 });

    const wGoal = profile.waterGoal || 8;
    items.push({ id: 'water', icon: '💧', label: `Agua: ${wGoal} vasos`, xp: 8, earned: (day.water || 0) >= wGoal ? 8 : 0, done: (day.water || 0) >= wGoal, progress: `${day.water || 0}/${wGoal}`, ratio: (day.water || 0) / wGoal });

    const sGoal = profile.stepsGoal || 8000;
    items.push({ id: 'steps', icon: '👣', label: `Pasos: ${sGoal}`, xp: 10, earned: (day.steps || 0) >= sGoal ? 10 : 0, done: (day.steps || 0) >= sGoal, progress: `${day.steps || 0}/${sGoal}`, ratio: (day.steps || 0) / sGoal });

    const strength = (day.workouts || []).some((w) => w.type === 'fuerza');
    items.push({ id: 'strength', icon: '🏋️', label: 'Entreno de fuerza', xp: 20, earned: strength ? 20 : 0, done: strength, progress: strength ? 'hecho' : 'pendiente', ratio: strength ? 1 : 0 });

    const cardioMin = (day.workouts || []).filter((w) => w.type === 'cardio').reduce((s, w) => s + (Number(w.durationMin) || 0), 0);
    items.push({ id: 'cardio', icon: '🏃', label: 'Cardio: 20 min', xp: 12, earned: cardioMin >= 20 ? 12 : 0, done: cardioMin >= 20, progress: `${cardioMin}/20 min`, ratio: Math.min(1, cardioMin / 20) });

    const sleep = Number(day.sleep) || 0;
    items.push({ id: 'sleep', icon: '😴', label: 'Duerme 7–9 h', xp: 10, earned: sleep >= 7 && sleep <= 9.5 ? 10 : 0, done: sleep >= 7 && sleep <= 9.5, progress: sleep ? `${sleep} h` : 'sin registrar', ratio: sleep >= 7 && sleep <= 9.5 ? 1 : 0 });

    items.push({ id: 'finish', icon: '✅', label: 'Cierra el día', xp: 10, earned: day.finished ? 10 : 0, done: !!day.finished, progress: day.finished ? 'hecho' : 'pendiente', ratio: day.finished ? 1 : 0 });

    return items;
  }

  function dayXp(ctx, dayKey) {
    const items = dayChecklist(ctx, dayKey);
    const sum = items.reduce((s, it) => s + (it.earned || 0), 0);
    return Math.min(DAY_CAP, sum);
  }

  /* 3 misiones diarias rotatorias (deterministas por fecha). */
  function questsFor(ctx, dayKey) {
    const pool = dayChecklist(ctx, dayKey).filter((it) => it.id !== 'finish' && it.id !== 'meals');
    const d = new Date(dayKey + 'T12:00:00');
    const seed = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 86400000);
    const seen = new Set();
    const out = [];
    for (let i = 0; out.length < 3 && i < pool.length * 2; i++) {
      const it = pool[(seed + i * 3) % pool.length];
      if (!seen.has(it.id)) { seen.add(it.id); out.push(it); }
    }
    return out;
  }

  const BADGES = [
    { id: 'first-meal', icon: '🍽️', title: 'Primer bocado', desc: 'Registra tu primera comida', check: (s) => s.totalMeals >= 1 },
    { id: 'meals-50', icon: '🥗', title: 'Cocinero', desc: '50 comidas registradas', check: (s) => s.totalMeals >= 50 },
    { id: 'first-workout', icon: '🏋️', title: 'Primer entreno', desc: 'Completa una sesión de fuerza', check: (s) => s.strengthTotal >= 1 },
    { id: 'workouts-10', icon: '⚔️', title: 'Diez batallas', desc: '10 entrenos de fuerza', check: (s) => s.strengthTotal >= 10 },
    { id: 'pr-first', icon: '🏆', title: 'Récord personal', desc: 'Consigue tu primer PR', check: (s) => s.prCount >= 1 },
    { id: 'streak-3', icon: '🔥', title: 'Racha de 3', desc: '3 días seguidos registrando', check: (s) => s.streak >= 3 },
    { id: 'streak-7', icon: '🌟', title: 'Semana perfecta', desc: '7 días de racha', check: (s) => s.streak >= 7 },
    { id: 'streak-30', icon: '👑', title: 'Mes imparable', desc: '30 días de racha', check: (s) => s.streak >= 30 },
    { id: 'steps-10k', icon: '👣', title: 'Caminante', desc: '10.000 pasos en un día', check: (s) => s.maxSteps >= 10000 },
    { id: 'produce-5', icon: '🥦', title: 'Cinco al día', desc: '5 frutas y verduras en un día', check: (s) => s.maxProduce >= 5 },
    { id: 'fiber-day', icon: '🌿', title: 'Fibra amiga', desc: 'Cumple tu meta de fibra (25 g)', check: (s) => s.maxFiber >= 25 },
    { id: 'hydrated', icon: '💧', title: 'Bien hidratado', desc: 'Cumple tu meta de agua', check: (s) => s.anyWater },
    { id: 'score-80', icon: '⭐', title: 'Día de diez', desc: 'Score nutricional ≥ 80', check: (s) => s.maxScore >= 80 },
    { id: 'weight-2', icon: '⚖️', title: 'Primer pesaje', desc: 'Registra tu peso 2 veces', check: (s) => s.weightsLog >= 2 },
    { id: 'photo-1', icon: '📷', title: 'Antes y después', desc: 'Añade una foto de progreso', check: (s) => s.photos >= 1 },
    { id: 'level-5', icon: '🎖️', title: 'Nivel 5', desc: 'Alcanza el nivel 5', check: (s) => s.level >= 5 },
    { id: 'level-10', icon: '🏅', title: 'Leyenda', desc: 'Alcanza el nivel 10', check: (s) => s.level >= 10 },
    { id: 'xp-1000', icon: '💎', title: 'Mil de experiencia', desc: 'Acumula 1.000 XP', check: (s) => s.xp >= 1000 }
  ];

  function statsFor(ctx) {
    const state = ctx.state;
    const p = state.profile || {};
    let totalMeals = 0;
    let maxSteps = 0;
    let maxProduce = 0;
    let maxFiber = 0;
    let maxScore = 0;
    let daysFinished = 0;
    let anyWater = false;
    Object.keys(state.days || {}).forEach((k) => {
      const day = ctx.getDay(k);
      const totals = ctx.totalsFor(k);
      totalMeals += Object.values(day.meals || {}).reduce((s, l) => s + (Array.isArray(l) ? l.length : 0), 0);
      if ((day.steps || 0) > maxSteps) maxSteps = day.steps || 0;
      if (totals.produceServings > maxProduce) maxProduce = totals.produceServings;
      if (totals.fiber > maxFiber) maxFiber = totals.fiber;
      if (day.finished) daysFinished++;
      if ((day.water || 0) >= (p.waterGoal || 8)) anyWater = true;
      const sc = ctx.scoreFor(k);
      if (sc && sc > maxScore) maxScore = sc;
    });
    const workouts = state.workouts || [];
    const strengthTotal = workouts.filter((w) => w.type === 'fuerza').length;
    const prCount = workouts.reduce((s, w) => s + (Number(w.prs) || 0), 0);
    return {
      totalMeals, strengthTotal, prCount, maxSteps, maxProduce, maxFiber, maxScore, daysFinished, anyWater,
      photos: (state.photos || []).length,
      weightsLog: (state.weights || []).length,
      streak: ctx.streak(),
      xp: 0, level: 1
    };
  }

  function progress(ctx) {
    const state = ctx.state;
    const dayKeys = Object.keys(state.days || {});
    let dayXpTotal = 0;
    dayKeys.forEach((k) => { dayXpTotal += dayXp(ctx, k); });
    const stats = statsFor(ctx);

    let xp = dayXpTotal;
    let level = levelFor(xp);
    let unlocked = {};
    for (let i = 0; i < 6; i++) {
      stats.xp = xp;
      stats.level = level;
      const next = {};
      BADGES.forEach((b) => { if (b.check(stats)) next[b.id] = true; });
      const nextXp = dayXpTotal + Object.keys(next).length * BADGE_XP;
      const nextLevel = levelFor(nextXp);
      const sameKeys = JSON.stringify(Object.keys(next)) === JSON.stringify(Object.keys(unlocked));
      const same = sameKeys && nextLevel === level;
      unlocked = next;
      xp = nextXp;
      level = nextLevel;
      if (same) break;
    }
    stats.xp = xp;
    stats.level = level;

    const curThreshold = threshold(level);
    const nextThreshold = threshold(level + 1);
    const levelXp = xp - curThreshold;
    const levelSpan = Math.max(1, nextThreshold - curThreshold);
    const todayKey = keyOfDate(new Date());

    return {
      xp,
      level,
      title: titleFor(level),
      stage: stageFor(level),
      levelXp,
      levelSpan,
      nextThreshold,
      toNext: Math.max(0, nextThreshold - xp),
      pct: Math.min(100, Math.round((levelXp / levelSpan) * 100)),
      todayXp: dayXpTotal > 0 ? Math.min(DAY_CAP, dayXp(ctx, todayKey)) : 0,
      dayCap: DAY_CAP,
      checklist: dayChecklist(ctx, todayKey),
      quests: questsFor(ctx, todayKey),
      unlocked,
      badges: BADGES.map((b) => ({ id: b.id, icon: b.icon, title: b.title, desc: b.desc, unlocked: !!unlocked[b.id] })),
      badgeCount: Object.keys(unlocked).length,
      totalBadges: BADGES.length,
      stats
    };
  }

  global.APP_GAME = {
    LEVELS, TITLES, STAGES, BADGE_XP, DAY_CAP,
    threshold, levelFor, titleFor, stageFor,
    dayChecklist, dayXp, questsFor, BADGES, progress
  };
})(window);
