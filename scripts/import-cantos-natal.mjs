/**
 * Importa os cantos de Natal de cantos-natal.json, cada um com sua partitura.
 *
 * Título igual não basta para dizer que é a mesma música ("Nesta mesa" também é um
 * canto do Zé Vicente). Só há decisão automática quando título E autor conferem;
 * os demais casos ficam em REVISAR até alguém decidir por --create ou --attach.
 *
 * Uso:
 *   node scripts/import-cantos-natal.mjs <pasta_dos_pdfs> [opções]
 *
 *   --create=2,8       cria estes cantos mesmo havendo título parecido
 *   --attach=8:<id>    põe a partitura do canto 8 na música <id>, se ela não tiver
 *   --apply            grava; sem ele, só simula
 *
 * É seguro rodar de novo: nenhuma partitura existente é substituída.
 */
import { createClient } from '@supabase/supabase-js'
import { existsSync, readFileSync } from 'fs'
import { join } from 'path'
import { config } from 'dotenv'
config()

const BUCKET = 'song-files'
const PAGE_SIZE = 1000
const MANIFEST_URL = new URL('./cantos-natal.json', import.meta.url)
const REQUIRED_ENV = ['VITE_SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'IMPORT_TEAM_ID']
const TEAM_ID = process.env.IMPORT_TEAM_ID

function normalize(text) {
  return (text ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

function parseOptions(args) {
  const options = { pdfDir: null, isApply: false, create: new Set(), attach: new Map() }
  for (const arg of args) {
    if (arg === '--apply') options.isApply = true
    else if (arg.startsWith('--create=')) {
      for (const number of arg.slice(9).split(',')) options.create.add(Number(number))
    } else if (arg.startsWith('--attach=')) {
      for (const pair of arg.slice(9).split(',')) {
        const [number, songId] = pair.split(':')
        options.attach.set(Number(number), songId)
      }
    } else if (arg.startsWith('--') || options.pdfDir) throw new Error(`Opção inválida: ${arg}`)
    else options.pdfDir = arg
  }
  if (!options.pdfDir) throw new Error('Informe a pasta dos PDFs.')
  return options
}

/** O Supabase devolve no máximo 1000 linhas por consulta, e o acervo passa disso. */
async function fetchTeamSongs(supabase) {
  const songs = []
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from('songs')
      .select('id, title, artist, partitura_url')
      .eq('team_id', TEAM_ID)
      .order('id')
      .range(from, from + PAGE_SIZE - 1)
    if (error) throw error
    songs.push(...data)
    if (data.length < PAGE_SIZE) return songs
  }
}

function findCandidates(canto, songs) {
  const names = [canto.title, ...canto.aliases].map(normalize)
  return songs.filter((song) => {
    const title = ` ${normalize(song.title)} `
    return names.some((name) => title.includes(` ${name} `) || ` ${name} `.includes(title))
  })
}

function hasSameArtist(canto, song) {
  const words = normalize(song.artist).split(' ')
  return canto.artistKeys.some((key) => words.includes(key))
}

function planAttach(song) {
  return { action: song.partitura_url ? 'PULAR' : 'ANEXAR', song, candidates: [] }
}

function planCanto(canto, songs, options) {
  if (options.attach.has(canto.number)) {
    const songId = options.attach.get(canto.number)
    const song = songs.find(({ id }) => id === songId)
    if (!song) throw new Error(`Canto ${canto.number}: música ${songId} não existe na equipe.`)
    return planAttach(song)
  }
  const candidates = findCandidates(canto, songs)
  const sameSongs = candidates.filter((song) => hasSameArtist(canto, song))
  if (sameSongs.length === 1) return planAttach(sameSongs[0])
  if (candidates.length === 0 || options.create.has(canto.number)) {
    return { action: 'CRIAR', song: null, candidates: [] }
  }
  return { action: 'REVISAR', song: null, candidates }
}

function printPlan(plans) {
  for (const { canto, action, song, candidates } of plans) {
    const target = song ? ` -> "${song.title}" (${song.id})` : ''
    console.log(`${action.padEnd(8)} ${canto.number}. ${canto.title}${target}`)
    for (const candidate of candidates) {
      const sheet = candidate.partitura_url ? 'com partitura' : 'sem partitura'
      console.log(
        `           parecida: "${candidate.title}" | ${candidate.artist ?? 'sem autor'} | ${sheet} | ${candidate.id}`,
      )
    }
  }
}

async function createSong(supabase, canto) {
  const { data, error } = await supabase
    .from('songs')
    .insert({
      team_id: TEAM_ID,
      title: canto.title,
      artist: canto.artist,
      key: canto.key,
      origin: 'outros',
      book_number: null,
      suggested_parts: canto.suggestedParts,
      suggested_seasons: ['natal'],
    })
    .select('id')
    .single()
  if (error) throw error
  return data.id
}

async function attachSheet(supabase, songId, pdfPath) {
  const path = `${TEAM_ID}/${songId}/partitura.pdf`
  const storage = supabase.storage.from(BUCKET)
  const { error: uploadError } = await storage.upload(path, readFileSync(pdfPath), {
    contentType: 'application/pdf',
    upsert: true,
  })
  if (uploadError) throw uploadError

  const { error } = await supabase
    .from('songs')
    .update({ partitura_url: storage.getPublicUrl(path).data.publicUrl })
    .eq('id', songId)
  if (error) throw error
}

async function applyPlans(supabase, plans, pdfDir) {
  for (const { canto, action, song } of plans) {
    if (action !== 'CRIAR' && action !== 'ANEXAR') continue
    try {
      const songId = song?.id ?? (await createSong(supabase, canto))
      await attachSheet(supabase, songId, join(pdfDir, canto.file))
      console.log(`ok     ${canto.number}. ${canto.title}`)
    } catch (error) {
      console.error(`FALHA  ${canto.number}. ${canto.title}: ${error.message}`)
      process.exitCode = 1
    }
  }
}

async function main() {
  const options = parseOptions(process.argv.slice(2))
  const missingEnv = REQUIRED_ENV.filter((name) => !process.env[name])
  if (missingEnv.length > 0) throw new Error(`Falta no .env: ${missingEnv.join(', ')}`)

  const cantos = JSON.parse(readFileSync(MANIFEST_URL, 'utf8'))
  const missingPdfs = cantos.filter(({ file }) => !existsSync(join(options.pdfDir, file)))
  if (missingPdfs.length > 0) {
    throw new Error(`PDF ausente: ${missingPdfs.map(({ file }) => file).join(', ')}`)
  }

  const supabase = createClient(
    process.env.VITE_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false } },
  )
  const songs = await fetchTeamSongs(supabase)
  const plans = cantos.map((canto) => ({ canto, ...planCanto(canto, songs, options) }))
  console.log(`${songs.length} músicas na equipe\n`)
  printPlan(plans)

  if (!options.isApply) {
    console.log('\nSimulação: nada foi gravado. Rode de novo com --apply para gravar.')
    return
  }
  console.log('\nGravando (itens em REVISAR ficam de fora)...')
  await applyPlans(supabase, plans, options.pdfDir)
}

main().catch((error) => {
  console.error(error.message)
  process.exit(1)
})
