import {
  LITURGICAL_SEASONS,
  LITURGICAL_SEASON_LABEL,
  MASS_PARTS,
  MASS_PART_LABEL,
  ORIGIN_LABEL,
} from './songs.schemas'
import type { Song, SongOrigin } from './types'

/**
 * Boa parte do acervo ainda não tem parte ou tempo preenchidos. Sem esta opção,
 * essas músicas sumiriam ao filtrar e ninguém saberia que falta classificá-las.
 */
export const UNCLASSIFIED = 'unclassified'

export type SongFilterGroupKey = 'parts' | 'seasons' | 'materials' | 'origins'

export type SongFilters = Record<SongFilterGroupKey, readonly string[]>

export interface SongFilterOption {
  value: string
  label: string
}

export interface SongFilterGroup {
  key: SongFilterGroupKey
  label: string
  /** `any`: basta uma das opções marcadas. `all`: a música precisa ter todas. */
  mode: 'any' | 'all'
  options: readonly SongFilterOption[]
  getValues: (song: Song) => readonly string[]
}

export interface ActiveSongFilter extends SongFilterOption {
  group: SongFilterGroupKey
}

export const EMPTY_SONG_FILTERS: SongFilters = {
  parts: [],
  seasons: [],
  materials: [],
  origins: [],
}

const ORIGINS: readonly SongOrigin[] = ['arquidiocese', 'salmos', 'cojes', 'outros']

function valuesOrUnclassified(values: readonly string[] | null): readonly string[] {
  return values && values.length > 0 ? values : [UNCLASSIFIED]
}

function getMaterials(song: Song): string[] {
  const materials: string[] = []
  if (song.partitura_url) materials.push('sheet')
  if (song.has_lyrics || song.letra_url) materials.push('lyrics')
  if (song.cifra_url) materials.push('chords')
  if (song.audio_url) materials.push('audio')
  return materials
}

export const SONG_FILTER_GROUPS: readonly SongFilterGroup[] = [
  {
    key: 'parts',
    label: 'Parte da missa',
    mode: 'any',
    options: [
      ...MASS_PARTS.map((part) => ({ value: part, label: MASS_PART_LABEL[part] })),
      { value: UNCLASSIFIED, label: 'Sem parte definida' },
    ],
    getValues: (song) => valuesOrUnclassified(song.suggested_parts),
  },
  {
    key: 'seasons',
    label: 'Tempo litúrgico',
    mode: 'any',
    options: [
      ...LITURGICAL_SEASONS.map((season) => ({
        value: season,
        label: LITURGICAL_SEASON_LABEL[season],
      })),
      { value: UNCLASSIFIED, label: 'Sem tempo definido' },
    ],
    getValues: (song) => valuesOrUnclassified(song.suggested_seasons),
  },
  {
    key: 'materials',
    label: 'Tem disponível',
    mode: 'all',
    options: [
      { value: 'sheet', label: 'Partitura' },
      { value: 'lyrics', label: 'Letra' },
      { value: 'chords', label: 'Cifra' },
      { value: 'audio', label: 'Áudio' },
    ],
    getValues: getMaterials,
  },
  {
    key: 'origins',
    label: 'Origem',
    mode: 'any',
    options: ORIGINS.map((origin) => ({ value: origin, label: ORIGIN_LABEL[origin] })),
    getValues: (song) => [song.origin],
  },
]

function matchesGroup(song: Song, group: SongFilterGroup, selected: readonly string[]): boolean {
  if (selected.length === 0) return true
  const values = group.getValues(song)
  return group.mode === 'all'
    ? selected.every((value) => values.includes(value))
    : selected.some((value) => values.includes(value))
}

/** Aplica os filtros: os grupos se somam (parte E tempo E material E origem). */
export function filterSongs(songs: readonly Song[], filters: SongFilters): Song[] {
  return songs.filter((song) =>
    SONG_FILTER_GROUPS.every((group) => matchesGroup(song, group, filters[group.key])),
  )
}

/**
 * Quantas músicas cada opção do grupo traria, respeitando os demais filtros.
 * Permite desabilitar opções que levariam a uma lista vazia.
 */
export function countGroupOptions(
  songs: readonly Song[],
  filters: SongFilters,
  group: SongFilterGroup,
): ReadonlyMap<string, number> {
  const base = group.mode === 'all' ? filters : { ...filters, [group.key]: [] }
  const counts = new Map<string, number>()
  for (const song of filterSongs(songs, base)) {
    for (const value of group.getValues(song)) counts.set(value, (counts.get(value) ?? 0) + 1)
  }
  return counts
}

/** Marca ou desmarca uma opção, sem alterar o objeto recebido. */
export function toggleSongFilter(
  filters: SongFilters,
  group: SongFilterGroupKey,
  value: string,
): SongFilters {
  const selected = filters[group]
  return {
    ...filters,
    [group]: selected.includes(value) ? selected.filter((v) => v !== value) : [...selected, value],
  }
}

/** Lista os filtros marcados, com rótulo, na ordem em que aparecem no painel. */
export function listActiveFilters(filters: SongFilters): ActiveSongFilter[] {
  return SONG_FILTER_GROUPS.flatMap((group) =>
    group.options
      .filter((option) => filters[group.key].includes(option.value))
      .map((option) => ({ ...option, group: group.key })),
  )
}
