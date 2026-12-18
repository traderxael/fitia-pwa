/* Arranque, navegación, cámara/código de barras, PWA install y eventos. */
(function () {
  'use strict';

  const { FOODS, keyOf, addDays } = window.APP_DATA;
  const { HEALTHY_MEAL_TEMPLATES, searchOpenFoodFacts, lookupBarcode } = window.APP_FOODS || {};
  const { EXERCISES, searchWger } = window.APP_EXERCISES || { EXERCISES: [] };
  const Store = window.Store;
  const UI = window.UI;

  const view = document.getElementById('view');
  const modalRoot = document.getElementById('modal-root');
  const toastEl = document.getElementById('toast');
  const TABS = ['plan', 'entreno', 'progreso', 'guia', 'coach'];

  let initialHash = location.hash.slice(1);
  let tab = TABS.includes(initialHash) ? initialHash : (initialHash === 'social' ? 'guia' : 'plan');
  let guiaSubtab = initialHash === 'social' ? 'comunidad' : 'ruta';
  let selectedDate = keyOf(new Date());
  let weekAnchor = new Date();
  let toastTimer;
  let pendingFoodPhoto = null;
  let pendingPostPhoto = null;
  let reminderTimer;
  let lastTab = null;
  let aiMode = 'local';
  let deferredPrompt = null;
  let swReady = false;
  let scannerStream = null;
  let scannerTimer = null;
  let restBeeped = false;
  const onlineFoodsMap = {};
  const onlineExercisesMap = {};

  Store.selectedDate = selectedDate;

  function isStandalone() {
    return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  }

  function pwaInfo() {
    return { standalone: isStandalone(), hasPrompt: !!deferredPrompt, swReady };
  }

  function render() {
    const lu = Store.consumeLevelUp();
    if (lu) { levelUpNotice = lu; toast(`🎉 ¡Nivel ${lu.level} — ${lu.title}!`); }
    Store.selectedDate = selectedDate;
    view.innerHTML = UI.render(tab, selectedDate, {
      aiMode,
      guiaSubtab,
      weekAnchor,
      standalone: isStandalone(),
      levelUp: levelUpNotice
    });
    document.querySelectorAll('.tab').forEach((btn) => {
      const active = btn.dataset.tab === tab;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-current', active ? 'page' : 'false');
    });
    if (lastTab !== tab) {
      view.classList.remove('tab-enter');
      void view.offsetWidth;
      view.classList.add('tab-enter');
      lastTab = tab;
    }
    scrollChat();
  }

  function scrollChat() {
    const log = document.getElementById('chat-log');
    if (log) log.scrollTop = log.scrollHeight;
  }

  function toast(message) {
    toastEl.textContent = message;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2800);
  }

  function stopScanner() {
    if (scannerTimer) {
      clearInterval(scannerTimer);
      scannerTimer = null;
    }
    if (scannerStream) {
      scannerStream.getTracks().forEach((t) => t.stop());
      scannerStream = null;
    }
  }

  function openModal(html) {
    stopScanner();
    modalRoot.innerHTML = html;
    if (UI.initWheels) UI.initWheels();
    const focusable = modalRoot.querySelector('input:not([type="hidden"]), textarea, button.btn');
    if (focusable) focusable.focus();
  }

  function closeModal() {
    stopScanner();
    modalRoot.innerHTML = '';
    render();
  }

  function inputValue(id) {
    const el = document.getElementById(id);
    return el ? el.value.trim() : '';
  }

  function playRestBeep() {
    try {
      if (navigator.vibrate) navigator.vibrate([120, 60, 120]);
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.35);
    } catch (e) {}
  }

  setInterval(() => {
    const aw = Store.state.activeWorkout;
    if (!aw || tab !== 'entreno' || modalRoot.innerHTML) return;
    const elapsedEl = document.getElementById('workout-elapsed');
    if (elapsedEl) {
      elapsedEl.textContent = `${Math.max(0, Math.floor((Date.now() - aw.startedAt) / 60000))} min`;
    }
    const cdEl = document.getElementById('rest-countdown');
    const barEl = document.getElementById('rest-timer-bar');
    if (cdEl && aw.restEndsAt) {
      const left = Math.ceil((aw.restEndsAt - Date.now()) / 1000);
      if (left > 0) {
        restBeeped = false;
        const mm = String(Math.floor(left / 60)).padStart(2, '0');
        const ss = String(left % 60).padStart(2, '0');
        cdEl.textContent = `⏱️ ${mm}:${ss}`;
        if (barEl) barEl.classList.add('active');
      } else {
        if (!restBeeped) {
          restBeeped = true;
          playRestBeep();
          toast('¡Descanso terminado! Siguiente serie 💪');
        }
        aw.restEndsAt = 0;
        render();
      }
    }
  }, 1000);

  function coachReply(prompt) {
    const p = prompt.toLowerCase();
    const today = keyOf(new Date());
    const totals = Store.totalsFor(today);
    const t = Store.state.profile.targets;
    const proj = Store.projection();
    const day = Store.getDay(today);
    const remaining = {
      kcal: Math.max(0, t.kcal - totals.kcal),
      p: Math.max(0, t.p - totals.p),
      c: Math.max(0, t.c - totals.c),
      g: Math.max(0, t.g - totals.g)
    };
    const diet = Store.state.profile.diet || 'ninguna';
    const vegano = diet === 'vegano';
    const veg = vegano || diet === 'vegetariano';
    const proteinId = vegano ? 'tofu' : diet === 'vegetariano' ? 'huevo' : 'pollo';
    const proteinLabel = { tofu: 'tofu firme', huevo: 'huevo entero', pollo: 'pollo a la plancha' }[proteinId];

    if (p.includes('entren') || p.includes('rutina') || p.includes('ejercic') || p.includes('músculo') || p.includes('musculo')) {
      const fitness = Store.weeklyFitnessSummary();
      const rtId = Store.state.profile.recommendedRoutineId || (proj.goalType === 'ganancia' ? 'rt-gym-fullbody' : 'rt-casa-fullbody');
      return {
        text: `Esta semana llevas ${fitness.strengthSessions} sesiones de fuerza y ${fitness.activeMinutes}/${fitness.whoGoalMin} min activos. Te sugiero iniciar hoy una rutina Full Body con sobrecarga progresiva y sumar ${Store.state.profile.stepsGoal || 8000} pasos.`,
        suggestion: { label: 'Iniciar rutina recomendada ahora', action: 'workout', routineId: rtId, items: [] }
      };
    }

    if (p.includes('estanc') || p.includes('lograr') || p.includes('pasos') || p.includes('peso') || p.includes('objetivo')) {
      const checkin = Store.adaptiveCheckIn();
      const dir = proj.isLoss ? 'bajar' : proj.isGain ? 'subir' : 'mantener';
      const extra = checkin.ready ? ` ${checkin.detail}` : ' Pésate 3 veces por semana en ayunas para ver la tendencia suavizada, mantén tus pasos diarios y prioriza fuerza + proteína.';
      return {
        text: `Vas en ${proj.current} kg (tendencia ${proj.trend} kg) hacia ${proj.goal} kg. Para ${dir} de forma saludable te quedan ~${proj.weeks} semanas.${extra}`,
        suggestion: { label: 'Abrir Mi Ruta paso a paso', action: 'open-guia', items: [] }
      };
    }

    if (p.includes('hambre') || p.includes('saciedad') || p.includes('fibra') || p.includes('sano') || p.includes('saludable')) {
      return {
        text: `Hoy llevas ${totals.fiber} g de fibra (meta ${t.fiber || 25} g) y ${totals.produceServings} porciones de fruta/verdura. Para más saciedad sin pasarte de calorías: agrega ensalada grande, brócoli o yogur griego con fruta.`,
        suggestion: { label: 'Sumar snack saciante (Yogur + Arándanos)', action: 'add', meal: 'snack1', items: [{ id: 'yogur', grams: 150 }, { id: 'arandanos', grams: 75 }] }
      };
    }

    if (p.includes('desayuno')) {
      const items = day.meals.desayuno;
      const names = items.map((i) => Store.foodById(i.id)?.name).filter(Boolean).join(' y ');
      const bfItems = vegano
        ? [{ id: 'avena', grams: 50 }, { id: 'bebida-almendra', grams: 250 }, { id: 'platano', grams: 120 }, { id: 'chia', grams: 12 }]
        : [{ id: 'avena', grams: 50 }, { id: 'leche-descremada', grams: 200 }, { id: 'huevo', grams: 100 }];
      const bfText = vegano
        ? 'avena (50 g) con bebida de almendra (250 g), plátano (120 g) y chía (12 g)'
        : 'avena (50 g), leche descremada (200 g) y huevo entero (100 g) (~410 kcal y 23 g proteína)';
      return {
        text: names
          ? `Tu desayuno de hoy lleva ${names}. Para variar con buena proteína y fibra: ${bfText}.`
          : `Todavía no registraste desayuno. Prueba ${bfText} para empezar saciado.`,
        suggestion: { label: vegano ? 'Reemplazar mi desayuno (vegano)' : 'Reemplazar mi desayuno', action: 'replace', meal: 'desayuno', items: bfItems }
      };
    }

    if (p.includes('falta') || p.includes('restant') || p.includes('qued')) {
      if (remaining.kcal === 0) return { text: 'Ya cubriste tus calorías de hoy. Si tienes hambre real, elige algo ligero y rico en proteína o fibra (ej. pepino, manzana o yogur natural).' };
      const plateItems = [{ id: proteinId, grams: 150 }, { id: 'arroz-integral', grams: 150 }, { id: 'brocoli', grams: 150 }];
      return {
        text: `Te faltan ${UI.fmt(remaining.kcal)} kcal, ${remaining.p} g de proteína, ${remaining.c} g de carbs y ${remaining.g} g de grasas. Esta combinación (${proteinLabel} + arroz integral + brócoli) equilibra tus macros de forma saludable y respeta tu dieta${veg ? ' ' + diet : ''}.`,
        suggestion: {
          label: `Completar con ${proteinLabel} + arroz + brócoli`, meal: 'snack1',
          items: plateItems
        }
      };
    }

    if (p.includes('cena') || p.includes('cenar')) {
      const dinnerItems = veg
        ? [{ id: 'tofu', grams: 150 }, { id: 'ensalada', grams: 250 }, { id: 'palta', grams: 50 }]
        : [{ id: 'salmon', grams: 150 }, { id: 'ensalada', grams: 250 }, { id: 'palta', grams: 50 }];
      return {
        text: veg
          ? 'Cena ligera y rica en proteína vegetal y fibra: tofu firme salteado (150 g) con ensalada grande (250 g) y palta (50 g). Te ayuda a dormir mejor y cubrir proteínas.'
          : 'Cena ligera y rica en omega-3 y fibra: salmón a la plancha (150 g) con ensalada grande (250 g) y palta (50 g). Te ayuda a dormir mejor y cubrir proteínas.',
        suggestion: { label: veg ? 'Agregar cena vegana sugerida' : 'Agregar cena sugerida', action: 'add', meal: 'cena', items: dinnerItems }
      };
    }

    if (p.includes('hola') || p.includes('buenos')) {
      return { text: '¡Hola! Soy tu coach saludable. Puedo ajustar tus comidas, sugerirte entrenos, ayudarte si te estancaste o armar lo que te falta hoy.' };
    }

    if (totals.kcal === 0) {
      return { text: 'Aún no registraste comidas hoy. Agrega tu primera comida o escanea un código de barras en Plan y vuelve a preguntarme.' };
    }

    return {
      text: `Hoy llevas ${UI.fmt(totals.kcal)}/${UI.fmt(t.kcal)} kcal · ${totals.p}/${t.p} g prot · ${totals.fiber}/${t.fiber || 25} g fibra · ${day.steps} pasos. ${remaining.p > 15 ? 'Prioriza proteína magra en tu próxima comida.' : 'Excelente proteína; cuida hidratación y verduras.'}`
    };
  }

  function coachContext() {
    const today = keyOf(new Date());
    const day = Store.getDay(today);
    const meals = {};
    Object.entries(day.meals).forEach(([meal, items]) => {
      meals[meal] = items.map((item) => ({ name: Store.foodById(item.id)?.name || item.id, grams: item.grams }));
    });
    return {
      totals: Store.totalsFor(today),
      targets: Store.state.profile.targets,
      goal: Store.state.profile.goal,
      steps: day.steps,
      workoutsToday: day.workouts,
      meals,
      streak: Store.streak(),
      projection: Store.projection(),
      foodIds: FOODS.map((food) => food.id)
    };
  }

  function sendCoach(text) {
    const clean = String(text || '').trim();
    if (!clean) return;
    Store.addChat('user', clean);
    render();
    const input = document.getElementById('coach-input');
    if (input) input.value = '';
    setTimeout(async () => {
      let reply;
      try {
        const ai = await Api.askCoach(clean, coachContext());
        if (ai.local || !ai.text) throw new Error('IA no configurada');
        reply = { text: ai.text, suggestion: ai.suggestion || null };
        aiMode = 'gemini';
      } catch (error) {
        reply = coachReply(clean);
      }
      Store.addChat('coach', reply.text, reply.suggestion);
      render();
    }, 380);
  }

  function compressImage(dataUrl, callback) {
    const image = new Image();
    image.onload = () => {
      const scale = Math.min(1, 720 / Math.max(image.width, image.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
      callback(canvas.toDataURL('image/jpeg', 0.72));
    };
    image.onerror = () => callback(dataUrl);
    image.src = dataUrl;
  }

  function scheduleReminder() {
    clearTimeout(reminderTimer);
    if (!Store.state.profile.reminders || !('Notification' in window) || Notification.permission !== 'granted') return;
    const [hours, minutes] = String(Store.state.profile.reminderTime || '09:00').split(':').map(Number);
    const now = new Date();
    const target = new Date(now);
    target.setHours(hours || 9, minutes || 0, 0, 0);
    if (target <= now) target.setDate(target.getDate() + 1);
    reminderTimer = setTimeout(() => {
      if (Store.state.profile.reminders) new Notification('NutriPlan', { body: 'Registra tus comidas, agua y pasos de hoy 💪' });
      scheduleReminder();
    }, target - now);
  }

  /* ---------------- Wizard de personalización ---------------- */
  function profileToWizard(p) {
    const activityToSteps = { 1.2: 'menos5', 1.375: '5a8', 1.55: '8a11', 1.725: 'mas11' };
    return {
      name: p.name === 'Tú' ? '' : (p.name || ''),
      sex: p.sex || 'masculino',
      age: String(p.age || 30),
      height: String(p.height || 170),
      weight: String(Store.projection().current || p.startWeight || 70),
      waist: p.waist ? String(p.waist) : '',
      hip: p.hip ? String(p.hip) : '',
      goal: p.goalType || 'perdida',
      targetWeight: String(p.targetWeight || ''),
      rate: String(p.weeklyRate || 0.5),
      experience: p.experience || 'principiante',
      place: p.place || 'casa',
      equipment: p.equipment || 'ninguno',
      trainDays: String(p.trainDays || 3),
      sessionMin: String(p.sessionMin || 30),
      injuries: p.injuries || ['ninguna'],
      sleepHours: p.sleepHours || '7a9',
      stress: p.stress || 'medio',
      sedentary: p.sedentary ? 'si' : 'no',
      stepsLevel: activityToSteps[Number(p.activity)] || '5a8',
      mealsPerDay: String(p.mealsPerDay || 4),
      diet: p.diet || 'ninguna',
      allergies: p.allergies || '',
      favoriteFoodIds: p.favoriteFoodIds || [],
      conditions: p.conditions || ['ninguna'],
      activityLevel: p.activityLevel || ({ 1.2: 'sedentario', 1.375: 'ligero', 1.55: 'moderado', 1.725: 'muyactivo' }[Number(p.activity)] || 'ligero'),
      motivations: p.motivations || [],
      focusAreas: p.focusAreas || ['completo'],
      injuries: Array.from(new Set((p.injuries && p.injuries.length ? p.injuries : ['ninguna']).map((i) => (i === 'hombro' || i === 'muneca') ? 'brazos' : i)))
    };
  }

  function startWizard(isReconfig) {
    wizard = { step: 0, mode: isReconfig ? 'reconfig' : 'onboard', isReconfig: !!isReconfig, data: isReconfig ? profileToWizard(Store.state.profile) : {} };
    renderWizard();
  }

  function startCheckin() {
    wizard = { step: 0, mode: 'checkin', isReconfig: false, data: profileToWizard(Store.state.profile) };
    renderWizard();
  }

  function renderWizard() {
    if (wizard.mode === 'checkin') openModal(UI.checkinStep(wizard.data, wizard.step));
    else openModal(UI.onboardingStep(wizard.data, wizard.step, wizard.isReconfig));
    const sheet = document.querySelector('.wiz-sheet');
    if (sheet) sheet.scrollTop = 0;
  }

  function collectWizard() {
    const d = wizard.data;
    const val = (id) => { const el = document.getElementById(id); return el ? el.value.trim() : undefined; };
    const put = (key, id) => { const v = val(id); if (v !== undefined) d[key] = v; };
    put('name', 'on-name'); put('age', 'on-age'); put('height', 'on-height'); put('weight', 'on-weight');
    put('waist', 'on-waist'); put('hip', 'on-hip'); put('targetWeight', 'on-target-weight'); put('rate', 'on-rate');
    put('trainDays', 'on-train-days'); put('sessionMin', 'on-session-min'); put('allergies', 'on-allergies');
    document.querySelectorAll('#modal-root .opt-group').forEach((grp) => {
      const key = grp.dataset.group;
      const sel = Array.from(grp.querySelectorAll('.opt.selected')).map((o) => o.dataset.value);
      if (grp.dataset.multi === '1') d[key] = sel.length ? sel : ((key === 'injuries' || key === 'conditions') ? ['ninguna'] : []);
      else if (sel.length) d[key] = sel[0];
    });
    return d;
  }

  function validateWizardStep() {
    const d = wizard.data;
    if (wizard.step === 1 && d.targetWeight) {
      const tw = Number(d.targetWeight);
      if (!(tw >= 30 && tw <= 300)) { toast('El peso objetivo debe estar entre 30 y 300 kg'); return false; }
    }
    if (wizard.step === 4) {
      const w = Number(d.weight);
      const h = Number(d.height);
      const a = Number(d.age);
      if (!(w >= 30 && w <= 300)) { toast('Ajusta tu peso con la rueda (30–300 kg)'); return false; }
      if (!(h >= 120 && h <= 230)) { toast('Ajusta tu altura con la rueda (120–230 cm)'); return false; }
      if (!(a >= 14 && a <= 90)) { toast('Ajusta tu edad con la rueda (14–90 años)'); return false; }
    }
    return true;
  }

  const WIZ_STEPS_ACTIVITY = { menos5: 1.2, '5a8': 1.375, '8a11': 1.55, mas11: 1.725 };
  const WIZ_STEPS_GOAL = { menos5: 6000, '5a8': 8000, '8a11': 10000, mas11: 10000 };

  function finishWizard() {
    const d = collectWizard();
    const num = (v, def) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : def; };
    const weight = num(d.weight, 70);
    const goal = d.goal || 'perdida';
    let targetWeight = num(d.targetWeight, 0) || 70;
    if (goal === 'perdida') {
      if (targetWeight >= weight) targetWeight = Math.max(40, Math.round((weight - 5) * 10) / 10);
    } else if (goal === 'ganancia') {
      if (targetWeight <= weight) targetWeight = Math.round((weight + 4) * 10) / 10;
    } else if (goal === 'mantenimiento') {
      targetWeight = weight;
    } else if (goal === 'recomposicion' && targetWeight > weight) {
      targetWeight = weight;
    }
    const conds = (Array.isArray(d.conditions) && d.conditions.length) ? d.conditions.filter(Boolean) : ['ninguna'];
    const activityLevel = d.activityLevel || 'ligero';
    const ACTIVITY_BY_LEVEL = { sedentario: 1.2, ligero: 1.375, moderado: 1.55, muyactivo: 1.725 };
    const focusAreas = (Array.isArray(d.focusAreas) && d.focusAreas.length) ? d.focusAreas : ['completo'];
    const fresh = window.APP_DATA.realState({
      name: d.name || 'Tú',
      sex: d.sex || 'masculino',
      age: num(d.age, 30),
      height: num(d.height, 170),
      weight,
      targetWeight,
      goal,
      weeklyRate: num(d.rate, 0.5),
      stepsGoal: WIZ_STEPS_GOAL[d.stepsLevel] || 8000,
      activity: ACTIVITY_BY_LEVEL[activityLevel] || WIZ_STEPS_ACTIVITY[d.stepsLevel] || 1.375,
      activityLevel,
      trainDays: num(d.trainDays, 3),
      experience: d.experience || 'principiante',
      place: d.place || 'casa',
      equipment: d.equipment || 'ninguno',
      sessionMin: num(d.sessionMin, 30),
      injuries: Array.isArray(d.injuries) && d.injuries.length ? d.injuries : ['ninguna'],
      sleepHours: d.sleepHours || '7a9',
      stress: d.stress || 'medio',
      sedentary: d.sedentary === 'si',
      diet: d.diet || 'ninguna',
      allergies: d.allergies || '',
      conditions: conds,
      waist: d.waist ? Number(d.waist) : null,
      hip: d.hip ? Number(d.hip) : null,
      mealsPerDay: num(d.mealsPerDay, 4),
      favoriteFoodIds: Array.isArray(d.favoriteFoodIds) ? d.favoriteFoodIds : [],
      motivations: Array.isArray(d.motivations) ? d.motivations : [],
      focusAreas
    });
    const wasReconfig = wizard.isReconfig;
    if (wasReconfig) {
      // Conserva el historial: solo actualiza el perfil.
      Store.state.profile = { ...Store.state.profile, ...fresh.profile, onboarded: true, demo: false };
      Store.addWeight(weight);
    } else {
      Store.replaceState(fresh);
    }
    const rt = window.APP_PERSONAL.buildRoutine(Store.state.profile);
    if (rt && rt.exercises.length >= 3) {
      Store.state.customRoutines = [rt, ...(Store.state.customRoutines || []).filter((r) => r.id !== 'rt-personal')];
      Store.state.profile.recommendedRoutineId = rt.id;
    }
    (fresh.profile.favoriteFoodIds || []).forEach((id) => { if (!Store.state.favorites.includes(id)) Store.state.favorites.push(id); });
    Store.save();
    wizard = null;
    closeModal();
    tab = 'plan';
    location.hash = 'plan';
    render();
    const t = Store.state.profile.targets;
    toast(`✨ Plan personalizado: ${UI.fmt(t.kcal)} kcal · ${t.p} g proteína · rutina de ${rt ? rt.exercises.length : 0} ejercicios`);
  }

  const ACTIVITY_BY_LEVEL = { sedentario: 1.2, ligero: 1.375, moderado: 1.55, muyactivo: 1.725 };

  /* Check-in rápido: se pregunta cada vez que se abre la app. Actualiza solo los datos pedidos y conserva el historial. */
  function finishCheckin() {
    const d = collectWizard();
    const num = (v, def) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : def; };
    const p = Store.state.profile;
    const weight = Math.max(30, Math.min(300, num(d.weight, p.startWeight || 70)));
    const height = Math.max(120, Math.min(230, Math.round(num(d.height, p.height || 170))));
    const age = Math.max(14, Math.min(90, Math.round(num(d.age, p.age || 30))));
    const goal = d.goal || p.goalType || 'perdida';
    let targetWeight = num(d.targetWeight, weight);
    if (goal === 'perdida') {
      if (targetWeight >= weight) targetWeight = Math.max(40, Math.round((weight - 5) * 10) / 10);
    } else if (goal === 'ganancia') {
      if (targetWeight <= weight) targetWeight = Math.round((weight + 4) * 10) / 10;
    } else if (goal === 'mantenimiento') {
      targetWeight = weight;
    } else if (goal === 'recomposicion' && targetWeight > weight) {
      targetWeight = weight;
    }
    const activityLevel = d.activityLevel || p.activityLevel || 'ligero';
    const input = {
      ...p,
      sex: d.sex || p.sex,
      age,
      height,
      weight,
      targetWeight,
      goal,
      activity: ACTIVITY_BY_LEVEL[activityLevel] || p.activity || 1.375,
      activityLevel,
      motivations: Array.isArray(d.motivations) ? d.motivations : (p.motivations || [])
    };
    const fresh = window.APP_DATA.realState(input);
    Store.state.profile = {
      ...p,
      ...fresh.profile,
      startWeight: p.startWeight || fresh.profile.startWeight,
      onboarded: true,
      demo: false,
      recommendedRoutineId: p.recommendedRoutineId || null,
      askOnOpen: p.askOnOpen !== false
    };
    Store.addWeight(weight);
    Store.save();
    wizard = null;
    closeModal();
    render();
    const t = Store.state.profile.targets;
    toast(`✅ Datos actualizados: ${UI.fmt(t.kcal)} kcal · ${t.p} g proteína · ${t.c} g carbs · ${t.g} g grasas`);
  }

  let activeFoodCategory = 'Todos';
  let showAllFoods = false;
  let wizard = null;
  let levelUpNotice = null;

  function filterFoods(query) {
    const q = (query || '').toLowerCase();
    document.querySelectorAll('#food-list .food-pick-row').forEach((row) => {
      const catOk = activeFoodCategory === 'Todos' || row.dataset.cat === activeFoodCategory;
      const textOk = !q || row.textContent.toLowerCase().includes(q);
      row.style.display = (catOk && textOk) ? '' : 'none';
    });
  }

  function filterExercises(query) {
    const q = (query || '').toLowerCase();
    document.querySelectorAll('#ex-list .food-row').forEach((row) => {
      row.style.display = !q || row.textContent.toLowerCase().includes(q) ? '' : 'none';
    });
  }

  function filterPosts(query) {
    const q = (query || '').toLowerCase();
    document.querySelectorAll('#post-results .post-result').forEach((row) => {
      row.style.display = row.textContent.toLowerCase().includes(q) ? '' : 'none';
    });
  }

  function getQtyCalculation() {
    const action = document.querySelector('[data-action="confirm-food"]');
    const unitSelect = document.getElementById('qty-unit');
    const count = Number(inputValue('qty-input')) || 0;
    const opt = unitSelect && unitSelect.selectedOptions[0];
    const unitGrams = opt ? (Number(opt.dataset.grams) || 1) : 1;
    const unitLabel = opt ? opt.value : 'gramos';
    const totalGrams = Math.max(0, Math.round(count * unitGrams));
    return { foodId: action ? action.dataset.food : '', count, unitGrams, unitLabel, totalGrams };
  }

  function updateQtyPreview() {
    const preview = document.getElementById('qty-preview');
    if (!preview) return;
    const { foodId, totalGrams } = getQtyCalculation();
    if (!foodId) return;
    const n = Store.itemNutrition({ id: foodId, grams: totalGrams });
    preview.innerHTML = `<span>Total: <strong>${totalGrams} g</strong> · ≈ <strong>${UI.fmt(n.kcal)} kcal</strong></span><span>${n.p}P / ${n.c}C / ${n.g}G${n.fiber ? ` · ${n.fiber}g fib` : ''}</span>`;
  }

  async function runOpenFoodSearch(meal) {
    const q = inputValue('food-search');
    const box = document.getElementById('off-results');
    if (!box) return;
    if (q.length < 2) { toast('Escribe al menos 2 letras para buscar online'); return; }
    box.innerHTML = '<div class="small muted" style="padding:8px 2px">🌐 Buscando en Open Food Facts…</div>';
    try {
      const results = await searchOpenFoodFacts(q);
      if (!results.length) {
        box.innerHTML = '<div class="small muted" style="padding:8px 2px">Sin resultados online. Prueba otro nombre o crea el alimento.</div>';
        return;
      }
      results.forEach((f) => { onlineFoodsMap[f.id] = f; });
      box.innerHTML = `<div class="food-section-label">🌐 Resultados Open Food Facts</div><div class="stack" style="gap:6px;margin-bottom:10px">${results.map((f) => UI.foodRow(f, meal, true)).join('')}</div>`;
    } catch (e) {
      box.innerHTML = '<div class="small muted" style="padding:8px 2px">No se pudo conectar con Open Food Facts. Usa los alimentos locales o crea uno propio.</div>';
    }
  }

  async function lookupBarcodeCode(code, meal) {
    const resBox = document.getElementById('barcode-result');
    if (!resBox) return;
    const clean = String(code || '').replace(/\D/g, '');
    if (clean.length < 6) { toast('Ingresa un código válido (mín. 6 dígitos)'); return; }
    resBox.innerHTML = '<div class="small muted">Buscando producto…</div>';
    try {
      const food = await lookupBarcode(clean);
      if (!food) {
        resBox.innerHTML = '<div class="card small muted">No encontramos ese código en Open Food Facts. Puedes crearlo manualmente.</div>';
        return;
      }
      Store.cacheExternalFood(food);
      resBox.innerHTML = `<div class="card">
        <div class="row" style="gap:10px">
          <div class="grow">
            <strong>${UI.esc(food.name)}</strong>
            <div class="tiny muted">${UI.esc(food.brand || 'Producto')} · ${food.kcal} kcal / 100g</div>
            <div class="tiny muted">${food.p}P / ${food.c}C / ${food.g}G · ${food.fiber || 0}g fibra</div>
          </div>
          <button class="btn btn-sm" type="button" data-action="pick-food" data-food="${UI.esc(food.id)}" data-meal="${meal}">Agregar</button>
        </div>
      </div>`;
    } catch (e) {
      resBox.innerHTML = '<div class="card small muted">Sin conexión o producto no disponible.</div>';
    }
  }

  async function startBarcodeCamera(meal) {
    const video = document.getElementById('barcode-video');
    const btn = document.getElementById('start-cam-btn');
    if (!video || !('BarcodeDetector' in window) || !navigator.mediaDevices) {
      toast('Cámara/escáner no disponible aquí; usa el campo de código');
      return;
    }
    try {
      scannerStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      video.srcObject = scannerStream;
      video.style.display = 'block';
      if (btn) btn.style.display = 'none';
      const detector = new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] });
      scannerTimer = setInterval(async () => {
        if (!scannerStream || video.readyState < 2) return;
        try {
          const codes = await detector.detect(video);
          if (codes && codes.length && codes[0].rawValue) {
            const code = codes[0].rawValue;
            stopScanner();
            const input = document.getElementById('barcode-input');
            if (input) input.value = code;
            lookupBarcodeCode(code, meal);
          }
        } catch (e) {}
      }, 300);
    } catch (err) {
      toast('Permiso de cámara denegado o no disponible');
    }
  }

  async function runWgerSearch() {
    const q = inputValue('ex-search');
    const box = document.getElementById('wger-results');
    if (!box) return;
    if (q.length < 2) { toast('Escribe al menos 2 letras'); return; }
    box.innerHTML = '<div class="small muted" style="padding:6px 0">🌐 Buscando en wger…</div>';
    try {
      const results = await searchWger(q);
      if (!results.length) { box.innerHTML = '<div class="small muted">Sin resultados online.</div>'; return; }
      results.forEach((ex) => { onlineExercisesMap[ex.id] = ex; });
      box.innerHTML = `<div class="food-section-label">🌐 Ejercicios wger</div>` + results.map((ex) => `
        <button class="food-row" type="button" data-action="pick-online-exercise" data-id="${UI.esc(ex.id)}" style="margin-bottom:6px">
          <span class="food-emoji" aria-hidden="true">🌐</span>
          <span class="food-info"><strong>${UI.esc(ex.name)}</strong><small>${UI.esc(ex.muscle)}</small></span>
        </button>`).join('');
    } catch (e) {
      box.innerHTML = '<div class="small muted">No se pudo consultar wger ahora.</div>';
    }
  }

  function shareProgress() {
    const proj = Store.projection();
    const fitness = Store.weeklyFitnessSummary();
    const canvas = document.createElement('canvas');
    canvas.width = 600;
    canvas.height = 440;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#0b0b0b';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#ffc400';
    ctx.font = 'bold 38px sans-serif';
    ctx.fillText('NutriPlan', 40, 62);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(`${proj.current} kg  →  ${proj.goal} kg`, 40, 118);
    ctx.fillStyle = '#9b9ba1';
    ctx.font = '19px sans-serif';
    ctx.fillText(`Objetivo: ${Store.state.profile.goal} (tendencia ${proj.trend} kg)`, 40, 152);
    ctx.fillText(`Racha: ${Store.streak()} días · Entrenos semana: ${fitness.strengthSessions}`, 40, 182);

    const days = Array.from({ length: 7 }, (_, i) => Store.totalsFor(keyOf(new Date(Date.now() - (6 - i) * 86400000))).kcal);
    const max = Math.max(...days, 1);
    days.forEach((value, i) => {
      const height = (value / max) * 120;
      ctx.fillStyle = i === 6 ? '#ffc400' : '#5d5d61';
      ctx.fillRect(40 + i * 74, 340 - height, 46, height);
    });
    ctx.fillStyle = '#6c6c72';
    ctx.font = '16px sans-serif';
    ctx.fillText('Calorías de los últimos 7 días', 40, 392);
    const link = document.createElement('a');
    link.download = 'nutriplan-progreso.png';
    link.href = canvas.toDataURL('image/png');
    link.click();
    toast('Imagen de progreso descargada');
  }

  function share() {
    const url = location.href;
    if (navigator.share) {
      navigator.share({ title: 'NutriPlan', text: 'Mira mi progreso en NutriPlan', url }).catch(() => {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(url).then(() => toast('Enlace copiado al portapapeles')).catch(() => toast('No se pudo copiar el enlace'));
    } else {
      toast('Compartir no está disponible en este navegador');
    }
  }

  function collectOnboardingProfile() {
    return {
      name: inputValue('on-name'),
      sex: inputValue('on-sex'),
      weight: Number(inputValue('on-weight')) || 70,
      targetWeight: Number(inputValue('on-target-weight')) || 68,
      height: Number(inputValue('on-height')) || 170,
      age: Number(inputValue('on-age')) || 30,
      goal: inputValue('on-goal'),
      weeklyRate: Number(inputValue('on-rate')) || 0.5,
      stepsGoal: Number(inputValue('on-steps')) || 8000,
      activity: Number(inputValue('on-activity')) || 1.375,
      trainDays: Number(inputValue('on-train-days')) || 3
    };
  }

  document.addEventListener('click', async (event) => {
    const target = event.target;

    if (target.classList && target.classList.contains('overlay')) {
      closeModal();
      return;
    }

    const el = target.closest('[data-action]');
    if (!el) return;
    const { action } = el.dataset;

    if (action === 'close-modal') {
      if (el.classList.contains('overlay') && target !== el) return;
      closeModal();
      return;
    }

    switch (action) {
      case 'go-tab':
        tab = TABS.includes(el.dataset.tab) ? el.dataset.tab : 'plan';
        location.hash = tab;
        render();
        window.scrollTo({ top: 0, behavior: 'instant' });
        break;
      case 'guia-sub':
        guiaSubtab = el.dataset.sub || 'ruta';
        render();
        break;
      case 'select-day':
        selectedDate = el.dataset.date;
        render();
        break;
      case 'shift-week': {
        const delta = Number(el.dataset.dir) || 0;
        weekAnchor = addDays(weekAnchor, delta);
        selectedDate = keyOf(addDays(new Date(selectedDate + 'T12:00:00'), delta));
        render();
        break;
      }
      case 'go-today':
        selectedDate = keyOf(new Date());
        weekAnchor = new Date();
        render();
        break;
      case 'water': {
        const day = Store.getDay(selectedDate);
        Store.setWater(selectedDate, day.water + 1);
        render();
        toast(day.water >= Store.state.profile.waterGoal ? '¡Meta de agua cumplida! 💧' : `Vas por ${day.water} vasos de agua`);
        break;
      }
      case 'open-install':
        openModal(UI.installGuide(pwaInfo()));
        break;
      case 'trigger-native-install':
        if (!deferredPrompt) { toast('Usa el menú de tu navegador para instalar'); break; }
        deferredPrompt.prompt();
        await deferredPrompt.userChoice.catch(() => {});
        deferredPrompt = null;
        closeModal();
        break;
      case 'copy-app-url':
        if (navigator.clipboard) navigator.clipboard.writeText(location.origin + location.pathname).then(() => toast('Enlace copiado'));
        break;
      case 'dismiss-banner':
        Store.dismissBanner();
        render();
        break;
      case 'quick-add':
        activeFoodCategory = 'Todos';
        showAllFoods = false;
        openModal(UI.addFood('desayuno', showAllFoods));
        break;
      case 'add-food':
        activeFoodCategory = 'Todos';
        showAllFoods = false;
        openModal(UI.addFood(el.dataset.meal, showAllFoods));
        break;
      case 'diet-toggle':
        showAllFoods = !showAllFoods;
        openModal(UI.addFood(el.dataset.meal, showAllFoods));
        break;
      case 'filter-food-cat':
        activeFoodCategory = el.dataset.cat || 'Todos';
        document.querySelectorAll('.cat-pill').forEach((b) => b.classList.toggle('active', b.dataset.cat === activeFoodCategory));
        filterFoods(inputValue('food-search'));
        break;
      case 'search-off':
        runOpenFoodSearch(el.dataset.meal);
        break;
      case 'barcode-modal':
        openModal(UI.barcodeScanner(el.dataset.meal));
        break;
      case 'start-barcode-cam':
        startBarcodeCamera(el.dataset.meal);
        break;
      case 'lookup-barcode':
        lookupBarcodeCode(inputValue('barcode-input'), el.dataset.meal);
        break;
      case 'pick-online-food': {
        const ext = onlineFoodsMap[el.dataset.food];
        if (!ext) break;
        Store.cacheExternalFood(ext);
        openModal(UI.quantity(ext.id, el.dataset.meal));
        updateQtyPreview();
        break;
      }
      case 'pick-food':
        openModal(UI.quantity(el.dataset.food, el.dataset.meal));
        updateQtyPreview();
        break;
      case 'edit-food-entry': {
        const entry = Store.getDay(selectedDate).meals[el.dataset.meal]?.[Number(el.dataset.index)];
        if (!entry) break;
        openModal(UI.quantity(entry.id, el.dataset.meal, Number(el.dataset.index)));
        updateQtyPreview();
        break;
      }
      case 'copy-yesterday': {
        const n = Store.copyMealFromYesterday(selectedDate, el.dataset.meal);
        render();
        toast(n ? `Se copiaron ${n} alimentos de ayer` : 'No había alimentos ayer');
        break;
      }
      case 'toggle-fav':
        Store.toggleFavorite(el.dataset.food);
        openModal(UI.addFood(el.dataset.meal));
        break;
      case 'photo-food':
        pendingFoodPhoto = null;
        openModal(UI.photoFood(el.dataset.meal));
        break;
      case 'save-photo-food': {
        const name = inputValue('photo-food-name');
        const kcal = Number(inputValue('photo-food-kcal'));
        if (!name || !Number.isFinite(kcal) || kcal < 0) { toast('Agrega un nombre y las calorías'); break; }
        const custom = Store.addCustomFood({
          name,
          grams: Number(inputValue('photo-food-grams')) || 100,
          kcal,
          p: Number(inputValue('photo-food-p')) || 0,
          c: Number(inputValue('photo-food-c')) || 0,
          g: Number(inputValue('photo-food-g')) || 0,
          fiber: Number(inputValue('photo-food-fiber')) || 0,
          photo: pendingFoodPhoto
        });
        Store.addFood(selectedDate, el.dataset.meal, custom.id, custom.qty, `porción (${custom.qty} g)`, 1);
        pendingFoodPhoto = null;
        closeModal();
        toast('Alimento guardado y agregado');
        break;
      }
      case 'confirm-food': {
        const calc = getQtyCalculation();
        if (!calc.totalGrams || calc.totalGrams < 1) { toast('Ingresa una cantidad válida'); break; }
        const editIdx = el.dataset.editIndex;
        if (editIdx !== undefined) {
          Store.updateFoodGrams(selectedDate, el.dataset.meal, Number(editIdx), calc.totalGrams, calc.unitLabel, calc.count);
          closeModal();
          toast('Cantidad actualizada');
        } else {
          Store.addFood(selectedDate, el.dataset.meal, el.dataset.food, calc.totalGrams, calc.unitLabel, calc.count);
          closeModal();
          const f = Store.foodById(el.dataset.food);
          toast(`${f ? f.name : 'Alimento'} agregado`);
        }
        break;
      }
      case 'remove-food':
        Store.removeFood(selectedDate, el.dataset.meal, Number(el.dataset.index));
        render();
        toast('Alimento eliminado');
        break;
      case 'finish-day':
        Store.finishDay(selectedDate);
        render();
        toast('Día terminado. ¡Buen trabajo!');
        break;
      case 'steps-modal':
        openModal(UI.stepsModal(selectedDate));
        break;
      case 'add-steps':
        Store.addSteps(selectedDate, Number(el.dataset.steps) || 1000);
        render();
        toast(`+${el.dataset.steps || 1000} pasos sumados 👣`);
        break;
      case 'save-steps': {
        const steps = Number(inputValue('steps-input'));
        const goal = Number(inputValue('steps-goal-input'));
        if (Number.isFinite(steps)) Store.setSteps(selectedDate, steps);
        if (goal >= 2000) { Store.state.profile.stepsGoal = goal; Store.save(); }
        closeModal();
        toast('Pasos actualizados');
        break;
      }
      case 'start-workout':
        Store.startWorkout(el.dataset.routine || null);
        tab = 'entreno';
        location.hash = 'entreno';
        render();
        toast('Entreno iniciado. ¡A darle!');
        break;
      case 'toggle-set': {
        const exIdx = Number(el.dataset.ex);
        const sIdx = Number(el.dataset.set);
        const set = Store.state.activeWorkout?.exercises[exIdx]?.sets[sIdx];
        if (!set) break;
        Store.updateActiveSet(exIdx, sIdx, { done: !set.done });
        restBeeped = false;
        render();
        break;
      }
      case 'add-set':
        Store.addSetToActive(Number(el.dataset.ex));
        render();
        break;
      case 'remove-active-ex':
        Store.removeExerciseFromActive(Number(el.dataset.ex));
        render();
        break;
      case 'ex-tip':
        toast(el.dataset.tip || 'Mantén técnica controlada');
        break;
      case 'rest-start':
        restBeeped = false;
        Store.startRestTimer(Number(el.dataset.sec) || 90);
        render();
        break;
      case 'rest-adj':
        Store.adjustRestTimer(Number(el.dataset.sec) || 0);
        render();
        break;
      case 'rest-clear':
        Store.clearRestTimer();
        render();
        break;
      case 'open-ex-picker':
        openModal(UI.exercisePickerModal());
        break;
      case 'search-wger':
        runWgerSearch();
        break;
      case 'pick-exercise': {
        const ex = EXERCISES.find((x) => x.id === el.dataset.id);
        if (ex) Store.addExerciseToActive(ex);
        closeModal();
        toast('Ejercicio agregado');
        break;
      }
      case 'pick-online-exercise': {
        const ex = onlineExercisesMap[el.dataset.id];
        if (ex) Store.addExerciseToActive(ex);
        closeModal();
        toast('Ejercicio agregado');
        break;
      }
      case 'finish-workout': {
        const w = Store.finishActiveWorkout(selectedDate);
        render();
        toast(w ? `Entreno guardado: ${w.setsCompleted} series · ~${w.kcal} kcal${w.prs ? ` · 🏆 ${w.prs} PR` : ''}` : 'Entreno finalizado');
        break;
      }
      case 'discard-workout':
        if (confirm('¿Descartar el entreno actual?')) {
          Store.discardActiveWorkout();
          render();
          toast('Entreno descartado');
        }
        break;
      case 'cardio-modal':
        openModal(UI.cardioModal());
        break;
      case 'save-cardio': {
        const actId = inputValue('cardio-act');
        const mins = Number(inputValue('cardio-min')) || 30;
        const note = inputValue('cardio-note');
        const entry = Store.logCardio(selectedDate, actId, mins, note);
        closeModal();
        toast(`${entry.name} registrado (~${entry.kcal} kcal)`);
        break;
      }
      case 'remove-day-workout':
        Store.removeWorkoutFromDay(selectedDate, el.dataset.id);
        render();
        toast('Sesión eliminada');
        break;
      case 'new-routine':
        openModal(UI.newRoutineModal());
        break;
      case 'save-routine': {
        const name = inputValue('rt-name');
        const ids = [...document.querySelectorAll('.rt-ex-check:checked')].map((c) => c.value);
        if (!name || !ids.length) { toast('Escribe un nombre y elige al menos 1 ejercicio'); break; }
        Store.saveCustomRoutine(name, ids);
        closeModal();
        toast('Rutina guardada');
        break;
      }
      case 'workout-detail':
        openModal(UI.workoutDetailModal(el.dataset.id));
        break;
      case 'toggle-habit':
        Store.toggleHabit(selectedDate, el.dataset.habit);
        render();
        break;
      case 'set-sleep':
        Store.setSleep(selectedDate, Number(el.dataset.hours) || 7.5);
        render();
        toast(`Sueño registrado: ${el.dataset.hours} h 😴`);
        break;
      case 'apply-template': {
        const tpl = (HEALTHY_MEAL_TEMPLATES || []).find((t) => t.id === el.dataset.tpl);
        if (!tpl) break;
        Store.applyMealTemplate(selectedDate, tpl);
        toast(`"${tpl.name}" agregado a tu Plan de hoy`);
        break;
      }
      case 'apply-adaptive': {
        const nextKcal = Number(el.dataset.kcal);
        if (!nextKcal) break;
        const applied = Store.applyAdaptiveTargets(nextKcal);
        render();
        toast(`Meta ajustada a ${UI.fmt(applied)} kcal/día`);
        break;
      }
      case 'edit-targets':
        openModal(UI.targets());
        break;
      case 'save-targets': {
        const targets = {
          kcal: Math.max(1000, Number(inputValue('target-kcal')) || 2000),
          p: Number(inputValue('target-p')) || 0,
          c: Number(inputValue('target-c')) || 0,
          g: Number(inputValue('target-g')) || 0,
          fiber: Number(inputValue('target-fiber')) || 25
        };
        Store.state.profile.targets = targets;
        Store.save();
        closeModal();
        toast('Objetivos actualizados');
        break;
      }
      case 'weight':
        openModal(UI.weight());
        break;
      case 'onboard-demo': {
        const demo = window.APP_DATA.seededState();
        demo.profile.onboarded = true;
        Store.replaceState(demo);
        wizard = null;
        closeModal();
        tab = 'plan';
        location.hash = 'plan';
        render();
        toast('Modo demo activado. Ya puedes registrar todo.');
        break;
      }
      case 'recalc-profile':
        startWizard(true);
        break;
      case 'wiz-opt': {
        const group = el.closest('.opt-group');
        if (!group) break;
        const multi = group.dataset.multi === '1';
        const value = el.dataset.value;
        const exclusive = group.dataset.exclusive || 'ninguna';
        if (multi) {
          if (value === exclusive) {
            group.querySelectorAll('.opt').forEach((o) => o.classList.remove('selected'));
            el.classList.add('selected');
          } else {
            const none = group.querySelector(`.opt[data-value="${exclusive}"]`);
            if (none) none.classList.remove('selected');
            el.classList.toggle('selected');
            if (!group.querySelector('.opt.selected') && none) none.classList.add('selected');
          }
        } else {
          group.querySelectorAll('.opt').forEach((o) => o.classList.remove('selected'));
          el.classList.add('selected');
        }
        break;
      }
      case 'wheel-unit':
        if (UI.toggleWheelUnit) UI.toggleWheelUnit(el);
        break;
      case 'open-game':
        openModal(UI.gameModal(Store.gameProgress()));
        break;
      case 'dismiss-levelup':
        levelUpNotice = null;
        render();
        break;
      case 'wizard-next': {
        collectWizard();
        if (!validateWizardStep()) break;
        wizard.step = Math.min(7, wizard.step + 1);
        renderWizard();
        break;
      }
      case 'wizard-prev':
        collectWizard();
        wizard.step = Math.max(0, wizard.step - 1);
        renderWizard();
        break;
      case 'checkin-next':
        collectWizard();
        wizard.step = Math.min(3, wizard.step + 1);
        renderWizard();
        break;
      case 'checkin-prev':
        collectWizard();
        wizard.step = Math.max(0, wizard.step - 1);
        renderWizard();
        break;
      case 'checkin-finish':
        finishCheckin();
        break;
      case 'close-checkin':
        wizard = null;
        closeModal();
        break;
      case 'toggle-ask-open':
        Store.state.profile.askOnOpen = !(Store.state.profile.askOnOpen !== false);
        Store.save();
        openModal(UI.settings(pwaInfo()));
        toast(Store.state.profile.askOnOpen ? 'Te preguntaremos cada vez que abras la app' : 'No volveremos a preguntar al abrir la app');
        break;
      case 'wizard-finish':
        collectWizard();
        if (!validateWizardStep()) break;
        finishWizard();
        break;
      case 'new-post':
        pendingPostPhoto = null;
        openModal(UI.newPost());
        break;
      case 'save-post': {
        const text = inputValue('post-text');
        if (!Store.addPost(text, pendingPostPhoto)) { toast('Escribe algo antes de publicar'); break; }
        pendingPostPhoto = null;
        closeModal();
        toast('Publicación creada');
        break;
      }
      case 'delete-post':
        Store.removePost(el.dataset.post);
        render();
        toast('Publicación eliminada');
        break;
      case 'toggle-reminder':
        if (!('Notification' in window)) { toast('Este navegador no admite notificaciones'); break; }
        Notification.requestPermission().then((permission) => {
          if (permission !== 'granted') { toast('Permiso de notificaciones denegado'); return; }
          Store.state.profile.reminders = !Store.state.profile.reminders;
          Store.save();
          scheduleReminder();
          openModal(UI.settings(pwaInfo()));
          toast(Store.state.profile.reminders ? 'Recordatorio activado' : 'Recordatorio desactivado');
        });
        break;
      case 'sync':
        openModal(UI.sync());
        break;
      case 'create-code': {
        const code = globalThis.crypto?.randomUUID
          ? crypto.randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase()
          : Math.random().toString(36).slice(2, 10).toUpperCase();
        Store.setSyncCode(code);
        openModal(UI.sync());
        toast('Código creado');
        break;
      }
      case 'copy-code':
        if (navigator.clipboard) navigator.clipboard.writeText(Store.state.syncCode).then(() => toast('Código copiado')).catch(() => toast('No se pudo copiar'));
        else toast('Copia el código manualmente');
        break;
      case 'join-code': {
        const code = inputValue('sync-code-input').toUpperCase();
        if (code.length < 4) { toast('Ingresa un código válido'); break; }
        Store.useCode(code);
        const changed = await Store.hydrate();
        Store.save();
        closeModal();
        render();
        toast(changed ? 'Datos descargados de la nube' : 'Código vinculado');
        break;
      }
      case 'save-weight': {
        const weight = Number(inputValue('weight-input'));
        const target = Number(inputValue('target-input'));
        if (!Store.addWeight(weight)) { toast('Ingresa un peso válido'); break; }
        if (target >= 20 && target <= 400) {
          Store.state.profile.targetWeight = target;
          Store.save();
        }
        closeModal();
        toast('Progreso actualizado');
        break;
      }
      case 'photo':
        openModal(UI.photo());
        break;
      case 'remove-photo':
        Store.removePhoto(el.dataset.id);
        openModal(UI.photo());
        toast('Foto eliminada');
        break;
      case 'metric':
        openModal(UI.metric());
        break;
      case 'save-metric':
        if (!Store.addMetric(inputValue('metric-name'), inputValue('metric-value'), inputValue('metric-unit'))) {
          toast('Completa nombre y valor');
          break;
        }
        closeModal();
        toast('Métrica guardada');
        break;
      case 'comment':
        openModal(UI.comment(el.dataset.post));
        break;
      case 'save-comment':
        if (!Store.addComment(el.dataset.post, inputValue('comment-input'))) { toast('Escribe un comentario'); break; }
        closeModal();
        toast('Comentario publicado');
        break;
      case 'score-detail':
        openModal(UI.scoreDetail());
        break;
      case 'stats-detail':
        openModal(UI.statsDetail());
        break;
      case 'like':
        Store.toggleLike(el.dataset.post);
        render();
        break;
      case 'join':
        Store.toggleJoin(el.dataset.post);
        render();
        break;
      case 'share':
        share();
        break;
      case 'share-progress':
        shareProgress();
        break;
      case 'story':
        openModal(UI.story(Number(el.dataset.index) || 0));
        break;
      case 'search':
        openModal(UI.socialSearch());
        break;
      case 'coach-chip':
        sendCoach(el.dataset.prompt);
        break;
      case 'coach-apply': {
        const msg = Store.state.chat[Number(el.dataset.index)];
        if (!msg || !msg.suggestion) break;
        const suggestion = msg.suggestion;
        if (suggestion.action === 'workout') {
          Store.startWorkout(suggestion.routineId || null);
          tab = 'entreno';
          location.hash = 'entreno';
          render();
          toast('Rutina iniciada');
          break;
        }
        if (suggestion.action === 'open-guia') {
          tab = 'guia';
          guiaSubtab = 'ruta';
          location.hash = 'guia';
          render();
          break;
        }
        const { meal, items } = suggestion;
        const today = keyOf(new Date());
        if (suggestion.action === 'undo') {
          Store.getDay(today).meals[meal] = suggestion.snapshot;
          Store.save();
          render();
          toast('Cambio deshecho');
          break;
        }
        const snapshot = JSON.parse(JSON.stringify(Store.getDay(today).meals[meal] || []));
        if (suggestion.action === 'replace') Store.getDay(today).meals[meal] = [];
        items.forEach((item) => Store.addFood(today, meal, item.id, item.grams));
        Store.addChat('coach', 'Listo, ya actualicé tu plan. Puedes deshacerlo si quieres.', {
          label: 'Deshacer cambio', action: 'undo', meal, items: [], snapshot
        });
        render();
        toast(suggestion.action === 'replace' ? 'Comida reemplazada' : `${items.length} alimentos agregados`);
        break;
      }
      case 'attach':
        toast('Elige una foto en Progreso → Fotos');
        break;
      case 'settings':
        openModal(UI.settings(pwaInfo()));
        break;
      case 'save-profile': {
        const name = inputValue('profile-name');
        const goal = inputValue('profile-goal');
        const time = inputValue('reminder-time');
        if (name) Store.state.profile.name = name;
        if (goal) Store.state.profile.goal = goal;
        if (time) Store.state.profile.reminderTime = time;
        Store.save();
        scheduleReminder();
        closeModal();
        toast('Ajustes guardados');
        break;
      }
      case 'clear-chat':
        Store.clearChat();
        closeModal();
        toast('Conversación borrada');
        break;
      case 'export-data': {
        const blob = new Blob([JSON.stringify(Store.exportableState(), null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'nutriplan-datos.json';
        link.click();
        URL.revokeObjectURL(url);
        toast('Datos exportados');
        break;
      }
      case 'import-data':
        document.getElementById('import-input').click();
        break;
      case 'reset':
        if (confirm('¿Restablecer todos los datos? Se borrarán tus registros.')) {
          Store.reset();
          selectedDate = keyOf(new Date());
          closeModal();
          toast('Datos restablecidos');
        }
        break;
      default:
        break;
    }
  });

  document.addEventListener('input', (event) => {
    if (event.target.id === 'food-search') filterFoods(event.target.value);
    if (event.target.id === 'ex-search') filterExercises(event.target.value);
    if (event.target.id === 'social-search') filterPosts(event.target.value);
    if (event.target.id === 'qty-input') updateQtyPreview();
    if (event.target.id === 'qty-unit') {
      const option = event.target.selectedOptions[0];
      const input = document.getElementById('qty-input');
      const action = document.querySelector('[data-action="confirm-food"]');
      if (option && input) {
        const unitG = Number(option.dataset.grams) || 1;
        const food = action ? Store.foodById(action.dataset.food) : null;
        input.value = unitG === 1 ? (food?.qty || 100) : 1;
        updateQtyPreview();
      }
    }
    if (event.target.dataset && event.target.dataset.setField) {
      const exIdx = Number(event.target.dataset.ex);
      const sIdx = Number(event.target.dataset.set);
      const field = event.target.dataset.setField;
      const aw = Store.state.activeWorkout;
      if (aw && aw.exercises[exIdx] && aw.exercises[exIdx].sets[sIdx]) {
        aw.exercises[exIdx].sets[sIdx][field] = Math.max(0, Number(event.target.value) || 0);
        try { localStorage.setItem('nutriplan.state.v1', JSON.stringify(Store.state)); } catch (e) {}
      }
    }
    if (event.target.id === 'coach-input') {
      const send = document.getElementById('coach-send');
      if (send) send.classList.toggle('ready', !!event.target.value.trim());
    }
  });

  document.addEventListener('submit', (event) => {
    if (event.target.id === 'coach-form') {
      event.preventDefault();
      sendCoach(inputValue('coach-input'));
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && modalRoot.innerHTML) closeModal();
  });

  document.addEventListener('change', (event) => {
    if (event.target.id === 'post-photo-input' && event.target.files && event.target.files[0]) {
      const reader = new FileReader();
      reader.onload = () => {
        compressImage(String(reader.result), (photo) => {
          pendingPostPhoto = photo;
          const preview = document.getElementById('post-photo-preview');
          if (preview) preview.innerHTML = `<img src="${photo}" alt="Vista previa" style="width:100%;border-radius:14px">`;
        });
      };
      reader.readAsDataURL(event.target.files[0]);
    }
    if (event.target.id === 'import-input' && event.target.files && event.target.files[0]) {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          if (!Store.importState(JSON.parse(String(reader.result)))) throw new Error('formato inválido');
          closeModal();
          toast('Datos importados');
        } catch (error) {
          toast('El archivo no contiene datos válidos de NutriPlan');
        }
      };
      reader.readAsText(event.target.files[0]);
    }
    if (event.target.id === 'food-photo-input' && event.target.files && event.target.files[0]) {
      const reader = new FileReader();
      reader.onload = () => {
        compressImage(String(reader.result), (photo) => {
          pendingFoodPhoto = photo;
          const preview = document.getElementById('food-photo-preview');
          if (preview) preview.innerHTML = `<img src="${photo}" alt="Vista previa del alimento">`;
        });
      };
      reader.readAsDataURL(event.target.files[0]);
    }
    if (event.target.id === 'photo-input' && event.target.files && event.target.files[0]) {
      const file = event.target.files[0];
      const reader = new FileReader();
      reader.onload = () => {
        compressImage(String(reader.result), (photo) => {
          Store.addPhoto(photo);
          openModal(UI.photo());
          render();
          toast('Foto guardada');
        });
      };
      reader.readAsDataURL(file);
    }
  });

  document.querySelectorAll('.tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      tab = btn.dataset.tab;
      location.hash = tab;
      render();
      window.scrollTo({ top: 0, behavior: 'instant' });
    });
  });

  window.addEventListener('hashchange', () => {
    const next = location.hash.slice(1);
    if (next === 'social') {
      tab = 'guia';
      guiaSubtab = 'comunidad';
      render();
    } else if (TABS.includes(next) && next !== tab) {
      tab = next;
      render();
    }
  });

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    if (!modalRoot.innerHTML) render();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    toast('¡NutriPlan instalada en tu dispositivo! 🎉');
    if (!modalRoot.innerHTML) render();
  });

  render();
  scheduleReminder();
  Store.initMedia().then(() => { if (!modalRoot.innerHTML) render(); });

  Store.hydrate().then((changed) => {
    if (changed) {
      selectedDate = keyOf(new Date());
      render();
      toast('Datos actualizados desde la nube');
    }
    if (!Store.state.profile.onboarded) startWizard(false);
    else if (Store.state.profile.askOnOpen !== false) startCheckin();
  });

  if (globalThis.Api && Api.enabled) {
    Api.health().then((health) => {
      if (health.ai) { aiMode = 'gemini'; render(); }
    }).catch(() => {});
  }

  if ('serviceWorker' in navigator) {
    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloading) return;
      reloading = true;
      window.location.reload();
    });
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js')
        .then((registration) => {
          swReady = true;
          if (registration.waiting) registration.waiting.postMessage('SKIP_WAITING');
        })
        .catch((error) => console.warn('Service worker no disponible:', error));
    });
  }
})();