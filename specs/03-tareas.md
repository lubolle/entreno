# 03 · Plan de tareas

> Estado: **borrador v4**. Cada tarea indica los requisitos que cubre. Al cerrar cada fase: tests en verde + prueba manual en el celular.

## Fase 0 — Base
- [x] T0.1 Configurar Vite + React + TS + Vitest, `tsconfig` y scripts.
- [x] T0.2 Layout mobile-first, tema claro/oscuro, barra inferior y navegación apilada. — R11.2, R11.4
- [x] T0.3 Componentes base: Button, Sheet, Chip, BlockBadge (color + ícono), ProgressBar (+ Icon, EmptyState y catálogo en Ajustes). — R3.2

## Fase 1 — Dominio de importación (TDD)
- [x] T1.1 Fixture `src/test/fixtures/dia-ejemplo.tsv` (Apéndice A). — RNF3
- [x] T1.2 `csv.ts`: detección de separador, parser con comillas/CRLF/BOM, serializador + tests. — R1.2, R1.5
- [x] T1.3 `prescription.ts` + tests (cada fila del Apéndice A). — R2.2
- [x] T1.4 `load.ts`: `parseLoad`, `parseResult`, `formatLoad` + tests (`ok`, `16kb`, `16kb solo una kb`, `KB 16 + 15 kg`). — R2.3
- [x] T1.5 `importDay.ts` + tests (encabezados con/sin tildes, columnas Sesión ignoradas, herencia de bloque, error sin Ejercicio). — R1.3–R1.6, R1.10

## Fase 2 — Datos
- [x] T2.1 Esquema Dexie completo (incluye `checkins`, `photos` y los campos reservados de F1), tipos y repos. — R10.1, F1
- [x] T2.2 Alta y vinculación de Exercise por nombre normalizado. — R5.1
- [x] T2.3 `storage.persist()`. — R10.2

## Fase 3 — Plan
- [x] T3.1 Pantalla Mes: selector de mes y tarjetas de días. — R3.1, R3.5
- [x] T3.2 Hoja Importar día: subir archivo / pegar texto, vista previa, mes + nombre, reemplazo. — R1.1, R1.7–R1.9
- [x] T3.3 Pantalla Día, vista Lista con bloques de color, chips y carga. — R3.2, R3.3
- [x] T3.4 Editar ítems (editar, agregar, eliminar, reordenar) con reinterpretación. — R2.4, R2.5

## Fase 4 — Sesiones
- [x] T4.1 Iniciar sesión (numeración por día/mes) y restaurar sesión en curso. — R4.1, R4.7
- [x] T4.2 Ítems con "Anterior", OK en un toque y hoja Cambiar (LoadPicker, estado, nota). — R4.2–R4.4, R11.3
- [x] T4.3 Detalle serie por serie precargado. — R4.5
- [x] T4.4 Temporizador de descanso e intervalos/EMOM con vibración. — R4.6
- [x] T4.5 Finalizar sesión, resumen, nota general; editar/eliminar sesiones pasadas. — R4.8–R4.10
- [x] T4.6 Vista Grilla del día (S1…N, mínimo 4 columnas). — R3.4, R3.4.1

### Cambios v5 (después de la primera prueba)
- [x] T4.7 OK completa todas las series con la carga base; deshacer las desmarca. — R4.3, R4.5.2
- [x] T4.8 Completar todas las series indicadas marca el ítem hecho (OK o "con cambios"). — R4.5.1
- [x] T4.9 Dos descansos (entre series 30 s / entre ejercicios 1 min) con disparo automático, editables desde la sesión y guardados en ajustes. — R4.6.1–R4.6.3

## Fase 5 — Evolución y revisión
- [x] T5.1 `metrics.ts` + tests (historial, récords, adherencia, e1RM). — R5.2–R5.4
- [x] T5.2 Progreso: lista de ejercicios, detalle con gráfico SVG y tabla, unir ejercicios. — R5.1–R5.3
- [x] T5.3 `review.ts` + tests (cada veredicto, siguiente KB disponible, 16+15 → igualar). — R6.2, R6.3, R6.3.1
- [x] T5.4 Pantalla Revisión del mes + copiar como texto. — R6.1, R6.4, R6.5
- [x] T5.5 Exportar día/mes a CSV con columnas Sesión. — R3.6
- [x] T5.6 Ajustes: pesas KB disponibles, columnas de sesión, descansos. — R3.4.1, R6.3.1

