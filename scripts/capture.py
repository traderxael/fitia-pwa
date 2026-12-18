"""Capturas reales de las pantallas + comprobación E2E de las interacciones clave."""
import os
from pathlib import Path
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

OUT = Path("screenshots")
OUT.mkdir(exist_ok=True)
BASE = os.environ.get("APP_URL", f"http://127.0.0.1:{os.environ.get('PORT', '8100')}")
errors = []


def shot(page, name):
    page.screenshot(path=str(OUT / f"{name}.png"))


with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    page = browser.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=1)
    page.on("console", lambda msg: errors.append(f"console: {msg.text}") if msg.type == "error" else None)
    page.on("pageerror", lambda err: errors.append(f"pageerror: {err}"))
    page.on("response", lambda r: errors.append(f"http {r.status}: {r.url}") if r.status >= 400 else None)

    page.goto(BASE, wait_until="domcontentloaded")
    page.wait_for_selector(".tabbar")
    page.wait_for_selector('[data-action="onboard-demo"]')
    page.locator('[data-action="onboard-demo"]').click()

    # Comprobación de accesibilidad básica: todo botón tiene nombre accesible
    unnamed = page.evaluate("""() => [...document.querySelectorAll('button')]
        .filter(b => !b.textContent.trim() && !b.getAttribute('aria-label')).length""")
    assert unnamed == 0, f"{unnamed} botones sin nombre accesible"
    HIDE_TOASTS = ".toast { display: none !important; }"
    page.add_style_tag(content=HIDE_TOASTS)

    # Capturas de las 5 pantallas principales
    for tab in ["plan", "entreno", "progreso", "guia", "coach"]:
        page.locator(f'.tabbar [data-tab="{tab}"]').click()
        page.wait_for_timeout(700)
        shot(page, tab)

    # Comprobación: crear rutina y entreno con sobrecarga progresiva
    page.locator('.tabbar [data-tab="entreno"]').click()
    assert page.locator(".routine-card").count() >= 5, "No se listan las rutinas guiadas"
    page.locator('[data-action="start-workout"][data-routine="rt-casa-fullbody"]').click()
    assert page.locator(".ex-card").count() >= 5, "La rutina no cargó sus ejercicios"
    page.locator('[data-action="toggle-set"]').first.click()
    assert page.locator(".set-row.done").count() == 1, "No se pudo completar una serie"
    # El descanso arranca automáticamente al completar la serie (90 s por defecto)
    assert page.locator("#rest-timer-bar.active").count() == 1, "El temporizador de descanso no arrancó"
    assert "⏱️" in page.locator("#rest-countdown").inner_text(), "La cuenta atrás no se muestra"
    page.locator('[data-action="rest-adj"][data-sec="15"]').first.click()
    page.wait_for_timeout(200)
    page.locator('[data-action="rest-clear"]').first.click()
    assert page.locator("#rest-timer-bar.active").count() == 0, "No se pudo saltar el descanso"
    page.locator('[data-action="finish-workout"]').click()
    page.wait_for_timeout(400)
    assert page.get_by_text("Entreno guardado").count() >= 1, "El entreno no se guardó"

    # Comprobación: cardio con METs y pasos NEAT
    page.locator('[data-action="cardio-modal"]').click()
    page.locator("#cardio-min").fill("30")
    page.locator('[data-action="save-cardio"]').click()
    page.wait_for_timeout(300)
    page.locator('[data-action="add-steps"][data-steps="1000"]').first.click()
    page.wait_for_timeout(300)

    # Comprobación: publicar en Comunidad (dentro de Guía)
    page.locator('.tabbar [data-tab="guia"]').click()
    page.locator('[data-action="guia-sub"][data-sub="comunidad"]').click()
    page.locator('[data-action="new-post"]').click()
    page.locator("#post-text").fill("Mi primer avance en NutriPlan")
    page.locator('[data-action="save-post"]').click()
    assert page.get_by_text("Mi primer avance en NutriPlan").first.is_visible(), "No se publicó el mensaje"

    # Comprobación: racha semanal e imagen de progreso descargable
    page.locator('.tabbar [data-tab="progreso"]').click()
    assert page.locator(".streak-card").count() == 1, "No aparece la tarjeta de racha"
    page.locator('[data-action="weight"]').first.click()
    page.locator("#weight-input").fill("76.4")
    page.locator('[data-action="save-weight"]').click()
    page.wait_for_timeout(300)
    with page.expect_download() as progress_download:
        page.locator('[data-action="share-progress"]').first.click()
    assert progress_download.value.suggested_filename == "nutriplan-progreso.png", "No se generó la imagen de progreso"

    # Comprobación: sumar un alimento a Cena con unidades reales
    page.locator('.tabbar [data-tab="plan"]').click()
    page.locator('.add-row[data-meal="cena"]').click()
    page.locator('[data-action="toggle-fav"][data-food="salmon"]').first.click()
    sections = page.locator(".food-section-label").all_inner_texts()
    assert any("favoritos" in s.lower() for s in sections), f"No aparece la sección de favoritos: {sections}"
    page.locator('[data-action="pick-food"][data-food="salmon"]').first.click()
    assert page.locator("#qty-unit option").count() >= 2, "No hay unidades disponibles"
    page.locator("#qty-unit").select_option(value="gramos")
    page.locator("#qty-input").fill("150")
    preview = page.locator("#qty-preview").inner_text()
    assert "312" in preview, f"Vista previa incorrecta: {preview}"
    page.locator('[data-action="confirm-food"]').click()
    assert page.get_by_text("Salmón a la plancha").first.is_visible(), "El alimento no aparece en Cena"

    # Comprobación: registrar una comida con foto
    fixture = OUT / "test-food.png"
    Image.new("RGB", (80, 80), (190, 140, 90)).save(fixture)
    page.locator('.add-row[data-meal="cena"]').click()
    page.locator('[data-action="photo-food"]').click()
    page.locator("#food-photo-input").set_input_files(str(fixture))
    page.locator("#photo-food-name").fill("Mi comida con foto")
    page.locator("#photo-food-kcal").fill("300")
    page.locator("#photo-food-p").fill("20")
    page.locator("#photo-food-c").fill("30")
    page.locator("#photo-food-g").fill("10")
    shot(page, "foto-comida")
    page.locator('[data-action="save-photo-food"]').click()
    assert page.get_by_text("Mi comida con foto").first.is_visible(), "La comida con foto no aparece en Cena"

    # Comprobación: el coach responde y sugiere
    page.locator('.tabbar [data-tab="coach"]').click()
    page.locator('[data-prompt="ideas para cena"]').click()
    page.wait_for_timeout(900)
    assert page.locator(".bubble.coach").count() >= 1, "El coach no respondió"
    suggestion = page.locator('[data-action="coach-apply"]')
    assert suggestion.count() >= 1, "El coach no ofreció una sugerencia aplicable"
    shot(page, "coach-sugerencia")
    suggestion.last.click()
    page.locator('.tabbar [data-tab="plan"]').click()
    assert page.get_by_text("Ensalada mixta").first.is_visible(), "La sugerencia del coach no se agregó al plan"

    # Comprobación: reemplazar y deshacer desde el Coach
    page.locator('.tabbar [data-tab="coach"]').click()
    page.locator('[data-prompt="cambiar mi desayuno"]').click()
    page.wait_for_timeout(900)
    page.locator('[data-action="coach-apply"]').last.click()
    assert page.get_by_text("Deshacer cambio").count() >= 1, "No se ofreció deshacer"
    page.locator('[data-action="coach-apply"]').last.click()

    # Comprobación: agua y cambio de día
    page.locator('.tabbar [data-tab="plan"]').click()
    water_before = page.locator(".metric-chip span").inner_text()
    page.locator('[data-action="water"]').click()
    water_after = page.locator(".metric-chip span").inner_text()
    assert int(water_after) == int(water_before) + 1, "El contador de agua no aumentó"
    page.locator('[data-action="select-day"]').first.click()
    page.wait_for_timeout(300)
    assert page.locator(".day.selected").count() == 1, "El cambio de día no funcionó"

    # Comprobación: guía con hábitos y plantillas saludables
    page.locator('.tabbar [data-tab="guia"]').click()
    page.locator('[data-action="guia-sub"][data-sub="ruta"]').click()
    page.wait_for_timeout(400)
    assert page.locator(".step-card").count() >= 6, "La hoja de ruta no muestra los pasos"
    page.locator('[data-action="guia-sub"][data-sub="consejos"]').click()
    page.locator('[data-action="apply-template"]').first.click()
    page.wait_for_timeout(300)
    page.locator('.tabbar [data-tab="plan"]').click()
    assert page.locator(".meal-badge, .food-item").count() >= 1, "La plantilla no se aplicó al plan"

    # Comprobación: sincronización con el backend
    page.locator('[data-action="settings"]').first.click()
    page.locator('[data-action="sync"]').click()
    page.locator('[data-action="create-code"]').click()
    code = page.locator("#sync-code").inner_text()
    assert len(code) >= 4, "No se generó el código de sincronización"
    page.locator("#sync-code-input").fill(code)
    page.locator('[data-action="join-code"]').click()
    page.wait_for_timeout(400)
    assert page.locator(".overlay").count() == 0, "No se pudo vincular el código"

    # Comprobación: exportar e importar datos
    page.locator('[data-action="settings"]').first.click()
    with page.expect_download() as download_info:
        page.locator('[data-action="export-data"]').click()
    download = download_info.value
    assert download.suggested_filename == "nutriplan-datos.json", "La exportación no generó el archivo"
    page.locator("#import-input").set_input_files(str(download.path()))
    page.wait_for_timeout(300)
    assert page.locator(".overlay").count() == 0, "La importación no cerró el diálogo"

    # Comprobación: cuestionario de personalización (preguntas por pasos)
    page.locator('.tabbar [data-tab="plan"]').click()
    page.locator('[data-action="settings"]').first.click()
    page.locator('[data-action="recalc-profile"]').click()
    page.wait_for_selector(".wiz-dots")
    assert page.locator(".opt-group").count() >= 1, "El cuestionario no muestra preguntas"
    assert page.locator(".wiz-dot").count() == 8, "El cuestionario no tiene 8 pasos"
    page.locator('[data-action="wizard-next"]').click()
    page.wait_for_timeout(300)
    assert "PASO 2 DE 8" in page.locator(".wiz-sheet").inner_text(), "El cuestionario no avanzó al paso 2"
    page.locator('.wiz-sheet [data-action="close-modal"]').click()
    page.wait_for_timeout(200)

    # Comprobación: sistema de juego (nivel, misiones diarias y logros)
    page.locator('.tabbar [data-tab="plan"]').click()
    page.wait_for_timeout(300)
    assert page.locator(".game-strip").count() == 1, "No aparece la barra de nivel"
    page.locator(".game-strip").click()
    page.wait_for_selector(".quest-row")
    assert page.locator(".quest-row").count() == 3, "Deben mostrarse 3 misiones diarias"
    assert page.locator(".badge-tile").count() >= 18, "Faltan logros en la galería"
    page.locator('.sheet [data-action="close-modal"]').click()
    page.wait_for_timeout(200)

    # Vista completa de la pantalla Plan (sin la barra fija para que no tape el contenido)
    page.locator('.tabbar [data-tab="plan"]').click()
    page.add_style_tag(content=".tabbar { display: none !important; }")
    page.wait_for_timeout(200)
    page.screenshot(path=str(OUT / "plan-completo.png"), full_page=True)

    # Comprobación: el check-in rápido se pregunta CADA VEZ que se abre la app
    page.goto(BASE, wait_until="domcontentloaded")
    page.wait_for_selector(".checkin-sheet")
    checkin_text = page.locator(".checkin-sheet").inner_text()
    assert "CHECK-IN RÁPIDO" in checkin_text, "No aparece el check-in al abrir la app"
    assert page.locator(".checkin-sheet .wheel, .checkin-sheet .opt-group").count() >= 1, "El check-in no muestra preguntas"
    for _ in range(3):
        page.locator('[data-action="checkin-next"]').click()
        page.wait_for_timeout(200)
    assert page.locator('[data-action="checkin-finish"]').count() == 1, "El check-in no tiene botón de guardar"
    page.locator('[data-action="close-checkin"]').last.click()
    page.wait_for_timeout(250)
    assert page.locator(".checkin-sheet").count() == 0, "No se pudo omitir el check-in"
    assert page.locator(".game-strip").count() == 1, "La app no quedó operativa tras omitir el check-in"

    browser.close()

