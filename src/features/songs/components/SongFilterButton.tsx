import { useEffect, useRef, useState } from 'react'

import { listActiveFilters } from '../song-filters.util'
import type { SongFilters } from '../song-filters.util'
import type { Song } from '../types'

import { SongFilterSheet } from './SongFilterSheet'

interface SongFilterButtonProps {
  songs: readonly Song[]
  filters: SongFilters
  onChange: (filters: SongFilters) => void
}

/** Botão que fica ao lado da busca, com o número de filtros ativos, e abre o painel. */
export function SongFilterButton({ songs, filters, onChange }: SongFilterButtonProps) {
  const [isOpen, setIsOpen] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const activeCount = listActiveFilters(filters).length

  const wasOpenRef = useRef(false)

  // Só depois de o painel sair da tela: enquanto ele existe, a página atrás está
  // inerte e o navegador ignora o foco.
  useEffect(() => {
    if (wasOpenRef.current && !isOpen) buttonRef.current?.focus()
    wasOpenRef.current = isOpen
  }, [isOpen])

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setIsOpen(true)}
        aria-haspopup="dialog"
        aria-label={
          activeCount > 0
            ? `Filtrar, ${activeCount} filtro${activeCount !== 1 ? 's' : ''} ativo${activeCount !== 1 ? 's' : ''}`
            : 'Filtrar'
        }
        className={`flex h-12 flex-none items-center gap-2 rounded-2xl border px-3.5 text-sm font-bold transition ${
          activeCount > 0
            ? 'border-primary bg-primary-container text-on-primary-container'
            : 'border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:border-primary/40 hover:text-primary'
        }`}
      >
        <span aria-hidden="true" className="material-symbols-outlined text-xl">
          tune
        </span>
        <span className="hidden sm:inline">Filtrar</span>
        {activeCount > 0 && (
          <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-xs text-on-primary">
            {activeCount}
          </span>
        )}
      </button>
      {isOpen && (
        <SongFilterSheet
          songs={songs}
          filters={filters}
          onApply={onChange}
          onClose={() => setIsOpen(false)}
        />
      )}
    </>
  )
}
