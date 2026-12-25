import { EMPTY_SONG_FILTERS, listActiveFilters, toggleSongFilter } from '../song-filters.util'
import type { SongFilters } from '../song-filters.util'

interface ActiveSongFiltersProps {
  filters: SongFilters
  onChange: (filters: SongFilters) => void
}

/** Filtros em uso, sempre à vista e removíveis com um toque, sem reabrir o painel. */
export function ActiveSongFilters({ filters, onChange }: ActiveSongFiltersProps) {
  const activeFilters = listActiveFilters(filters)
  if (activeFilters.length === 0) return null

  return (
    <div
      role="group"
      aria-label="Filtros ativos"
      className="mt-3 flex flex-wrap items-center gap-2"
    >
      {activeFilters.map(({ group, value, label }) => (
        <button
          key={`${group}-${value}`}
          type="button"
          onClick={() => onChange(toggleSongFilter(filters, group, value))}
          aria-label={`Remover filtro ${label}`}
          className="flex min-h-9 items-center gap-1 rounded-full bg-primary-container py-1 pl-3 pr-2 text-xs font-bold text-on-primary-container transition hover:bg-surface-container-high"
        >
          {label}
          <span aria-hidden="true" className="material-symbols-outlined text-base">
            close
          </span>
        </button>
      ))}
      {activeFilters.length > 1 && (
        <button
          type="button"
          onClick={() => onChange(EMPTY_SONG_FILTERS)}
          className="min-h-9 px-2 text-xs font-bold text-primary hover:underline"
        >
          Limpar tudo
        </button>
      )}
    </div>
  )
}
