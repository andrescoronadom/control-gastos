import { useState, type FormEvent } from 'react';
import { useDatabase } from '../../../app/database-context';
import { setDefaultGroup } from '../../../application/management/group-service';
import type { ExpenseGroup } from '../../../domain/models/group';
import type { AppSettings } from '../../../domain/models/settings';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { SegmentedControl } from '../ui/SegmentedControl';
import { TextField } from '../ui/TextField';

type HomeDisplayMode = NonNullable<AppSettings['homeDisplayMode']>;

const HOME_DISPLAY_OPTIONS: Array<{ value: HomeDisplayMode; label: string }> = [
  { value: 'both', label: 'Ambos' },
  { value: 'expenses_only', label: 'Solo gastos' },
  { value: 'incomes_only', label: 'Solo ingresos' },
];

export interface PreferencesSectionProps {
  settings: AppSettings;
  activeGroups: ReadonlyArray<ExpenseGroup>;
  onFeedback: (msg: string) => void;
  onError: (msg: string) => void;
}

export function PreferencesSection({
  settings,
  activeGroups,
  onFeedback,
  onError,
}: PreferencesSectionProps) {
  const { repos } = useDatabase();
  const [displayName, setDisplayName] = useState(settings.displayName ?? '');

  async function handleSaveDisplayName(e: FormEvent) {
    e.preventDefault();
    try {
      await repos.settings.update({
        displayName: displayName.trim() || undefined,
      });
      onFeedback('Nombre guardado');
    } catch {
      onError('No pudimos guardar el nombre.');
    }
  }

  async function handleChangeHomeDisplayMode(mode: HomeDisplayMode) {
    try {
      await repos.settings.update({ homeDisplayMode: mode });
      onFeedback('Preferencia de Inicio actualizada');
    } catch {
      onError('No pudimos actualizar la preferencia.');
    }
  }

  async function handleChangeMonthStartDay(rawDay: string) {
    const day = Number.parseInt(rawDay, 10);
    if (!Number.isFinite(day) || day < 1 || day > 28) return;
    try {
      await repos.settings.update({ monthStartDay: day });
      onFeedback(`Día de inicio del mes actualizado al día ${day}`);
    } catch {
      onError('No pudimos actualizar el día de inicio.');
    }
  }

  async function handleChangeDefaultGroup(groupId: string) {
    try {
      await setDefaultGroup(repos, groupId);
      onFeedback('Grupo predeterminado actualizado');
    } catch {
      onError('No pudimos actualizar el grupo predeterminado.');
    }
  }

  return (
    <div className="space-y-4">
      <Card className="space-y-3">
        <form
          onSubmit={(e) => void handleSaveDisplayName(e)}
          className="space-y-2"
        >
          <TextField
            label="Nombre en saludo de Inicio"
            placeholder="Ej. Andrés"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
          />
          <Button type="submit" variant="primary" size="md">
            Guardar nombre
          </Button>
        </form>
      </Card>

      <Card className="space-y-3">
        <h3 className="text-sm font-semibold text-[#111315]">
          Qué mostrar en Últimos movimientos de Inicio
        </h3>
        <SegmentedControl
          label="Movimientos visibles en Inicio"
          value={settings.homeDisplayMode ?? 'both'}
          options={HOME_DISPLAY_OPTIONS}
          onChange={(val) => void handleChangeHomeDisplayMode(val)}
        />
      </Card>

      <Card className="space-y-3">
        <label className="block space-y-1.5">
          <span className="text-xs font-semibold text-[#525866]">
            Día de inicio del mes (1–28)
          </span>
          <select
            aria-label="Día de inicio del mes"
            value={settings.monthStartDay ?? 1}
            onChange={(e) => void handleChangeMonthStartDay(e.target.value)}
            className="w-full min-h-11 rounded-2xl bg-[#F4F5F7] border border-[#E6E8EC] px-3.5 text-sm text-[#111315] focus:bg-white focus:outline-2 focus:outline-[#141517]"
          >
            {Array.from({ length: 28 }, (_, i) => i + 1).map((day) => (
              <option key={day} value={day}>
                Día {day} de cada mes
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1.5">
          <span className="text-xs font-semibold text-[#525866]">
            Grupo predeterminado para registrar
          </span>
          <select
            aria-label="Grupo predeterminado para registrar"
            value={settings.defaultGroupId}
            onChange={(e) => void handleChangeDefaultGroup(e.target.value)}
            className="w-full min-h-11 rounded-2xl bg-[#F4F5F7] border border-[#E6E8EC] px-3.5 text-sm text-[#111315] focus:bg-white focus:outline-2 focus:outline-[#141517]"
          >
            {activeGroups.map((group) => (
              <option key={group.id} value={group.id}>
                {group.name}
              </option>
            ))}
          </select>
        </label>
      </Card>
    </div>
  );
}
