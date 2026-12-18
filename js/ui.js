/* Render de pantallas y modales. Toda la lógica vive en Store. */
(function (global) {
  'use strict';

  const { FOODS, MEALS, SOCIAL_POSTS, keyOf, addDays } = global.APP_DATA;
  const { FOOD_CATEGORIES, HEALTHY_MEAL_TEMPLATES, dietAllows, templateAllowed } = global.APP_FOODS || { FOOD_CATEGORIES: [], HEALTHY_MEAL_TEMPLATES: [], dietAllows: () => true, templateAllowed: () => true };
  const { EXERCISES, CARDIO_ACTIVITIES } = global.APP_EXERCISES || { EXERCISES: [], CARDIO_ACTIVITIES: [] };
  const { HEALTHY_HABITS, buildRoadmap, ADVICE_TOPICS } = global.APP_GUIDES || { HEALTHY_HABITS: [], buildRoadmap: () => ({ steps: [] }), ADVICE_TOPICS: [] };
  const Store = global.Store;

  function esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function fmt(value) {
    return String(Math.round(value || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  const ICONS = {
    edit: '<svg viewBox="0 0 24 24"><path d="m4 16.5-.5 3.5 3.5-.5L19 7.5 16.5 5 4 16.5Z"/><path d="m14.5 7 2.5 2.5"/></svg>',
    drop: '<svg viewBox="0 0 24 24"><path d="M12 3s6 6.2 6 10.2A6 6 0 0 1 6 13.2C6 9.2 12 3 12 3Z"/></svg>',
    calendar: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4M17 3v4M3 10h18"/></svg>',
    target: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/></svg>',
    search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>',
    settings: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6v.2h-4v-.2a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1L4.2 17l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.6-1H3v-4h.2a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L4.4 7 7.2 4.2l.1.1a1.7 1.7 0 0 0 1.9.3 1.7 1.7 0 0 0 1-1.6V3h4v.2a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1L19.8 7l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.2v4h-.2a1.7 1.7 0 0 0-1.6 1Z"/></svg>',
    download: '<svg viewBox="0 0 24 24"><path d="M12 3v12m0 0-4-4m4 4 4-4"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>'
  };

  function foodThumb(food) {
    const emoji = food && food.emoji ? food.emoji : '🍽️';
    const photo = food && food.photo ? Store.resolveMedia(food.photo) : '';
    const inner = photo ? `<img src="${esc(photo)}" alt="">` : emoji;
    return `<span class="food-emoji" aria-hidden="true">${inner}</span>`;
  }

  function qualityBadges(food) {
    if (!food) return '';
    const out = [];
    if (food.nutriscore) {
      out.push(`<span class="badge-nutri ns-${esc(food.nutriscore.toLowerCase())}">Nutri ${esc(food.nutriscore)}</span>`);
    }
    if (food.nova === 4) {
      out.push('<span class="badge-nova nova-4">NOVA 4</span>');
    } else if (food.nova === 1) {
      out.push('<span class="badge-nova nova-1">Natural</span>');
    }
    return out.join('');
  }

  function macroBar(name, value, target, colorClass) {
    const safeTarget = Math.max(1, target || 1);
    const pct = Math.min(100, Math.round((value / safeTarget) * 100));
    return `<div>
      <div class="macro-name">${name} <span>›</span></div>
      <div class="macro-value">${fmt(value)} <em>/ ${fmt(target)} g</em></div>
      <div class="bar ${colorClass || ''}"><i style="width:${pct}%"></i></div>
    </div>`;
  }

  function mealTotals(items) {
    return items.reduce((acc, entry) => {
      const n = Store.itemNutrition(entry);
      acc.kcal += n.kcal; acc.p += n.p; acc.c += n.c; acc.g += n.g; acc.fiber += n.fiber;
      return acc;
    }, { kcal: 0, p: 0, c: 0, g: 0, fiber: 0 });
  }

  /* ---------------- Plan ---------------- */
  function renderPlan(selectedKey, opts) {
    const s = Store.state;
    const o = opts || {};
    const weekAnchor = o.weekAnchor || new Date(selectedKey + 'T12:00:00');
    const day = Store.getDay(selectedKey);
    const totals = Store.totalsFor(selectedKey);
    const t = s.profile.targets;
    const pct = Math.min(100, Math.round((totals.kcal / Math.max(1, t.kcal)) * 100));
    const remaining = t.kcal - totals.kcal;
    const isToday = selectedKey === keyOf(new Date());
    const headerLabel = isToday ? 'Hoy' : new Date(selectedKey + 'T12:00:00').toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' });

    const week = Store.weekDays(weekAnchor).map((d) => `
      <button class="day ${d.key === selectedKey ? 'selected' : ''} ${d.today ? 'today' : ''} ${d.logged ? 'logged' : ''}" type="button" data-action="select-day" data-date="${d.key}" aria-label="${d.label} ${d.num}">
        <span class="day-label">${d.label}</span>
        <span class="day-num">${d.num}</span>
        <span class="day-dot"></span>
      </button>`).join('');

    const installBtn = !o.standalone
      ? `<button class="install-chip" type="button" data-action="open-install" aria-label="Instalar app en el celular">${ICONS.download}<span>Instalar</span></button>`
      : '';

    const promo = s.bannerDismissed ? '' : `
      <div class="promo">
        <div>
          <h3>${o.standalone ? 'Registra comidas, agua y pasos hoy' : 'Descarga NutriPlan como app en tu celular'}</h3>
          <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:10px">
            ${!o.standalone ? '<button class="btn btn-sm" type="button" data-action="open-install">📲 Instalar app</button>' : ''}
            <button class="btn btn-sm ${o.standalone ? '' : 'btn-ghost'}" type="button" data-action="quick-add">Registrar comida</button>
          </div>
        </div>
        <span class="emoji" aria-hidden="true">${o.standalone ? '🥗🔥' : '📲🥗'}</span>
        <button class="btn-icon btn-close" type="button" data-action="dismiss-banner" aria-label="Cerrar aviso">×</button>
      </div>`;

    const prevKey = keyOf(addDays(new Date(selectedKey + 'T12:00:00'), -1));
    const prevDay = Store.getDay(prevKey);

    const meals = Store.mealsForPlan(selectedKey).map((meal) => {
      const items = day.meals[meal.id] || [];
      const mt = mealTotals(items);
      const hasPrev = (prevDay.meals[meal.id] || []).length > 0;
      const rows = items.map((entry, index) => {
        const food = Store.foodById(entry.id);
        const n = Store.itemNutrition(entry);
        const qtyDesc = entry.unit && entry.count ? `${entry.count} ${entry.unit} (${entry.grams} g)` : `${entry.grams} g`;
        return `<div class="food-item">
          ${foodThumb(food)}
          <button class="food-item-edit grow" type="button" data-action="edit-food-entry" data-meal="${meal.id}" data-index="${index}" aria-label="Editar ${esc(food ? food.name : 'alimento')}">
            <div class="food-name">${esc(food ? food.name : entry.id)}</div>
            <div class="food-detail">${esc(qtyDesc)} · ${n.p}P / ${n.c}C / ${n.g}G${n.fiber ? ` · ${n.fiber}g fibra` : ''}</div>
          </button>
          <span class="food-kcal">${fmt(n.kcal)} kcal</span>
          <button class="remove-food" type="button" data-action="remove-food" data-meal="${meal.id}" data-index="${index}" aria-label="Quitar ${esc(food ? food.name : 'alimento')}">×</button>
        </div>`;
      }).join('');
      const protBadge = mt.p >= 20 ? '<span class="meal-badge">✓ buena proteína</span>' : '';
      const copyBtn = !items.length && hasPrev
        ? `<button class="btn btn-ghost btn-xs" type="button" data-action="copy-yesterday" data-meal="${meal.id}">📋 Copiar ayer</button>`
        : '';
      return `<section class="card meal">
        <div class="meal-head">
          <div>
            <div class="meal-title">${meal.label} ${protBadge}</div>
            <div class="meal-sub">${mt.kcal ? `🔥 ${fmt(mt.kcal)} kcal • ${fmt(mt.p)} P | ${fmt(mt.c)} C | ${fmt(mt.g)} G` : 'Sin registrar'}</div>
          </div>
          <div class="row" style="gap:6px">
            ${copyBtn}
            <button class="meal-more" type="button" data-action="add-food" data-meal="${meal.id}" aria-label="Agregar a ${meal.label}">⋯</button>
          </div>
        </div>
        ${rows}
        <button class="add-row" type="button" data-action="add-food" data-meal="${meal.id}" aria-label="Agregar alimento a ${meal.label}">+</button>
      </section>`;
    }).join('');

    const finishDisabled = totals.kcal === 0 || day.finished;
    const stepsPct = Math.min(100, Math.round((day.steps / Math.max(1000, s.profile.stepsGoal || 8000)) * 100));
    const fiberGoal = t.fiber || 25;
    const fiberPct = Math.min(100, Math.round((totals.fiber / fiberGoal) * 100));

    return `
      <div class="plan-header">
        <button class="btn-ghost" style="border:0;background:none;color:var(--text);padding:0;font-size:28px;font-weight:700;letter-spacing:-.03em;display:flex;align-items:center;gap:6px" type="button" data-action="go-today">${esc(headerLabel)} <span class="muted" style="font-size:18px">⌄</span></button>
        <div class="header-actions">
          ${installBtn}
          <button class="metric-chip" type="button" data-action="water" aria-label="Registrar vaso de agua">${ICONS.drop}<span>${day.water}</span></button>
          <button class="avatar" type="button" data-action="settings" aria-label="Ajustes">${esc(s.profile.name.charAt(0).toUpperCase())}</button>
        </div>
      </div>

      ${o.levelUp ? levelUpBanner(o.levelUp) : ''}
      <div class="week-nav">
        <button class="week-arrow" type="button" data-action="shift-week" data-dir="-7" aria-label="Semana anterior">‹</button>
        <div class="week grow">${week}</div>
        <button class="week-arrow" type="button" data-action="shift-week" data-dir="7" aria-label="Semana siguiente">›</button>
      </div>
      ${gameStrip(Store.gameProgress())}
      ${promo}

      <section class="card">
        <div class="kcal-head">
          <button class="btn-icon edit" type="button" data-action="edit-targets" aria-label="Editar objetivos">${ICONS.edit}</button>
          <div class="kcal-label">Calorías de hoy ›</div>
          <div class="kcal-value"><span class="consumed">${fmt(totals.kcal)}</span> / ${fmt(t.kcal)}</div>
          <button class="more" type="button" data-action="edit-targets" aria-label="Más opciones de calorías">···</button>
        </div>
        <div class="center" style="margin:6px 0 8px">
          <span class="pill-stat ${remaining < 0 ? 'warn' : ''}">${remaining >= 0 ? `Te quedan ${fmt(remaining)} kcal` : `Excediste por ${fmt(Math.abs(remaining))} kcal`}</span>
          ${totals.exerciseKcal ? `<span class="pill-stat green">+${fmt(totals.exerciseKcal)} kcal activos</span>` : ''}
        </div>
        <svg class="gauge" viewBox="0 0 300 64" aria-label="${pct}% del objetivo calórico">
          <path class="track" pathLength="100" d="M 18 54 Q 150 -6 282 54"/>
          <path class="fill" pathLength="100" stroke-dasharray="${pct} 100" d="M 18 54 Q 150 -6 282 54"/>
        </svg>
        <div class="gauge-labels"><span>${fmt(t.kcal * 0.9)}</span><span>Rango óptimo</span><span>${fmt(t.kcal * 1.1)}</span></div>
        <div class="macros">
          ${macroBar('Proteínas', totals.p, t.p, 'protein-bar')}
          ${macroBar('Carbs', totals.c, t.c)}
          ${macroBar('Grasas', totals.g, t.g)}
        </div>
        <div class="health-strip">
          <div class="grow">
            <div class="row-between tiny muted"><span>🌿 Fibra</span><strong>${totals.fiber} / ${fiberGoal} g</strong></div>
            <div class="bar green-bar" style="margin-top:5px"><i style="width:${fiberPct}%"></i></div>
          </div>
          <div class="produce-pill">🥗 ${totals.produceServings} / 5 veg-frutas</div>
        </div>
        <button class="btn" style="margin-top:16px" type="button" data-action="finish-day" ${finishDisabled ? 'disabled' : ''}>${day.finished ? '✓ Día terminado' : '+ Terminar Día'}</button>
      </section>

      <div class="quick-activity-grid">
        <div class="card mini-act-card">
          <div class="row-between">
            <button class="mini-act-btn" type="button" data-action="steps-modal">
              <span class="tiny muted">👣 Pasos hoy</span>
              <strong>${fmt(day.steps)} <em class="tiny muted">/ ${fmt(s.profile.stepsGoal)}</em></strong>
            </button>
            <button class="btn btn-ghost btn-xs" type="button" data-action="add-steps" data-steps="1000">+1k</button>
          </div>
          <div class="bar accent-bar" style="margin-top:8px"><i style="width:${stepsPct}%"></i></div>
        </div>
        <button class="card mini-act-card mini-act-link" type="button" data-action="go-tab" data-tab="entreno">
          <span class="tiny muted">🏋️ Movimiento</span>
          <strong>${day.workouts.length ? `${day.workouts.length} sesión · ${day.workouts.reduce((a, w) => a + w.durationMin, 0)}m` : (s.activeWorkout ? 'En curso…' : 'Registrar entreno')}</strong>
          <span class="tiny accent">${day.workouts.length ? `${fmt(day.workouts.reduce((a, w) => a + w.kcal, 0))} kcal quemadas ›` : 'Ir a Entreno ›'}</span>
        </button>
      </div>

      <div class="stack">${meals}</div>`;
  }

  /* ---------------- Entreno ---------------- */
  function renderActiveWorkout(aw) {
    const elapsedMin = Math.max(0, Math.floor((Date.now() - aw.startedAt) / 60000));
    let totalSets = 0;
    let doneSets = 0;
    let volume = 0;
    aw.exercises.forEach((ex) => {
      ex.sets.forEach((st) => {
        totalSets++;
        if (st.done) {
          doneSets++;
          volume += (Number(st.weight) || 0) * (Number(st.reps) || 0);
        }
      });
    });

    const restLeft = aw.restEndsAt > Date.now() ? Math.ceil((aw.restEndsAt - Date.now()) / 1000) : 0;
    const mm = String(Math.floor(restLeft / 60)).padStart(2, '0');
    const ss = String(restLeft % 60).padStart(2, '0');

    const restBar = `
      <div class="card rest-bar ${restLeft ? 'active' : ''}" id="rest-timer-bar">
        <div>
          <div class="tiny muted">Temporizador de descanso</div>
          <strong id="rest-countdown" style="font-size:20px">${restLeft ? `⏱️ ${mm}:${ss}` : 'Listo para serie'}</strong>
        </div>
        <div class="row" style="gap:6px">
          ${restLeft
            ? `<button class="btn btn-ghost btn-xs" type="button" data-action="rest-adj" data-sec="-15">-15s</button>
               <button class="btn btn-ghost btn-xs" type="button" data-action="rest-adj" data-sec="15">+15s</button>
               <button class="btn btn-ghost btn-xs" type="button" data-action="rest-clear">Saltar</button>`
            : `<button class="btn btn-ghost btn-xs" type="button" data-action="rest-start" data-sec="60">60s</button>
               <button class="btn btn-ghost btn-xs" type="button" data-action="rest-start" data-sec="90">90s</button>
               <button class="btn btn-ghost btn-xs" type="button" data-action="rest-start" data-sec="120">2m</button>`}
        </div>
      </div>`;

    const exerciseCards = aw.exercises.map((ex, exIdx) => {
      const prev = Store.lastPerformanceFor(ex.id);
      const prevText = prev ? `Última vez: ${prev.weight} kg × ${prev.reps}` : 'Sin registro previo · enfócate en técnica';
      const setRows = ex.sets.map((st, sIdx) => `
        <div class="set-row ${st.done ? 'done' : ''}">
          <span class="set-num">${sIdx + 1}</span>
          <input class="set-input" type="number" min="0" max="500" step="0.5" value="${st.weight}" data-set-field="weight" data-ex="${exIdx}" data-set="${sIdx}" aria-label="Peso serie ${sIdx + 1}">
          <input class="set-input" type="number" min="0" max="200" step="1" value="${st.reps}" data-set-field="reps" data-ex="${exIdx}" data-set="${sIdx}" aria-label="Reps serie ${sIdx + 1}">
          <button class="set-check ${st.done ? 'on' : ''}" type="button" data-action="toggle-set" data-ex="${exIdx}" data-set="${sIdx}" aria-label="Completar serie ${sIdx + 1}">${st.done ? '✓' : '○'}</button>
        </div>`).join('');

      return `<section class="card ex-card">
        <div class="row-between">
          <div>
            <h3>${esc(ex.name)}</h3>
            <div class="tiny muted">${esc(ex.muscle)} · ${esc(ex.equipment)} · ${esc(prevText)}</div>
          </div>
          <div class="row" style="gap:6px">
            ${ex.tip ? `<button class="btn-icon" type="button" data-action="ex-tip" data-tip="${esc(ex.tip)}" aria-label="Ver técnica">?</button>` : ''}
            <button class="btn-icon" type="button" data-action="remove-active-ex" data-ex="${exIdx}" aria-label="Quitar ejercicio">×</button>
          </div>
        </div>
        <div class="set-head"><span>Serie</span><span>kg</span><span>Reps</span><span>Listo</span></div>
        ${setRows}
        <button class="btn btn-ghost btn-sm" type="button" data-action="add-set" data-ex="${exIdx}" style="margin-top:10px;width:100%">+ Añadir serie</button>
      </section>`;
    }).join('');

    return `
      <div class="plan-header">
        <div>
          <div class="tiny accent bold">ENTRENO EN CURSO</div>
          <h2 style="margin-top:2px">${esc(aw.name)}</h2>
        </div>
        <button class="btn btn-sm" type="button" data-action="finish-workout">Terminar ✓</button>
      </div>
      <div class="workout-stats-row">
        <div><span class="tiny muted">Duración</span><strong id="workout-elapsed">${elapsedMin} min</strong></div>
        <div><span class="tiny muted">Series</span><strong>${doneSets}/${totalSets}</strong></div>
        <div><span class="tiny muted">Volumen</span><strong>${fmt(volume)} kg</strong></div>
      </div>
      ${restBar}
      <div class="stack" style="margin-top:14px">
        ${exerciseCards || '<div class="card center muted">Agrega tu primer ejercicio para comenzar.</div>'}
      </div>
      <button class="btn btn-ghost" type="button" data-action="open-ex-picker" style="margin-top:14px">+ Agregar ejercicio</button>
      <button class="btn btn-ghost" type="button" data-action="discard-workout" style="margin-top:10px;color:#ff8a8a">Descartar entreno</button>`;
  }

  function renderEntreno(selectedKey) {
    const s = Store.state;
    if (s.activeWorkout) return renderActiveWorkout(s.activeWorkout);

    const day = Store.getDay(selectedKey);
    const fitness = Store.weeklyFitnessSummary();
    const stepsPct = Math.min(100, Math.round((day.steps / Math.max(1000, s.profile.stepsGoal || 8000)) * 100));
    const activePct = Math.min(100, Math.round((fitness.activeMinutes / fitness.whoGoalMin) * 100));
    const strengthGoal = s.profile.trainDays || 3;
    const kmEst = (day.steps * 0.00075).toFixed(1);
    const burn = Store.exerciseBurnFor(selectedKey);

    const todayWorkouts = (day.workouts || []).map((w) => `
      <div class="food-item">
        <span class="food-emoji" aria-hidden="true">${w.type === 'fuerza' ? '🏋️' : '🏃'}</span>
        <div class="grow">
          <div class="food-name">${esc(w.name)}</div>
          <div class="food-detail">${w.durationMin} min · ~${fmt(w.kcal)} kcal</div>
        </div>
        <button class="remove-food" type="button" data-action="remove-day-workout" data-id="${esc(w.id)}" aria-label="Eliminar entreno">×</button>
      </div>`).join('');

    const routines = Store.allRoutines().map((rt) => {
      const exNames = rt.exercises.map((id) => Store.exerciseById(id)?.name).filter(Boolean).slice(0, 4).join(' · ');
      return `<article class="card routine-card">
        <div class="row-between" style="align-items:flex-start">
          <div>
            <h3>${esc(rt.name)}</h3>
            <div class="tiny accent" style="margin-top:3px">${esc(rt.level)} · ~${rt.durationMin} min · ${rt.exercises.length} ejercicios</div>
          </div>
          <button class="btn btn-sm" type="button" data-action="start-workout" data-routine="${esc(rt.id)}">Iniciar</button>
        </div>
        <p class="small muted" style="margin-top:8px">${esc(rt.goal)}</p>
        <div class="tiny faint" style="margin-top:8px">${esc(exNames)}${rt.exercises.length > 4 ? '…' : ''}</div>
      </article>`;
    }).join('');

    const history = (s.workouts || []).slice(0, 6).map((w) => `
      <button class="food-row" type="button" data-action="workout-detail" data-id="${esc(w.id)}">
        <span class="food-emoji" aria-hidden="true">${w.type === 'fuerza' ? '🏋️' : '🏃'}</span>
        <span class="food-info">
          <strong>${esc(w.name)} ${w.prs ? `<span class="badge-nutri ns-a">🏆 ${w.prs} PR</span>` : ''}</strong>
          <small>${esc(w.date)} · ${w.durationMin} min · ${fmt(w.kcal)} kcal${w.volumeKg ? ` · ${fmt(w.volumeKg)} kg vol` : ''}</small>
        </span>
      </button>`).join('');

    return `
      <div class="plan-header">
        <div>
          <h1>Entreno</h1>
          <div class="small muted">Fuerza, cardio y pasos diarios (NEAT)</div>
        </div>
        <button class="btn btn-sm" type="button" data-action="start-workout" data-routine="">+ Libre</button>
      </div>

      <section class="card">
        <div class="row-between">
          <div>
            <div class="tiny muted">OBJETIVO SEMANAL OMS</div>
            <strong style="font-size:18px">${fitness.activeMinutes} / ${fitness.whoGoalMin} min activos</strong>
          </div>
          <span class="pill-stat green">🏋️ ${fitness.strengthSessions}/${strengthGoal} fuerza</span>
        </div>
        <div class="bar green-bar" style="margin:10px 0"><i style="width:${activePct}%"></i></div>
        <div class="row-between tiny muted">
          <span>🔥 ${fmt(fitness.totalKcalBurned)} kcal activas esta semana</span>
          <span>Promedio: ${fmt(fitness.avgSteps)} pasos/día</span>
        </div>
      </section>

      <section class="card" style="margin-top:14px">
        <div class="row-between">
          <div>
            <div class="tiny muted">PASOS DE HOY (NEAT)</div>
            <strong style="font-size:22px">${fmt(day.steps)} <span class="small muted">/ ${fmt(s.profile.stepsGoal)}</span></strong>
            <div class="tiny muted" style="margin-top:2px">≈ ${kmEst} km · ~${fmt(burn.stepsKcal)} kcal quemadas</div>
          </div>
          <button class="btn btn-ghost btn-sm" type="button" data-action="steps-modal">Editar</button>
        </div>
        <div class="bar accent-bar" style="margin:12px 0"><i style="width:${stepsPct}%"></i></div>
        <div class="row" style="gap:8px">
          <button class="btn btn-ghost btn-sm grow" type="button" data-action="add-steps" data-steps="1000">+1.000 pasos</button>
          <button class="btn btn-ghost btn-sm grow" type="button" data-action="add-steps" data-steps="2500">+2.500 pasos</button>
          <button class="btn btn-sm" type="button" data-action="cardio-modal">🏃 + Cardio</button>
        </div>
      </section>

      ${todayWorkouts ? `<div class="section-head"><h2>Hoy entrenaste</h2></div><section class="card">${todayWorkouts}</section>` : ''}

      <div class="section-head"><h2>Rutinas guiadas</h2><button class="btn btn-ghost btn-xs" type="button" data-action="new-routine">+ Crear rutina</button></div>
      <div class="stack">${routines}</div>

      <div class="section-head"><h2>Historial reciente</h2></div>
      <div class="stack" style="gap:8px">${history || '<div class="card small muted center">Todavía no registraste sesiones. ¡Inicia una rutina arriba!</div>'}</div>`;
  }

  /* ---------------- Progreso ---------------- */
  function weightChart(emaList) {
    const points = emaList.slice(-8);
    if (points.length < 2) return '<div class="small muted center" style="padding:30px 0">Registra tu peso para ver la tendencia real.</div>';
    const values = points.flatMap((p) => [p.kg, p.trend]);
    const min = Math.min(...values) - 0.5;
    const max = Math.max(...values) + 0.5;
    const range = Math.max(0.2, max - min);
    const coords = points.map((p, i) => ({
      x: 6 + (i / (points.length - 1)) * 88,
      y: 58 - ((p.kg - min) / range) * 46,
      ty: 58 - ((p.trend - min) / range) * 46
    }));
    const trendLine = coords.map((p, i) => `${i ? 'L' : 'M'} ${p.x.toFixed(1)} ${p.ty.toFixed(1)}`).join(' ');
    const area = `${trendLine} L ${coords[coords.length - 1].x.toFixed(1)} 64 L ${coords[0].x.toFixed(1)} 64 Z`;
    return `<svg viewBox="0 0 100 66" preserveAspectRatio="none" aria-label="Evolución del peso y tendencia">
      <defs><linearGradient id="weightGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ffc400" stop-opacity=".42"/><stop offset="100%" stop-color="#ffc400" stop-opacity="0"/></linearGradient></defs>
      <path class="area" d="${area}"/><path class="line" d="${trendLine}" vector-effect="non-scaling-stroke"/>
      ${coords.map((p) => `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="1.4" fill="#ffffff" opacity=".75" vector-effect="non-scaling-stroke"/>`).join('')}
    </svg>`;
  }

  function calChart() {
    const s = Store.state;
    const today = new Date();
    const days = Array.from({ length: 7 }, (_, i) => {
      const date = addDays(today, i - 6);
      const key = keyOf(date);
      return { label: new Intl.DateTimeFormat('es-ES', { weekday: 'short' }).format(date).slice(0, 2), value: Store.totalsFor(key).kcal };
    });
    const max = Math.max(s.profile.targets.kcal, ...days.map((d) => d.value), 1);
    return days.map((d, i) => `<div class="chart-col ${i === 6 ? 'last' : ''}" title="${fmt(d.value)} kcal">
      <i style="height:${Math.max(4, (d.value / max) * 58)}px"></i><span>${esc(d.label)}</span>
    </div>`).join('');
  }

  function calTrend() {
    const today = new Date();
    const days = Array.from({ length: 14 }, (_, i) => {
      const date = addDays(today, i - 13);
      const key = keyOf(date);
      return { key, label: date.getDate(), value: Store.totalsFor(key).kcal };
    });
    const max = Math.max(Store.state.profile.targets.kcal, ...days.map((d) => d.value), 1);
    const coords = days.map((d, i) => ({
      x: 4 + (i / 13) * 92,
      y: 56 - (d.value / max) * 48,
      value: d.value
    }));
    const line = coords.map((p, i) => `${i ? 'L' : 'M'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    const logged = days.filter((d) => d.value > 0);
    const average = logged.length ? Math.round(logged.reduce((sum, d) => sum + d.value, 0) / logged.length) : 0;
    return `<div class="trend-head"><div><div class="small muted">Promedio registrado</div><strong>${average ? fmt(average) + ' kcal' : '—'}</strong></div><div class="small muted">${logged.length}/14 días</div></div>
      <svg class="trend-svg" viewBox="0 0 100 62" preserveAspectRatio="none" aria-label="Tendencia de calorías de los últimos 14 días">
        <path d="${line}" fill="none" stroke="var(--accent)" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>
        ${coords.filter((p) => p.value > 0).map((p) => `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="1.4" fill="var(--accent)" vector-effect="non-scaling-stroke"/>`).join('')}
      </svg>`;
  }

  function renderProgreso() {
    const s = Store.state;
    const proj = Store.projection();
    const ema = Store.emaWeights();
    const days = Store.weekDays();
    const streak = Store.streak();
    const week = Store.weeklySummary();
    const checkin = Store.adaptiveCheckIn();

    const streakCard = `
      <section class="card streak-card">
        <div class="streak-title"><span aria-hidden="true">🔥</span> <strong>${streak}</strong> días de racha</div>
        <p class="small muted">${week.average ? `Promedio semanal: ${fmt(week.average)} kcal/día · ${week.avgProtein} g prot/día` : 'Registra comidas para empezar tu racha'}</p>
        <div class="streak-week">
          ${week.days.map((d) => `<div class="streak-day ${d.logged ? 'on' : ''}" title="${d.num}: ${d.kcal ? fmt(d.kcal) + ' kcal' : 'sin registrar'}"><span>${d.label}</span><i></i></div>`).join('')}
        </div>
      </section>`;

    const adaptiveCard = `
      <section class="card" style="margin-top:14px">
        <div class="row-between">
          <div>
            <div class="tiny accent bold">COACH ADAPTATIVO SEMANAL</div>
            <h3 style="margin-top:2px">${checkin.ready ? esc(checkin.title) : 'Calibrando tu metabolismo'}</h3>
          </div>
          <span aria-hidden="true" style="font-size:24px">${checkin.ready ? (checkin.canApply ? '⚖️' : '✅') : '📊'}</span>
        </div>
        <p class="small muted" style="margin-top:8px">${esc(checkin.ready ? checkin.detail : checkin.message)}</p>
        ${checkin.canApply ? `<button class="btn btn-sm" style="margin-top:12px" type="button" data-action="apply-adaptive" data-kcal="${checkin.recommendedKcal}">Aplicar ajuste (${fmt(checkin.recommendedKcal)} kcal/día)</button>` : ''}
      </section>`;

    const scoreCols = days.map((d) => {
      const score = Store.scoreFor(d.key);
      return `<div class="score-day"><span>${d.label}</span><div class="score-pill" title="${score ? score + '/100' : 'Sin datos'}"><i style="width:${score || 0}%"></i></div></div>`;
    }).join('');

    const photos = s.photos.slice(0, 4)
      .map((p) => ({ date: p.date, url: Store.resolveMedia(p.src) }))
      .filter((p) => p.url)
      .map((p) => `<img src="${esc(p.url)}" alt="Foto de progreso del ${esc(p.date)}">`).join('');
    const metrics = s.metrics.slice(-3).map((m) => `<div class="mini-row"><span>${esc(m.name)}</span><strong>${esc(m.value)} ${esc(m.unit)}</strong></div>`).join('');

    return `
      ${playerCard(Store.gameProgress())}
      ${streakCard}
      <section class="connect" style="margin-top:14px">
        <div>
          <h2>Peso y tendencia real</h2>
          <p>Actual: <strong>${proj.current} kg</strong> · Tendencia: <strong>${proj.trend} kg</strong></p>
          <button class="btn btn-sm" type="button" data-action="weight">Registrar peso</button>
        </div>
        <span class="connect-art" aria-hidden="true">⚖️</span>
      </section>

      ${adaptiveCard}

      <div class="section-head"><h2>Score Nutricional</h2><button class="link-arrow" type="button" data-action="score-detail" aria-label="Ver detalle del score">›</button></div>
      <section class="card score-card">
        <div class="score-week">${scoreCols}</div>
        <div class="score-note"><span aria-hidden="true">💡</span><span>Evalúa calorías, proteínas, fibra (≥25g), frutas/verduras, hidratación y movimiento.</span></div>
      </section>

      <div class="section-head"><h2>Objetivo</h2><button class="link-arrow" type="button" data-action="weight" aria-label="Editar objetivo">›</button></div>
      <section class="card goal-card">
        <h3>${s.profile.emoji} ${esc(s.profile.goal)}</h3>
        <div class="goal-numbers">
          <strong>${proj.current} kg</strong>
          <span class="accent">${ICONS.target}</span>
          <strong>${proj.goal} kg</strong>
        </div>
        <div class="bar accent-bar"><i style="width:${Math.round(proj.progress * 100)}%"></i></div>
        <div class="goal-meta">
          <span>${ICONS.calendar} ${proj.reached ? '¡Objetivo alcanzado!' : 'Meta estimada'}</span>
          <strong>${proj.reached ? 'Mantener hábitos 🎉' : `${proj.weeks} sem (${proj.remaining} kg)`}</strong>
        </div>
        <button class="btn" type="button" data-action="weight">+ Actualizar Progreso</button>
      </section>

      <div class="section-head"><h2>Últimos 14 días</h2><button class="link-arrow" type="button" data-action="share-progress" aria-label="Compartir progreso">↗</button></div>
      <section class="card">
        ${calTrend()}
        <button class="btn btn-ghost btn-sm" type="button" data-action="share-progress" style="margin-top:14px;width:100%">Compartir mi progreso</button>
      </section>

      <div class="section-head"><h2>Estadísticas</h2><button class="link-arrow" type="button" data-action="stats-detail" aria-label="Ver estadísticas">›</button></div>
      <div class="stats-grid">
        <section class="card stat">
          <div class="stat-title"><span class="ico">⚡</span> Calorías</div>
          <div class="stat-chart">${calChart()}</div>
        </section>
        <section class="card stat">
          <div class="stat-title"><span class="ico">🏋️</span> Peso Balanza</div>
          <div style="margin-top:auto">
            <div style="font-size:24px;font-weight:700">${proj.current}<span style="font-size:14px"> kg</span></div>
            <div class="tiny muted">Tendencia: ${proj.trend} kg</div>
            <div class="stat-line">${weightChart(ema)}</div>
            <div class="row" style="justify-content:space-between;font-size:11px;color:var(--faint)">
              ${s.weights.slice(-4).map((w) => `<span>${w.date.slice(8)}</span>`).join('')}
            </div>
          </div>
        </section>
        <section class="card stat">
          <div class="stat-title"><span class="ico">📷</span> Fotos</div>
          <button class="stat-cta" type="button" data-action="photo" style="border:0;background:none;color:var(--text);width:100%">
            ${photos ? `<span class="photo-grid" style="display:grid">${photos}</span>` : `<span class="ico">📸</span><strong>Añadir fotos</strong><span>para ver el progreso</span>`}
          </button>
        </section>
        <section class="card stat">
          <div class="stat-title"><span class="ico">📊</span> Métricas</div>
          <div class="stat-cta" style="margin-top:auto">
            <span class="ico">🧮</span>
            <button class="btn btn-ghost btn-sm" type="button" data-action="metric" style="width:100%;margin-bottom:10px">Agregar métrica</button>
            ${metrics ? `<div class="mini-list">${metrics}</div>` : '<span>Registra cintura u otras medidas</span>'}
          </div>
        </section>
      </div>`;
  }

  /* ---------------- Guía (Mi Ruta + Consejos + Comunidad) ---------------- */
  function renderSocialBody() {
    const s = Store.state;
    const stories = ['🧑🏽‍🦱', '🧔🏽', '👩🏻‍🦰', '👨🏽‍🦱', '👩🏽‍🦱', '🧑🏼']
      .map((avatar, index) => `<button class="story" type="button" data-action="story" data-index="${index}" aria-label="Ver historia"><span class="story-ring"><span>${avatar}</span></span><span>Nuevo</span></button>`).join('');

    const ownPosts = s.posts.map((post) => `<article class="card post">
      <div class="post-head">
        <span class="post-avatar" aria-hidden="true">${post.avatar}</span>
        <div class="grow"><strong style="font-size:14px">${esc(post.user)}</strong><div class="tiny muted">${esc(post.time)}</div></div>
        <button class="btn btn-ghost btn-sm" type="button" data-action="delete-post" data-post="${post.id}">Eliminar</button>
      </div>
      <p class="post-body">${esc(post.text)}</p>
      ${post.photo && Store.resolveMedia(post.photo) ? `<img src="${esc(Store.resolveMedia(post.photo))}" alt="Foto de la publicación" style="width:100%;border-radius:14px;margin-bottom:12px">` : ''}
      <span class="post-tag">#${esc(post.tag)}</span>
    </article>`).join('');

    const posts = SOCIAL_POSTS.map((post) => {
      const liked = !!s.social.likes[post.id];
      const joined = !!s.social.joined[post.id];
      const comments = [...post.comments, ...(s.social.comments[post.id] || [])];
      return `<article class="card post">
        <div class="post-head">
          <span class="post-avatar" aria-hidden="true">${post.avatar}</span>
          <div class="grow"><strong style="font-size:14px">${esc(post.user)}</strong><div class="tiny muted">${esc(post.time)}</div></div>
          <button class="btn btn-ghost btn-sm" type="button" data-action="join" data-post="${post.id}">${joined ? 'Siguiendo' : 'Seguir'}</button>
        </div>
        <p class="post-body">${esc(post.text)}</p>
        <span class="post-tag">#${esc(post.tag)}</span>
        <div class="post-actions">
          <button class="post-action ${liked ? 'liked' : ''}" type="button" data-action="like" data-post="${post.id}" aria-label="Me gusta">${liked ? '♥' : '♡'} ${post.likes + (liked ? 1 : 0)}</button>
          <button class="post-action" type="button" data-action="comment" data-post="${post.id}" aria-label="Comentar">💬 ${comments.length}</button>
          <button class="post-action" type="button" data-action="share" aria-label="Compartir">↗ Compartir</button>
        </div>
        ${comments.map((c) => `<div class="comment"><strong>${esc(c.user)}:</strong><span>${esc(c.text)}</span></div>`).join('')}
      </article>`;
    }).join('');

    return `
      <div class="row-between" style="margin-bottom:12px">
        <span class="small muted">Comparte logros e ideas saludables</span>
        <div class="row" style="gap:8px">
          <button class="btn-icon" type="button" data-action="search" aria-label="Buscar">${ICONS.search}</button>
          <button class="btn-icon" type="button" data-action="new-post" aria-label="Nueva publicación">+</button>
        </div>
      </div>
      <div class="stories">${stories}</div>
      <div class="stack" style="margin-top:12px">${ownPosts}${posts}</div>`;
  }

  function renderGuia(subtab, selectedKey) {
    const activeSub = ['ruta', 'consejos', 'comunidad'].includes(subtab) ? subtab : 'ruta';
    const s = Store.state;
    const proj = Store.projection();
    const day = Store.getDay(selectedKey);
    const habitsDone = Store.habitStatus(selectedKey);
    const roadmap = buildRoadmap(s.profile, proj);

    let body = '';
    if (activeSub === 'ruta') {
      const habitsHtml = HEALTHY_HABITS.map((h) => {
        const on = !!habitsDone[h.id];
        return `<button class="habit-row ${on ? 'on' : ''}" type="button" data-action="toggle-habit" data-habit="${h.id}">
          <span class="habit-check">${on ? '✓' : ''}</span>
          <span class="grow">
            <strong>${esc(h.label)}</strong>
            <small>${esc(h.detail)}</small>
          </span>
        </button>`;
      }).join('');

      const stepsHtml = (roadmap.steps || []).map((st) => `
        <article class="card step-card">
          <div class="step-badge">Paso ${esc(st.n)}</div>
          <h3 style="margin-top:8px">${esc(st.title)}</h3>
          <p class="small muted" style="margin-top:6px;line-height:1.5">${esc(st.body)}</p>
        </article>`).join('');

      const profile = s.profile;
      const chips = [];
      const dietLabels = { 'vegano': 'Vegano/a', 'vegetariano': 'Vegetariano/a', 'sin gluten': 'Sin gluten', 'sin lactosa': 'Sin lactosa' };
      const condLabels = { diabetes: 'Diabetes', hipertension: 'Hipertensión', tiroides: 'Tiroides', embarazo: 'Embarazo/lactancia', tca: 'Historial TCA' };
      const injLabels = { rodilla: 'Rodilla', caderas: 'Caderas', espalda: 'Espalda/hernia', brazos: 'Brazos y hombros', saltar: 'No puedo saltar', hombro: 'Hombro', muneca: 'Muñeca' };
      if (profile.diet && profile.diet !== 'ninguna') chips.push(`🥗 ${dietLabels[profile.diet] || profile.diet}`);
      if (profile.place) chips.push(`📍 ${profile.place === 'gym' ? 'Gimnasio' : profile.place === 'ambos' ? 'Casa + Gym' : 'Casa'}${profile.equipment === 'ninguno' ? ' · sin equipo' : profile.equipment === 'mancuernas' ? ' · mancuernas' : ''}`);
      if (profile.trainDays) chips.push(`🏋️ ${profile.trainDays} días/sem`);
      if (profile.experience) chips.push(`🎚️ ${{ principiante: 'Principiante', intermedio: 'Intermedio', avanzado: 'Avanzado' }[profile.experience] || profile.experience}`);
      if (profile.sleepHours) chips.push(`😴 ${{ menos6: '<6 h', '6a7': '6–7 h', '7a9': '7–9 h', mas9: '>9 h' }[profile.sleepHours] || profile.sleepHours}`);
      if (profile.stress) chips.push(`🧘 Estrés ${profile.stress}`);
      if (profile.sedentary) chips.push('💻 Trabajo sentado');
      const activeConds = (profile.conditions || []).filter((c) => c && c !== 'ninguna');
      if (activeConds.length) chips.push(`🩺 ${activeConds.map((c) => condLabels[c] || c).join(', ')}`);
      const activeInj = (profile.injuries || []).filter((i) => i && i !== 'ninguna');
      if (activeInj.length) chips.push(`⚠️ ${activeInj.map((i) => injLabels[i] || i).join(', ')}`);
      const activeFocus = (profile.focusAreas || []).filter((a) => a && a !== 'completo');
      if (activeFocus.length) chips.push(`🎯 Enfoque: ${activeFocus.join(', ')}`);
      const chipsHtml = chips.length ? `<div class="profile-chips">${chips.map((c) => `<span class="profile-chip">${esc(c)}</span>`).join('')}</div>` : '';
      let bodyStats = '';
      if (profile.waist && profile.height) {
        const whtr = Math.round((profile.waist / profile.height) * 100) / 100;
        const bf = Math.round(1.2 * roadmap.bmi + 0.23 * (profile.age || 30) - 10.8 * (profile.sex === 'masculino' ? 1 : 0) - 5.4);
        bodyStats = `<p class="tiny muted" style="margin-top:8px">📏 Cintura/altura: <strong>${whtr}</strong> ${whtr >= 0.5 ? '(conviene reducir grasa abdominal)' : '(saludable <0,5)'} · Grasa corporal estimada: <strong>~${Math.max(5, Math.min(50, bf))}%</strong> (orientativo).</p>`;
      }

      body = `
        <section class="card">
          <div class="tiny accent bold">TU PERFIL METABÓLICO</div>
          <h3 style="margin-top:4px">${s.profile.emoji} ${esc(s.profile.goal)}</h3>
          <div class="meta-grid">
            <div><span class="tiny muted">Metabolismo basal</span><strong>${fmt(roadmap.bmr)} kcal</strong></div>
            <div><span class="tiny muted">Gasto total (TDEE)</span><strong>${fmt(roadmap.tdee)} kcal</strong></div>
            <div><span class="tiny muted">Meta diaria</span><strong>${fmt(s.profile.targets.kcal)} kcal</strong></div>
            <div><span class="tiny muted">IMC informativo</span><strong>${roadmap.bmi}</strong></div>
          </div>
          <p class="tiny muted" style="margin-top:10px">${esc(roadmap.bmiNote)}. Agua recomendada: ${roadmap.waterLiters} L/día · Fibra: ${s.profile.targets.fiber || 25} g/día.</p>
          ${chipsHtml}
          ${bodyStats}
        </section>

        <div class="section-head"><h2>Checklist saludable de hoy</h2></div>
        <section class="card">
          <div class="row-between" style="margin-bottom:10px">
            <span class="small muted">😴 Sueño anoche: <strong>${day.sleep ? day.sleep + ' h' : 'sin registrar'}</strong></span>
            <div class="row" style="gap:6px">
              <button class="btn btn-ghost btn-xs" type="button" data-action="set-sleep" data-hours="6.5">6.5h</button>
              <button class="btn btn-ghost btn-xs" type="button" data-action="set-sleep" data-hours="7.5">7.5h</button>
              <button class="btn btn-ghost btn-xs" type="button" data-action="set-sleep" data-hours="8.5">8.5h</button>
            </div>
          </div>
          <div class="stack" style="gap:8px">${habitsHtml}</div>
        </section>

        <div class="section-head"><h2>¿Qué necesito para lograrlo?</h2></div>
        <div class="stack">${stepsHtml}</div>`;
    } else if (activeSub === 'consejos') {
      const topicsHtml = ADVICE_TOPICS.map((t) => `
        <article class="card">
          <div class="row-between">
            <span class="post-tag">${esc(t.tag)}</span>
            <span style="font-size:22px" aria-hidden="true">${t.icon}</span>
          </div>
          <h3 style="margin-top:10px">${esc(t.title)}</h3>
          <p class="small muted" style="margin-top:4px">${esc(t.summary)}</p>
          <ul class="advice-list">${t.points.map((pt) => `<li>${esc(pt)}</li>`).join('')}</ul>
        </article>`).join('');

      const activeDiet = s.profile.diet || 'ninguna';
      const tplList = HEALTHY_MEAL_TEMPLATES.filter((tpl) => templateAllowed(tpl, activeDiet));
      const tplHtml = tplList.length
        ? tplList.map((tpl) => {
            const mt = mealTotals(tpl.items);
            return `<article class="card">
              <div class="row-between" style="align-items:flex-start">
                <div>
                  <h3>${esc(tpl.name)}</h3>
                  <div class="tiny accent" style="margin-top:3px">≈ ${fmt(mt.kcal)} kcal · ${Math.round(mt.p)}P / ${Math.round(mt.c)}C / ${Math.round(mt.g)}G · ${Math.round(mt.fiber)}g fibra</div>
                </div>
                <button class="btn btn-sm" type="button" data-action="apply-template" data-tpl="${esc(tpl.id)}">+ Sumar</button>
              </div>
              <p class="small muted" style="margin-top:8px">${esc(tpl.desc)}</p>
            </article>`;
          }).join('')
        : `<div class="card small muted center">Tu dieta (${esc(activeDiet)}) no tiene plantillas compatibles todavía: crea tus platos con los alimentos filtrados de tu dieta.</div>`;

      body = `
        <div class="section-head" style="margin-top:8px"><h2>Ideas saludables listas para sumar</h2></div>
        <div class="stack">${tplHtml}</div>
        <div class="section-head"><h2>Guías prácticas y salud</h2></div>
        <div class="stack">${topicsHtml}</div>`;
    } else {
      body = renderSocialBody();
    }

    return `
      <div class="plan-header" style="margin-bottom:14px">
        <h1>Guía</h1>
        <button class="btn btn-ghost btn-sm" type="button" data-action="recalc-profile">Ajustar meta</button>
      </div>
      <div class="segmented" role="tablist" aria-label="Secciones de guía">
        <button class="seg-btn ${activeSub === 'ruta' ? 'active' : ''}" type="button" data-action="guia-sub" data-sub="ruta">Mi Ruta</button>
        <button class="seg-btn ${activeSub === 'consejos' ? 'active' : ''}" type="button" data-action="guia-sub" data-sub="consejos">Consejos</button>
        <button class="seg-btn ${activeSub === 'comunidad' ? 'active' : ''}" type="button" data-action="guia-sub" data-sub="comunidad">Comunidad</button>
      </div>
      ${body}`;
  }

  /* ---------------- Coach ---------------- */
  function coachHeadline() {
    const totals = Store.totalsFor(keyOf(new Date()));
    const t = Store.state.profile.targets;
    if (!totals.kcal) return 'Registra tu primera comida o entreno';
    const names = { p: 'proteínas', c: 'carbohidratos', g: 'grasas' };
    const off = ['p', 'c', 'g'].filter((m) => totals[m] > t[m] * 1.15);
    const low = ['p', 'c', 'g'].filter((m) => totals[m] < t[m] * 0.4);
    if (off.length) return `${off.map((m) => names[m]).join(' y ')} por encima de tu objetivo`;
    if (low.length) return `Te faltan ${low.map((m) => names[m]).join(' y ')} hoy`;
    if (totals.fiber < 15) return 'Buen balance; suma más fibra y vegetales';
    return 'Vas muy bien encaminado hoy';
  }

  function renderCoach(aiMode) {
    const chat = Store.state.chat.map((msg, index) => `<div class="bubble ${msg.role}">${esc(msg.text)}${msg.suggestion ? `<button class="suggestion-btn" type="button" data-action="coach-apply" data-index="${index}">✓ ${esc(msg.suggestion.label)}</button>` : ''}</div>`).join('');
    const badge = aiMode === 'gemini'
      ? '<span class="ai-badge">✨ IA activa (Gemini free)</span>'
      : '<span class="ai-badge muted-badge">Coach inteligente local (offline ready)</span>';
    return `
      <div class="coach-view">
        <div class="coach-top">
          <button class="btn-icon" type="button" data-action="go-tab" data-tab="guia" aria-label="Abrir guía">☰</button>
          <h2>NutriPlan Coach</h2>
          <button class="btn-icon" type="button" data-action="settings" aria-label="Ajustes">${ICONS.settings}</button>
        </div>
        <div class="center" style="margin-bottom:16px">${badge}</div>
        <div class="coach-hero">
          <div class="spark" aria-hidden="true">✨</div>
          <h1>${esc(coachHeadline())}</h1>
          <div class="chips">
            <button class="chip" type="button" data-action="coach-chip" data-prompt="cambiar mi desayuno">🔄 Cambiar mi desayuno</button>
            <button class="chip" type="button" data-action="coach-chip" data-prompt="armar lo que falta del día">📋 Armar lo que falta del día</button>
            <button class="chip" type="button" data-action="coach-chip" data-prompt="ideas para cena">👨‍🍳 Ideas para cena</button>
            <button class="chip" type="button" data-action="coach-chip" data-prompt="qué entreno hago hoy">🏋️ Qué entreno hago hoy</button>
            <button class="chip" type="button" data-action="coach-chip" data-prompt="cómo lograr mi objetivo y no estancarme">🎯 Pasos para lograr mi objetivo</button>
          </div>
        </div>
        <div class="chat-log" id="chat-log">${chat}</div>
        <form class="composer" id="coach-form">
          <button class="attach" type="button" data-action="attach" aria-label="Adjuntar foto">🖼️</button>
          <input id="coach-input" type="text" placeholder="Pregunta sobre comidas, entreno o peso…" aria-label="Preguntar a NutriPlan Coach" autocomplete="off">
          <button class="send" id="coach-send" type="submit" aria-label="Enviar mensaje">↑</button>
        </form>
      </div>`;
  }

  function render(tab, selectedKey, opts) {
    const o = opts || {};
    if (tab === 'plan') return renderPlan(selectedKey, o);
    if (tab === 'entreno') return renderEntreno(selectedKey);
    if (tab === 'progreso') return renderProgreso();
    if (tab === 'guia') return renderGuia(o.guiaSubtab, selectedKey);
    return renderCoach(o.aiMode);
  }

  /* ---------------- Modales ---------------- */
  function shell(title, subtitle, body) {
    return `<div class="overlay" data-action="close-modal">
      <div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}" data-sheet>
        <div class="sheet-grab"></div>
        <button class="btn-icon btn-close" type="button" data-action="close-modal" aria-label="Cerrar">×</button>
        <h2>${esc(title)}</h2>
        ${subtitle ? `<p class="subtitle">${esc(subtitle)}</p>` : ''}
        ${body}
      </div>
    </div>`;
  }

  function foodRow(food, meal, isOnline) {
    const fav = Store.state.favorites.includes(food.id);
    const action = isOnline ? 'pick-online-food' : 'pick-food';
    const sub = `${food.kcal} kcal · ${food.p}P / ${food.c}C / ${food.g}G${food.fiber ? ` · ${food.fiber}g fib` : ''}${food.brand ? ` · ${esc(food.brand)}` : ''}`;
    return `<div class="food-pick-row" data-cat="${esc(food.category || '')}">
      <button class="food-row" type="button" data-action="${action}" data-food="${esc(food.id)}" data-meal="${meal}">
        ${foodThumb(food)}
        <span class="food-info">
          <strong>${esc(food.name)} ${qualityBadges(food)}</strong>
          <small>${sub} (100 g)</small>
        </span>
      </button>
      ${isOnline ? '' : `<button class="fav-btn ${fav ? 'on' : ''}" type="button" data-action="toggle-fav" data-food="${esc(food.id)}" data-meal="${meal}" aria-label="${fav ? 'Quitar de favoritos' : 'Agregar a favoritos'}">${fav ? '★' : '☆'}</button>`}
    </div>`;
  }

  function addFood(meal, showAll) {
    const profile = Store.state.profile;
    const diet = profile.diet || 'ninguna';
    const allergies = (profile.allergies || '').trim();
    const pool = [...Store.state.customFoods, ...Store.state.cachedFoods, ...FOODS];
    const filterOn = diet !== 'ninguna' && !showAll;
    const all = filterOn ? pool.filter((food) => dietAllows(food, diet)) : pool;
    const byId = (id) => all.find((food) => food.id === id);
    const favorites = Store.state.favorites.map(byId).filter(Boolean);
    const recents = Store.state.recentFoods.map(byId).filter(Boolean).filter((food) => !Store.state.favorites.includes(food.id));
    const section = (label, items) => items.length
      ? `<div class="food-section-label">${label}</div>${items.map((food) => foodRow(food, meal, false)).join('')}`
      : '';
    const catPills = FOOD_CATEGORIES.map((c, idx) => `<button class="cat-pill ${idx === 0 ? 'active' : ''}" type="button" data-action="filter-food-cat" data-cat="${esc(c)}">${esc(c)}</button>`).join('');
    const mealLabel = (MEALS.find((m) => m.id === meal) || { label: 'Comida' }).label;
    const dietBar = (diet !== 'ninguna' || allergies) ? `<div class="diet-note">
        ${diet !== 'ninguna' ? `<div>${filterOn
          ? `🥗 Filtrando por tu dieta: <strong>${esc(diet)}</strong> · <button type="button" class="link-btn" data-action="diet-toggle" data-meal="${meal}">Ver todos</button>`
          : `🥗 Mostrando todos los alimentos · <button type="button" class="link-btn" data-action="diet-toggle" data-meal="${meal}">Filtrar por mi dieta (${esc(diet)})</button>`}</div>` : ''}
        ${allergies ? `<div style="margin-top:4px">⚠️ Alergias declaradas: <strong>${esc(allergies)}</strong> — revisa siempre las etiquetas.</div>` : ''}
      </div>` : '';
    const verifiedLabel = filterOn ? `Alimentos compatibles con tu dieta (${all.length})` : 'Alimentos verificados';
    return shell(`Agregar a ${mealLabel}`, 'Busca en 80+ alimentos locales, millones en Open Food Facts, código de barras o crea el tuyo.',
      dietBar + `<div class="row" style="gap:8px;margin-bottom:12px">
         <button class="btn btn-ghost btn-sm grow" type="button" data-action="barcode-modal" data-meal="${meal}">📷 Escanear código</button>
         <button class="btn btn-ghost btn-sm grow" type="button" data-action="photo-food" data-meal="${meal}">➕ Crear alimento</button>
       </div>
       <div class="row" style="gap:8px;margin-bottom:10px">
         <input class="search-input" style="margin-bottom:0;flex:1" id="food-search" type="search" placeholder="Ej. arroz, yogur griego, avena…" aria-label="Buscar alimento">
         <button class="btn btn-sm" type="button" data-action="search-off" data-meal="${meal}" aria-label="Buscar en internet">🌐 Online</button>
       </div>
       <div class="cat-row">${catPills}</div>
       <div id="off-results"></div>
       <div class="food-list" id="food-list">
         ${section('★ Favoritos', favorites)}
         ${section('🕐 Recientes', recents)}
         ${section(verifiedLabel, all)}
       </div>`);
  }

  function barcodeScanner(meal) {
    const hasDetector = 'BarcodeDetector' in window;
    return shell('Escanear código de barras', 'Consulta gratuita en Open Food Facts (Nutri-Score, macros y grado NOVA).', `
      <div class="scanner-box">
        ${hasDetector ? `<video id="barcode-video" autoplay playsinline muted style="width:100%;max-height:220px;border-radius:14px;background:#000;display:none"></video>
        <button class="btn btn-ghost" id="start-cam-btn" type="button" data-action="start-barcode-cam" data-meal="${meal}">📷 Abrir cámara para escanear</button>` : '<p class="small muted center">Tu navegador no soporta escaneo por cámara directo; escribe los dígitos del código debajo.</p>'}
      </div>
      <div class="row" style="gap:8px;margin-top:14px">
        <input class="search-input" style="margin-bottom:0;flex:1" id="barcode-input" type="text" inputmode="numeric" placeholder="Código EAN / UPC (ej. 7501055300075)" aria-label="Código de barras">
        <button class="btn btn-sm" type="button" data-action="lookup-barcode" data-meal="${meal}">Buscar</button>
      </div>
      <div id="barcode-result" style="margin-top:14px"></div>`);
  }

  function photoFood(meal) {
    const mealLabel = (MEALS.find((m) => m.id === meal) || { label: 'Comida' }).label;
    return shell('Crear alimento personalizado', 'La foto es opcional. Guarda tus recetas o comidas caseras para reutilizarlas.', `
      <label class="photo-drop" for="food-photo-input">
        <span id="food-photo-preview" class="photo-drop-inner">📷<small>Foto opcional (toca para elegir)</small></span>
        <input id="food-photo-input" type="file" accept="image/*" hidden>
      </label>
      <label class="field"><span>Nombre del alimento</span><input id="photo-food-name" type="text" placeholder="Ej. Bowl de pollo y quinoa" maxlength="60"></label>
      <label class="field"><span>Porción base (g)</span><input id="photo-food-grams" type="number" min="1" max="3000" value="200"></label>
      <div class="row">
        <label class="field grow"><span>Calorías (kcal)</span><input id="photo-food-kcal" type="number" min="0" max="5000" placeholder="380"></label>
        <label class="field grow"><span>Proteínas (g)</span><input id="photo-food-p" type="number" min="0" step="0.1" placeholder="28"></label>
      </div>
      <div class="row">
        <label class="field grow"><span>Carbs (g)</span><input id="photo-food-c" type="number" min="0" step="0.1" placeholder="42"></label>
        <label class="field grow"><span>Grasas (g)</span><input id="photo-food-g" type="number" min="0" step="0.1" placeholder="10"></label>
      </div>
      <label class="field"><span>Fibra (g, opcional)</span><input id="photo-food-fiber" type="number" min="0" step="0.1" placeholder="5"></label>
      <button class="btn" type="button" data-action="save-photo-food" data-meal="${meal}">Guardar en ${esc(mealLabel)}</button>`);
  }

  function quantity(foodId, meal, editIndex) {
    const food = Store.foodById(foodId);
    const units = window.APP_DATA.unitsFor(food);
    let defaultUnitIdx = 0;
    let defaultCount = units[0].grams === 1 ? (food.qty || 100) : 1;

    if (editIndex !== undefined && editIndex !== null) {
      const entry = Store.getDay(Store.selectedDate || keyOf(new Date())).meals[meal]?.[editIndex];
      if (entry) {
        const idx = units.findIndex((u) => u.label === entry.unit);
        if (idx >= 0) {
          defaultUnitIdx = idx;
          defaultCount = entry.count || Math.round((entry.grams / units[idx].grams) * 10) / 10;
        } else {
          const gIdx = units.findIndex((u) => u.grams === 1);
          defaultUnitIdx = gIdx >= 0 ? gIdx : 0;
          defaultCount = Math.round((entry.grams / units[defaultUnitIdx].grams) * 10) / 10;
        }
      }
    }

    const isEdit = editIndex !== undefined && editIndex !== null;
    const mealLabel = (MEALS.find((m) => m.id === meal) || { label: 'Comida' }).label;
    return shell(food.name, `${isEdit ? 'Editar cantidad en' : 'Agregar a'} ${mealLabel}`, `
      ${qualityBadges(food) ? `<div style="margin-bottom:12px">${qualityBadges(food)}</div>` : ''}
      <label class="field"><span>Unidad</span>
        <select id="qty-unit">${units.map((u, idx) => `<option value="${esc(u.label)}" data-grams="${u.grams}" ${idx === defaultUnitIdx ? 'selected' : ''}>${esc(u.label)} (${u.grams} g)</option>`).join('')}</select>
      </label>
      <label class="field"><span>Cantidad (número de unidades o gramos)</span><input id="qty-input" type="number" min="0.1" max="3000" step="0.5" value="${defaultCount}"></label>
      <div class="qty-preview" id="qty-preview"></div>
      <button class="btn" type="button" data-action="confirm-food" data-food="${esc(food.id)}" data-meal="${meal}" ${isEdit ? `data-edit-index="${editIndex}"` : ''}>${isEdit ? 'Actualizar cantidad' : 'Agregar comida'}</button>`);
  }

  function installGuide(pwaInfo) {
    const info = pwaInfo || {};
    const canPrompt = !!info.hasPrompt;
    return shell('Descargar NutriPlan en tu celular', 'Úsala como app nativa, a pantalla completa y sin depender de internet.', `
      ${info.standalone ? '<div class="card center" style="margin-bottom:14px"><strong class="accent">✅ Ya estás usando la app instalada</strong></div>' : ''}
      ${canPrompt ? '<button class="btn" type="button" data-action="trigger-native-install" style="margin-bottom:16px">📲 Instalar NutriPlan ahora</button>' : ''}
      <div class="stack" style="gap:10px">
        <div class="card">
          <h3>📱 Android (Chrome / Edge / Samsung)</h3>
          <p class="small muted" style="margin-top:6px">1. Toca el botón <strong>Instalar NutriPlan</strong> arriba o el menú <strong>⋮</strong> del navegador.<br>2. Elige <strong>Instalar aplicación</strong> o <strong>Agregar a pantalla de inicio</strong>.<br>3. Aparecerá el ícono de NutriPlan en tu teléfono y funcionará sin conexión.</p>
        </div>
        <div class="card">
          <h3>🍎 iPhone / iPad (Safari)</h3>
          <p class="small muted" style="margin-top:6px">1. Abre esta página en <strong>Safari</strong>.<br>2. Toca el botón <strong>Compartir</strong> (cuadro con flecha ↑) en la barra inferior.<br>3. Desliza y toca <strong>Agregar a pantalla de inicio</strong> → <strong>Agregar</strong>.</p>
        </div>
        <button class="btn btn-ghost btn-sm" type="button" data-action="copy-app-url">🔗 Copiar enlace de la app</button>
      </div>`);
  }

  function stepsModal(selectedKey) {
    const day = Store.getDay(selectedKey);
    const goal = Store.state.profile.stepsGoal || 8000;
    return shell('Pasos diarios (NEAT)', 'Caminar es una de las formas más sanas y sostenibles de quemar energía sin fatiga.', `
      <label class="field"><span>Pasos de hoy</span><input id="steps-input" type="number" min="0" max="100000" step="100" value="${day.steps}"></label>
      <label class="field"><span>Meta diaria de pasos</span><input id="steps-goal-input" type="number" min="2000" max="30000" step="500" value="${goal}"></label>
      <button class="btn" type="button" data-action="save-steps">Guardar pasos</button>`);
  }

  function cardioModal() {
    const opts = CARDIO_ACTIVITIES.map((a) => `<option value="${a.id}">${a.emoji} ${esc(a.name)} (~${a.met} MET)</option>`).join('');
    return shell('Registrar cardio o actividad', 'Calculamos las calorías estimadas según tu peso real y la intensidad.', `
      <label class="field"><span>Actividad</span><select id="cardio-act">${opts}</select></label>
      <label class="field"><span>Duración (minutos)</span><input id="cardio-min" type="number" min="5" max="300" value="30"></label>
      <label class="field"><span>Nota o nombre personalizado (opcional)</span><input id="cardio-note" type="text" placeholder="Ej. Caminata por el parque" maxlength="40"></label>
      <button class="btn" type="button" data-action="save-cardio">Guardar sesión</button>`);
  }

  function exercisePickerModal() {
    const rows = EXERCISES.map((ex) => `
      <button class="food-row" type="button" data-action="pick-exercise" data-id="${esc(ex.id)}">
        <span class="food-emoji" aria-hidden="true">🏋️</span>
        <span class="food-info"><strong>${esc(ex.name)}</strong><small>${esc(ex.muscle)} · ${esc(ex.equipment)}</small></span>
      </button>`).join('');
    return shell('Agregar ejercicio', 'Elige del catálogo local o busca más ejercicios online en wger.', `
      <div class="row" style="gap:8px;margin-bottom:12px">
        <input class="search-input" style="margin-bottom:0;flex:1" id="ex-search" type="search" placeholder="Buscar ejercicio o músculo…" aria-label="Buscar ejercicio">
        <button class="btn btn-sm" type="button" data-action="search-wger">🌐 wger</button>
      </div>
      <div id="wger-results"></div>
      <div class="food-list" id="ex-list">${rows}</div>`);
  }

  function newRoutineModal() {
    const checks = EXERCISES.map((ex) => `
      <label class="routine-pick-row">
        <input type="checkbox" value="${esc(ex.id)}" class="rt-ex-check">
        <span class="grow"><strong>${esc(ex.name)}</strong> <small class="muted">(${esc(ex.muscle)})</small></span>
      </label>`).join('');
    return shell('Crear rutina personalizada', 'Selecciona los ejercicios que quieres incluir en tu plantilla.', `
      <label class="field"><span>Nombre de la rutina</span><input id="rt-name" type="text" placeholder="Ej. Full Body Express" maxlength="40"></label>
      <div class="food-list" style="max-height:38dvh">${checks}</div>
      <button class="btn" style="margin-top:14px" type="button" data-action="save-routine">Guardar rutina</button>`);
  }

  function workoutDetailModal(workoutId) {
    const w = (Store.state.workouts || []).find((x) => x.id === workoutId);
    if (!w) return shell('Entreno', 'No encontrado', '');
    const exs = (w.exercises || []).map((ex) => `
      <div class="card" style="padding:14px">
        <strong>${esc(ex.name)}</strong>
        <div class="small muted" style="margin-top:6px">${ex.sets.map((s, i) => `S${i + 1}: ${s.weight}kg × ${s.reps}`).join(' · ')}</div>
      </div>`).join('');
    return shell(w.name, `${w.date} · ${w.durationMin} min · ${fmt(w.kcal)} kcal${w.volumeKg ? ` · ${fmt(w.volumeKg)} kg volumen` : ''}`, `
      <div class="stack" style="gap:8px">${exs || '<p class="small muted">Sesión cardiovascular registrada.</p>'}</div>`);
  }

  function weight() {
    const proj = Store.projection();
    return shell('Actualizar progreso', 'Registra tu peso de hoy para recalcular tu tendencia real y la fecha estimada.', `
      <label class="field"><span>Peso actual (kg)</span><input id="weight-input" type="number" min="20" max="400" step="0.1" value="${proj.current}"></label>
      <label class="field"><span>Peso objetivo (kg)</span><input id="target-input" type="number" min="20" max="400" step="0.1" value="${Store.state.profile.targetWeight}"></label>
      <button class="btn" type="button" data-action="save-weight">Guardar progreso</button>`);
  }

  function targets() {
    const t = Store.state.profile.targets;
    return shell('Objetivos diarios', 'Ajusta tus metas de calorías, macros y fibra.', `
      <label class="field"><span>Calorías (kcal)</span><input id="target-kcal" type="number" min="1000" max="8000" value="${t.kcal}"></label>
      <div class="row">
        <label class="field grow"><span>Proteínas (g)</span><input id="target-p" type="number" min="0" value="${t.p}"></label>
        <label class="field grow"><span>Carbs (g)</span><input id="target-c" type="number" min="0" value="${t.c}"></label>
        <label class="field grow"><span>Grasas (g)</span><input id="target-g" type="number" min="0" value="${t.g}"></label>
      </div>
      <label class="field"><span>Fibra diaria (g)</span><input id="target-fiber" type="number" min="10" max="80" value="${t.fiber || 25}"></label>
      <button class="btn" type="button" data-action="save-targets">Guardar objetivos</button>`);
  }

  function photo() {
    const photos = Store.state.photos
      .map((p) => ({ ...p, url: Store.resolveMedia(p.src) }))
      .filter((p) => p.url)
      .map((p) => `<div style="position:relative"><img src="${esc(p.url)}" alt="Foto de progreso" style="width:100%;aspect-ratio:1;object-fit:cover;border-radius:14px">
      <button class="btn-icon btn-close" type="button" data-action="remove-photo" data-id="${p.id}" aria-label="Eliminar foto">×</button></div>`).join('');
    return shell('Fotos de progreso', 'Guarda una foto cada 2 semanas para ver cambios reales más allá de la báscula.', `
      <label class="btn btn-ghost" style="margin-bottom:16px">📷 Tomar o elegir foto<input id="photo-input" type="file" accept="image/*" hidden></label>
      <div class="photo-grid">${photos}</div>`);
  }

  function metric() {
    return shell('Agregar métrica corporal', 'Por ejemplo: cintura, cadera, brazo o porcentaje de grasa.', `
      <label class="field"><span>Nombre</span><input id="metric-name" type="text" placeholder="Cintura" maxlength="30"></label>
      <div class="row">
        <label class="field grow"><span>Valor</span><input id="metric-value" type="text" placeholder="82" maxlength="12"></label>
        <label class="field grow"><span>Unidad</span><input id="metric-unit" type="text" placeholder="cm" maxlength="8"></label>
      </div>
      <button class="btn" type="button" data-action="save-metric">Guardar métrica</button>`);
  }

  function comment(postId) {
    return shell('Comentarios', 'Comparte tu experiencia con la comunidad.', `
      <label class="field"><span>Tu comentario</span><input id="comment-input" type="text" placeholder="Escribe algo…" maxlength="240"></label>
      <button class="btn" type="button" data-action="save-comment" data-post="${postId}">Publicar comentario</button>`);
  }

  function newPost() {
    return shell('Nueva publicación', 'Comparte un avance saludable con la comunidad.', `
      <label class="field"><span>¿Qué quieres compartir?</span><textarea id="post-text" rows="4" placeholder="Hoy completé mis macros y 8.000 pasos…" style="width:100%;padding:12px;border-radius:14px;border:1px solid var(--border);background:var(--surface);color:var(--text);outline:none" maxlength="500"></textarea></label>
      <label class="btn btn-ghost" style="margin-bottom:14px">📷 Adjuntar foto<input id="post-photo-input" type="file" accept="image/*" hidden></label>
      <div id="post-photo-preview"></div>
      <button class="btn" type="button" data-action="save-post">Publicar</button>`);
  }

  function scoreDetail() {
    const todayB = Store.scoreBreakdown(keyOf(new Date()));
    const rows = Store.weekDays().map((d) => {
      const score = Store.scoreFor(d.key);
      const kcal = Store.totalsFor(d.key).kcal;
      return `<div class="mini-row" style="font-size:13px;padding:8px 0;border-bottom:1px solid var(--border)"><span>${d.label} · ${d.num}</span><strong>${kcal ? `${fmt(kcal)} kcal · ${score}/100` : 'Sin registrar'}</strong></div>`;
    }).join('');
    const breakdown = todayB ? `<div class="card" style="margin-bottom:14px">
      <div class="tiny accent bold">DESGLOSE DE HOY (${todayB.score}/100)</div>
      <div class="mini-list" style="margin-top:8px">
        <div class="mini-row"><span>Alineación calórica</span><strong>${todayB.kcalPts}/35</strong></div>
        <div class="mini-row"><span>Proteínas</span><strong>${todayB.proteinPts}/30</strong></div>
        <div class="mini-row"><span>Fibra y frutas/verduras</span><strong>${todayB.qualityPts}/20</strong></div>
        <div class="mini-row"><span>Agua y movimiento</span><strong>${todayB.habitPts}/15</strong></div>
        ${todayB.ultraPenalty ? `<div class="mini-row"><span>Ultraprocesados (${todayB.ultraPct}%)</span><strong>-${todayB.ultraPenalty}</strong></div>` : ''}
      </div>
    </div>` : '';
    return shell('Score Nutricional Saludable', 'Mide equilibrio energético, proteínas, fibra, alimentos naturales y hábitos.', breakdown + rows);
  }

  /* ---------------- Wizard de personalización (preguntas por pasos) ---------------- */
  function optGroup(key, options, current, multi, opts) {
    const o = opts || {};
    const sel = Array.isArray(current) ? current.map(String) : (current !== undefined && current !== null && current !== '' ? [String(current)] : []);
    return `<div class="opt-group ${o.column ? 'opt-col' : ''}" data-group="${esc(key)}" ${multi ? 'data-multi="1"' : ''} ${o.exclusive ? `data-exclusive="${esc(o.exclusive)}"` : ''}>
      ${options.map((op) => `<button type="button" class="opt ${o.column ? 'opt-card' : ''} ${sel.includes(String(op.value)) ? 'selected' : ''}" data-action="wiz-opt" data-value="${esc(String(op.value))}">
        ${op.emoji ? `<span class="opt-emoji" aria-hidden="true">${op.emoji}</span>` : ''}
        <span class="opt-text"><span class="opt-label">${esc(op.label)}</span>${op.desc ? `<small>${esc(op.desc)}</small>` : ''}</span>
        ${multi ? '<span class="opt-check" aria-hidden="true"></span>' : ''}
      </button>`).join('')}
    </div>`;
  }

  /* ---- Ruedas tipo carrete: edad, altura (cm/ft) y peso (kg/lbs) ---- */
  const WHEEL_UNITS = { age: [''], height: ['cm', 'ft'], weight: ['kg', 'lbs'] };

  function wheelItems(kind, unit, current) {
    const items = [];
    if (kind === 'age') {
      for (let v = 14; v <= 90; v++) items.push({ v, label: String(v) });
      return items;
    }
    if (kind === 'height') {
      if (unit === 'ft') {
        for (let inches = 51; inches <= 86; inches++) {
          items.push({ v: Math.round(inches * 2.54), label: `${Math.floor(inches / 12)}′${inches % 12}″` });
        }
      } else {
        for (let cm = 130; cm <= 220; cm++) items.push({ v: cm, label: `${cm} cm` });
      }
      return items;
    }
    if (unit === 'lbs') {
      for (let lb = 77; lb <= 550; lb++) items.push({ v: Math.round((lb / 2.20462) * 10) / 10, label: `${lb} lb` });
    } else {
      for (let kg = 35; kg <= 250; kg += 0.5) items.push({ v: kg, label: `${kg % 1 === 0 ? kg : kg.toFixed(1)} kg` });
    }
    return items;
  }

  function wheelBlock(hiddenId, kind, value, unit) {
    const u = unit || (WHEEL_UNITS[kind] || [''])[0] || '';
    const cur = Number(value) || (kind === 'age' ? 30 : kind === 'height' ? 170 : 70);
    const items = wheelItems(kind, kind === 'age' ? undefined : u, cur);
    let best = 0;
    let bestDiff = Infinity;
    items.forEach((it, i) => { const dd = Math.abs(it.v - cur); if (dd < bestDiff) { bestDiff = dd; best = i; } });
    const html = items.map((it, i) => `<div class="wheel-item ${i === best ? 'selected' : ''}" data-v="${it.v}" role="option" aria-selected="${i === best}">${esc(it.label)}</div>`).join('');
    const units = WHEEL_UNITS[kind] || [''];
    const toggle = units.length > 1
      ? `<div class="unit-toggle" role="group">${units.map((x) => `<button type="button" class="unit-opt ${x === u ? 'on' : ''}" data-action="wheel-unit" data-target="${hiddenId}" data-unit="${x}">${x}</button>`).join('')}</div>`
      : '';
    const label = kind === 'age' ? 'Edad' : kind === 'height' ? 'Altura' : 'Peso';
    return `<div class="wheel-wrap">
      <input type="hidden" id="${hiddenId}" value="${items[best].v}">
      <div class="wheel" data-kind="${kind}" data-target="${hiddenId}" data-unit="${u}" role="listbox" aria-label="${label}">${html}</div>
      ${toggle}
    </div>`;
  }

  function initWheels() {
    document.querySelectorAll('.wheel').forEach((wheel) => {
      if (wheel.dataset.wheelBound) return;
      wheel.dataset.wheelBound = '1';
      const getItems = () => Array.from(wheel.querySelectorAll('.wheel-item'));
      const selectIndex = (idx, opts) => {
        const items = getItems();
        const clamped = Math.max(0, Math.min(items.length - 1, idx));
        items.forEach((it, i) => { it.classList.toggle('selected', i === clamped); it.setAttribute('aria-selected', i === clamped ? 'true' : 'false'); });
        const hidden = document.getElementById(wheel.dataset.target);
        if (hidden && items[clamped]) hidden.value = items[clamped].dataset.v;
        if (opts && opts.scroll) {
          const it = items[clamped];
          wheel.scrollTo({ top: Math.max(0, it.offsetTop - wheel.clientHeight / 2 + it.offsetHeight / 2), behavior: opts.smooth ? 'smooth' : 'auto' });
        }
      };
      const centerIndex = () => {
        const items = getItems();
        if (!items.length) return 0;
        const center = wheel.scrollTop + wheel.clientHeight / 2;
        let best = 0;
        let bestDiff = Infinity;
        items.forEach((it, i) => {
          const ic = it.offsetTop + it.offsetHeight / 2;
          const dd = Math.abs(ic - center);
          if (dd < bestDiff) { bestDiff = dd; best = i; }
        });
        return best;
      };
      let wheelReady = false;
      let scrollTimer;
      wheel.addEventListener('scroll', () => {
        if (!wheelReady) return;
        clearTimeout(scrollTimer);
        scrollTimer = setTimeout(() => { selectIndex(centerIndex(), null); }, 90);
      }, { passive: true });
      wheel.addEventListener('click', (ev) => {
        const it = ev.target.closest('.wheel-item');
        if (!it) return;
        selectIndex(getItems().indexOf(it), { scroll: true, smooth: true });
      });
      const sel = getItems().findIndex((it) => it.classList.contains('selected'));
      requestAnimationFrame(() => selectIndex(sel < 0 ? 0 : sel, { scroll: true }));
      setTimeout(() => selectIndex(sel < 0 ? 0 : sel, { scroll: true }), 150);
      setTimeout(() => { wheelReady = true; }, 500);
    });
  }

  function toggleWheelUnit(btn) {
    const target = btn.dataset.target;
    const unit = btn.dataset.unit;
    const wheel = document.querySelector(`.wheel[data-target="${target}"]`);
    if (!wheel) return;
    const hidden = document.getElementById(target);
    const kind = wheel.dataset.kind;
    const current = hidden ? hidden.value : '';
    const tmp = document.createElement('div');
    tmp.innerHTML = wheelBlock(target, kind, current, unit);
    const wrap = wheel.closest('.wheel-wrap');
    const newWrap = tmp.querySelector('.wheel-wrap');
    if (wrap && newWrap) wrap.innerHTML = newWrap.innerHTML;
    initWheels();
  }

  function onboardingStep(data, step, isReconfig) {
    const d = data || {};
    const total = 8;
    const titles = [
      ['Elige tu género', 'Para calcular tu metabolismo basal con precisión.'],
      ['Elige tu objetivo', '¿A dónde quieres llegar? Podrás cambiarlo cuando quieras.'],
      ['¿Qué te motiva a entrenar?', 'Tu motivación guía los consejos y retos que te damos.'],
      ['Elige tus áreas de enfoque', 'Tu rutina dará prioridad a lo que quieras trabajar.'],
      ['Datos de tu cuerpo', 'Desliza las ruedas para ajustar tu edad, altura y peso.'],
      ['Tu actividad y entrenamiento', 'Nivel de actividad, días, equipo y salud articular.'],
      ['¿Cómo vives y comes?', 'Sueño, estrés, comidas, dieta y alimentos favoritos.'],
      ['Salud y seguridad', 'Lo último: personalizamos con precaución.']
    ];
    const title = isReconfig && step === 0 ? 'Rehacer mi cuestionario' : titles[step][0];
    const subtitle = titles[step][1];

    let body = '';
    if (step === 0) {
      body = `
        ${optGroup('sex', [
          { value: 'masculino', label: 'Hombre', emoji: '♂️' },
          { value: 'femenino', label: 'Mujer', emoji: '♀️' },
          { value: 'otro', label: 'Otro', emoji: '🧑' }
        ], d.sex || 'masculino', false, { column: true })}
        <label class="field" style="margin-top:8px"><span>Nombre o apodo (opcional)</span><input id="on-name" type="text" placeholder="Tu nombre" value="${esc(d.name || '')}" maxlength="20"></label>`;
    } else if (step === 1) {
      body = `
        ${optGroup('goal', [
          { value: 'ganancia', label: 'Ganar Músculo', emoji: '💪' },
          { value: 'perdida', label: 'Perder Peso', emoji: '🔥' },
          { value: 'recomposicion', label: 'Verse Mejor', emoji: '✨' },
          { value: 'mantenimiento', label: 'Mantenerse en Forma', emoji: '⚖️' }
        ], d.goal || 'perdida', false, { column: true })}
        <div class="wiz-q">¿Cuál es tu peso objetivo?</div>
        ${wheelBlock('on-target-weight', 'weight', d.targetWeight || '')}
        <label class="field"><span>Ritmo semanal</span>
          <select id="on-rate">
            <option value="0.25" ${d.rate === '0.25' ? 'selected' : ''}>Suave · 0,25 kg/sem</option>
            <option value="0.5" ${(!d.rate || d.rate === '0.5') ? 'selected' : ''}>Saludable · 0,5 kg/sem</option>
            <option value="0.75" ${d.rate === '0.75' ? 'selected' : ''}>Intenso · 0,75 kg/sem</option>
          </select>
        </label>
        <p class="tiny muted">Ritmo saludable: 0,25–0,75 kg por semana. La app aplica límites de seguridad.</p>`;
    } else if (step === 2) {
      body = `
        ${optGroup('motivations', [
          { value: 'salud', label: 'Salud', emoji: '🫀' },
          { value: 'perdida', label: 'Pérdida de peso', emoji: '⚖️' },
          { value: 'apariencia', label: 'Apariencia', emoji: '✨' },
          { value: 'estres', label: 'Alivio del estrés', emoji: '🧘' },
          { value: 'social', label: 'Apoyo social', emoji: '👥' },
          { value: 'disfrute', label: 'Disfrute', emoji: '🎉' }
        ], d.motivations || [], true, { column: true })}
        <div class="wiz-subhead">Elige tu nivel de fitness</div>
        ${optGroup('experience', [
          { value: 'principiante', label: 'Principiante', desc: 'Soy nuevo o solo lo he intentado un poco', emoji: '🌱' },
          { value: 'intermedio', label: 'Intermedio', desc: 'Ya he levantado pesas antes', emoji: '🔁' },
          { value: 'avanzado', label: 'Avanzado', desc: 'Llevo un tiempo levantando pesas', emoji: '🏋️' }
        ], d.experience || 'principiante', false, { column: true })}`;
    } else if (step === 3) {
      body = `
        ${optGroup('focusAreas', [
          { value: 'completo', label: 'Cuerpo Completo', emoji: '🧍' },
          { value: 'pecho', label: 'Pecho', emoji: '🏋️' },
          { value: 'espalda', label: 'Espalda', emoji: '🔙' },
          { value: 'brazos', label: 'Brazos', emoji: '💪' },
          { value: 'hombros', label: 'Hombros', emoji: '🤷' },
          { value: 'abdominales', label: 'Abdominales', emoji: '🧱' },
          { value: 'piernas', label: 'Piernas', emoji: '🦵' },
          { value: 'gluteos', label: 'Glúteos', emoji: '🍑' }
        ], d.focusAreas || ['completo'], true, { column: true, exclusive: 'completo' })}
        <p class="tiny muted">Puedes elegir varias. «Cuerpo Completo» entrena todo por igual.</p>`;
    } else if (step === 4) {
      body = `
        <div class="wiz-q">¿Cuántos años tienes?</div>
        ${wheelBlock('on-age', 'age', d.age || '')}
        <div class="wiz-q">¿Cuánto mides?</div>
        ${wheelBlock('on-height', 'height', d.height || '')}
        <div class="wiz-q">¿Cuánto pesas?</div>
        ${wheelBlock('on-weight', 'weight', d.weight || '')}
        <div class="row" style="margin-top:6px">
          <label class="field grow"><span>Cintura (cm, opcional)</span><input id="on-waist" type="number" min="30" max="250" value="${esc(d.waist || '')}" placeholder="A la altura del ombligo"></label>
          <label class="field grow"><span>Cadera (cm, opcional)</span><input id="on-hip" type="number" min="30" max="250" value="${esc(d.hip || '')}" placeholder="Zona más ancha"></label>
        </div>`;
    } else if (step === 5) {
      body = `
        <div class="wiz-q">Elige tu nivel de actividad</div>
        ${optGroup('activityLevel', [
          { value: 'sedentario', label: 'Sedentario', desc: 'Poco o nada de ejercicio', emoji: '🪑' },
          { value: 'ligero', label: 'Ligeramente activo', desc: 'Ejercicio ligero 1–3 días a la semana', emoji: '🚶' },
          { value: 'moderado', label: 'Moderadamente activo', desc: 'Ejercicio moderado 4–6 días a la semana', emoji: '🏃' },
          { value: 'muyactivo', label: 'Muy activo', desc: 'Ejercicio intenso todos los días', emoji: '⚡' }
        ], d.activityLevel || 'ligero', false, { column: true })}
        <div class="row">
          <label class="field grow"><span>Días de fuerza por semana</span>
            <select id="on-train-days">${[2, 3, 4, 5, 6].map((n) => `<option value="${n}" ${Number(d.trainDays || 3) === n ? 'selected' : ''}>${n} días/sem</option>`).join('')}</select>
          </label>
          <label class="field grow"><span>Minutos por sesión</span>
            <select id="on-session-min">
              <option value="30" ${Number(d.sessionMin || 30) === 30 ? 'selected' : ''}>30 min</option>
              <option value="45" ${Number(d.sessionMin || 30) === 45 ? 'selected' : ''}>45 min</option>
              <option value="60" ${Number(d.sessionMin || 30) === 60 ? 'selected' : ''}>60 min</option>
            </select>
          </label>
        </div>
        <div class="wiz-q">¿Dónde entrenas?</div>
        ${optGroup('place', [
          { value: 'casa', label: 'En casa', emoji: '🏠' },
          { value: 'gym', label: 'Gimnasio', emoji: '🏋️' },
          { value: 'ambos', label: 'Casa + gimnasio', emoji: '🔀' }
        ], d.place || 'casa')}
        <div class="wiz-q">¿Qué equipo tienes?</div>
        ${optGroup('equipment', [
          { value: 'ninguno', label: 'Sin equipo', emoji: '🙌' },
          { value: 'mancuernas', label: 'Mancuernas / bandas', emoji: '🏋️' },
          { value: 'gym', label: 'Gimnasio completo', emoji: '🏟️' }
        ], d.equipment || 'ninguno')}
        <div class="wiz-q">¿Algún problema de salud? (adaptamos tu rutina)</div>
        ${optGroup('injuries', [
          { value: 'ninguna', label: 'Ninguno', emoji: '✅' },
          { value: 'rodilla', label: 'Rodilla', emoji: '🦵' },
          { value: 'caderas', label: 'Caderas', emoji: '🦴' },
          { value: 'espalda', label: 'Espalda o hernia', emoji: '🔙' },
          { value: 'brazos', label: 'Brazos y hombros', emoji: '💪' },
          { value: 'saltar', label: 'No puedo saltar', emoji: '🚫' }
        ], d.injuries || ['ninguna'], true, { column: true })}`;
    } else if (step === 6) {
      body = `
        <div class="wiz-q">¿Cuánto duermes por noche?</div>
        ${optGroup('sleepHours', [
          { value: 'menos6', label: 'Menos de 6 h', emoji: '😴' },
          { value: '6a7', label: '6–7 h', emoji: '🥱' },
          { value: '7a9', label: '7–9 h', emoji: '😴' },
          { value: 'mas9', label: 'Más de 9 h', emoji: '🛌' }
        ], d.sleepHours || '7a9')}
        <div class="wiz-q">¿Cómo es tu nivel de estrés?</div>
        ${optGroup('stress', [
          { value: 'bajo', label: 'Bajo', emoji: '😌' },
          { value: 'medio', label: 'Medio', emoji: '🙂' },
          { value: 'alto', label: 'Alto', emoji: '😖' }
        ], d.stress || 'medio')}
        <div class="wiz-q">¿Pasas el día sentado/a?</div>
        ${optGroup('sedentary', [
          { value: 'no', label: 'Me muevo bastante', emoji: '🚶' },
          { value: 'si', label: 'Trabajo sentado/a', emoji: '💻' }
        ], d.sedentary || 'no')}
        <div class="wiz-q">¿Cuántos pasos das al día aproximadamente?</div>
        ${optGroup('stepsLevel', [
          { value: 'menos5', label: 'Menos de 5.000', emoji: '🐢' },
          { value: '5a8', label: '5.000–8.000', emoji: '🚶' },
          { value: '8a11', label: '8.000–11.000', emoji: '🚶‍♂️' },
          { value: 'mas11', label: 'Más de 11.000', emoji: '🏃' }
        ], d.stepsLevel || '5a8')}
        <div class="wiz-q">¿Cuántas comidas haces al día?</div>
        ${optGroup('mealsPerDay', [
          { value: '3', label: '3 comidas', emoji: '🍽️' },
          { value: '4', label: '4 comidas', emoji: '🍽️' },
          { value: '5', label: '5 (con snacks)', emoji: '🍎' }
        ], String(d.mealsPerDay || '4'))}
        <div class="wiz-q">¿Sigues alguna dieta?</div>
        ${optGroup('diet', [
          { value: 'ninguna', label: 'Como de todo', emoji: '🍽️' },
          { value: 'vegetariano', label: 'Vegetariano/a', emoji: '🥬' },
          { value: 'vegano', label: 'Vegano/a', emoji: '🌱' },
          { value: 'sin gluten', label: 'Sin gluten', emoji: '🌾' },
          { value: 'sin lactosa', label: 'Sin lactosa', emoji: '🥛' }
        ], d.diet || 'ninguna')}
        <label class="field"><span>Alergias o alimentos que NO puedes comer (opcional)</span><input id="on-allergies" type="text" placeholder="Ej. maní, mariscos" value="${esc(d.allergies || '')}" maxlength="80"></label>
        <div class="wiz-q">¿Qué alimentos te gustan? (toca tus favoritos)</div>
        ${optGroup('favoriteFoodIds', [
          { value: 'huevo', label: '🥚 Huevo' }, { value: 'pollo', label: '🍗 Pollo' }, { value: 'avena', label: '🥣 Avena' },
          { value: 'yogur', label: '🥛 Yogur' }, { value: 'platano', label: '🍌 Plátano' }, { value: 'palta', label: '🥑 Palta' },
          { value: 'arroz-integral', label: '🍚 Arroz int.' }, { value: 'brocoli', label: '🥦 Brócoli' }, { value: 'atun', label: '🐟 Atún' },
          { value: 'lentejas', label: '🫘 Lentejas' }, { value: 'garbanzos', label: '🫘 Garbanzos' }, { value: 'pan-integral', label: '🍞 Pan int.' },
          { value: 'almendras', label: '🌰 Almendras' }, { value: 'pasta-integral', label: '🍝 Pasta int.' }, { value: 'manzana', label: '🍎 Manzana' },
          { value: 'tofu', label: '🧈 Tofu' }, { value: 'salmon', label: '🍣 Salmón' }, { value: 'quinoa', label: '🌾 Quinoa' }
        ], d.favoriteFoodIds || [], true)}`;
    } else {
      body = `
        <div class="wiz-q">¿Tienes alguna condición de salud? (toca las que apliquen)</div>
        ${optGroup('conditions', [
          { value: 'ninguna', label: 'Ninguna', emoji: '✅' },
          { value: 'diabetes', label: 'Diabetes', emoji: '🩸' },
          { value: 'hipertension', label: 'Hipertensión', emoji: '🩺' },
          { value: 'tiroides', label: 'Tiroides', emoji: '🦋' },
          { value: 'embarazo', label: 'Embarazo / lactancia', emoji: '🤰' },
          { value: 'tca', label: 'Historial de TCA', emoji: '💭' }
        ], d.conditions || ['ninguna'], true, { column: true, exclusive: 'ninguna' })}
        <div class="wiz-warn">⚠️ Si marcas embarazo, lactancia o un historial de trastorno alimentario, tu plan se ajustará a mantenimiento y te recomendamos validarlo con un profesional de salud. NutriPlan es una herramienta educativa y no sustituye el consejo médico.</div>
        <p class="tiny muted">Todo se guarda solo en tu dispositivo y puedes cambiarlo cuando quieras desde Ajustes.</p>`;
    }

    const dots = Array.from({ length: total }, (_, i) => `<span class="wiz-dot ${i < step ? 'done' : ''} ${i === step ? 'current' : ''}"></span>`).join('');
    const isLast = step === total - 1;
    return `<div class="overlay">
      <div class="sheet wiz-sheet" role="dialog" aria-modal="true" aria-label="Cuestionario de personalización" data-sheet>
        <div class="sheet-grab"></div>
        ${isReconfig ? '<button class="btn-icon btn-close" type="button" data-action="close-modal" aria-label="Cerrar">×</button>' : ''}
        <div class="wiz-dots" aria-label="Paso ${step + 1} de ${total}">${dots}</div>
        <div class="tiny accent bold">PASO ${step + 1} DE ${total}</div>
        <h2>${esc(title)}</h2>
        <p class="subtitle">${esc(subtitle)}</p>
        ${body}
        <div class="wiz-nav">
          ${step > 0 ? '<button class="btn btn-ghost" type="button" data-action="wizard-prev" style="flex:1">← Atrás</button>' : ''}
          ${isLast
            ? '<button class="btn" type="button" data-action="wizard-finish" style="flex:1">✅ Calcular mi plan personalizado</button>'
            : '<button class="btn" type="button" data-action="wizard-next" style="flex:1">Continuar →</button>'}
        </div>
        ${(!isReconfig && step === 0) ? '<button class="btn btn-ghost" type="button" data-action="onboard-demo" style="margin-top:10px">Explorar con datos de ejemplo</button>' : ''}
      </div>
    </div>`;
  }

  /* ---------------- Check-in rápido: se pregunta CADA VEZ que se abre la app ---------------- */
  function checkinStep(data, step) {
    const d = data || {};
    const total = 4;
    const titles = [
      ['¿Quién eres hoy?', 'Revisa tu género y edad para calcular tu metabolismo.'],
      ['Tu cuerpo hoy', 'Actualiza tu altura, tu peso y tu peso objetivo con las ruedas.'],
      ['¿Qué quieres lograr?', 'Objetivo y motivación: así adaptamos tus metas y consejos.'],
      ['¿Cuánto te mueves?', 'Tu nivel de actividad ajusta tus calorías diarias.']
    ];
    let body = '';
    if (step === 0) {
      body = `
        ${optGroup('sex', [
          { value: 'masculino', label: 'Hombre', emoji: '♂️' },
          { value: 'femenino', label: 'Mujer', emoji: '♀️' },
          { value: 'otro', label: 'Otro', emoji: '🧑' }
        ], d.sex || 'masculino', false, { column: true })}
        <div class="wiz-q">¿Cuántos años tienes?</div>
        ${wheelBlock('on-age', 'age', d.age || '')}`;
    } else if (step === 1) {
      body = `
        <div class="wiz-q">¿Cuánto mides?</div>
        ${wheelBlock('on-height', 'height', d.height || '')}
        <div class="wiz-q">¿Cuánto pesas hoy?</div>
        ${wheelBlock('on-weight', 'weight', d.weight || '')}
        <div class="wiz-q">¿Cuál es tu peso objetivo?</div>
        ${wheelBlock('on-target-weight', 'weight', d.targetWeight || '')}`;
    } else if (step === 2) {
      body = `
        ${optGroup('goal', [
          { value: 'ganancia', label: 'Ganar Músculo', emoji: '💪' },
          { value: 'perdida', label: 'Perder Peso', emoji: '🔥' },
          { value: 'recomposicion', label: 'Verse Mejor', emoji: '✨' },
          { value: 'mantenimiento', label: 'Mantenerse en Forma', emoji: '⚖️' }
        ], d.goal || 'perdida', false, { column: true })}
        <div class="wiz-q">¿Qué te motiva a entrenar?</div>
        ${optGroup('motivations', [
          { value: 'salud', label: 'Salud', emoji: '🫀' },
          { value: 'perdida', label: 'Pérdida de peso', emoji: '⚖️' },
          { value: 'apariencia', label: 'Apariencia', emoji: '✨' },
          { value: 'estres', label: 'Alivio del estrés', emoji: '🧘' },
          { value: 'social', label: 'Apoyo social', emoji: '👥' },
          { value: 'disfrute', label: 'Disfrute', emoji: '🎉' }
        ], d.motivations || [], true, { column: true })}`;
    } else {
      body = `
        ${optGroup('activityLevel', [
          { value: 'sedentario', label: 'Sedentario', desc: 'Poco o nada de ejercicio', emoji: '🪑' },
          { value: 'ligero', label: 'Ligeramente activo', desc: 'Ejercicio ligero 1–3 días a la semana', emoji: '🚶' },
          { value: 'moderado', label: 'Moderadamente activo', desc: 'Ejercicio moderado 4–6 días a la semana', emoji: '🏃' },
          { value: 'muyactivo', label: 'Muy activo', desc: 'Ejercicio intenso todos los días', emoji: '⚡' }
        ], d.activityLevel || 'ligero', false, { column: true })}
        <p class="tiny muted">Con esto recalculamos tus calorías, macros y pasos. El resto de tu perfil (dieta, lesiones, comidas, etc.) se conserva.</p>`;
    }
    const dots = Array.from({ length: total }, (_, i) => `<span class="wiz-dot ${i < step ? 'done' : ''} ${i === step ? 'current' : ''}"></span>`).join('');
    const isLast = step === total - 1;
    return `<div class="overlay">
      <div class="sheet wiz-sheet checkin-sheet" role="dialog" aria-modal="true" aria-label="Check-in rápido de personalización" data-sheet>
        <div class="sheet-grab"></div>
        <button class="btn-icon btn-close" type="button" data-action="close-checkin" aria-label="Ahora no">×</button>
        <div class="wiz-dots" aria-label="Paso ${step + 1} de ${total}">${dots}</div>
        <div class="tiny accent bold">CHECK-IN RÁPIDO · PASO ${step + 1} DE ${total}</div>
        <h2>${esc(titles[step][0])}</h2>
        <p class="subtitle">${esc(titles[step][1])}</p>
        ${body}
        <div class="wiz-nav">
          ${step > 0 ? '<button class="btn btn-ghost" type="button" data-action="checkin-prev" style="flex:1">← Atrás</button>' : ''}
          ${isLast
            ? '<button class="btn" type="button" data-action="checkin-finish" style="flex:1">✅ Guardar y continuar</button>'
            : '<button class="btn" type="button" data-action="checkin-next" style="flex:1">Continuar →</button>'}
        </div>
        <button class="btn" type="button" data-action="close-checkin" style="margin-top:8px;background:none;color:var(--muted);font-weight:500">Ahora no · usar mis datos guardados</button>
      </div>
    </div>`;
  }

  /* ---------------- Juego: nivel, XP, misiones y logros ---------------- */
  function gameStrip(g) {
    if (!g) return '';
    const streakN = Store.streak();
    return `<button class="game-strip" type="button" data-action="open-game" aria-label="Ver mi nivel, misiones y logros">
      <span class="lvl-badge">LV ${g.level}</span>
      <span class="game-strip-mid grow">
        <span class="game-strip-top"><strong>${esc(g.title)}</strong><span class="tiny muted">${g.stage.emoji} ${esc(g.stage.name)}</span></span>
        <span class="game-xpbar"><i style="width:${g.pct}%"></i></span>
      </span>
      <span class="game-strip-right">
        <span class="game-streak">🔥 ${streakN}</span>
        <span class="tiny muted">${g.todayXp} XP hoy</span>
      </span>
    </button>`;
  }

  function levelUpBanner(lu) {
    const conf = Array.from({ length: 10 }, (_, i) => `<i style="--i:${i}" aria-hidden="true"></i>`).join('');
    return `<div class="levelup-banner">
      <span class="confetti" aria-hidden="true">${conf}</span>
      <div class="grow">
        <div class="tiny accent bold">¡SUBISTE DE NIVEL! 🎉</div>
        <strong style="font-size:16px">Nivel ${lu.level} · ${esc(lu.title)}</strong>
        <div class="tiny muted">Sigue así: tus hábitos te están haciendo más fuerte.</div>
      </div>
      <button class="btn btn-sm" type="button" data-action="dismiss-levelup">¡Genial!</button>
    </div>`;
  }

  function playerCard(g) {
    if (!g) return '';
    const questsDone = g.quests.filter((q) => q.done).length;
    return `<section class="card player-card">
      <div class="player-top">
        <div class="player-lvl">${g.level}</div>
        <div class="grow">
          <div class="tiny accent bold">NIVEL ${g.level} · ${g.stage.emoji} ${esc(g.stage.name.toUpperCase())}</div>
          <h3 style="margin-top:2px">${esc(g.title)}</h3>
          <div class="tiny muted">${fmt(g.xp)} XP · faltan ${fmt(g.toNext)} para el nivel ${g.level + 1}</div>
        </div>
      </div>
      <div class="bar accent-bar" style="margin-top:12px"><i style="width:${g.pct}%"></i></div>
      <div class="player-stats">
        <span>⚡ ${g.todayXp}/${g.dayCap} XP hoy</span>
        <span>🎯 ${questsDone}/${g.quests.length} misiones</span>
        <span>🏅 ${g.badgeCount}/${g.totalBadges} logros</span>
      </div>
      <button class="btn btn-ghost btn-sm" type="button" data-action="open-game" style="margin-top:12px;width:100%">Ver misiones y logros</button>
    </section>`;
  }

  function gameModal(g) {
    if (!g) return shell('Tu progreso de juego', 'Sin datos', '');
    const questsDone = g.quests.filter((q) => q.done).length;
    const quests = g.quests.map((q) => `<div class="quest-row ${q.done ? 'done' : ''}">
        <span class="quest-ico" aria-hidden="true">${q.icon}</span>
        <div class="grow">
          <div class="row-between"><strong class="small">${esc(q.label)}</strong><span class="tiny accent">+${q.xp} XP</span></div>
          <div class="bar ${q.done ? 'green-bar' : ''}" style="margin-top:6px"><i style="width:${Math.round(Math.min(1, q.ratio || 0) * 100)}%"></i></div>
        </div>
        <span class="quest-check" aria-hidden="true">${q.done ? '✓' : ''}</span>
      </div>`).join('');
    const badges = g.badges.map((b) => `<div class="badge-tile ${b.unlocked ? 'on' : ''}">
        <span class="badge-ico" aria-hidden="true">${b.icon}</span>
        <strong>${esc(b.title)}</strong>
        <small>${esc(b.desc)}</small>
        <em>${b.unlocked ? '✓ conseguido' : 'bloqueado'}</em>
      </div>`).join('');
    const G = global.APP_GAME || { TITLES: [] };
    const titles = (G.TITLES || []).map((t, i) => {
      const lvl = i + 1;
      const on = g.level >= lvl;
      return `<div class="title-row ${on ? 'on' : ''} ${g.level === lvl ? 'current' : ''}"><span>Nv ${lvl}</span><strong>${esc(t)}</strong>${g.level === lvl ? '<em>tú</em>' : (on ? '<em>✓</em>' : '')}</div>`;
    }).join('');
    return shell('Tu progreso de juego', `Nivel ${g.level} · ${g.title} · ${fmt(g.xp)} XP`, `
      <div class="card" style="margin-bottom:6px">
        <div class="player-top">
          <div class="player-lvl">${g.level}</div>
          <div class="grow">
            <div class="tiny accent bold">${g.stage.emoji} ${esc(g.stage.name.toUpperCase())} · FALTAN ${fmt(g.toNext)} XP</div>
            <h3 style="margin-top:2px">${esc(g.title)}</h3>
          </div>
        </div>
        <div class="bar accent-bar" style="margin-top:10px"><i style="width:${g.pct}%"></i></div>
      </div>
      <div class="section-head"><h2>🎯 Misiones de hoy</h2><span class="tiny muted">${questsDone}/${g.quests.length} hechas</span></div>
      <div class="card stack" style="gap:12px">${quests}</div>
      <div class="section-head"><h2>🏅 Logros</h2><span class="tiny muted">${g.badgeCount}/${g.totalBadges}</span></div>
      <div class="badge-grid">${badges}</div>
      <div class="section-head"><h2>📜 Títulos</h2></div>
      <div class="card titles-list">${titles}</div>`);
  }

  function sync() {
    const code = Store.state.syncCode;
    return shell('Sincronizar dispositivos', 'Un código privado guarda tu información en la nube para abrirla en otro dispositivo (requiere backend propio).', `
      ${code ? `<div class="card center" style="margin-bottom:16px"><div class="tiny muted">TU CÓDIGO</div><div id="sync-code" style="font-size:28px;font-weight:700;letter-spacing:.12em;color:var(--accent);margin-top:6px">${esc(code)}</div>
        <button class="btn btn-ghost btn-sm" type="button" data-action="copy-code" style="margin-top:10px">Copiar código</button></div>` : '<button class="btn" type="button" data-action="create-code" style="margin-bottom:16px">Crear código de sincronización</button>'}
      <label class="field"><span>Tengo un código</span><input id="sync-code-input" type="text" placeholder="ABC12345" maxlength="32" autocomplete="off"></label>
      <button class="btn btn-ghost" type="button" data-action="join-code">Usar ese código</button>`);
  }

  const STORIES = [
    { avatar: '🧑🏽‍🦱', text: 'Hoy elegí tostada integral con palta y 2 huevos. Riquísimo y me mantuvo lleno toda la mañana.' },
    { avatar: '🧔🏽', text: 'Semana 6 del plan. La tendencia semanal bajó 2,4 kg sin dejar de disfrutar mis comidas.' },
    { avatar: '👩🏻‍🦰', text: 'Mi cena favorita: salmón con ensalada grande. 20 minutos y duermo súper ligero 🐟' },
    { avatar: '👨🏽‍🦱', text: 'Subí de 30 kg a 42 kg en press siguiendo la sobrecarga progresiva en Entreno.' },
    { avatar: '👩🏽‍🦱', text: 'Sumar 8.000 pasos diarios hizo más diferencia que quitarme alimentos 💧' },
    { avatar: '🧑🏼', text: 'Completé mis 28g de fibra y 5 porciones de fruta y verdura hoy.' }
  ];

  function story(index) {
    const item = STORIES[index] || STORIES[0];
    return shell('Historia', 'Lo que la comunidad está compartiendo hoy.', `
      <div class="card" style="text-align:center;padding:32px 20px">
        <div style="font-size:64px">${item.avatar}</div>
        <p style="margin-top:16px;font-size:15px;line-height:1.5">${esc(item.text)}</p>
      </div>`);
  }

  function socialSearch() {
    const rows = SOCIAL_POSTS.map((post, i) => `<button class="food-row post-result" type="button" data-post="${i}" style="margin-bottom:6px">
      <span class="food-emoji" aria-hidden="true">${post.avatar}</span>
      <span class="food-info"><strong>${esc(post.user)}</strong><small>${esc(post.text.slice(0, 90))}…</small></span>
    </button>`).join('');
    return shell('Buscar en Comunidad', 'Encuentra publicaciones por persona o palabra.', `
      <input class="search-input" id="social-search" type="search" placeholder="Buscar publicación…" aria-label="Buscar publicación">
      <div id="post-results">${rows}</div>`);
  }

  function settings(pwaInfo) {
    const s = Store.state;
    const info = pwaInfo || {};
    return shell('Ajustes', 'Tus datos se guardan localmente en este dispositivo y funcionan sin internet.', `
      <div class="card" style="margin-bottom:16px">
        <div class="row-between">
          <div>
            <div class="tiny accent bold">APP EN TU CELULAR</div>
            <strong style="font-size:14px">${info.standalone ? '✅ Instalada como aplicación' : '📲 Disponible para instalar'}</strong>
            <div class="tiny muted">${info.swReady ? '⚡ Offline activo (Service Worker)' : 'Modo estándar'}</div>
          </div>
          <button class="btn btn-sm" type="button" data-action="open-install">${info.standalone ? 'Info' : 'Instalar'}</button>
        </div>
      </div>
      <label class="field"><span>Nombre</span><input id="profile-name" type="text" value="${esc(s.profile.name)}" maxlength="20"></label>
      <label class="field"><span>Objetivo</span><input id="profile-goal" type="text" value="${esc(s.profile.goal)}" maxlength="40"></label>
      <label class="field"><span>Recordatorio diario (hora)</span><input id="reminder-time" type="time" value="${esc(s.profile.reminderTime || '09:00')}"></label>
      <button class="btn btn-ghost" type="button" data-action="toggle-reminder" style="margin-bottom:10px">${s.profile.reminders ? '🔔 Recordatorio activo · toca para desactivar' : '🔕 Activar recordatorio de registro'}</button>
      <button class="btn" type="button" data-action="save-profile">Guardar cambios</button>
      <button class="btn btn-ghost" type="button" data-action="recalc-profile" style="margin-top:10px">🎯 Recalcular calorías y meta desde perfil</button>
      <button class="btn btn-ghost" type="button" data-action="toggle-ask-open" style="margin-top:10px">${s.profile.askOnOpen !== false ? '🔁 Preguntar cada vez que abro la app: SÍ' : '🔁 Preguntar cada vez que abro la app: NO'}</button>
      <button class="btn btn-ghost" type="button" data-action="clear-chat" style="margin-top:10px">Borrar conversación del Coach</button>
      <button class="btn btn-ghost" type="button" data-action="sync" style="margin-top:10px">☁️ Sincronizar dispositivos</button>
      <button class="btn btn-ghost" type="button" data-action="export-data" style="margin-top:10px">⬇️ Exportar mis datos (JSON)</button>
      <button class="btn btn-ghost" type="button" data-action="import-data" style="margin-top:10px">⬆️ Importar datos</button>
      <input id="import-input" type="file" accept="application/json,.json" hidden>
      <button class="btn btn-ghost" type="button" data-action="reset" style="margin-top:10px;color:#ff8a8a">Restablecer todos los datos</button>`);
  }

  function statsDetail() {
    const ema = Store.emaWeights();
    const rows = ema.slice().reverse().map((w) => `<div class="mini-row" style="font-size:13px;padding:8px 0;border-bottom:1px solid var(--border)"><span>${esc(w.date)}</span><strong>${w.kg} kg <small class="muted">(tend. ${w.trend} kg)</small></strong></div>`).join('');
    return shell('Historial de peso', 'Peso diario registrado junto con la tendencia suavizada.', rows || '<p class="muted">Todavía no hay registros.</p>');
  }

  global.UI = {
    render, onboardingStep, checkinStep, initWheels, toggleWheelUnit, gameModal, gameStrip, playerCard, levelUpBanner,
    installGuide, sync, addFood, foodRow, barcodeScanner, photoFood, quantity,
    stepsModal, cardioModal, exercisePickerModal, newRoutineModal, workoutDetailModal,
    weight, targets, photo, metric, comment, newPost, scoreDetail, settings, statsDetail,
    story, socialSearch, macroBar, esc, fmt
  };
})(window);