# 02 · Diseño

> Estado: **v5 — fases 0–8 implementadas y publicadas en lubolle.github.io/entreno (incluye §4.10)**

## 1. Stack

| Capa | Elección | Motivo |
|---|---|---|
| UI | React 19 + TypeScript | Tipado del modelo, ecosistema conocido. |
| Build | Vite | Rápido, salida estática. |
| Datos | IndexedDB vía Dexie 4 + `dexie-react-hooks` (`useLiveQuery`) | La UI se actualiza sola al cambiar los datos. |
| CSV | Parser propio (~80 líneas) | Hace falta autodetectar el separador, comillas y filas incompletas; no vale una dependencia. |
| Gráficos | Componente SVG propio | Líneas simples. |
| PWA | `manifest.webmanifest` + service worker propio | Uso sin conexión. |
| Tests | Vitest | Lógica pura de `src/domain`. |
| Estilos | CSS plano con variables (claro/oscuro) | Sin dependencias, mobile-first. |

Navegación: barra inferior con **Entreno · Progreso · Comidas · Ajustes**, más pantallas apiladas (Mes → Día → Sesión) con estado simple y botón "atrás".

## 2. Estructura de carpetas

```
src/
  domain/              # lógica pura (testeable, sin React/Dexie)
    csv.ts             # parse/serialize, detección de separador (R1.2–R1.5, R3.6)
    importDay.ts       # filas CSV → ítems + advertencias (R1.3, R1.6, R1.10)
    prescription.ts    # "4x5 por lado" → Prescription (R2.2)
    load.ts            # "KB 16 + 15 kg" → Load (R2.3), "16kb solo una kb" → resultado
    normalize.ts       # nombre normalizado de ejercicio (R5.1)
    review.ts          # revisión mensual (R6)
    metrics.ts         # e1RM, volumen, récords, adherencia (R5)
    meals.ts           # ranking de autocompletado, búsqueda en historial (R7.4, R8.2)
    bodyweight.ts      # promedio móvil 7 días, estadísticas mensuales (R9.2, R9.3)
    checkins.ts        # promedios semanales/mensuales ignorando días vacíos (R12.5–R12.7)
    dates.ts           # mes 'YYYY-MM', fecha local 'YYYY-MM-DD'
  data/
    db.ts, seed.ts, backup.ts, repo/*.ts
  ui/
    components/        # Button, Sheet, Chip, BlockBadge, LoadPicker, Timer, LineChart, ProgressBar, DataGrid
    screens/
      training/        # MonthScreen, DayScreen (lista|grilla), ImportDaySheet, ItemEditor, SessionScreen, SessionSummary, ReviewScreen
      progress/        # ExercisesScreen, ExerciseDetailScreen, BodyWeightScreen, WeightEntrySheet, WellbeingScreen
      checkin/         # CheckinSheet, ProteinCounter
      food/            # MealDayScreen, MealEntryInput (autocompletado), FavoritesSheet, MealWeekScreen, MealSearchScreen
      settings/        # SettingsScreen
public/ manifest.webmanifest, sw.js, icon.svg
specs/
src/test/fixtures/dia-ejemplo.tsv   # Apéndice A
```

## 3. Modelo de datos

