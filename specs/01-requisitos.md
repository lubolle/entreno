# 01 · Requisitos

> Estado: **v7 — fases 0–10 implementadas y publicadas en lubolle.github.io/entreno, incluidos los cambios de v5**
> Formato de criterios: EARS ("CUANDO … el sistema DEBE …").
> v2: modelo mes → día → bloque, importación de CSV por día, registro rápido con detalle opcional y revisión mensual.
> v3: se agrega el peso corporal; comidas sin conteo de calorías (registro simple); grilla con 4 columnas de sesión por defecto.
> v4: check-in diario (sueño, energía, porciones de proteína); hoja de ruta para lo que viene después (sección 10).
> v6: IMC y % de grasa corporal opcionales al registrar el peso (R9.6–R9.8).
> v7 (después de usarla): proteína estimada en gramos a partir de las comidas cargadas, con una lista de alimentos estándar (R13). Cambia R7.9.
> v5 (después de la primera prueba en el gimnasio): OK completa todas las series; completar las series marca el ejercicio; dos descansos configurables (entre series y entre ejercicios).

## 1. Visión

App personal, instalable en el celular (PWA), para:

1. Cargar mi plan de entrenamiento del mes (un CSV por día) y verlo de forma clara.
2. Registrar en el gimnasio lo que hice en cada sesión, rápido.
3. Ver mi evolución por ejercicio, sesión a sesión y mes a mes, y recibir sugerencias para el mes siguiente.
4. Registrar qué como en cada comida, de forma simple y **sin contar calorías**.
5. Registrar mi peso corporal y ver su tendencia.
6. Hacer un check-in diario rápido (sueño, energía, porciones de proteína) que me sirva de guía para definirme.

Usuario único. Funciona sin conexión. Los datos viven en el dispositivo.

## 2. Fuera de alcance (v1)

- Cuentas, login, sincronización entre dispositivos.
- Conteo de calorías o macros, bases de datos de alimentos y escaneo de código de barras.
- Lo listado en la **hoja de ruta** (sección 10): foto de comida con estimación por LLM, suplementos y sus efectos, medidas y fotos de progreso, objetivo y check-in semanal.
- Generación automática de planes de entrenamiento.
- Wearables (Apple Health, Google Fit).

## 3. Glosario

| Término | Definición |
|---|---|
| Plan mensual | El entrenamiento de un mes (p. ej. "Noviembre 2026"), formado por días. |
| Día | Una rutina del plan (p. ej. "Día 1 — Potencia/Fuerza"), importada de **un CSV**. Se repite varias veces en el mes. |
| Bloque | Agrupación dentro del día: Potencia, Fuerza, Hombro, Core, Metcon, Paddle, etc. Es texto libre que viene del CSV. |
| Ítem | Una fila del día: bloque, ejercicio, objetivo y peso base. |
| Objetivo | Texto de la prescripción, p. ej. `4x5 por lado, explosividad de empuje para el pop-up`. |
| Prescripción | Lo que la app logra interpretar del objetivo o del nombre: series × reps, por lado, minutos, EMOM, descanso. |
| Peso base | Carga planificada, p. ej. `KB 16 kg`, `KB 16 + 15 kg`, `Peso corporal`, `Banda 10 kg`, `Resistencia media`. |
| Sesión | Una ejecución de un día en una fecha. Se numera por día dentro del mes (Sesión 1, 2, 3…). |
| Resultado | Lo registrado para un ítem en una sesión: estado + carga usada + nota, y opcionalmente el detalle serie por serie. |
| Ejercicio | Identidad de un movimiento a lo largo de los meses, para comparar la evolución aunque cambie de día o de bloque. |

## 4. Requisitos — Plan e importación

### R1. Importar un día desde CSV
**Historia:** Como usuario quiero cargar cada día de mi rutina desde un CSV, igual que mi planilla.

