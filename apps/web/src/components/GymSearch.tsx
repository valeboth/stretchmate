import { gymAliases, gymExercises, type GymExercise } from '@stretchmate/content';
import Fuse from 'fuse.js';
import { useId, useMemo, useState } from 'react';
import { ro } from '../i18n/ro';

type Entry = GymExercise & { aliases: string[] };

const entries: Entry[] = gymExercises.map((g) => ({
  ...g,
  aliases: gymAliases.filter((a) => a.id === g.id).map((a) => a.alias),
}));
const byId = new Map(entries.map((e) => [e.id, e]));

const fuse = new Fuse(entries, {
  keys: [
    { name: 'aliases', weight: 2 },
    { name: 'name', weight: 1 },
  ],
  threshold: 0.35,
  ignoreLocation: true,
});

const MAX_RESULTS = 8;

type Props = {
  selected: readonly string[];
  onAdd: (id: string) => void;
  onRemove: (id: string) => void;
};

export function GymSearch({ selected, onAdd, onRemove }: Props) {
  const [query, setQuery] = useState('');
  const inputId = useId();
  const listId = useId();

  const results = useMemo(
    () =>
      query.trim().length < 2
        ? []
        : fuse
            .search(query.trim(), { limit: MAX_RESULTS + selected.length })
            .map((r) => r.item)
            .filter((e) => !selected.includes(e.id))
            .slice(0, MAX_RESULTS),
    [query, selected],
  );

  return (
    <div className="flex flex-col gap-3">
      {selected.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {selected.map((id) => {
            const name = byId.get(id)?.name ?? id;
            return (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => onRemove(id)}
                  aria-label={ro.targets.remove(name)}
                  className="flex min-h-11 items-center gap-2 rounded-full border border-brand-light bg-brand/25 px-4 text-sm font-medium text-brand-light"
                >
                  {name} <span aria-hidden>×</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <label htmlFor={inputId} className="text-sm font-medium text-muted">
        {ro.targets.searchLabel}
      </label>
      <input
        id={inputId}
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={ro.targets.searchPlaceholder}
        autoComplete="off"
        role="combobox"
        aria-expanded={results.length > 0}
        aria-controls={listId}
        className="min-h-12 rounded-2xl border border-line bg-surface px-4 text-base text-text outline-none placeholder:text-muted focus:border-brand-light focus:ring-2 focus:ring-brand-light/30"
      />
      {query.trim().length >= 2 && (
        <ul id={listId} role="listbox" className="flex flex-col overflow-hidden rounded-2xl bg-surface">
          {results.length === 0 && <li className="px-4 py-3 text-sm text-muted">{ro.targets.noResults}</li>}
          {results.map((e) => (
            <li key={e.id} role="option" aria-selected={false}>
              <button
                type="button"
                onClick={() => {
                  onAdd(e.id);
                  setQuery('');
                }}
                className="flex min-h-12 w-full flex-col items-start border-b border-line/50 px-4 py-2 text-left last:border-0 hover:bg-surface-2"
              >
                <span>{e.name}</span>
                {e.aliases.length > 0 && <span className="text-xs text-muted">{e.aliases.join(', ')}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
