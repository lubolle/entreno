import type { ComponentType } from 'react';
import { MealDayScreen } from './food/MealDayScreen';
import { ProgressScreen } from './progress/ProgressScreen';
import { ComponentsScreen } from './settings/ComponentsScreen';
import { SettingsScreen } from './settings/SettingsScreen';
import { MonthScreen } from './training/MonthScreen';

interface ScreenDef {
  title: string;
  component: ComponentType;
}

export const SCREENS = {
  month: { title: 'Entreno', component: MonthScreen },
  progress: { title: 'Progreso', component: ProgressScreen },
  meals: { title: 'Comidas', component: MealDayScreen },
  settings: { title: 'Ajustes', component: SettingsScreen },
  components: { title: 'Componentes', component: ComponentsScreen },
} satisfies Record<string, ScreenDef>;

export type ScreenId = keyof typeof SCREENS;