- R1.1 El usuario DEBE poder importar un día **subiendo un archivo** `.csv`/`.tsv` o **pegando el texto** copiado de una planilla (Google Sheets / Excel).
- R1.2 El sistema DEBE detectar automáticamente el separador: tabulación, `;` o `,`.
- R1.3 El sistema DEBE reconocer las columnas por su nombre sin importar mayúsculas ni tildes: `Bloque`, `Ejercicio` (obligatoria), `Objetivo`, `Peso Base`. Las columnas desconocidas DEBEN ignorarse.
- R1.4 Las columnas `Sesión N` DEBEN aceptarse e ignorarse: el CSV define solo el plan y viene con esas columnas vacías.
- R1.5 El sistema DEBE tolerar filas con columnas finales faltantes (p. ej. la fila de Paddle sin "Sesión 1"), campos entre comillas con separadores adentro y filas en blanco.
- R1.6 SI una fila no tiene `Bloque`, el sistema DEBE heredar el bloque de la fila anterior.
- R1.7 Antes de guardar, el sistema DEBE mostrar una **vista previa** con los ítems agrupados por bloque, la prescripción interpretada de cada uno y las advertencias (columnas faltantes, filas descartadas).
- R1.8 En la vista previa, el usuario DEBE elegir el **mes** (por defecto, el actual) y el **nombre del día** (por defecto "Día N", el siguiente libre del mes).
- R1.9 SI ya existe un día con ese nombre en el mes, el sistema DEBE ofrecer **reemplazarlo** o crear uno nuevo. Al reemplazarlo, las sesiones ya registradas DEBEN conservarse y asociarse por nombre de ejercicio.
- R1.10 CUANDO el CSV no tiene la columna `Ejercicio`, el sistema DEBE rechazar la importación con un mensaje que muestre el formato esperado.

### R2. Interpretación de prescripción y carga
**Historia:** Como usuario quiero que la app entienda "4x5 por lado" o "KB 16 kg" sin que tenga que reescribirlo.

- R2.1 El sistema DEBE conservar y mostrar siempre el **texto original** de objetivo y peso base; la interpretación es complementaria.
- R2.2 El sistema DEBE interpretar, buscando en el objetivo y en el nombre del ejercicio:
  - `NxM` → N series de M reps (`4x8`).
  - `NxM por lado` → por lado.
  - `NxM'` → N rondas de M minutos (`4x2'`); `(K' desc)` → descanso de K minutos.
  - `EMOM N'` → EMOM de N minutos.
  - `al fallo` → reps al fallo.
- R2.3 El sistema DEBE interpretar el peso base:
  - `KB 16 kg`, `16kb`, `16 kg` → una carga de 16 kg (equipo KB si se indica).
  - `KB 16 + 15 kg` → dos cargas (16 kg y 15 kg).
  - `Peso corporal` → peso corporal.
  - `Banda 10 kg` → banda de 10 kg.
  - Cualquier otro texto (`Resistencia media`) → solo texto.
- R2.4 SI no se puede interpretar, el ítem DEBE mostrarse igual con su texto, sin error.
- R2.5 El usuario DEBE poder editar cualquier ítem (bloque, nombre, objetivo, peso base), agregar o eliminar ítems y reordenarlos dentro de la app.

### R3. Vista del plan
**Historia:** Como usuario quiero ver mi rutina bien presentada, no como una planilla cruda.

- R3.1 La pantalla **Mes** DEBE mostrar los días del plan como tarjetas, con su resumen de bloques, el nº de sesiones hechas y la fecha de la última.
- R3.2 La pantalla **Día** DEBE mostrar los ítems agrupados por bloque, cada bloque con un **color y un ícono** propios (colores asignados de forma estable por nombre de bloque).
- R3.3 Cada ítem DEBE mostrar: nombre, chips de prescripción (`4 × 5`, `por lado`, `EMOM 12'`), carga base y el detalle del objetivo en texto secundario.
- R3.4 La pantalla Día DEBE ofrecer una **vista grilla**, como la planilla: filas = ítems y columnas = Sesión 1…N con el resultado de cada sesión. En el celular, con scroll horizontal y la primera columna fija.
- R3.4.1 La grilla DEBE mostrar siempre **al menos 4 columnas de sesión** (valor configurable en Ajustes), vacías hasta completarse. SI se hacen más sesiones, DEBEN agregarse columnas.
- R3.5 El usuario DEBE poder navegar a meses anteriores.
- R3.6 El usuario DEBE poder **exportar** un día o el mes completo a CSV con el mismo formato, incluidas las columnas `Sesión N` completas con lo registrado.

