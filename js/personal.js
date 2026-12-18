/* Personalización: preguntas adaptadas a cada cuerpo → rutina y recomendaciones a medida. */
(function (global) {
  'use strict';

  const { EXERCISES } = global.APP_EXERCISES || { EXERCISES: [] };

  const INJURY_LABELS = {
    rodilla: 'Rodilla', caderas: 'Caderas', espalda: 'Espalda / hernia', brazos: 'Brazos y hombros',
    saltar: 'No puedo saltar', hombro: 'Hombro', muneca: 'Muñeca'
  };

  /* Qué articulaciones carga cada ejercicio (para excluir según problemas de salud). */
  const EX_JOINTS = {
    'sentadilla-barra': ['rodilla', 'espalda', 'cadera'],
    'sentadilla-copa': ['rodilla', 'cadera'],
    'sentadilla-libre': ['rodilla', 'cadera'],
    'zancadas': ['rodilla', 'cadera'],
    'peso-muerto-rumano': ['espalda', 'cadera'],
    'hip-thrust': ['cadera'],
    'puente-gluteo': ['cadera'],
    'prensa-piernas': ['rodilla', 'cadera'],
    'flexiones': ['hombro', 'muneca'],
    'press-banca': ['hombro', 'muneca'],
    'press-inclinado': ['hombro', 'muneca'],
    'aperturas': ['hombro'],
    'remo-barra': ['espalda'],
    'jalon-pecho': ['hombro'],
    'dominadas': ['hombro', 'muneca'],
    'superman': ['espalda'],
    'press-militar': ['hombro', 'muneca'],
    'elevaciones-laterales': ['hombro'],
    'face-pull': ['hombro'],
    'curl-biceps': ['muneca'],
    'fondos-banco': ['hombro', 'muneca'],
    'triceps-polea': ['muneca'],
    'crunch-bicicleta': ['espalda']
  };

  /* Cada opción del cuestionario bloquea ciertas articulaciones. */
  const INJURY_JOINTS = {
    rodilla: ['rodilla'],
    caderas: ['cadera'],
    espalda: ['espalda'],
    brazos: ['hombro', 'muneca'],
    hombro: ['hombro'],
    muneca: ['muneca'],
    saltar: []
  };

  /* Áreas de enfoque → músculos priorizados en la rutina. */
  const FOCUS_MUSCLES = {
    completo: null,
    pecho: ['Pecho'],
    espalda: ['Espalda'],
    brazos: ['Brazos'],
    hombros: ['Hombros'],
    abdominales: ['Core'],
    piernas: ['Piernas'],
    gluteos: ['Glúteos']
  };

  function blockedJoints(injuries) {
    const out = new Set();
    (injuries || []).forEach((i) => { (INJURY_JOINTS[i] || []).forEach((j) => out.add(j)); });
    return out;
  }

  function allowedExercise(ex, injuries) {
    if (!ex) return false;
    const active = (injuries || []).filter((i) => i && i !== 'ninguna');
    if (!active.length) return true;
    const joints = ex.joints || EX_JOINTS[ex.id] || [];
    const blocked = blockedJoints(active);
    return !joints.some((j) => blocked.has(j));
  }

  /* Actividades de cardio contraindicadas según el problema de salud marcado. */
  function cardioAllowed(activity, injuries) {
    const active = injuries || [];
    if (!activity) return true;
    if (active.includes('saltar') && (activity.id === 'cuerda' || activity.id === 'deporte')) return false;
    if (active.includes('rodilla') && activity.id === 'trote') return false;
    return true;
  }

  const byId = (id) => EXERCISES.find((ex) => ex.id === id);

  /* Base de ejercicios disponible según lugar y equipo. */
  function exercisePool(profile) {
    const place = profile.place || 'casa';
    const equip = profile.equipment || 'ninguno';
    const gym = place === 'gym' || place === 'ambos' || equip === 'gym';
    const hasDumbbells = gym || equip === 'mancuernas' || equip === 'bandas';
    const exp = profile.experience || 'principiante';
    const heavyBeginners = ['sentadilla-barra', 'peso-muerto-rumano', 'remo-barra', 'dominadas'];
    return EXERCISES.filter((ex) => {
      if (exp === 'principiante' && heavyBeginners.includes(ex.id)) return false;
      if (ex.equipment === 'Peso corporal') return true;
      if (ex.equipment === 'Mancuernas') return hasDumbbells;
      return gym; // Barra o Máquina
    });
  }

  /* Construye la rutina personalizada: respeta lesiones, equipo, tiempo y áreas de enfoque. */
  function buildRoutine(profile) {
    const injuries = profile.injuries || ['ninguna'];
    const pool = exercisePool(profile).filter((ex) => allowedExercise(ex, injuries));
    const maxByTime = profile.sessionMin >= 60 ? 7 : profile.sessionMin >= 45 ? 6 : 5;
    const areas = (profile.focusAreas || []).filter((a) => a && a !== 'completo');
    const focusMuscles = new Set();
    areas.forEach((a) => (FOCUS_MUSCLES[a] || []).forEach((m) => focusMuscles.add(m)));

    const focusEx = pool.filter((ex) => focusMuscles.has(ex.muscle));
    const restEx = pool.filter((ex) => !focusMuscles.has(ex.muscle));
    const picks = [];
    const usedMuscles = new Set();

    function take(list, limit, allowSameMuscle) {
      for (const ex of list) {
        if (picks.length >= limit) break;
        if (picks.includes(ex)) continue;
        if (!allowSameMuscle && usedMuscles.has(ex.muscle)) continue;
        picks.push(ex);
        usedMuscles.add(ex.muscle);
      }
    }

    if (areas.length && focusEx.length) {
      const quota = Math.min(maxByTime - 2, Math.max(2, Math.ceil(maxByTime / 2)));
      take(focusEx, quota, false);
      if (picks.length < quota) take(focusEx, quota, true);
    }
    take(restEx, maxByTime, false);
    if (picks.length < maxByTime) take(focusEx, maxByTime, true);
    if (picks.length < maxByTime) take(restEx, maxByTime, true);

    if (picks.length < 3) {
      const fallbacks = ['plancha', 'dead-bug', 'puente-gluteo', 'movilidad-cadera']
        .map(byId).filter(Boolean)
        .filter((ex) => allowedExercise(ex, injuries) && !picks.includes(ex));
      fallbacks.forEach((ex) => { if (picks.length < 4) picks.push(ex); });
    }

    const days = Number(profile.trainDays) || 3;
    const placeLabel = profile.place === 'gym' ? 'Gimnasio' : profile.place === 'ambos' ? 'Casa + Gym' : 'Casa';
    const expLabel = { principiante: 'Principiante', intermedio: 'Intermedio', avanzado: 'Avanzado' }[profile.experience] || 'Principiante';
    const focusLabel = areas.length ? ` · Enfoque: ${areas.join(', ')}` : '';
    return {
      id: 'rt-personal',
      name: 'Rutina personalizada para ti',
      level: `${placeLabel} · ${expLabel}`,
      durationMin: days >= 4 ? 45 : 35,
      goal: `${days} días/sem · ${profile.sessionMin || 30} min/sesión${focusLabel}`,
      exercises: picks.map((ex) => ex.id)
    };
  }

  /* Pasos extra de la hoja de ruta según las respuestas del cuestionario. */
  function personalSteps(profile) {
    const p = profile || {};
    const conds = p.conditions || [];
    const out = [];

    if (conds.includes('embarazo')) {
      out.push({ n: '★', title: 'Embarazo / lactancia: prioridad a tu energía', body: 'Tus calorías se fijan en mantenimiento y no proponemos déficit. Valida cualquier ajuste con tu médico o matrona; el objetivo aquí es nutrirte y moverte con seguridad.' });
    }
    if (conds.includes('tca')) {
      out.push({ n: '★', title: 'Historial de trastorno alimentario: registro sin obsesión', body: 'No usamos déficit agresivo ni conteo culpabilizante. Prioriza hábitos (Plato Saludable, pasos, sueño). Si contar calorías te genera malestar, apóyate en un psicólogo o nutricionista especializado.' });
    }
    if (conds.includes('hipertension')) {
      out.push({ n: '★', title: 'Hipertensión: vigila el sodio', body: 'Prioriza comida casera y reduce embutidos, salsas listas y ultraprocesados (la app los marca como NOVA 4). Sigue las indicaciones de tu médico.' });
    }
    if (conds.includes('diabetes')) {
      out.push({ n: '★', title: 'Diabetes / resistencia a la insulina: orden en los hidratos', body: 'Elige carbohidratos integrales acompañados de proteína y vegetales en el mismo plato; evita bebidas azucaradas y respeta tu tratamiento y controles.' });
    }
    if (conds.includes('tiroides')) {
      out.push({ n: '★', title: 'Tiroides: constancia antes que la báscula', body: 'Tu metabolismo puede variar. Mira la tendencia de 14 días (no un día aislado) y revisa tu tratamiento con tu endocrino.' });
    }
    if (p.sleepHours === 'menos6') {
      out.push({ n: '★', title: 'Duermes poco (<6 h): arréglalo primero', body: 'Dormir poco sube la grelina (hambre) y baja la leptina (saciedad). Intenta ganar 30–60 min de sueño antes de tocar las calorías: notarás menos hambre y más fuerza.' });
    } else if (p.sleepHours === '6a7') {
      out.push({ n: '★', title: 'Sueño algo corto (6–7 h)', body: 'Acercarte a 7–9 h es el ajuste más rentable para controlar el apetito y recuperar de los entrenos.' });
    }
    if (p.sedentary) {
      out.push({ n: '★', title: 'Trabajas sentado: rompe el sedentarismo', body: 'Levántate 2–3 min cada hora y camina 10 min después de comer: mejora la glucosa y suma NEAT (gasto diario) sin esfuerzo extra.' });
    }
    if (p.stress === 'alto') {
      out.push({ n: '★', title: 'Estrés alto: cuida el cortisol', body: 'El estrés sostenido favorece la retención de líquidos y los antojos. Respira 5 min al día, camina al aire libre y evita déficits agresivos.' });
    }
    const diet = p.diet || 'ninguna';
    if (diet === 'vegano' || diet === 'vegetariano') {
      const dietName = diet === 'vegano' ? 'vegana' : 'vegetariana';
      out.push({ n: '★', title: `Dieta ${dietName}: proteína completa`, body: 'Combina legumbres + cereales (lentejas con arroz, garbanzos con quinoa), añade tofu o tempeh (o huevo/lácteos si eres vegetariano/a) y vigila B12, hierro y omega-3.' });
    }
    if (diet === 'sin gluten') {
      out.push({ n: '★', title: 'Sin gluten: revisa etiquetas', body: 'Elige alimentos naturalmente sin gluten (arroz, patata, carnes y pescados frescos, frutas, verduras) y certifica la avena y los procesados.' });
    }
    if (diet === 'sin lactosa') {
      out.push({ n: '★', title: 'Sin lactosa: calcio asegurado', body: 'Toma bebidas con calcio añadido, sardinas con espina, tofu y frutos secos; revisa que lácteos y yogures sean sin lactosa.' });
    }
    const injuries = (p.injuries || []).filter((i) => i && i !== 'ninguna');
    if (injuries.length) {
      const names = injuries.map((i) => INJURY_LABELS[i] || i).join(', ');
      const extra = injuries.includes('saltar') ? ' También filtramos las actividades de impacto (cuerda y deportes de salto).' : '';
      out.push({ n: '★', title: `Cuidado articular: ${names}`, body: `Tu rutina personalizada evita ejercicios de alta carga en esas zonas. Si sientes dolor (no molestia muscular) al entrenar, salta el ejercicio y consulta a un fisioterapeuta; calienta 5–10 min siempre.${extra}` });
    }
    if (p.experience === 'principiante') {
      out.push({ n: '★', title: 'Empiezas: técnica antes que peso', body: 'Las primeras 2–3 semanas aprende el movimiento con cargas cómodas y deja 2–3 repeticiones sin llegar al fallo. La app guarda tus marcas y te avisa del PR.' });
    }
    const focus = (p.focusAreas || []).filter((a) => a && a !== 'completo');
    if (focus.length) {
      out.push({ n: '★', title: `Enfoque: ${focus.join(', ')}`, body: 'Tu rutina personalizada da prioridad a esas zonas. Entrena sin prisa: la sobrecarga progresiva (subir un poquito cada semana) es lo que cambia el cuerpo.' });
    }
    return out;
  }

  global.APP_PERSONAL = { INJURY_LABELS, EX_JOINTS, INJURY_JOINTS, FOCUS_MUSCLES, allowedExercise, cardioAllowed, exercisePool, buildRoutine, personalSteps };
})(window);