```ts
// ---- Interpretaciones (derivadas del texto, se guardan junto al original) ----
interface Prescription {
  sets?: number;
  reps?: number;            // por serie
  repsMax?: number;         // rango "4x8-10"
  minutes?: number;         // trabajo por ronda (4x2')
  restMin?: number;         // (1' desc)
  emomMin?: number;         // EMOM 12'
  perSide: boolean;
  toFailure: boolean;
}
type Load =
  | { kind: 'kg'; kg: number[]; equipment?: 'KB' | 'banda' | 'barra' | 'mancuerna' }  // [16] o [16, 15]
  | { kind: 'bodyweight' }
  | { kind: 'text'; text: string }
  | { kind: 'none' };           // peso base vacío

// ---- Plan ----
interface Exercise { id?: number; name: string; key: string /* normalizado */; aliases: string[]; }

interface Day {
  id?: number;
  month: string;            // 'YYYY-MM'
  name: string;             // 'Día 1'
  order: number;
  items: PlanItem[];
  importedAt: number;
  sourceText: string;       // CSV original (auditoría / reimportación)
}
interface PlanItem {
  uid: string;              // estable dentro del día (para vincular resultados)
  block: string;
  name: string;
  objective: string;        // texto original
  baseLoadText: string;     // texto original
  exerciseId: number;
  prescription: Prescription;
  baseLoad: Load;
}

// ---- Registro ----
type ResultStatus = 'pending' | 'done' | 'partial' | 'skipped';
interface SetDetail { kg?: number; reps?: number; seconds?: number; done: boolean; }
interface ItemResult {
  itemUid: string;
  exerciseId: number;
  status: ResultStatus;
  asPlanned: boolean;       // true = "OK" de un toque
  load?: Load;              // carga usada; si asPlanned, copia de baseLoad
  note?: string;
  sets?: SetDetail[];       // detalle opcional (R4.5)
}
interface Session {
  id?: number;
  dayId: number;
  month: string;
  number: number;           // Sesión N de ese día en el mes
  date: string;             // 'YYYY-MM-DD'
  startedAt: number;
  finishedAt?: number;      // undefined = en curso
  notes?: string;
  results: ItemResult[];
}

// ---- Comidas (texto libre, sin calorías) ----
type Meal = 'desayuno' | 'almuerzo' | 'merienda' | 'cena' | 'snack';
interface MealEntry {
  id?: number;
  date: string;             // 'YYYY-MM-DD'
  meal: Meal;
  text: string;             // "2 huevos revueltos"
  key: string;              // texto normalizado, para autocompletar/buscar
  order: number;
  createdAt: number;
  // Reservados para F1 (foto + LLM); sin UI en v1
  photoId?: number;
  estimate?: { kcal?: number; protein?: number; carbs?: number; fat?: number; items?: string[]; model: string; at: number };
}
interface Photo { id?: number; blob: Blob; createdAt: number; }   // F1/F3; tabla creada en v1, sin uso
interface FavoriteMeal { id?: number; name: string; meal?: Meal; entries: string[]; }
interface DayNote { date: string; text: string; }

// ---- Peso corporal ----
interface BodyWeight {
  date: string;             // PK, uno por día
  kg: number;
  bmi?: number;             // v6, opcional (de la balanza)
  bodyFatPct?: number;      // v6, opcional (de la balanza)
  createdAt: number;
}

// ---- Check-in diario ----
interface DailyCheckin {
  date: string;             // PK, uno por día
  sleep?: 1 | 2 | 3 | 4 | 5;
  energy?: 1 | 2 | 3 | 4 | 5;
  proteinPortions?: number; // undefined = no registrado (≠ 0)
  note?: string;
  updatedAt: number;
}

interface Setting { key: string; value: unknown; } // kbSequence, sessionColumns (4), restBetweenSetsSec (30), restBetweenExercisesSec (60), proteinTarget (4), lastBackupAt
```

```ts
db.version(1).stores({
  exercises: '++id, &key, *aliases',
  days:      '++id, month, [month+name]',
  sessions:  '++id, dayId, month, date, finishedAt, *exerciseIds',
  mealEntries: '++id, date, [date+meal], key',
  favorites:   '++id, name',
  dayNotes:    'date',
  bodyWeights: 'date',
  checkins:    'date',
  photos:      '++id',           // reservada para F1/F3
  settings:    'key',
});
```

`sessions.exerciseIds` (multi-entry) se recalcula al guardar y permite traer el historial de un ejercicio entre meses sin recorrer todo (R5.2).

**Decisiones**
- El texto original se guarda siempre y la interpretación se recalcula al editar un ítem. Si mejora el parser, se puede reinterpretar todo desde `objective`/`baseLoadText`.
- Los resultados quedan dentro de la sesión (escritura atómica, restauración simple de la sesión en curso).
- Al reemplazar un día (R1.9), los `uid` nuevos se asignan buscando el ítem anterior con el mismo `exerciseId`. Si un ítem desaparece, sus resultados viejos se conservan y se muestran como "ítem eliminado".

## 4. Lógica de dominio