## 5. Requisitos — Registro de sesiones

### R4. Sesión en el gimnasio
**Historia:** Como usuario en el gimnasio quiero marcar cada ejercicio con uno o dos toques.

- R4.1 El usuario DEBE poder iniciar una sesión desde un día del plan. La sesión toma el número siguiente para ese día en el mes.
- R4.2 Para cada ítem el sistema DEBE mostrar la carga base y **lo de la sesión anterior** de ese día (p. ej. "S1: 16 kg · solo una kb").
- R4.3 **Registro rápido:** cada ítem DEBE tener la acción **"OK"** en un toque, que lo marca hecho como estaba planeado **y marca como completadas todas las series de la prescripción con la carga base y las reps (o el tiempo) del plan**. Tocar OK de nuevo lo vuelve a pendiente y desmarca las series, sin borrar los valores cargados.
- R4.4 Cada ítem DEBE permitir **"Cambiar"**: carga usada (selector rápido con las pesas de KB habituales y valor libre en kg; dos cargas para el trabajo con 2 KB), nota libre y estado `hecho` / `parcial` / `salteado`.
- R4.5 Cada ítem DEBE permitir abrir el **detalle serie por serie** (peso × reps, o tiempo), precargado desde la prescripción (p. ej. 4 filas de 5 reps a 16 kg). Cada serie se confirma individualmente.
- R4.5.1 CUANDO en el detalle se completan **todas las series indicadas**, el ítem DEBE quedar hecho automáticamente, sin tener que tocar OK: como "OK" si los valores coinciden con el plan, o como "hecho con cambios" (carga y reps registradas) si no.
- R4.5.2 El botón OK DEBE verse activo siempre que el ítem esté hecho, se haya marcado con OK o completando las series.
- R4.6 El sistema DEBE ofrecer un **temporizador** de descanso y de intervalos para los ítems EMOM o por rondas (avisa cada minuto o en cada cambio de trabajo/descanso, con vibración si está disponible).
- R4.6.1 Hay **dos descansos**: **entre series** (por defecto 30 s) y **entre ejercicios** (por defecto 1 min). SI la prescripción indica un descanso (p. ej. `(1' desc)`), ese reemplaza al descanso entre series de ese ítem.
- R4.6.2 CUANDO se marca una serie que no es la última, el sistema DEBE iniciar el descanso **entre series**. CUANDO se completa la última serie indicada o se toca OK, DEBE iniciar el descanso **entre ejercicios**.
- R4.6.3 Ambos descansos DEBEN poder modificarse en Ajustes **y desde la pantalla de la sesión** (el cambio queda guardado para las próximas). Durante un descanso se mantiene el ajuste rápido de ±15 s.
- R4.7 SI la app se cierra o recarga durante una sesión, CUANDO se vuelve a abrir, el sistema DEBE restaurarla sin pérdida de datos.
- R4.8 CUANDO el usuario finaliza la sesión, el sistema DEBE guardar fecha y duración y mostrar un resumen: ítems hechos/parciales/salteados, cargas que subieron respecto de la sesión anterior y récords (R5.3).
- R4.9 El usuario DEBE poder descartar una sesión en curso (con confirmación) y editar o eliminar sesiones pasadas.
- R4.10 El usuario DEBE poder agregar una nota general a la sesión.

### R5. Evolución
**Historia:** Como usuario quiero ver si estoy mejorando, dentro del mes y entre meses.

- R5.1 Los ítems DEBEN vincularse a un **Ejercicio** por nombre normalizado (sin mayúsculas, tildes ni espacios extra). El usuario DEBE poder unir dos nombres como el mismo ejercicio (p. ej. "Turkish Get-Up" y "TGU").
- R5.2 Por ejercicio, el sistema DEBE mostrar un gráfico de la carga usada por sesión a lo largo de los meses (cuando haya kg) y una tabla con fecha, mes, carga, estado y nota.
- R5.3 El sistema DEBE detectar récords por ejercicio: mayor carga usada y, si hay detalle de series, mayor e1RM (Epley) y mayor volumen.
- R5.4 La pantalla Mes DEBE mostrar la **adherencia**: sesiones hechas por día y % de ítems completados.

