#!/usr/bin/env node
/**
 * Cópia de segurança das tabelas dm_* do Supabase (tarefa agendada "DeskMint DB Export").
 *
 * 1. Exporta todas as tabelas dm_* para JSON em backups/dm-export/<data>/ (liga
 *    diretamente ao Postgres com DATABASE_URL/DIRECT_URL de .env.local, ignora o RLS).
 * 2. Comprime a pasta num .7z cifrado (AES-256, nomes dos ficheiros também cifrados,
 *    -mhe=on), testa o arquivo e copia-o para OneDrive\DeskMint-backups.
 *    A palavra-passe vem só da variável de ambiente do utilizador DM_BACKUP_PASS.
 * 3. Rotação, local e na cloud (lib/backupRotation.ts): diárias 30 dias, depois uma
 *    por mês durante 12 meses; o resto é apagado.
 *
 * Uso:
 *   node scripts/export-dm-tables.mjs            exporta, cifra, copia e roda
 *   node scripts/export-dm-tables.mjs --dry-run  só mostra o que a rotação apagaria
 *
 * Saída: 0 tudo bem; 1 a exportação falhou; 2 exportação local feita, mas a cópia
 * cifrada para a cloud não (falta 7-Zip, DM_BACKUP_PASS ou o OneDrive).
 * Restauro: ver AGENTS.md, secção "Cópias de segurança da base de dados".
 */
import pg from 'pg'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { planRotation } from '../lib/backupRotation.ts'

const { Client } = pg
const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.join(__dirname, '..')
const OUTPUT_ROOT = path.join(rootDir, 'backups', 'dm-export')
const CLOUD_DIR = path.join(process.env.OneDrive || path.join(os.homedir(), 'OneDrive'), 'DeskMint-backups')
const SEVEN_ZIP = ['C:\\Program Files\\7-Zip\\7z.exe', 'C:\\Program Files (x86)\\7-Zip\\7z.exe'].find((p) => fs.existsSync(p))
const DRY_RUN = process.argv.includes('--dry-run')

const log = (...a) => console.log(new Date().toISOString(), ...a)

loadEnvFile(path.join(rootDir, '.env.local'))

async function exportTables() {
  // DATABASE_URL (pooler) primeiro: o host de DIRECT_URL é IPv6-only e pode não
  // resolver em redes/máquinas sem conectividade IPv6.
  const connectionString = process.env.DATABASE_URL || process.env.DIRECT_URL
  if (!connectionString) throw new Error('Falta DIRECT_URL ou DATABASE_URL em .env.local')

  const client = new Client({ connectionString })
  await client.connect()
  try {
    const { rows: tables } = await client.query(`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
        AND table_type = 'BASE TABLE'
        AND table_name LIKE 'dm\\_%' ESCAPE '\\'
      ORDER BY table_name
    `)
    if (tables.length === 0) throw new Error('Nenhuma tabela dm_* encontrada.')

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
    const outDir = path.join(OUTPUT_ROOT, timestamp)
    fs.mkdirSync(outDir, { recursive: true })
    const manifest = { exportedAt: new Date().toISOString(), tables: {} }
    for (const { table_name } of tables) {
      const { rows } = await client.query(`SELECT * FROM public."${table_name}"`)
      fs.writeFileSync(path.join(outDir, `${table_name}.json`), JSON.stringify(rows, null, 2), 'utf8')
      manifest.tables[table_name] = rows.length
    }
    fs.writeFileSync(path.join(outDir, '_manifest.json'), JSON.stringify(manifest, null, 2), 'utf8')
    fs.writeFileSync(path.join(OUTPUT_ROOT, 'latest.txt'), timestamp, 'utf8')
    log(`OK exportação local: ${tables.length} tabelas em ${outDir}`)
    return { timestamp, outDir }
  } finally {
    await client.end()
  }
}

// Devolve uma mensagem de erro, ou null se a cópia cifrada ficou feita e testada.
function encryptToCloud({ timestamp, outDir }) {
  const pass = process.env.DM_BACKUP_PASS
  if (!SEVEN_ZIP) return '7-Zip não instalado (C:\\Program Files\\7-Zip\\7z.exe)'
  if (!pass) return 'variável de ambiente DM_BACKUP_PASS não definida'
  if (!fs.existsSync(path.dirname(CLOUD_DIR))) return `pasta do OneDrive não encontrada (${path.dirname(CLOUD_DIR)})`
  fs.mkdirSync(CLOUD_DIR, { recursive: true })

  const name = `dm-export-${timestamp}.7z`
  const tmp = path.join(os.tmpdir(), name)
  // -mhe=on cifra também os nomes; com palavra-passe o 7z usa AES-256.
  const a = spawnSync(SEVEN_ZIP, ['a', '-t7z', '-mx=9', '-mhe=on', `-p${pass}`, '-bso0', '-bsp0', tmp, path.join(outDir, '*')], { encoding: 'utf8' })
  if (a.status !== 0) { fs.rmSync(tmp, { force: true }); return `7z a falhou (${a.status}): ${(a.stderr || '').trim()}` }
  const t = spawnSync(SEVEN_ZIP, ['t', `-p${pass}`, '-bso0', '-bsp0', tmp], { encoding: 'utf8' })
  if (t.status !== 0) { fs.rmSync(tmp, { force: true }); return `7z t falhou: o arquivo não passou no teste (${t.status})` }
  fs.copyFileSync(tmp, path.join(CLOUD_DIR, name))
  fs.rmSync(tmp, { force: true })
  log(`OK cópia cifrada: ${path.join(CLOUD_DIR, name)}`)
  return null
}

function rotate(dir, { onlyDirs }) {
  if (!fs.existsSync(dir)) return
  const names = fs.readdirSync(dir, { withFileTypes: true })
    .filter((e) => (onlyDirs ? e.isDirectory() : e.isFile() && e.name.endsWith('.7z')))
    .map((e) => e.name)
  const { keep, remove } = planRotation(names, new Date())
  for (const n of remove) {
    if (DRY_RUN) { log(`[dry-run] apagaria ${path.join(dir, n)}`); continue }
    fs.rmSync(path.join(dir, n), { recursive: true, force: true })
    log(`rotação: apagado ${path.join(dir, n)}`)
  }
  log(`rotação ${dir}: ${keep.length} ficam, ${remove.length} ${DRY_RUN ? 'a apagar' : 'apagadas'}`)
}

async function main() {
  if (DRY_RUN) {
    rotate(OUTPUT_ROOT, { onlyDirs: true })
    rotate(CLOUD_DIR, { onlyDirs: false })
    return 0
  }
  const result = await exportTables()
  const cloudError = encryptToCloud(result)
  // A rotação só corre depois de existir uma cópia nova, para nunca ficar sem nenhuma.
  rotate(OUTPUT_ROOT, { onlyDirs: true })
  if (!cloudError) rotate(CLOUD_DIR, { onlyDirs: false })
  if (cloudError) { console.error(new Date().toISOString(), `ERRO cópia para a cloud: ${cloudError}`); return 2 }
  return 0
}

function loadEnvFile(envPath) {
  if (!fs.existsSync(envPath)) return
  for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eq = trimmed.indexOf('=')
    if (eq === -1) continue
    const key = trimmed.slice(0, eq).trim()
    let value = trimmed.slice(eq + 1).trim()
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }
    if (!(key in process.env)) process.env[key] = value
  }
}

main()
  .then((code) => process.exit(code))
  .catch((err) => {
    console.error(new Date().toISOString(), 'ERRO na exportação:', err.message)
    process.exit(1)
  })