# Montaje de las pantallas principales en una sola imagen
names = ["plan", "entreno", "progreso", "guia"]
imgs = [Image.open(OUT / f"{n}.png").convert("RGB") for n in names]
w, h = imgs[0].size
canvas = Image.new("RGB", (w * len(imgs), h + 44), (12, 12, 12))
d = ImageDraw.Draw(canvas)
for i, (img, name) in enumerate(zip(imgs, names)):
    canvas.paste(img, (i * w, 44))
    d.text((i * w + 16, 16), name.upper(), fill=(255, 196, 0))
canvas.save(OUT / "app-preview.png")

# Segundo montaje: funciones nuevas en uso
improvements = ["foto-comida", "coach-sugerencia"]
imgs2 = [Image.open(OUT / f"{n}.png").convert("RGB") for n in improvements]
canvas2 = Image.new("RGB", (w * 2, h + 44), (12, 12, 12))
d2 = ImageDraw.Draw(canvas2)
for i, (img, name) in enumerate(zip(imgs2, improvements)):
    canvas2.paste(img, (i * w, 44))
    d2.text((i * w + 16, 16), name.upper().replace("-", " "), fill=(255, 196, 0))
canvas2.save(OUT / "mejoras-preview.png")

print("Capturas guardadas en", OUT.resolve())
print("Errores de consola:", errors if errors else "ninguno")
assert not errors, "Hay errores en la consola"