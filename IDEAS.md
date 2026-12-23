# IDEAS — Cloud9 x JetBrains: Sky's The Limit (Categoría 2: League of Legends)

> **Estado:** Checkpoint 2 (Esperando aprobación de propuesta antes de escribir código en `src/`).
> **Categoría:** Category 2 — League of Legends (Macro Scouting & Draft Management System) + Bonus **$1,000 Best AI-Powered Workflow Story**.
> **Deadline:** **2027-01-12 16:00 ART** (21 días).
> **Dataset oficial:** `cloud9esports/stl-hackathon-2026-grid-starter` (**745 series / 1,741 partidas pro 2025–2026** de LCK, LEC, LTA y LCS, incluyendo **`Cloud9 Kia`**). Cero visión por computadora, cero GPU local, cero gasto de API.

---

## Qué buscan exactamente los jueces de Cloud9 + JetBrains
1. **Utilidad real para un coach de Cloud9 Kia:** Responder preguntas concretas en segundos:
   - *"¿Qué tendencias de pick/ban repite más este rival?"*
   - *"¿Cómo se degrada o muta el draft del rival en un **Game 3, 4 o 5 de Fearless Draft** cuando sus campeones comfort quedan bloqueados?"*
   - *"¿Qué patrones de macro (jungle pathing, Voidgrubs/Dragons, placas, oro @15) explican cómo gana o pierde?"*
2. **Producto completo y coherente (no un POC suelto):** Estética broadcast/esports pro, UX fluida, cero planillas de Excel.
3. **Integración visible de JetBrains:** WebStorm / PyCharm / DataGrip / JetBrains Air / Junie + `AI_SHOWCASE.md` para pelear el bonus de **$1,000**.
4. **Regla estricta de datos:** Nunca commitear archivos crudos o derivados de GRID al repo público (cargar localmente / en memoria / build script reproducible desde el starter repo oficial).

---

## Propuesta 1 (Recomendada): **FEARLESS WAR ROOM — Plataforma Integrada de Scouting Macro + Simulador de Fearless Draft para Cloud9 Kia**

### Concepto
Una consola táctica de preparación de series (**Bo3 / Bo5 Fearless Draft**) diseñada a medida para el cuerpo técnico de **Cloud9 Kia**, combinando en un solo producto fluido los **dos blueprints destacados** de la categoría:
1. **Opponent Dossier & Macro Radar (Scouting Automático):**
   - Seleccionás cualquier rival de los 745 series reales (LCS, LCK, LEC, LTA) vs. **Cloud9 Kia**.
   - **Draft DNA:** Frecuencia de picks/bans por lado (Blue vs. Red), prioridades de B1/R1-R2, pares de sinergia y *comfort picks* por jugador.
   - **Macro Context (desde telemetría JSONL de GRID):** Tendencias de objetivos tempranos (First Blood, Voidgrubs, Herald, Dragon Soul), curvas de diferencia de oro @10/@15/@20 y mapa táctico 2D de Summoner's Rift con zonas de kills/objetivos.
2. **Fearless Draft Simulator (Game 1 → Game 5):**
   - Tablero interactivo estilo broadcast pro (Blue vs. Red, 10 bans + 10 picks por partida).
   - **Bloqueo automático Fearless:** Cada campeón jugado en Game 1 queda bloqueado globalmente en Game 2–5, recalculando en tiempo real el **Champion Pool Depletion Meter** (cuánto pool real le queda a cada jugador del rival).
   - **Motor de Recomendación "How to Win" (C9-specific):** Calcula en milisegundos (sin LLM ni GPU) el **Win-Rate Delta & Comfort Cliff** — ej.: *"Si forzamos a [Mid Rival] fuera de sus 3 comfort picks en Game 3, su win-rate en GRID cae -24% y su oro @15 baja -680g"*.
3. **Coach Brief Export:** Genera un resumen táctico de 1 página imprimible/compartible listo para llevar al escenario entre partidas.