### 4.1 CSV (`csv.ts`)
- `detectDelimiter(text)`: en las primeras 5 líneas no vacías gana el candidato (`\t`, `;`, `,`) con más columnas consistentes (> 1). Desempate en ese orden, porque el tab es lo que sale al copiar de Sheets.
- `parse(text, delim)`: máquina de estados con soporte de `"…"` y `""` escapadas y de saltos de línea dentro de comillas; quita el BOM; acepta CRLF.
- `serialize(rows, delim=',')`: comillas cuando hacen falta. Para exportar se usa `,` y UTF-8 con BOM (para que Excel lo abra bien).

### 4.2 Importar día (`importDay.ts`)
```ts
importDay(text): { items: DraftItem[]; warnings: string[] } | { error: string }
```
1. Encabezados normalizados (`normalize`: minúsculas, sin tildes, trim). Mapa: `bloque`, `ejercicio`, `objetivo`, `peso base`|`pesobase`|`peso`. `/^sesion \d+$/` se ignora.
2. Sin `ejercicio` → `error` con el formato esperado (R1.10).
3. Filas con `ejercicio` vacío se descartan (con advertencia si tenían otros datos).
4. Bloque vacío → hereda el anterior (R1.6); si es la primera fila → "General".
5. `prescription = parsePrescription(objetivo + ' ' + ejercicio)`, `baseLoad = parseLoad(pesoBase)`.

### 4.3 Prescripción (`prescription.ts`) — R2.2
Expresiones regulares sobre el texto normalizado, en este orden:
- `emom\s*(\d+)\s*'` → `emomMin`.
- `(\d+)\s*x\s*(\d+)\s*'` → `sets`, `minutes`; `\((\d+)\s*'\s*desc` → `restMin`.
- `(\d+)\s*x\s*(\d+)(?!\s*')` → `sets`, `reps` (el primero que aparezca, priorizando el objetivo).
- `por lado` → `perSide`; `al fallo` → `toFailure`.

### 4.4 Carga (`load.ts`) — R2.3 y resultados
- `peso corporal` → `bodyweight`.
- Números con `kg`/`kb` o después de `kb `: `(\d+(?:[.,]\d+)?)` unidos por `+` → `kg: [..]`. Equipo: `kb` → KB, `banda` → banda, etc.
- Sin números → `text`.
- `parseResult(text, baseLoad)` (para pegar notas estilo planilla): `ok` → `{status:'done', asPlanned:true, load: baseLoad}`; empieza con carga → esa carga y el resto como `note`; vacío → `pending`.
- `formatLoad(load)` → `16 kg`, `16 + 15 kg`, `PC`, texto.

### 4.5 Revisión mensual (`review.ts`) — R6
```ts
reviewMonth(day: Day, sessions: Session[], kbSequence: number[]): ItemReview[]
type ItemReview = { itemUid; verdict: 'progress'|'consolidate'|'check'|'nodata'; reason: string; suggestion?: string };
```
- `last2` = resultados del ítem en las 2 últimas sesiones finalizadas.
- `ok(r)` = `status==='done' && (asPlanned || maxKg(r.load) >= maxKg(baseLoad))`.
- `nodata` si hay < 2 resultados; `check` si `skipped` en ≥ 50 % de todas las sesiones del mes o la carga quedó por debajo de la base en todas; `progress` si `last2.every(ok)`; si no, `consolidate`.
- Sugerencia para `progress` con kg: `nextKb = kbSequence.find(k > maxKg)` → "probá {nextKb} kg o {sets}×{reps+1}". Con 2 cargas desiguales (16 + 15) se sugiere igualar primero (16 + 16). Peso corporal → "+1 rep por serie o agregar lastre". Para minutos/EMOM → "+1 ronda o +1 rep por minuto".

### 4.6 Métricas (`metrics.ts`)
- `e1rm(w, r)` Epley (r = 1 → w). Volumen = Σ kg × reps del detalle de series.
- `history(exerciseId)` → puntos `{date, month, kg, status, note}` para gráfico y tabla.
- `records` → mayor carga, mayor e1RM y mayor volumen (los dos últimos, solo con detalle).
- `adherence(month)` → por día: sesiones hechas, % de ítems `done`.