### R6. Revisión mensual y sugerencias
**Historia:** Como usuario quiero que, al terminar el mes, la app me diga qué ejercicios están listos para progresar.

- R6.1 El usuario DEBE poder abrir la **revisión del mes** en cualquier momento.
- R6.2 Por ítem, el sistema DEBE clasificar:
  - **Listo para progresar**: en las últimas 2 sesiones se marcó "OK" o se usó una carga ≥ la base, sin estado parcial.
  - **Consolidar**: está hecho pero con cargas menores que la base o con estados parciales.
  - **Revisar**: salteado en ≥ 50 % de las sesiones o carga por debajo de la base en todas.
  - **Sin datos**: menos de 2 sesiones.
- R6.3 Para los "Listo para progresar" con carga en kg, el sistema DEBE sugerir una progresión concreta: la **siguiente pesa de KB disponible** o +1 rep/serie si se prefiere mantener la carga.
- R6.3.1 Las pesas de KB disponibles DEBEN configurarse en Ajustes (por defecto 8, 12, 16, 20, 24, 28, 32 kg). La lista se usa para la sugerencia de R6.3 y para los botones rápidos de carga de R4.4. Motivo: las KB van en saltos fijos, así que la app nunca debe sugerir un peso que no existe (p. ej. 18 kg).
- R6.4 La revisión DEBE mostrar el motivo de cada clasificación (p. ej. "S3 y S4 en OK con 16 kg → probá 20 kg o 4×6").
- R6.5 La revisión DEBE poder exportarse/copiarse como texto, para usarla al armar el CSV del mes siguiente.
- R6.6 La revisión DEBE incluir el resumen de peso corporal del mes (R9.3).

## 6. Requisitos — Alimentación y peso corporal

### R7. Registro de comidas (sin calorías)
**Historia:** Como usuario quiero anotar rápido qué comí, sin contar calorías ni pesar comida.

- R7.1 Navegación por día: hoy por defecto, anterior/siguiente y elegir fecha.
- R7.2 El día DEBE organizarse por comidas: desayuno, almuerzo, merienda, cena, snacks.
- R7.3 El usuario DEBE poder agregar a una comida una o más entradas de **texto libre** (p. ej. "2 huevos revueltos", "tostada con palta").
- R7.4 Al escribir, el sistema DEBE **autocompletar** con entradas usadas antes, primero las más frecuentes y recientes.
- R7.5 El usuario DEBE poder editar, mover a otra comida o eliminar una entrada.
- R7.6 El usuario DEBE poder **copiar una comida** de otro día (p. ej. "mismo desayuno que ayer").
- R7.7 El usuario DEBE poder guardar comidas **favoritas** (conjunto de entradas con nombre, p. ej. "Desayuno de siempre") y cargarlas en un toque.
- R7.8 El usuario DEBE poder agregar una nota libre al día.
- R7.3.1 Lo escrito en "Agregar…" DEBE guardarse también al salir del campo (tocar fuera, cambiar de pantalla), no solo con Enter/Listo. La nota del día DEBE guardarse mientras se escribe.
- R7.9 El sistema NO DEBE pedir ni mostrar calorías ni macros, **salvo la proteína estimada en gramos (R13)**. *(v7: antes excluía también los gramos de proteína.)*

### R8. Historial de comidas
- R8.1 El sistema DEBE ofrecer una vista **semana**: cada día de lunes a domingo con lo registrado en cada comida.
- R8.2 El usuario DEBE poder buscar en el historial (p. ej. "¿cuándo comí pescado?") y ver las fechas en que aparece.

### R9. Peso corporal
**Historia:** Como usuario quiero registrar mi peso y ver la tendencia, sin que me afecten las variaciones día a día.

