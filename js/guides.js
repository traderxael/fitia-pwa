/* Hoja de ruta personalizada, hábitos saludables y consejos prácticos basados en evidencia. */
(function (global) {
  'use strict';

  const HEALTHY_HABITS = [
    { id: 'water', label: 'Hidratación', detail: 'Cubrir meta diaria de vasos de agua (2–2.5 L)', auto: 'water' },
    { id: 'steps', label: 'Movimiento NEAT', detail: 'Alcanzar meta de pasos diarios', auto: 'steps' },
    { id: 'produce', label: '5 porciones fruta/verdura', detail: 'Recomendación OMS (≥400 g/día)', auto: 'produce' },
    { id: 'fiber', label: 'Fibra suficiente', detail: 'Llegar a ≥25 g de fibra para salud digestiva y saciedad', auto: 'fiber' },
    { id: 'workout', label: 'Entreno o actividad física', detail: 'Fuerza 2–4×/sem + 150 min/sem cardio moderado', auto: 'workout' },
    { id: 'sleep', label: 'Sueño reparador (7–9 h)', detail: 'Regula el apetito (grelina/leptina) y la recuperación', auto: 'sleep' }
  ];

  function buildRoadmap(profile, proj) {
    const weight = Number(proj.current || profile.startWeight || 70);
    const height = Number(profile.height || 170);
    const age = Number(profile.age || 30);
    const sex = profile.sex || 'masculino';
    const activity = Number(profile.activity || 1.375);
    const bmr = Math.round(10 * weight + 6.25 * height - 5 * age + (sex === 'femenino' ? -161 : 5));
    const tdee = Math.round(bmr * activity);
    const hM = Math.max(1.2, height / 100);
    const bmi = Math.round((weight / (hM * hM)) * 10) / 10;
    const goalType = profile.goalType || (profile.targetWeight < profile.startWeight ? 'perdida' : profile.targetWeight > profile.startWeight ? 'ganancia' : 'mantenimiento');
    const waterLiters = Math.round((profile.waterGoal || 8) * 0.25 * 10) / 10;
    const stepsGoal = profile.stepsGoal || 8000;
    const trainDays = profile.trainDays || 3;

    let bmiNote = 'Rango saludable estándar';
    if (bmi < 18.5) bmiNote = 'Bajo peso de referencia (prioriza nutrición suficiente)';
    else if (bmi >= 25 && bmi < 30) bmiNote = 'Sobrepeso de referencia (ojo: no distingue masa muscular)';
    else if (bmi >= 30) bmiNote = 'IMC elevado (enfócate en déficit suave y pasos diarios)';

    const goalSteps = {
      perdida: [
        {
          n: '1', title: 'Déficit calórico suave y sostenible',
          body: `Tu gasto estimado (TDEE) ronda las ${tdee} kcal. Tu meta diaria es ${profile.targets.kcal} kcal para bajar ~${profile.weeklyRate || 0.5} kg/sem sin fatiga ni pérdida muscular.`
        },
        {
          n: '2', title: `Prioriza ${profile.targets.p} g de proteína + ${profile.targets.fiber || 25} g de fibra`,
          body: 'La proteína protege tu músculo y sacia mucho más. Apunta a 25–35 g por comida y llena medio plato con verduras (Método 50/25/25).'
        },
        {
          n: '3', title: `Entrena fuerza ${trainDays} días/semana`,
          body: 'La fuerza evita que el peso perdido sea músculo. Usa sobrecarga progresiva en la pestaña Entreno: registra cargas y supera tu sesión previa de a poco.'
        },
        {
          n: '4', title: `Suma ${stepsGoal.toLocaleString('es-ES')} pasos diarios (NEAT)`,
          body: 'Caminar más quema calorías sin disparar el hambre ni cansar las articulaciones. Si te estancas, subir 1.500 pasos suele funcionar mejor que recortar comida.'
        },
        {
          n: '5', title: `Duerme 7–9 h y toma ~${waterLiters} L de agua`,
          body: 'Dormir menos de 6 horas aumenta los antojos y la retención de líquidos. Un vaso de agua antes de cada comida mejora la saciedad.'
        },
        {
          n: '6', title: 'Mira la tendencia de 7–14 días, nunca un día aislado',
          body: 'El peso fluctúa ±1 kg por agua, sal y glucógeno. Pésate 2–4 veces por semana en ayunas y sigue la línea de tendencia en Progreso.'
        }
      ],
      ganancia: [
        {
          n: '1', title: 'Superávit controlado (volumen limpio)',
          body: `Con TDEE de ~${tdee} kcal y meta de ${profile.targets.kcal} kcal (+200–350 kcal), construyes músculo minimizando ganancia de grasa.`
        },
        {
          n: '2', title: `Alcanza ${profile.targets.p} g de proteína repartida en 3–4 tomas`,
          body: 'Distribuye proteína de calidad (pollo, huevo, pescado, lácteos, legumbres/soja) + carbohidratos suficientes para rendir entrenando.'
        },
        {
          n: '3', title: `Sobrecarga progresiva ${trainDays}–4 días/semana`,
          body: 'Sin estímulo mecánico, el exceso de calorías se vuelve grasa. Busca sumar 1 repetición o 1–2 kg cada 1–2 semanas en movimientos básicos.'
        },
        {
          n: '4', title: `Mantén ${stepsGoal.toLocaleString('es-ES')} pasos/día y salud cardiovascular`,
          body: 'No abandones el movimiento: caminar mejora sensibilidad a la insulina y recuperación entre sesiones.'
        },
        {
          n: '5', title: 'Recuperación: sueño (7–9 h) e hidratación',
          body: 'El músculo crece cuando descansas, no durante la serie. Deja 48 h antes de repetir el mismo grupo muscular pesado.'
        },
        {
          n: '6', title: 'Control quincenal en Progreso',
          body: 'Apunta a subir ~0.25–0.5 kg por semana y vigila la medida de cintura para validar que la ganancia sea magra.'
        }
      ],
      recomposicion: [
        {
          n: '1', title: 'Calorías cerca del mantenimiento con ligera precisión',
          body: `Tu meta de ${profile.targets.kcal} kcal (TDEE ~${tdee}) permite oxidar grasa gradualmente mientras ganas masa muscular.`
        },
        {
          n: '2', title: `Proteína alta (${profile.targets.p} g/día) y comida real`,
          body: 'Mantén alimentos mínimamente procesados (80%+), ≥25 g de fibra y verduras en almuerzo y cena.'
        },
        {
          n: '3', title: `Fuerza prioritaria (${trainDays} días/sem)`,
          body: 'La señal principal de recomposición es mejorar tus marcas en ejercicios compuestos (sentadillas, empujes, tracciones, bisagra de cadera).'
        },
        {
          n: '4', title: `NEAT constante (${stepsGoal.toLocaleString('es-ES')} pasos/día)`,
          body: 'Mantiene tu gasto calórico alto sin interferir con la recuperación muscular.'
        },
        {
          n: '5', title: 'Mide cintura y fotos además de la báscula',
          body: 'En recomposición el peso puede cambiar poco mientras baja la cintura y sube la fuerza. Usa Métricas y Fotos cada 2 semanas.'
        },
        {
          n: '6', title: 'Paciencia y consistencia de 8–12 semanas',
          body: 'Es el método más saludable y sostenible para mejorar composición corporal sin dietas extremas.'
        }
      ],
      mantenimiento: [
        {
          n: '1', title: 'Equilibrio energético y alimentación consciente',
          body: `Alrededor de ${profile.targets.kcal} kcal/día mantienes tu peso estable mientras mejoras energía, digestión y marcadores de salud.`
        },
        {
          n: '2', title: 'Regla 80/20 y Plato Saludable',
          body: '80% alimentos naturales (frutas, verduras, legumbres, proteínas magras, grasas buenas) y 20% flexibilidad social sin culpa.'
        },
        {
          n: '3', title: 'Meta OMS: ≥150 min cardio + ≥2 días de fuerza/semana',
          body: 'Esta combinación reduce drásticamente el riesgo metabólico, fortalece huesos y mejora el estado de ánimo.'
        },
        {
          n: '4', title: `Pasos diarios (${stepsGoal.toLocaleString('es-ES')}) + pausas activas`,
          body: 'Evita pasar más de 60 minutos seguidos sentado; caminar 10 minutos tras las comidas ayuda a controlar la glucosa.'
        },
        {
          n: '5', title: `Hidratación (${waterLiters} L) y sueño regular`,
          body: 'Acostarte y levantarte a horarios similares estabiliza hormonas y apetito.'
        },
        {
          n: '6', title: 'Seguimiento ligero',
          body: 'Usa el Score Nutricional y la racha semanal para mantener hábitos sin obsesionarte.'
        }
      ]
    };

    const personal = global.APP_PERSONAL && global.APP_PERSONAL.personalSteps ? global.APP_PERSONAL.personalSteps(profile) : [];
    const baseSteps = goalSteps[goalType] || goalSteps.mantenimiento;
    const whtr = profile.waist && height ? Math.round((profile.waist / height) * 100) / 100 : null;

    return {
      bmr,
      tdee,
      bmi,
      bmiNote,
      goalType,
      waterLiters,
      stepsGoal,
      trainDays,
      whtr,
      steps: [...baseSteps, ...personal]
    };
  }

  const ADVICE_TOPICS = [
    {
      id: 'plato',
      icon: '🥗',
      title: 'El Método del Plato Saludable (sin pesar todo)',
      tag: 'Nutrición práctica',
      summary: 'Cómo armar cualquier almuerzo o cena en 30 segundos.',
      points: [
        '½ plato de verduras y hortalizas (crudas o cocidas): aportan volumen, fibra y micronutrientes con muy pocas calorías.',
        '¼ plato de proteína magra (pollo, pescado, huevo, carne magra, tofu o legumbres): da saciedad y cuida el músculo.',
        '¼ plato de carbohidratos complejos (arroz integral, quinoa, papa, camote, pasta integral o frijoles).',
        '1 porción pequeña de grasa saludable: 1 cda de aceite de oliva, ¼–½ palta o un puñado chico de frutos secos.'
      ]
    },
    {
      id: 'estancamiento',
      icon: '📉',
      title: '¿Me estanqué en el peso? Protocolo paso a paso',
      tag: 'Control de peso',
      summary: 'Qué revisar antes de bajar calorías drásticamente.',
      points: [
        'Confirma 14 días reales: una semana sin bajar suele ser retención de agua (sal, entreno intenso, ciclo menstrual o poco sueño).',
        'Audita "calorías invisibles": aceites al cocinar, aderezos, bebidas, quesos o picoteos entre horas.',
        'Revisa tu NEAT: al hacer déficit el cuerpo se mueve menos sin que lo notes. Recupera tus 8.000+ pasos diarios.',
        'Usa el Chequeo Adaptativo en Progreso: si llevas ≥14 días constantes sin cambios, ajusta solo 100–150 kcal o suma +1.500 pasos.'
      ]
    },
    {
      id: 'sobrecarga',
      icon: '🏋️',
      title: 'Cómo mejorar tu físico con Sobrecarga Progresiva',
      tag: 'Entrenamiento',
      summary: 'El principio nº1 para ganar firmeza, fuerza y masa muscular.',
      points: [
        'Registra siempre tu sesión en Entreno: la app te mostrará cuánto levantaste la última vez.',
        'Cuando logres completar todas las series en el tope de repeticiones con buena técnica (ej. 3×12), sube un poco el peso (1–2,5 kg) la próxima semana.',
        'En casa sin pesas: progresa haciendo el movimiento más lento (3 seg bajando), subiendo repeticiones o pasando a variantes a una pierna/brazo.',
        'Descansa 60–120 segundos entre series exigentes: usar el temporizador integrado mejora el rendimiento real.'
      ]
    },
    {
      id: 'saciedad',
      icon: '🍎',
      title: 'Trucos reales para controlar el hambre en déficit',
      tag: 'Bienestar',
      summary: 'Adelgazar no debería sentirse como pasar hambre todo el día.',
      points: [
        'Incluye 25–35 g de proteína en el desayuno (ej. huevos + yogur griego o avena proteica): reduce antojos nocturnos.',
        'Prioriza fruta entera frente a jugos: masticar y la fibra natural disparan señales de saciedad.',
        'Alimentos de alta densidad nutricional y bajo aporte calórico: papa cocida, sopas de verduras, clara de huevo, frutos rojos, ensaladas crujientes.',
        'Evita calorías líquidas azucaradas (gaseosas, jugos comerciales, cafés con jarabes).'
      ]
    },
    {
      id: 'alertas',
      icon: '🩺',
      title: 'Salud primero: señales de alerta y límites seguros',
      tag: 'Seguridad',
      summary: 'Cuándo frenar, comer más o consultar a un profesional.',
      points: [
        'Nunca mantengas ingestas por debajo de 1.200 kcal (mujeres) o 1.500 kcal (hombres) salvo indicación médica.',
        'Señales de déficit excesivo: mareos, caída persistente de fuerza, irritabilidad extrema, frío constante, pérdida de ciclo menstrual o mal descanso.',
        'Si notas ansiedad o culpa al registrar comidas, tómate un descanso del conteo estricto y apóyate en hábitos y el Plato Saludable.',
        'Esta app es una herramienta educativa de registro; ante condiciones médicas (diabetes, tiroides, TCA, embarazo), consulta a un nutricionista o médico.'
      ]
    }
  ];

  global.APP_GUIDES = { HEALTHY_HABITS, buildRoadmap, ADVICE_TOPICS };
})(window);
