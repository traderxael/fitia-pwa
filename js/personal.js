/* Personalización: preguntas adaptadas a cada cuerpo → rutina y recomendaciones a medida. */
(function (global) {
  'use strict';

  const { EXERCISES } = global.APP_EXERCISES || { EXERCISES: [] };

  const INJURY_LABELS = { rodilla: 'Rodilla', espalda: 'Espalda baja', hombro: 'Hombro', muneca: 'Muñeca' };

  /* Articulaciones que carga cada ejercicio (para excluir según lesiones). */
  const EX_JOINTS = {
    'sentadilla-barra': ['rodilla', 'espalda'],
    'sentadilla-copa': ['rodilla'],
    'sentadilla-libre': ['rodilla'],
    'zancadas': ['rodilla'],
    'peso-muerto-rumano': ['espalda'],
    'prensa-piernas': ['rodilla'],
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

  function allowedExercise(ex, injuries) {
    if (!ex) return false;
    const active = (injuries || []).filter((i) => i && i !== 'ninguna');
    if (!active.length) return true;
    const joints = ex.joints || EX_JOINTS[ex.id] || [];
    return !joints.some((j) => active.includes(j));
  }

  const byId = (id) => EXERCISES.find((ex) => ex.id === id);

  /* Selecciona la base de ejercicios según lugar, equipo y experiencia. */
  function exercisePool(profile) {
    const place = profile.place || 'casa';
    const equip = profile.equipment || 'ninguno';
    const exp = profile.experience || 'principiante';
    const gym = place === 'gym' || place === 'ambos' || equip === 'gym';
    const homeW = equip === 'mancuernas' || equip === 'bandas';

    let ids;
    if (gym) {
      ids = exp === 'avanzado'
        ? ['sentadilla-barra', 'press-banca', 'peso-muerto-rumano', 'remo-barra', 'press-militar', 'hip-thrust', 'plancha']
        : exp === 'intermedio'
          ? ['sentadilla-copa', 'press-banca', 'jalon-pecho', 'peso-muerto-rumano', 'press-militar', 'plancha']
          : ['sentadilla-copa', 'press-banca', 'jalon-pecho', 'press-militar', 'plancha', 'puente-gluteo'];
    } else if (homeW) {
      ids = exp === 'avanzado'
        ? ['sentadilla-copa', 'press-inclinado', 'peso-muerto-rumano', 'remo-mancuerna', 'press-militar', 'zancadas', 'plancha']
        : ['sentadilla-copa', 'press-inclinado', 'remo-mancuerna', 'peso-muerto-rumano', 'press-militar', 'plancha'];
    } else {
      ids = exp === 'avanzado'
        ? ['sentadilla-libre', 'flexiones', 'zancadas', 'puente-gluteo', 'superman', 'plancha', 'dead-bug']
        : ['sentadilla-libre', 'flexiones', 'zancadas', 'puente-gluteo', 'plancha', 'dead-bug'];
    }
    return ids.map(byId).filter(Boolean);
  }

  /* Construye la rutina personalizada (respetando lesiones y tiempo por sesión). */
  function buildRoutine(profile) {
    const injuries = profile.injuries || ['ninguna'];
    const pool = exercisePool(profile).filter((ex) => allowedExercise(ex, injuries));
    const maxByTime = profile.sessionMin >= 60 ? 7 : profile.sessionMin >= 45 ? 6 : 5;
    let chosen = pool.slice(0, maxByTime);
    if (chosen.length < 3) {
      const fallbacks = ['plancha', 'dead-bug', 'puente-gluteo', 'movilidad-cadera']
        .map(byId).filter(Boolean)
        .filter((ex) => allowedExercise(ex, injuries) && !chosen.some((c) => c.id === ex.id));
      chosen = [...chosen, ...fallbacks].slice(0, 5);
    }
    const days = Number(profile.trainDays) || 3;
    const placeLabel = profile.place === 'gym' ? 'Gimnasio' : profile.place === 'ambos' ? 'Casa + Gym' : 'Casa';
    const expLabel = { principiante: 'Principiante', intermedio: 'Intermedio', avanzado: 'Avanzado' }[profile.experience] || 'Principiante';
    return {
      id: 'rt-personal',
      name: 'Rutina personalizada para ti',
      level: `${placeLabel} · ${expLabel}`,
      durationMin: days >= 4 ? 45 : 35,
      goal: `${days} días/sem · ${profile.sessionMin || 30} min/sesión · hecha a tu medida`,
      exercises: chosen.map((ex) => ex.id)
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
      out.push({ n: '★', title: 'Hipertensión: vigila el sodio', body: 'Prioriza comida casera, y reduce embutidos, salsas listas y ultraprocesados (la app los marca como NOVA 4). Sigue las indicaciones de tu médico.' });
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
      out.push({ n: '★', title: `Cuidado articular: ${names}`, body: 'Tu rutina personalizada evita ejercicios de alta carga en esas zonas. Si sientes dolor (no molestia muscular) al entrenar, salta el ejercicio y consulta a un fisioterapeuta; calienta 5–10 min siempre.' });
    }
    if (p.experience === 'principiante') {
      out.push({ n: '★', title: 'Empiezas: técnica antes que peso', body: 'Las primeras 2–3 semanas aprende el movimiento con cargas cómodas y deja 2–3 repeticiones sin llegar al fallo. La app guarda tus marcas y te avisa del PR.' });
    }
    return out;
  }

  global.APP_PERSONAL = { INJURY_LABELS, EX_JOINTS, allowedExercise, exercisePool, buildRoutine, personalSteps };
})(window);