### 4.7 Comidas (`meals.ts`)
- `suggest(prefix, entries, now)`: agrupa por `key` y puntúa `frecuencia × decaimiento(días desde el último uso, vida media de 30 días)`. Filtra por palabras del prefijo (cualquier orden, sin tildes) y devuelve el texto más reciente de cada `key`. Hasta 8 resultados.
- `search(query, entries)` → fechas y comidas donde aparece, la más reciente primero.

### 4.8 Peso corporal (`bodyweight.ts`)
- `movingAvg7(points)`: por cada fecha con registro, promedio de los registros de los 7 días calendario que terminan en esa fecha (los días sin registro no cuentan).
- `monthStats(points, month)` → `{ avg, min, max, count, deltaVsPrev? }`.

### 4.10 Sesión: OK, series y descansos (v5)
- `toggleOk(result, item)`: si el ítem no está hecho → `status: 'done'`, `asPlanned: true`, `load: baseLoad` y `sets = prefillSets(item, result)` con **todas** `done: true` (conserva valores ya editados). Si está hecho (con OK o por series) → `status: 'pending'`, `asPlanned: false` y las series quedan con `done: false` (se conservan los valores).
- `applySets(result, item, sets)`: estado = `statusFromSets`. Si todas están hechas y `sets.length >= prescription.sets` → `done`, con `asPlanned = setsMatchPlan(sets, item)` (cada serie con la carga base y reps/tiempo del plan). Si no, `partial`/`pending`.
- `restAfterSet(item, sets, index, settings)` → `'between-sets'` (con `restMin` de la prescripción o `restBetweenSetsSec`) si quedan series por completar; si no, `'between-exercises'` (`restBetweenExercisesSec`). OK inicia el descanso entre ejercicios.
- Ajustes: `defaultRestSec` se reemplaza por `restBetweenSetsSec` (30) y `restBetweenExercisesSec` (60). En la sesión, una fila "Descanso: 30 s entre series · 1:00 entre ejercicios" abre una hoja para cambiarlos (guarda en `settings`).

### 4.11 IMC y % de grasa (v6)
- Campos opcionales en `BodyWeight`; no están indexados, así que no hace falta migrar el esquema.
- `bodyweight.ts`: `movingAvg7` y `monthStats` se generalizan a una serie `{ date, value }`, para reutilizarlos con `bodyFatPct` (solo los registros que lo tienen).
- `composition(kg, fatPct)` → `{ fatKg, leanKg }` redondeados a 0,1.
- UI: la hoja de peso suma dos campos opcionales (IMC, % grasa). **No se precargan**: cambian cada día y un valor viejo se guardaría por error; el último valor se muestra como referencia (placeholder). En Peso: un segundo gráfico "% de grasa" y, en el último registro, la masa grasa y la masa magra.

### 4.9 Check-in (`checkins.ts`)
- `avg(values)` ignora los `undefined` (R12.7); devuelve `undefined` si no hay datos.
- `weekly(checkins)` → por semana (lunes a domingo): promedio de sueño, energía y porciones y cantidad de días registrados.
- `monthSummary(checkins, month, proteinTarget)` → promedios y `proteinDaysHit / proteinDaysLogged`.

### 4.12 Proteína estimada (`protein.ts`, v7) — R13
**Datos.** Tabla nueva `foods` (Dexie `version(2)`, sin migrar datos):
```ts
interface Food {
  id?: number;
  name: string;            // "Huevo"
  aliases: string[];       // normalizados: ["huevo", "huevos revueltos", "omelette"]
  unit: string;            // "unidad" | "cda" | "feta" | "vaso" | "scoop" | "porción" …
  proteinPerUnit: number;  // g por unidad
  proteinPer100g?: number; // para "150 g de pollo"
  builtin?: boolean;       // vino precargado (se puede editar o borrar igual)
}
// MealEntry suma: proteinOverride?: number  (gramos fijados a mano, R13.5c)
// Setting: proteinTargetG?: number (sin valor → 1,6 g × último peso, o 120)
```
Las precargas se insertan una sola vez (marca `foodsSeeded` en `settings`); si el usuario borra uno, no vuelve. El respaldo JSON incluye `foods`.

