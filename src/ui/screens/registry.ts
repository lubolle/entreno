import type { ComponentType } from 'react';
import { MealDayScreen } from './food/MealDayScreen';
import { MealSearchScreen } from './food/MealSearchScreen';
import { ExerciseScreen } from './progress/ExerciseScreen';
import { ProgressScreen } from './progress/ProgressScreen';
import { ComponentsScreen } from './settings/ComponentsScreen';
import { FoodsScreen } from './settings/FoodsScreen';
import { SettingsScreen } from './settings/SettingsScreen';
import { DayEditScreen } from './training/DayEditScreen';
import { DayScreen } from './training/DayScreen';
import { MonthScreen } from './training/MonthScreen';
import { ReviewScreen } from './training/ReviewScreen';
import { SessionScreen } from './training/SessionScreen';

interface ScreenDef {
  title: string;
  component: ComponentType;
}

export const SCREENS = {
  month: { title: 'Entreno', component: MonthScreen },
  day: { title: 'Día', component: DayScreen },
  dayEdit: { title: 'Editar día', component: DayEditScreen },
  session: { title: 'Sesión', component: SessionScreen },
  review: { title: 'Revisión del mes', component: ReviewScreen },
  progress: { title: 'Progreso', component: ProgressScreen },
  exercise: { title: 'Ejercicio', component: ExerciseScreen },
  meals: { title: 'Comidas', component: MealDayScreen },
  mealSearch: { title: 'Buscar comidas', component: MealSearchScreen },
  settings: { title: 'Ajustes', component: SettingsScreen },
  components: { title: 'Componentes', component: ComponentsScreen },
  foods: { title: 'Alimentos', component: FoodsScreen },
} satisfies Record<string, ScreenDef>;

export type ScreenId = keyof typeof SCREENS;
