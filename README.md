# NutriPlan 🥗🏋️⚖️

PWA saludable de **nutrición, entrenamiento y control de peso** — inspirada en Fitia, pensada para usarse de verdad en el celular: registrar lo que comes, entrenar con sobrecarga progresiva, controlar tu peso real y seguir una hoja de ruta con hábitos basados en evidencia.

**URL pública (GitHub Pages):** https://traderxael.github.io/fitia-pwa/

## Qué hace de verdad

### 🍽️ Plan (registro de alimentación real)
- **78 alimentos locales verificados** con unidades reales (unidad, rebanada, porción, taza, cucharada…), calorías, macros, **fibra**, azúcar, sodio y grado NOVA.
- **Buscador online en Open Food Facts** (gratis, sin API key): millones de productos con **Nutri-Score**, NOVA y foto.
- **Escáner de código de barras** con `BarcodeDetector` (cámara directa en Android/Chrome) + ingreso manual del código.
- **Crea tus propios alimentos/recetas** con foto opcional y valores por porción.
- Cantidades en unidades (no solo gramos), vista previa de macros, favoritos, recientes y copiar comida de ayer.
- Agua, pasos (NEAT), calorías activas, cierre del día y 4 plantillas de comidas saludables listas para sumar.

### 🏋️ Entreno (fitness de verdad)
- **5 rutinas guiadas** (casa full body, fuerza 3 días, torso, pierna/glúteo, recuperación activa) + rutinas personalizadas.
- **Algoritmo de sobrecarga progresiva**: cada ejercicio arranca con tu última sesión (peso, reps y 1RM estimado) y te reta a superarla.
- Temporizador de descanso (60/90/120 s, ±15 s, alerta al terminar), series editables, volumen de entrenamiento y detección de récords personales (🏆 PR).
- Cardio con cálculo por METs reales según tu peso, historial y objetivo semanal OMS (150 min activos + días de fuerza).
- Biblioteca local de 28 ejercicios con técnica + búsqueda online en **wger** (gratis, CORS abierto).

### 📈 Progreso (peso y métricas saludables)
- Peso con **tendencia suavizada (EMA)** para no volverse loco con la fluctuación diaria, línea de goal, semanas restantes y ETA.
- **Coach adaptativo semanal**: compara tu tendencia real de 14 días contra tu meta y sugiere ajustes seguros de calorías (±120 kcal) o subir NEAT.
- **Score Nutricional Saludable** diario (calorías, proteína, fibra, frutas/verduras, agua, movimiento, penalización por ultraprocesados).
- Fotos de progreso (IndexedDB, sin reventar localStorage), métricas corporales, gráficas de 14 días e imagen para compartir.