**Interpretación** — `estimateEntry(text, foods) → { parts: Part[], grams, unknown }`, función pura:
1. `normalize` (sin tildes, minúsculas) y separar por ` con `, ` y `, ` más `/` mas `, `+`, `,`.
2. Por parte: cantidad al inicio (`2`, `1,5`, `½`, `1/2`, `un/una/uno`, `dos`…`diez`, `medio/media`; sin cantidad = 1) y unidad opcional (`g/gr/gramos` → usa `proteinPer100g`; `cda/cdas/cucharada(s)`, `feta(s)`, `vaso(s)`, `taza(s)`, `scoop(s)`, `rebanada(s)`, `porcion(es)`, `unidad(es)` → unidades).
3. Alimento: el sinónimo **más largo**, buscado en todo el texto antes de separar (así "café con leche" o "dulce de leche" no se parten ni se confunden con "leche"), comparando palabra por palabra con singular simple (quita `es`/`s` final). "huevos revueltos" → huevo; "tostadas" → tostada.
4. `grams = cantidad × proteinPerUnit` (o `g / 100 × proteinPer100g`), redondeado a 1 g. Parte sin alimento → `unknown`.
- Se recalcula al mostrar (no se guarda), así editar un alimento actualiza el historial (R13.2). `proteinOverride` gana sobre el cálculo.
- `dayProtein(entries, foods) → { grams, unknownParts }`; `proteinSeries(entries, foods)` por fecha, para Progreso y Revisión (solo días con entradas).

**UI.**
- Entrada: a la derecha, `≈ 12 g` (gris) o `?` si tiene partes sin dato. Subtotal en el encabezado de cada comida.
- Al pie del día, arriba del ProteinCounter: "Proteína estimada ≈ 95 g / 130 g" con barra de progreso y "+ 2 sin dato" si corresponde; texto chico "Estimación orientativa…".
- EntrySheet suma la sección **Proteína**: el desglose por parte (`2 × Huevo · 12 g`), y en cada parte sin dato los botones *Es…* (buscar alimento → agrega la parte como sinónimo) y *Nuevo alimento* (nombre, unidad, g por unidad, g por 100 g opcional, precargado con el texto de la parte); campo "Fijar gramos a mano".
- Semana: total del día junto a la fecha. Ajustes → **Alimentos** (lista con buscador, editar/agregar/borrar) y **Objetivo de proteína (g)**.

**Precargados** (valores promedio, cocidos cuando aplica; g de proteína):
| Alimento | Unidad | g/unidad | g/100 g |
|---|---|---|---|
| Huevo | unidad | 6 | 13 |
| Clara de huevo | unidad | 3,5 | 11 |
| Tostada / pan lactal | rebanada | 3 | 9 |
| Pan francés | unidad (~60 g) | 5 | 9 |
| Mantequilla de maní | cda | 4 | 25 |
| Leche | vaso (200 ml) | 6,5 | 3,3 |
| Dulce de leche | cda (20 g) | 1,4 | 7 |
| Café con leche | taza | 3 | — |
| Yogur | pote (190 g) | 6 | 3,5 |
| Yogur alto en proteína | pote | 15 | — |
| Queso cremoso / port salut | feta (30 g) | 6,5 | 22 |
| Queso untable | cda | 1,5 | 8 |
| Ricota | cda | 2 | 11 |
| Queso rallado | cda | 2 | 35 |
| Jamón cocido | feta | 3 | 18 |
| Pollo (pechuga) | porción (150 g) | 45 | 30 |
| Carne vacuna | porción (150 g) | 42 | 28 |
| Cerdo | porción (150 g) | 40 | 27 |
| Pescado / merluza | porción (150 g) | 33 | 22 |
| Salmón | porción (150 g) | 33 | 22 |
| Atún al natural | lata | 25 | 25 |
| Milanesa | unidad | 22 | 20 |
| Hamburguesa | unidad | 15 | 17 |
| Salchicha | unidad | 5 | 12 |
| Proteína en polvo | scoop | 24 | 80 |
| Avena | cda (10 g) | 1,3 | 13 |
| Granola | porción (40 g) | 4 | 10 |
| Arroz | taza | 4 | 2,7 |
| Fideos / pasta | plato | 10 | 5 |
| Lentejas | taza | 18 | 9 |
| Garbanzos | taza | 15 | 9 |
| Porotos | taza | 15 | 9 |
| Tofu | porción (100 g) | 12 | 12 |
| Papa | unidad | 3 | 2 |
| Batata | unidad | 2 | 1,6 |
| Banana | unidad | 1,3 | 1,1 |
| Palta | unidad | 4 | 2 |
| Almendras | puñado (30 g) | 6 | 21 |
| Nueces | puñado (30 g) | 4,5 | 15 |
| Galletas de arroz | unidad | 0,7 | 8 |
| Pizza | porción | 10 | 11 |
| Empanada | unidad | 8 | — |
| Ensalada / verduras | plato | 2 | — |
| Fruta | unidad | 0,5 | — |
| Café / mate / té | taza | 0 | — |

