/* Biblioteca de ejercicios, rutinas científicas y actividades cardio (METs). */
(function (global) {
  'use strict';

  const EXERCISES = [
    // Piernas & Glúteos
    { id: 'sentadilla-barra', name: 'Sentadilla con barra', muscle: 'Piernas', type: 'fuerza', equipment: 'Barra', met: 6.0, defaultSets: 4, defaultReps: 8, restSec: 120, tip: 'Pecho alto, rodillas siguen la punta del pie y baja controlado.' },
    { id: 'sentadilla-copa', name: 'Sentadilla goblet (mancuerna)', muscle: 'Piernas', type: 'fuerza', equipment: 'Mancuernas', met: 5.5, defaultSets: 3, defaultReps: 12, restSec: 90, tip: 'Sostén el peso pegado al pecho y mantén la espalda neutra.' },
    { id: 'sentadilla-libre', name: 'Sentadilla corporal', muscle: 'Piernas', type: 'fuerza', equipment: 'Peso corporal', met: 5.0, defaultSets: 3, defaultReps: 15, restSec: 60, tip: 'Ideal para casa: controla 2 segundos la bajada.' },
    { id: 'zancadas', name: 'Zancadas / Estocadas alternas', muscle: 'Piernas', type: 'fuerza', equipment: 'Mancuernas', met: 5.5, defaultSets: 3, defaultReps: 10, restSec: 75, tip: 'Paso firme, torso estable y empuja desde el talón delantero.' },
    { id: 'peso-muerto-rumano', name: 'Peso muerto rumano', muscle: 'Glúteos', type: 'fuerza', equipment: 'Mancuernas', met: 5.8, defaultSets: 3, defaultReps: 10, restSec: 90, tip: 'Empuja la cadera hacia atrás manteniendo las rodillas semirrígidas.' },
    { id: 'hip-thrust', name: 'Hip thrust / Puente de glúteo', muscle: 'Glúteos', type: 'fuerza', equipment: 'Barra', met: 5.2, defaultSets: 4, defaultReps: 10, restSec: 90, tip: 'Sube apretando glúteos 1 segundo arriba sin arquear la lumbar.' },
    { id: 'puente-gluteo', name: 'Puente de glúteo en suelo', muscle: 'Glúteos', type: 'fuerza', equipment: 'Peso corporal', met: 4.0, defaultSets: 3, defaultReps: 15, restSec: 60, tip: 'Talones cerca del glúteo y pausa de 2 segundos arriba.' },
    { id: 'prensa-piernas', name: 'Prensa de piernas', muscle: 'Piernas', type: 'fuerza', equipment: 'Máquina', met: 5.5, defaultSets: 3, defaultReps: 12, restSec: 90, tip: 'No bloquees las rodillas arriba ni despegues el sacro del respaldo.' },
    { id: 'gemelos', name: 'Elevación de talones (gemelos)', muscle: 'Piernas', type: 'fuerza', equipment: 'Peso corporal', met: 3.5, defaultSets: 3, defaultReps: 15, restSec: 45, tip: 'Rango completo arriba y abajo con pausa.' },

    // Pecho
    { id: 'flexiones', name: 'Flexiones de brazos', muscle: 'Pecho', type: 'fuerza', equipment: 'Peso corporal', met: 5.2, defaultSets: 3, defaultReps: 12, restSec: 75, tip: 'Cuerpo recto como tabla, codos a ~45° del torso.' },
    { id: 'press-banca', name: 'Press de banca', muscle: 'Pecho', type: 'fuerza', equipment: 'Barra', met: 5.8, defaultSets: 4, defaultReps: 8, restSec: 120, tip: 'Escápulas retraídas, baja controlado hasta rozar el pecho.' },
    { id: 'press-inclinado', name: 'Press inclinado con mancuernas', muscle: 'Pecho', type: 'fuerza', equipment: 'Mancuernas', met: 5.5, defaultSets: 3, defaultReps: 10, restSec: 90, tip: 'Banco a 30°, controla la bajada y empuja sin chocar pesas.' },
    { id: 'aperturas', name: 'Aperturas con mancuernas', muscle: 'Pecho', type: 'fuerza', equipment: 'Mancuernas', met: 4.5, defaultSets: 3, defaultReps: 12, restSec: 60, tip: 'Ligera flexión de codos, siente el estiramiento en el pecho.' },

    // Espalda
    { id: 'remo-mancuerna', name: 'Remo con mancuerna a un brazo', muscle: 'Espalda', type: 'fuerza', equipment: 'Mancuernas', met: 5.2, defaultSets: 3, defaultReps: 10, restSec: 75, tip: 'Lleva el codo hacia la cadera sin rotar el tronco.' },
    { id: 'remo-barra', name: 'Remo con barra', muscle: 'Espalda', type: 'fuerza', equipment: 'Barra', met: 5.8, defaultSets: 4, defaultReps: 8, restSec: 105, tip: 'Espalda neutra inclinada, tira hacia el abdomen bajo.' },
    { id: 'jalon-pecho', name: 'Jalón al pecho en polea', muscle: 'Espalda', type: 'fuerza', equipment: 'Máquina', met: 5.0, defaultSets: 3, defaultReps: 10, restSec: 90, tip: 'Baja los hombros primero y lleva la barra hacia la clavícula.' },
    { id: 'dominadas', name: 'Dominadas / Australiano en barra baja', muscle: 'Espalda', type: 'fuerza', equipment: 'Peso corporal', met: 6.2, defaultSets: 3, defaultReps: 8, restSec: 105, tip: 'Controla el descenso sin balanceo.' },
    { id: 'superman', name: 'Extensiones lumbares (Superman)', muscle: 'Espalda', type: 'fuerza', equipment: 'Peso corporal', met: 3.5, defaultSets: 3, defaultReps: 12, restSec: 45, tip: 'Movimiento suave, enfocado en activar espalda baja y glúteos.' },

    // Hombros
    { id: 'press-militar', name: 'Press militar con mancuernas', muscle: 'Hombros', type: 'fuerza', equipment: 'Mancuernas', met: 5.2, defaultSets: 3, defaultReps: 10, restSec: 90, tip: 'Activa el abdomen para no arquear la espalda baja.' },
    { id: 'elevaciones-laterales', name: 'Elevaciones laterales', muscle: 'Hombros', type: 'fuerza', equipment: 'Mancuernas', met: 4.0, defaultSets: 3, defaultReps: 14, restSec: 60, tip: 'Sube hasta altura del hombro guiando con los codos.' },
    { id: 'face-pull', name: 'Face pull (salud de hombro)', muscle: 'Hombros', type: 'fuerza', equipment: 'Máquina', met: 4.0, defaultSets: 3, defaultReps: 15, restSec: 60, tip: 'Tira hacia la frente rotando los puños hacia atrás.' },

    // Brazos
    { id: 'curl-biceps', name: 'Curl de bíceps con mancuernas', muscle: 'Brazos', type: 'fuerza', equipment: 'Mancuernas', met: 4.0, defaultSets: 3, defaultReps: 12, restSec: 60, tip: 'Codos fijos al costado, sin balancear la espalda.' },
    { id: 'fondos-banco', name: 'Fondos de tríceps en banco', muscle: 'Brazos', type: 'fuerza', equipment: 'Peso corporal', met: 4.5, defaultSets: 3, defaultReps: 12, restSec: 60, tip: 'Hombros lejos de las orejas y baja hasta ~90°.' },
    { id: 'triceps-polea', name: 'Extensión de tríceps en polea', muscle: 'Brazos', type: 'fuerza', equipment: 'Máquina', met: 4.0, defaultSets: 3, defaultReps: 12, restSec: 60, tip: 'Extiende por completo manteniendo los codos pegados al torso.' },

    // Core & Movilidad
    { id: 'plancha', name: 'Plancha abdominal (segundos como reps)', muscle: 'Core', type: 'fuerza', equipment: 'Peso corporal', met: 3.8, defaultSets: 3, defaultReps: 40, restSec: 45, tip: 'Aprieta abdomen y glúteos, respira fluido sin hundir la cadera.' },
    { id: 'dead-bug', name: 'Dead bug (core profundo)', muscle: 'Core', type: 'fuerza', equipment: 'Peso corporal', met: 3.5, defaultSets: 3, defaultReps: 12, restSec: 45, tip: 'Pega la zona lumbar al suelo mientras extiendes brazo y pierna contraria.' },
    { id: 'crunch-bicicleta', name: 'Abdominales bicicleta controlados', muscle: 'Core', type: 'fuerza', equipment: 'Peso corporal', met: 4.2, defaultSets: 3, defaultReps: 16, restSec: 45, tip: 'Rota el torso, no tires del cuello.' },
    { id: 'movilidad-cadera', name: 'Movilidad de cadera y columna (10 min)', muscle: 'Movilidad', type: 'movilidad', equipment: 'Peso corporal', met: 2.8, defaultSets: 2, defaultReps: 10, restSec: 30, tip: 'Movimientos amplios y respiración nasal tranquila.' }
  ];

  const CARDIO_ACTIVITIES = [
    { id: 'caminata', name: 'Caminata rápida', emoji: '🚶', met: 4.3, tip: 'Ideal para sumar NEAT y cuidar articulaciones.' },
    { id: 'trote', name: 'Trote / Running', emoji: '🏃', met: 8.3, tip: 'Ritmo donde puedas hablar frases cortas en Zona 2.' },
    { id: 'bici', name: 'Bicicleta / Spinning', emoji: '🚴', met: 6.8, tip: 'Excelente cardio de bajo impacto articular.' },
    { id: 'natacion', name: 'Natación', emoji: '🏊', met: 7.0, tip: 'Trabajo cardiovascular y muscular completo.' },
    { id: 'cuerda', name: 'Saltar la cuerda / HIIT', emoji: '⚡', met: 9.8, tip: 'Bloques cortos de 20-40 s con recuperación.' },
    { id: 'eliptica', name: 'Elíptica / Escaladora', emoji: '🪜', met: 5.5, tip: 'Constante 20-40 min sin impacto.' },
    { id: 'yoga', name: 'Yoga / Estiramientos activos', emoji: '🧘', met: 3.0, tip: 'Mejora movilidad, recuperación y estrés.' },
    { id: 'deporte', name: 'Fútbol / Pádel / Deporte', emoji: '⚽', met: 7.2, tip: 'Cardio intermitente divertido y social.' }
  ];

  const ROUTINES = [
    {
      id: 'rt-casa-fullbody',
      name: 'Casa Sin Equipo (Full Body)',
      level: 'Principiante / Intermedio',
      durationMin: 30,
      goal: 'Salud, tonificación y quema calórica',
      exercises: ['sentadilla-libre', 'flexiones', 'puente-gluteo', 'zancadas', 'superman', 'plancha']
    },
    {
      id: 'rt-gym-fullbody',
      name: 'Fuerza Full Body (3 días/sem)',
      level: 'Base científica recomendada',
      durationMin: 45,
      goal: 'Preservar/ganar músculo y fuerza global',
      exercises: ['sentadilla-copa', 'press-banca', 'jalon-pecho', 'peso-muerto-rumano', 'press-militar', 'plancha']
    },
    {
      id: 'rt-torso',
      name: 'Torso Completo (Empuje + Tirón)',
      level: 'Intermedio',
      durationMin: 50,
      goal: 'Espalda, pecho, hombros y brazos',
      exercises: ['press-inclinado', 'remo-mancuerna', 'press-militar', 'jalon-pecho', 'elevaciones-laterales', 'curl-biceps', 'triceps-polea']
    },
    {
      id: 'rt-pierna',
      name: 'Pierna y Glúteo Sólido',
      level: 'Intermedio',
      durationMin: 50,
      goal: 'Fuerza inferior y metabolismo',
      exercises: ['sentadilla-barra', 'peso-muerto-rumano', 'hip-thrust', 'zancadas', 'gemelos', 'dead-bug']
    },
    {
      id: 'rt-core-movilidad',
      name: 'Recuperación Activa: Core & Movilidad',
      level: 'Todos los niveles',
      durationMin: 25,
      goal: 'Postura, abdomen profundo y descanso activo',
      exercises: ['movilidad-cadera', 'dead-bug', 'plancha', 'puente-gluteo', 'crunch-bicicleta']
    }
  ];

  async function searchWger(query) {
    const clean = String(query || '').trim();
    if (clean.length < 2) return [];
    const url = `https://wger.de/api/v2/exercise/search/?term=${encodeURIComponent(clean)}&language=es&format=json`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    try {
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      const items = Array.isArray(data.suggestions) ? data.suggestions : [];
      return items.slice(0, 10).map((s) => ({
        id: 'wger-' + (s.data?.base_id || s.data?.id || Date.now() + Math.random().toString(36).slice(2, 6)),
        name: String(s.value || s.data?.name || 'Ejercicio').slice(0, 60),
        muscle: String(s.data?.category || 'General'),
        type: 'fuerza',
        equipment: 'Gimnasio / Libre',
        met: 5.0,
        defaultSets: 3,
        defaultReps: 10,
        restSec: 90,
        tip: 'Ejercicio importado de wger. Registra peso y repeticiones con buena técnica.',
        source: 'wger'
      }));
    } finally {
      clearTimeout(timer);
    }
  }

  global.APP_EXERCISES = { EXERCISES, CARDIO_ACTIVITIES, ROUTINES, searchWger };
})(window);