### 🧭 Guía (mi ruta + consejos + comunidad)
- **Cuestionario de personalización de 8 pasos** al empezar (y rehacerlo desde Ajustes → *Recalcular*): género (Hombre / Mujer / Otro), objetivo (Ganar Músculo / Perder Peso / Verse Mejor / Mantenerse en Forma), **motivación** (salud, apariencia, estrés, apoyo social, disfrute), nivel de fitness, **áreas de enfoque** (cuerpo completo, pecho, espalda, brazos, hombros, abdominales, piernas, glúteos), **ruedas** de edad, altura (cm/ft), peso y peso objetivo (kg/lbs), cintura/cadera opcionales, nivel de actividad, días/sesiones, lugar y equipo, **problemas de salud** (rodilla, caderas, espalda o hernia, brazos y hombros, no puedo saltar), sueño, estrés, sedentarismo, pasos, comidas al día, dieta, alergias, alimentos favoritos y condiciones médicas.
- **Check-in rápido de 4 pasos CADA VEZ que abres la app** (prefijado con tus últimos datos, solo revisas/confirmas o cambias lo que haga falta): ① género + edad · ② altura + peso actual + peso objetivo (ruedas, cm/ft y kg/lbs) · ③ objetivo + motivación · ④ nivel de actividad → **Guardar y continuar** recalcula calorías, macros y pasos al momento y registra tu peso del día, conservando todo tu historial, dieta, lesiones y logros. Botón **«Ahora no · usar mis datos guardados»** y opción en Ajustes 🔁 *«Preguntar cada vez que abro la app: SÍ/NO»*.
- Con esas respuestas la app **adapta de verdad**: calcula calorías/macros (incluye sexo «Otro»), arma una **rutina personalizada** con prioridad a tus áreas de enfoque y sin ejercicios que carguen tus lesiones, **filtra los alimentos por tu dieta** (vegano, vegetariano, sin gluten, sin lactosa), muestra solo tus comidas al día, pone en favoritos lo que te gusta y **añade pasos extra a tu hoja de ruta** (sueño, sedentarismo, hipertensión, diabetes, tiroides, embarazo, TCA, lesiones, enfoque, dieta…).
- Con embarazo/lactancia o historial de TCA el plan pasa a **mantenimiento** sin déficit, con avisos de seguridad.
- Perfil metabólico real (BMR, TDEE, IMC, cintura/altura, grasa corporal estimada) y **hoja de ruta de 6 pasos + pasos personalizados**.

### 🎮 Modo juego: niveles, XP, misiones y logros (gamificación)
- **XP por hábitos saludables** (tope diario de 120 XP): 3 comidas registradas (+15), proteína ≥85% (+10), fibra (+10), 5 frutas/verduras (+8), agua (+8), pasos (+10), entreno de fuerza (+20), cardio 20 min (+12), sueño 7–9 h (+10), cerrar el día (+10). **Los logros dan +25 XP cada uno.**
- **Niveles y títulos**: 1 Recluta → 2 Aprendiz → 3 Explorador → 4 Cazador de Hábitos → 5 Guerrero Saludable → 6 Guardián → 7 Atleta → 8 Campeón → 9 Maestro → 10 Leyenda → … **Etapas**: 🌱 Inicio, 🔥 Constancia, ⚔️ Fuerza, 🏆 Maestría, 👑 Leyenda. Barra de XP, subida de nivel con **banner y confeti** (no bloqueante, no interrumpe).
- **3 misiones diarias** rotatorias con barra de progreso (ej. proteína ≥85%, agua, cardio, pasos…).
- **18 logros** (Primer bocado, Primer entreno, Récord personal, Racha de 3 / 7 / 30 días, Caminante 10k pasos, Cinco al día, Fibra amiga, Bien hidratado, Día de diez ≥80, Primer pesaje, Antes y después, Nivel 5 / 10, Mil de experiencia, Diez batallas, Cocinero) + galería de **12 títulos** por nivel.
- Dónde se ve: tira de nivel en **Plan** (LV + título + etapa + XP de hoy + racha 🔥), tarjeta de jugador en **Progreso**, y modal completo de misiones/logros/títulos tocando la tira o «Ver misiones y logros».
- **Diseño responsable**: el juego premia hábitos completos, no restricción extrema; el XP está topado por día y nunca penaliza registrar comida de más. Referencias: meta-análisis de gamificación en actividad física (insignias 72%, niveles 50% — Mazeas et al., JMIR 2022), revisión de apps de fitness gamificadas (Cotton et al., Am J Health Promot 2018), rachas intactas aumentan la conducta — JCR 2022; base de autoeficacia y competencia (teoría de autodeterminación: autonomía, competencia, relación); cribado de salud inspirado en **PAR-Q+** (CSEP) y ACSM.
- **Checklist de hábitos saludables** de hoy: agua, pasos, 5 frutas/verduras, fibra ≥25 g, entreno, sueño 7–9 h.
- Guías prácticas: Método del Plato Saludable 50/25/25, protocolo anti-estancamiento, saciedad en déficit, sobrecarga progresiva y **señales de alerta médica**.
- Comunidad con historias, publicaciones propias con foto, likes, comentarios, seguir y buscar.