Los sinónimos incluyen variantes comunes (p. ej. huevo: "huevos revueltos", "huevo duro", "omelette" cuenta como huevo; pollo: "pechuga", "suprema"; mantequilla de maní: "mani", "pasta de mani", "peanut butter").

## 5. Pantallas

### Entreno (pestaña)
- **Mes** (inicio): selector ‹ Noviembre 2026 › · fila de chips de **hoy**: "⚖ Peso" (muestra el valor si ya está cargado; abre una hoja con teclado numérico precargado con el último peso) y "☀ Check-in" (muestra p. ej. "😴4 ⚡3 🥩3/4"; abre CheckinSheet: dos filas de 5 botones para sueño y energía, ProteinCounter con − / + y ●●●○, guía de porciones plegable y nota) · tarjetas por día (nombre, chips de color de sus bloques, "3 sesiones · última 12 nov", barra de adherencia) · botón **"+ Importar día"** · botón **"Revisión del mes"**. Si hay una sesión en curso, banner "Continuar sesión".
- **Importar día** (hoja a pantalla completa): pestañas *Subir archivo* / *Pegar texto* → vista previa agrupada por bloque con los chips interpretados y las advertencias → mes + nombre del día → "Guardar".
- **Día**: encabezado con nombre y botón **"Empezar sesión"**; selector **Lista | Grilla**.
  - *Lista*: secciones por bloque con un borde de color e ícono; tarjeta por ítem con nombre en negrita, chips (`4 × 5` `por lado`), carga base (`🏋 KB 16 kg`) y el objetivo en gris.
  - *Grilla*: tabla tipo planilla (Bloque | Ejercicio | Objetivo | Peso base | S1 | S2 | …), con `max(sessionColumns, sesiones hechas)` columnas con celdas de resultado: ✓ verde = OK, la carga si cambió, ámbar = parcial, gris = salteado, y la nota al tocar. Encabezado y primera columna fijos.
  - Menú ⋯: editar ítems, reimportar CSV, exportar CSV, eliminar día.
- **Sesión**: lista por bloque igual que el día; en cada ítem, la fila de acciones `[✓ OK] [Cambiar] [⋯ series]` y "Anterior: S2 · 16 kg · solo una kb". "Cambiar" abre una hoja con LoadPicker (botones 8/12/16/20/24 kg y campo libre; uno o dos selectores si la base tiene 2 cargas), estado y nota. Temporizador fijo abajo: descanso o intervalos (EMOM: cuenta minuto a minuto y muestra "impar/par"). "Finalizar" → resumen.
- **Revisión del mes**: arriba, tarjetas del mes de peso corporal (`monthStats`) y de check-in (`monthSummary`: sueño, energía, porciones y días con la proteína cumplida); después, por día, los ítems agrupados por veredicto (🟢 progresar · 🟡 consolidar · 🔴 revisar · ⚪ sin datos) con motivo y sugerencia; "Copiar como texto".

### Progreso (pestaña)
Selector **Ejercicios | Peso corporal | Bienestar**.
- *Bienestar*: tres gráficos chicos (sueño, energía, porciones vs. objetivo) con puntos diarios y una línea con el promedio semanal; los días vacíos quedan como huecos.
- *Ejercicios*: lista (con buscador) con la última carga y una mini tendencia → **Detalle**: gráfico de carga por sesión (puntos coloreados por mes), récords y tabla. Acción "Unir con otro ejercicio" (R5.1).
- *Peso corporal*: último peso y variación de 7 días · gráfico (puntos = registros, línea = promedio de 7 días) con rangos 1M / 3M / Todo · tarjetas por mes (promedio, mín.–máx., Δ contra el mes anterior) · lista editable.