- R9.1 El usuario DEBE poder registrar su peso (kg, un decimal) con fecha, por defecto hoy. Un registro por día: si ya existe uno, se reemplaza (con aviso).
- R9.2 El sistema DEBE mostrar un gráfico con los registros y el **promedio móvil de 7 días**, con rangos de 1 mes, 3 meses y todo.
- R9.3 El sistema DEBE mostrar por mes: promedio, mínimo, máximo y diferencia del promedio contra el mes anterior.
- R9.4 Registrar el peso de hoy DEBE estar a 2 toques desde la pantalla de inicio.
- R9.5 El usuario DEBE poder editar o eliminar registros.
- R9.6 Al registrar el peso, el usuario PUEDE cargar **opcionalmente** el **IMC** y el **% de grasa corporal** que muestra su balanza. Dejarlos vacíos es válido y no cuenta como 0; se pueden completar o corregir después.
- R9.7 SI un registro tiene % de grasa, el sistema DEBE mostrar la **masa grasa** y la **masa magra** estimadas en kg (peso × % y peso − masa grasa), aclarando que son estimaciones de la balanza.
- R9.8 En Peso, el sistema DEBE mostrar la evolución del % de grasa (registros + promedio de 7 días, como el peso) y, en el resumen mensual y en la revisión del mes, el promedio de % de grasa y su diferencia contra el mes anterior. El IMC se muestra en cada registro pero no se grafica.

### R12. Check-in diario
**Historia:** Como usuario quiero registrar en segundos cómo dormí, cómo me siento y cuánta proteína comí, para entender mis semanas buenas y malas y cuidar la proteína sin contar calorías.

- R12.1 Una vez por día, y siempre opcional, el usuario DEBE poder registrar: **sueño** (1–5), **energía** (1–5), **porciones de proteína** (contador con + / −) y una nota breve. Cada campo se guarda por separado; no hace falta completarlos todos.
- R12.2 El check-in de hoy DEBE estar accesible desde el inicio (junto a "Peso de hoy"); el contador de proteína DEBE aparecer también al pie del día en Comidas. Ambos editan el mismo registro.
- R12.3 El usuario DEBE poder definir un objetivo diario de porciones de proteína (por defecto 4), mostrado como progreso (●●●○).
- R12.4 El sistema DEBE mostrar una guía de qué cuenta como porción: una palma de carne/pollo/pescado (~100–120 g cocido), 2–3 huevos, 1 scoop de proteína en polvo, 1 pote de yogur alto en proteína (~200 g).
- R12.5 En Progreso, el sistema DEBE mostrar la evolución de sueño, energía y porciones (registros diarios + promedio semanal).
- R12.6 La Revisión del mes (R6) DEBE incluir los promedios del mes de sueño, energía y porciones, y los días con el objetivo de proteína cumplido.
- R12.7 Los días sin check-in NO DEBEN contarse como 0 en los promedios.

### R13. Proteína estimada desde las comidas (v7)
**Historia:** Mis comidas se repiten (p. ej. "2 huevos revueltos + 2 tostadas con mantequilla de maní"). Quiero que, al cargarlas como siempre en texto libre, la app haga una cuenta aproximada de la proteína, para saber si llego a mi objetivo sin pesar nada ni contar calorías.

- R13.1 El sistema DEBE tener una lista de **alimentos estándar**, cada uno con un nombre, sinónimos y su proteína aproximada **por unidad habitual** (p. ej. huevo: 1 unidad = 6 g; mantequilla de maní: 1 cucharada = 4 g) y, opcionalmente, **por 100 g** (para "150 g de pollo").
- R13.2 La lista DEBE venir **precargada** con ~40 alimentos comunes (Argentina) y el usuario DEBE poder editarlos, agregar nuevos y borrarlos en Ajustes → Alimentos. Editar un alimento recalcula todas las entradas que lo usan, también las pasadas.
- R13.3 CUANDO el usuario agrega una entrada, el sistema DEBE interpretarla sin pedir nada más: separar las partes ("con", "y", "+", ",", "más"), leer la cantidad (número, "un/una", "dos"…"diez", "medio/media", "½", "1/2"), la unidad opcional ("cda", "feta", "vaso", "scoop", "g"…) y reconocer el alimento por nombre o sinónimo, sin tildes, mayúsculas ni plurales. Sin cantidad, cuenta 1 unidad.
  - Ejemplo: "2 huevos revueltos + 2 tostadas con mantequilla de maní" → 2 × huevo (12 g) + 2 × tostada (6 g) + 1 cda mantequilla de maní (4 g) = **≈ 22 g**.