### 🧠 Coach
- Coach local por reglas (offline) que analiza tu día real y puede **agregar, reemplazar o deshacer** alimentos/entrenos en tu plan.
- Con `AI_API_KEY` (Gemini, tarifa gratuita) en el backend, responde con IA contextual respetando los ids reales de alimentos.

### 📲 Descargable en el celular (PWA real)
- Instalable en **Android** (botón "Instalar app", `beforeinstallprompt`) e **iOS** (guía visual: Compartir → Agregar a pantalla de inicio).
- Funciona **offline** completo vía Service Worker: app, 78 alimentos, rutinas, guía y todo lo registrado.
- Fotos y datos en localStorage + IndexedDB: nada se pierde sin internet. Sin cuenta obligatoria.

## Seguridad metabólica incorporada
- Metas calculadas con **Mifflin-St Jeor** y pisos seguros de calorías (1.200 mujeres / 1.500 hombres).
- Proteína por kg según objetivo (1.6–2.0 g/kg), fibra ≥25 g, ritmo máximo 0.75 kg/semana y avisos si bajas demasiado rápido.
- Letreros claros de que la app es educativa y cuándo consultar a un profesional de salud.

## Arranque rápido

```bash
git clone https://github.com/traderxael/fitia-pwa.git
cd fitia-pwa
npm start          # http://localhost:3000 (sirve PWA + API)
```

Para el coach con IA gratuita:

```bash
AI_API_KEY=tu_clave_de_google npm start   # clave gratis en https://aistudio.google.com/api-keys
```

Sin clave, el coach funciona en modo local por reglas.

## Sincronización opcional entre dispositivos

En **Ajustes → Sincronizar dispositivos** se crea un código de 8 caracteres. Los datos se guardan en `server/data/store.json` (ignorado por git) al usar el backend propio. En GitHub Pages (modo local) la app sigue funcionando con `localStorage`.

## Despliegue

- **PWA estática:** GitHub Pages ya está activo en https://traderxael.github.io/fitia-pwa/ (sin backend, modo local; Open Food Facts y wger se llaman directo desde el navegador).
- **Con backend:** cualquier host Node (`npm start`, puerto `PORT`). Configura `js/config.js` con `apiUrl` apuntando a ese host.

## Estructura

```
index.html            App shell + 5 tabs (Plan, Entreno, Progreso, Guía, Coach)
js/config.js          URL del backend (auto-desactivada en GitHub Pages)
js/api.js             Cliente de API con degradado local
js/foods.js           78 alimentos + Open Food Facts (búsqueda y código de barras)
js/exercises.js       28 ejercicios, rutinas, cardio METs, wger
js/guides.js          Perfil metabólico, hoja de ruta, hábitos y consejos
js/personal.js        Preguntas → rutina personalizada, enfoque, ejercicios por lesión, pasos extra
js/game.js            XP, niveles, títulos, misiones diarias y 18 logros
js/data.js            Cálculo de metas (Mifflin-St Jeor + seguridad), estados iniciales
js/store.js           Estado, IndexedDB media, entreno, score, coach adaptativo
js/ui.js              Render de pantallas y modales
js/app.js             Eventos, cámara/barras, PWA install, offline, recordatorios
sw.js                 Service Worker (app shell offline)
server/index.js       API Node sin dependencias + coach IA opcional
scripts/capture.py    Capturas E2E con Playwright
```

## Pruebas

```bash
npm start &
APP_URL=http://127.0.0.1:3000 python scripts/capture.py
```

GitHub Actions ejecuta comprobación de sintaxis y capturas E2E en cada push.

---

*Herramienta educativa de registro. Ante condiciones médicas (diabetes, tiroides, trastornos alimentarios, embarazo), consulta a un nutricionista o médico.*