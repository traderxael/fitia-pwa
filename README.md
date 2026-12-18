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
- **Cuestionario de personalización de 5 pasos** al empezar (y rehacerlo desde Ajustes → *Recalcular*): pregunta por tu cuerpo (sexo, edad, altura, peso, cintura y cadera opcionales), objetivo, experiencia, lugar y equipo, días y minutos por sesión, lesiones, sueño, estrés, sedentarismo, pasos, comidas al día, dieta, alergias, alimentos favoritos y condiciones de salud.
- Con esas respuestas la app **adapta de verdad**: calcula calorías/macros, arma una **rutina personalizada** (sin ejercicios que carguen tus lesiones, según tu equipo y tiempo), **filtra los alimentos por tu dieta** (vegano, vegetariano, sin gluten, sin lactosa), muestra solo tus comidas al día, pone en favoritos lo que te gusta y **añade pasos extra a tu hoja de ruta** (sueño, sedentarismo, hipertensión, diabetes, tiroides, embarazo, TCA, lesiones, dieta…).
- Con embarazo/lactancia o historial de TCA el plan pasa a **mantenimiento** sin déficit, con avisos de seguridad.
- Perfil metabólico real (BMR, TDEE, IMC, cintura/altura, grasa corporal estimada) y **hoja de ruta de 6 pasos + pasos personalizados**.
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
js/personal.js        Preguntas → rutina personalizada, ejercicios por lesión, pasos extra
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