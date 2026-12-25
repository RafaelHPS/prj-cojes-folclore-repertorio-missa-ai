import { useEffect, useMemo, useRef, useState } from 'react'
import type { MouseEvent } from 'react'
import { createPortal } from 'react-dom'

import { useCloseOnBack } from '@/hooks/useCloseOnBack'

import {
  EMPTY_SONG_FILTERS,
  SONG_FILTER_GROUPS,
  countGroupOptions,
  filterSongs,
  listActiveFilters,
  toggleSongFilter,
} from '../song-filters.util'
import type { SongFilterGroup, SongFilters } from '../song-filters.util'
import type { Song } from '../types'

interface SongFilterSheetProps {
  /** Músicas que já passaram pela busca, para a contagem bater com a lista. */
  songs: readonly Song[]
  filters: SongFilters
  onApply: (filters: SongFilters) => void
  onClose: () => void
}

interface FilterGroupFieldProps {
  group: SongFilterGroup
  selected: readonly string[]
  counts: ReadonlyMap<string, number>
  onToggle: (value: string) => void
}

function FilterGroupField({ group, selected, counts, onToggle }: FilterGroupFieldProps) {
  return (
    <fieldset>
      <legend className="mb-3 text-sm font-bold text-on-surface">{group.label}</legend>
      <div className="flex flex-wrap gap-2">
        {group.options.map(({ value, label }) => {
          const isSelected = selected.includes(value)
          const count = counts.get(value) ?? 0
          return (
            <button
              key={value}
              type="button"
              onClick={() => onToggle(value)}
              aria-pressed={isSelected}
              disabled={count === 0 && !isSelected}
              className={`flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-semibold transition disabled:opacity-40 ${
                isSelected
                  ? 'border-primary bg-primary text-on-primary'
                  : 'border-outline-variant bg-surface-container-lowest text-on-surface-variant enabled:hover:border-primary/40 enabled:hover:text-primary'
              }`}
            >
              {isSelected && (
                <span aria-hidden="true" className="material-symbols-outlined text-base">
                  check
                </span>
              )}
              {label}
              <span className="text-xs font-medium">{count}</span>
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}

/** `showModal` já prende o foco, trata o Esc e deixa o resto da página inerte. */
function useModalDialog() {
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    const previousOverflow = document.body.style.overflow
    dialog?.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      dialog?.close()
      document.body.style.overflow = previousOverflow
    }
  }, [])

  return dialogRef
}

/**
 * Painel de filtros: sobe da base no celular e abre centralizado em telas maiores.
 * As escolhas ficam em rascunho até confirmar, porque a tela de seleção desenha o
 * acervo inteiro e refazer a lista a cada toque travaria aparelhos simples.
 */
export function SongFilterSheet({ songs, filters, onApply, onClose }: SongFilterSheetProps) {
  useCloseOnBack(onClose)
  const dialogRef = useModalDialog()
  const [draft, setDraft] = useState<SongFilters>(filters)

  const resultCount = useMemo(() => filterSongs(songs, draft).length, [songs, draft])
  const hasSelection = listActiveFilters(draft).length > 0

  function handleBackdropClick(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) onClose()
  }

  function handleApply() {
    onApply(draft)
    onClose()
  }

  return createPortal(
    <dialog
      ref={dialogRef}
      aria-labelledby="song-filter-title"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={handleBackdropClick}
      className="mx-auto mb-0 mt-auto w-full max-w-none overflow-hidden rounded-t-3xl bg-surface p-0 text-on-surface backdrop:bg-black/40 sm:my-auto sm:max-w-xl sm:rounded-3xl"
    >
      <div className="flex max-h-[85dvh] flex-col">
        <header className="flex flex-none items-center justify-between border-b border-outline-variant px-5 py-3">
          <h2 id="song-filter-title" className="font-headline text-lg">
            Filtrar músicas
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar sem aplicar"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-on-surface-variant transition hover:bg-surface-container"
          >
            <span aria-hidden="true" className="material-symbols-outlined">
              close
            </span>
          </button>
        </header>

        <div className="flex-1 space-y-6 overflow-y-auto overscroll-contain px-5 py-5">
          {SONG_FILTER_GROUPS.map((group) => (
            <FilterGroupField
              key={group.key}
              group={group}
              selected={draft[group.key]}
              counts={countGroupOptions(songs, draft, group)}
              onToggle={(value) => setDraft((prev) => toggleSongFilter(prev, group.key, value))}
            />
          ))}
        </div>

        <footer className="flex flex-none items-center gap-3 border-t border-outline-variant bg-surface-container-lowest px-5 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3">
          <button
            type="button"
            onClick={() => setDraft(EMPTY_SONG_FILTERS)}
            disabled={!hasSelection}
            className="min-h-12 rounded-full px-4 text-sm font-bold text-primary transition hover:bg-primary/5 disabled:opacity-40"
          >
            Limpar
          </button>
          <button
            type="button"
            onClick={handleApply}
            className="min-h-12 flex-1 rounded-full bg-primary px-6 text-sm font-bold text-on-primary transition hover:bg-secondary"
          >
            <span aria-live="polite">
              {resultCount === 0
                ? 'Nenhuma música'
                : `Ver ${resultCount} música${resultCount !== 1 ? 's' : ''}`}
            </span>
          </button>
        </footer>
      </div>
    </dialog>,
    document.body,
  )
}
