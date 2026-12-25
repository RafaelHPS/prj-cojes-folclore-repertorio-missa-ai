import { create } from 'zustand'

import { EMPTY_SONG_FILTERS } from './song-filters.util'
import type { SongFilters } from './song-filters.util'

interface SongFiltersState {
  filters: SongFilters
  setFilters: (filters: SongFilters) => void
}

/**
 * Filtros da lista de músicas. Ficam fora da página para sobreviver à ida e volta
 * da edição (filtrar, abrir uma música, voltar), mas só em memória: ao recarregar
 * o site, a lista volta completa.
 */
export const useSongFiltersStore = create<SongFiltersState>()((set) => ({
  filters: EMPTY_SONG_FILTERS,
  setFilters: (filters) => set({ filters }),
}))