- R13.4 Cada entrada DEBE mostrar su estimación (**≈ 22 g**) y, al tocarla, el desglose de cómo se interpretó cada parte. Las partes no reconocidas se muestran como **"sin dato"** y no suman.
- R13.5 Desde el desglose, el usuario DEBE poder: (a) asignar una parte "sin dato" a un alimento existente (queda como sinónimo para la próxima vez), (b) crear un alimento nuevo con su proteína por unidad, o (c) fijar a mano los gramos de esa entrada (tiene prioridad sobre el cálculo).
- R13.6 Cada comida DEBE mostrar su subtotal y el día su **total en gramos** contra un **objetivo diario en gramos** configurable en Ajustes (por defecto 1,6 g por kg del último peso registrado, redondeado a 5 g; 120 g si no hay peso). La vista Semana DEBE mostrar el total de cada día.
- R13.7 Si el día tiene partes "sin dato", el total DEBE indicarlo ("≈ 95 g + 2 sin dato") para no dar una cifra falsamente completa.
- R13.8 El **contador manual de porciones** (R12) se mantiene como está y es independiente: la estimación en gramos se muestra aparte.
- R13.9 En Progreso → Bienestar y en la Revisión del mes, el sistema DEBE mostrar los gramos estimados por día (promedio semanal/mensual y días con el objetivo cumplido), contando solo los días con comidas cargadas (R12.7).
- R13.10 La estimación es **aproximada** y la app DEBE decirlo una vez en la pantalla (p. ej. "Estimación orientativa según valores promedio").

## 7. Requisitos — Generales

### R10. Datos
- R10.1 Todo se guarda localmente (IndexedDB) y persiste.
- R10.2 Pedir almacenamiento persistente al navegador.
- R10.3 Exportar/importar un respaldo completo en JSON (la importación reemplaza todo, con confirmación).
- R10.4 Recordar el respaldo si pasaron más de 14 días.

### R11. PWA y usabilidad
- R11.1 Instalable (manifest + service worker) y funcional sin conexión.
- R11.2 Diseño pensado primero para el celular (toques ≥ 44 px, navegación inferior), modo oscuro del sistema; la vista grilla y la importación DEBEN verse bien también en la computadora.
- R11.3 Marcar un ítem como hecho según lo planeado DEBE requerir **1 toque**.
- R11.4 Interfaz en español, kg con un decimal como máximo.
- R11.5 Los campos de kg, IMC y % de grasa DEBEN aceptar coma o punto decimal ("7,5" o "7.5") y mostrar coma. Motivo: Safari en iPhone descarta la coma en los campos `type="number"`, así que se usan campos de texto con teclado decimal.

## 8. Requisitos no funcionales
- RNF1 Arranque en < 2 s en un celular de gama media.
- RNF2 Sin servidor, sin servicios externos, sin telemetría.
- RNF3 Tests unitarios para el parser de CSV, la interpretación de prescripción y carga, la revisión mensual, el autocompletado de comidas, la estimación de proteína y las estadísticas de peso corporal. El extracto de ejemplo (Apéndice A) DEBE ser un caso de prueba.

## 9. Decisiones tomadas
| Pregunta | Decisión |
|---|---|
| CSV con varios días | Un CSV por día. |
| Columnas `Sesión N` del CSV | Vienen vacías; la app las completa y las exporta. |
| Forma de registro | "OK" en un toque + Cambiar + detalle de series opcional. |
| Mes nuevo | Se importa un CSV nuevo por día. |
| Peso corporal | Sí, con tendencia. |
| Calorías | No se cuentan; registro de comidas en texto libre. |
| Sesiones por día y mes | ≈ 4; la grilla muestra 4 columnas por defecto. |
| Pesas KB disponibles | Configurable en Ajustes; por defecto 8–32 kg de a 4. |
| Proteína | Porciones por día en el check-in. v7: además, gramos estimados desde las comidas con alimentos estándar precargados y editables; el contador de porciones queda aparte. Sin calorías. |
| Foto de comida + LLM | Para después (v2); el modelo de datos de v1 queda preparado. |
| Suplementos, medidas/fotos, objetivo semanal | Para después; en la hoja de ruta. |