### Comidas (pestaña)
- **Día**: ‹ fecha › · una sección por comida con sus entradas como renglones · al final de cada sección, un campo "Agregar…" con autocompletado (Enter agrega y deja el campo listo para la siguiente) · menú de la sección: *Copiar de otro día*, *Cargar favorita*, *Guardar como favorita* · al pie, ProteinCounter del día (mismo registro que el check-in) y nota del día.
- Deslizar o mantener presionada una entrada → editar / mover / eliminar.
- Selector **Día | Semana**: la semana es un bloque por día (lunes a domingo) con lo registrado en cada comida; al tocarlo se abre ese día. (Se descartó la grilla de 7 columnas: en el celular el texto no entra.)
- Botón 🔍 → búsqueda en el historial.

### Ajustes
Pesas KB disponibles (chips editables) · columnas de sesión en la grilla (por defecto 4) · objetivo de porciones de proteína (por defecto 4) · descanso por defecto · ejercicios (renombrar/unir) · favoritas · respaldo.

### Sistema visual
- Colores de bloque: paleta de 8 tonos accesibles en claro y oscuro. Los bloques conocidos tienen color fijo (Potencia = violeta, Fuerza = rojo, Hombro = naranja, Core = amarillo, Metcon = verde, Paddle = azul) y los desconocidos toman uno por hash del nombre.
- Íconos por bloque (SVG inline): rayo (Potencia), pesa (Fuerza), hombro/rotación, núcleo, cronómetro (Metcon), ola (Paddle) y un ícono genérico para el resto.

## 6. Sesión en curso
Cada toque se escribe al momento en `sessions` (sin `finishedAt`). Solo puede haber una en curso: si hay otra abierta, se ofrece continuarla o descartarla. El estado del temporizador se guarda en memoria (`endsAt`); si se pierde al recargar no pasa nada.

## 7. Exportar CSV del día (R3.6)
Columnas: `Bloque, Ejercicio, Objetivo, Peso Base, Sesión 1..N`. Celda de sesión: `ok` si `asPlanned` sin nota; si no, `formatLoad(load)` + nota (`16kb solo una kb` → `16 kg solo una kb`); `salteado`; vacía si está pendiente. El mes completo se exporta como un solo CSV con una columna `Día` adelante (sin dependencias). Exportar un zip con un CSV por día queda para más adelante; requeriría `fflate`.

## 8. Respaldo y service worker
Igual que v1: JSON `{ app, version, exportedAt, data }` con importación transaccional; recordatorio a los 14 días. Service worker con precache del shell, cache-first para `/assets/*` y network-first para las navegaciones.
## 8.1 Publicación
- Repositorio público `lubolle/entreno` en GitHub; GitHub Pages servido por el workflow `.github/workflows/deploy.yml` (tests → build → deploy) en cada push a `main`.
- `base: './'` en Vite: rutas relativas, así funciona en `/entreno/` sin configurar la ruta.
- Íconos PNG (192, 512, maskable y apple-touch-icon 180) generados a partir del mismo dibujo que `icon.svg`.
- Privacidad: el sitio solo sirve los archivos de la app; los datos viven en el IndexedDB de cada dispositivo y nunca se envían. El respaldo es un archivo que descarga el usuario. Los commits usan el email noreply de GitHub.

## 9. Riesgos
| Riesgo | Mitigación |
|---|---|
| Formatos de CSV inesperados (Excel AR exporta con `;` y en Windows-1252) | Autodetección del separador; si el texto tiene `�`, reintentar con `TextDecoder('windows-1252')`; vista previa antes de guardar. |
| El parser interpreta mal una prescripción | El texto original siempre visible, la interpretación editable y tests con el ejemplo real. |
| Mismo ejercicio con nombres distintos entre meses | Nombre normalizado + alias + "Unir ejercicios". |
| iOS borra datos de la PWA sin uso | `storage.persist()` + recordatorio de respaldo. |
| Fechas cerca de la medianoche | Fechas siempre en hora local. |