### Stack Técnico (Cero GPU, $0 API, ultra rápido)
- **Pipeline de datos (Python / PyCharm):** Script reproducible que ingesta `lol/events_*.jsonl.zst` + `meta/*.csv` del repo oficial de GRID (filtrando las 18 series `valid: false` y corrigiendo la sesión duplicada `2885343`) y construye agregaciones estadísticas rápidas (en caché local gitignoreada o cargadas al vuelo).
- **Frontend (Next.js / React + TypeScript + Tailwind + Canvas/SVG en WebStorm):** Estética **Cloud9 Tactical Dark** (azul eléctrico `#00AEEF` + obsidiana + tipografía técnica broadcast), animaciones fluidas, interactividad instantánea.
- **JetBrains + Bonus $1K:** Desarrollado y documentado con **WebStorm + PyCharm + Junie / JetBrains Air**, incluyendo `AI_SHOWCASE.md` + capturas del workflow.

### Por qué gana
- Ataca **exactamente** las dos preguntas literales de la consigna (*"What pick/ban tendencies repeat most often?"* y *"How does strategy shift in Fearless Game 3–5?"*).
- Se ve y se siente como un software de $50K/año de un equipo Tier 1, no como un dashboard genérico.

---

## Propuesta 2: **FEARLESS CLIFF — Analizador de "Colapso de Pool" y Simulador Monte Carlo de Series Bo5**

### Concepto
Enfoque hiper-especializado en la **matemática del Fearless Draft**:
- Modela el *roster* de cada equipo como un grafo bipartito **(Jugador ↔ Campeón ↔ Rol/Arquetipo)** con profundidad real extraída de las 1,741 partidas de GRID.
- Simula miles de secuencias posibles de Bo5 (Monte Carlo en TypeScript/WebWorker) para encontrar el **"Ban Trap óptimo"**: qué 2–3 campeones banear en Game 1 y Game 2 para dejar sin respuesta al rival en Game 3–5 (*"Pinch Strategy"*).
- Visualiza un **Pool Exhaustion Heatmap** por línea (Top/Jgl/Mid/Bot/Sup) mostrando exactamente en qué partida se rompe el rival.

### Pros y Contras
- **Pros:** Súper original y estadísticamente profundo (alta nota en *Quality of the Idea*).
- **Contras:** Menos foco en macro in-game (objetivos/mapa), por lo que cubre menos del blueprint de *Macro Scouting*.

---

## Propuesta 3: **RIFT TELEMETRY STUDIO — Replay Macro 2D + Detector de Patrones de Early Game**

### Concepto
Enfoque más cargado hacia **Macro Scouting visual** sobre los eventos posicionales y temporales de GRID:
- Reproductor táctico 2D de Summoner's Rift que reconstruye los primeros 15 minutos de múltiples partidas de un rival superpuestas (*multi-match ghost overlay*): rutas de jungla, timings de Voidgrubs/Dragons, rotaciones de Support y zonas de First Blood.
- Panel lateral que conecta esos patrones macro con el draft (ej.: *"Cuando este equipo pickea jungla de tempo temprano, toma el 78% de los primeros Voidgrubs"*).

### Pros y Contras
- **Pros:** Impacto visual altísimo en el video demo de 3 minutos.
- **Contras:** Más complejo de calibrar coordenadas/eventos de GRID en 745 series y menos fuerte en la simulación interactiva de Fearless Draft (que es el eje central de la consigna).

---

## Comparativa y Recomendación

| Criterio | Propuesta 1: **Fearless War Room** (Rec.) | Propuesta 2: **Fearless Cliff** | Propuesta 3: **Rift Telemetry Studio** |
|---|---|---|---|
| **Cobertura de la consigna** | **100%** (Draft + Fearless + Macro) | 75% (Fuerte en Fearless, poco Macro) | 75% (Fuerte en Macro, poco Fearless) |
| **Impacto en demo < 3 min** | **Altísimo** (War Room + Simulador vivo) | Alto (gráficos estadísticos) | Altísimo (mapa 2D animado) |
| **Complejidad técnica** | Media (limpia y modular) | Media | Alta (limpieza posicional) |
| **Fit con Cloud9 Kia** | **Directo** (herramienta lista para coach) | Muy bueno | Muy bueno |

**Recomendación:** **Propuesta 1 (Fearless War Room)** — integra el simulador Fearless Game 1→5, el análisis de tendencias de draft con el **Comfort Cliff** y el contexto macro 2D en una sola experiencia broadcast impecable.

---

## Decisión (Checkpoint 2)
- [x] Aprobada: **Propuesta 1 — FEARLESS WAR ROOM** (2026-12-22), incorporando las 6 mecánicas de coaching pro de `lol_coaching_research.md`.