## 10. Hoja de ruta (después de v1)

Ideas aprobadas como dirección pero **fuera de v1**. Cada una se especifica en detalle antes de desarrollarla.

### F1. Foto de comida con estimación por LLM
- Sacar o elegir una foto de la comida; un modelo con visión (p. ej. Claude) estima los alimentos, las porciones, las calorías y los nutrientes, y el usuario confirma o corrige.
- Sin servidor: llamada directa desde la app con la **clave de API del usuario**, guardada solo en el dispositivo.
- Privacidad: la foto se envía a un servicio externo **solo cuando el usuario lo pide**, con aviso la primera vez.
- La estimación se guarda **marcada como estimación**, con el modelo y la fecha. Cambia R7.9: los números se muestran solo si el usuario activa esta función.
- **Preparación en v1:** `MealEntry` tiene campos opcionales `photoId` y `estimate` (sin UI), y existe la tabla `photos`.

### F2. Suplementos y sus efectos (creatina, proteína en polvo, etc.)
- Registro por suplemento: fecha de inicio, de fin y dosis, y una marca diaria de "lo tomé".
- Comparación **antes vs. después** de: promedio de peso, medidas, ritmo de progresión de las cargas, adherencia, sueño y energía (R12).
- Advertencias que la app DEBE mostrar: es una observación personal, no una prueba de causa; la creatina suele sumar 1–2 kg de agua en las primeras semanas; conviene tener 2–4 semanas de datos previos y cambiar una sola variable a la vez.
- **Preparación en v1:** el check-in diario (R12) ya junta los datos previos al inicio de un suplemento.

### F3. Medidas y fotos de progreso
- Cintura (principal), cadera, pecho, brazo y muslo; fotos de frente, perfil y espalda, comparadas lado a lado por mes.

### F4. Objetivo y check-in semanal
- Objetivo de cintura o rango de peso; cada semana, la tendencia contra el objetivo y un aviso si el ritmo es muy rápido (> ~1 % del peso por semana) o si está estancado.

## Apéndice A — Ejemplo de CSV (un día)

```tsv
Bloque	Ejercicio	Objetivo	Peso Base	Sesión 1
Potencia	KB Clean + Push Press unilateral	4x5 por lado, explosividad de empuje para el pop-up	KB 16 kg
Fuerza	Thruster con 2 KB (rack)	4x8, sentadilla + press, gasto calórico alto	KB 16 + 15 kg
Fuerza	flexión en anillas al fallo	4x6, potencia de pop-up	Peso corporal
Hombro	Face pull con banda + rotación externa	3x15, salud de manguito para remar	Banda 10 kg
Core	Turkish Get-Up	3x2 por lado, estabilidad de hombro y tronco	KB 16 kg
Metcon	EMOM 12': min impar 10 swings, min par 6 burpees	Quemar grasa, capacidad metabólica	KB 16 kg
Paddle	Bloque Paddle Trainer, 4x2' (1' desc)	Resistencia de remada	Resistencia media
```

Interpretación esperada:

| Ejercicio | Prescripción | Carga |
|---|---|---|
| KB Clean + Push Press unilateral | 4 × 5, por lado | 16 kg (KB) |
| Thruster con 2 KB (rack) | 4 × 8 | 16 kg + 15 kg (KB) |
| flexión en anillas al fallo | 4 × 6, al fallo | peso corporal |
| Face pull con banda + rotación externa | 3 × 15 | banda 10 kg |
| Turkish Get-Up | 3 × 2, por lado | 16 kg (KB) |
| EMOM 12': … | EMOM 12' | 16 kg (KB) |
| Bloque Paddle Trainer, 4x2' (1' desc) | 4 × 2', desc. 1' | "Resistencia media" |

Y resultados de sesión como los de la planilla: `ok` → hecho con la carga base · `16kb` → 16 kg · `12kb` → 12 kg · `16kb solo una kb` → 16 kg + nota "solo una kb".
