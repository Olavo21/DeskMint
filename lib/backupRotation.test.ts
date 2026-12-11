import { test } from 'node:test'
import assert from 'node:assert/strict'
import { backupDate, planRotation } from './backupRotation.ts'

const NOW = new Date('2026-12-11T13:00:00Z')

test('backupDate lê pastas e ficheiros .7z', () => {
  assert.equal(backupDate('2026-08-22T20-51-59-452Z')?.toISOString(), '2026-08-22T20:51:59.452Z')
  assert.equal(backupDate('dm-export-2026-08-22T20-51-59-452Z.7z')?.toISOString(), '2026-08-22T20:51:59.452Z')
  assert.equal(backupDate('latest.txt'), null)
})

test('diárias com menos de 30 dias ficam todas', () => {
  const names = ['2026-12-10T20-00-00-000Z', '2026-12-01T20-00-00-000Z', '2026-11-12T20-00-00-000Z']
  assert.deepEqual(planRotation(names, NOW).remove, [])
})

test('mais de 30 dias: fica a mais recente de cada mês', () => {
  const names = ['2026-09-11T23-47-18-061Z', '2026-09-12T13-05-04-271Z', '2026-09-17T19-42-54-988Z', '2026-09-17T21-24-07-148Z']
  const r = planRotation(names, NOW)
  assert.deepEqual(r.keep, ['2026-09-17T21-24-07-148Z'])
  assert.equal(r.remove.length, 3)
})

test('mais de 12 meses: apaga, mesmo sendo a única do mês', () => {
  const r = planRotation(['2025-11-01T03-00-00-000Z', '2025-12-15T03-00-00-000Z'], NOW)
  assert.deepEqual(r.remove, ['2025-11-01T03-00-00-000Z'])
  assert.deepEqual(r.keep, ['2025-12-15T03-00-00-000Z'])
})

test('o mês corrente mistura diárias (ficam) e não há mensal a mais', () => {
  const names = ['2026-11-01T03-00-02-849Z', '2026-11-08T03-00-02-657Z', '2026-11-20T21-00-00-000Z']
  const r = planRotation(names, NOW)
  // 20 nov tem 21 dias (diária); 1 e 8 nov têm mais de 30: fica só a 8 nov.
  assert.deepEqual(r.keep, ['2026-11-08T03-00-02-657Z', '2026-11-20T21-00-00-000Z'])
  assert.deepEqual(r.remove, ['2026-11-01T03-00-02-849Z'])
})

test('nomes sem data nunca se apagam', () => {
  assert.deepEqual(planRotation(['latest.txt', 'task.log'], NOW).remove, [])
})
