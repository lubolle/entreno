import { Button, EmptyState } from '../../components';

export function MonthScreen() {
  return (
    <EmptyState
      icon="dumbbell"
      title="Todavía no hay días cargados"
      action={
        <Button variant="primary" icon="plus" disabled>
          Importar día (Fase 3)
        </Button>
      }
    >
      Importá cada día de tu rutina desde un CSV y vas a verlo acá, agrupado por bloque.
    </EmptyState>
  );
}