## Fase 6 — Peso corporal y check-in
- [x] T6.1 `bodyweight.ts` + tests (promedio móvil con días faltantes, estadísticas mensuales, Δ). — R9.2, R9.3
- [x] T6.2 Chip "Peso de hoy" en el inicio + hoja de carga (un registro por día). — R9.1, R9.4
- [x] T6.3 Pantalla Peso corporal: gráfico con rangos, tarjetas por mes, editar/eliminar. — R9.2, R9.3, R9.5
- [x] T6.4 Tarjeta de peso en la Revisión del mes. — R6.6
- [x] T6.5 `checkins.ts` + tests (días vacíos ≠ 0, semanas lunes a domingo, días con la proteína cumplida). — R12.5–R12.7
- [x] T6.6 Chip "Check-in" en el inicio + CheckinSheet (sueño, energía, ProteinCounter, guía de porciones, nota) y objetivo en Ajustes. — R12.1–R12.4
- [x] T6.7 Bienestar en Progreso + tarjeta en la Revisión del mes. — R12.5, R12.6
- [x] T6.8 IMC y % de grasa opcionales al registrar el peso; masa grasa/magra; gráfico y promedios de % de grasa. — R9.6–R9.8

## Fase 7 — Comidas
- [x] T7.1 `meals.ts` + tests (ranking de autocompletado, búsqueda sin tildes). — R7.4, R8.2
- [x] T7.2 Día de comidas: navegación, secciones, carga de entradas con autocompletado, contador de proteína al pie, nota del día. — R7.1–R7.4, R7.8, R7.9, R12.2
- [x] T7.3 Editar/mover/eliminar, copiar de otro día, favoritas. — R7.5–R7.7
- [x] T7.4 Vista semana y búsqueda en el historial. — R8.1, R8.2

## Fase 8 — Respaldo y PWA
- [x] T8.1 Exportar/importar JSON y recordatorio a los 14 días. — R10.3, R10.4
- [x] T8.2 Manifest, ícono, service worker y prueba sin conexión. — R11.1
- [ ] T8.3 Medir el arranque en el celular y revisar los toques. — RNF1, R11.3 *(pendiente: medir en el celular una vez publicada; el bundle pesa ~133 kB gzip)*
- [x] T8.4 Publicar en GitHub Pages (`lubolle.github.io/entreno`) con un workflow que corre tests, build y deploy en cada push a `main`. — R11.1

### Cambios después de publicar
- [x] T9.1 Campos decimales con coma en iPhone (`DecimalInput`): carga, series, peso, IMC, % de grasa y pesas KB. — R11.5
- [x] T9.2 Comidas: guardar al salir del campo, botón para guardar y nota del día guardada al escribir. — R7.3.1

## Fase 10 — Proteína estimada (v7)
- [x] T10.1 `protein.ts` + tests: separar partes, cantidades (números, palabras, ½), unidades y gramos, sinónimo más largo, plurales, "sin dato" y el ejemplo del desayuno. — R13.3, R13.7
- [x] T10.2 Tabla `foods` (Dexie v2), precarga única, repo, `proteinOverride`, objetivo en gramos y respaldo. — R13.1, R13.2, R13.6
- [x] T10.3 Comidas: ≈ g por entrada, subtotal por comida, total del día con objetivo y aviso de "sin dato"; total en Semana. — R13.4, R13.6, R13.7, R13.10
- [x] T10.4 EntrySheet: desglose, asignar a alimento (sinónimo), crear alimento, fijar gramos a mano. — R13.4, R13.5
- [x] T10.5 Ajustes → Alimentos (lista, buscar, editar, agregar, borrar) y objetivo de proteína en gramos. — R13.2, R13.6
- [x] T10.6 Progreso → Bienestar y Revisión del mes: gramos por día, promedios y días con el objetivo cumplido. — R13.9

## Criterio de "terminado" por tarea
1. Cumple los criterios de aceptación de los requisitos que referencia.
2. `npm run build` y `npm test` sin errores.
3. Checkbox marcado en este archivo.
