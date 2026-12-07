// Corre com: npm test
/// <reference types="node" />
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  roundsToZero, formatPercent, formatSignedPercent, formatPercentPoints, formatPct, withMinus, withSign, formatPrice,
} from './numberFormat.ts'
import { formatCurrency } from './currencies.ts'

// O Intl separa número e símbolo com espaços não separáveis; aqui comparamos texto simples.
const plain = (s: string) => s.replace(/[\u00a0\u202f]/g, ' ')
const eur0 = (v: number) => plain(formatCurrency(v, 'EUR', 0))
const eur2 = (v: number) => plain(formatCurrency(v, 'EUR', 2))

// ── "−0 €" ───────────────────────────────────────────────────────────────────

test('roundsToZero: o que o arredondamento leva a zero', () => {
  assert.equal(roundsToZero(-0, 0), true)
  assert.equal(roundsToZero(-0.3, 0), true)
  assert.equal(roundsToZero(-0.004, 2), true)
  assert.equal(roundsToZero(-0.5, 0), false) // o Intl arredonda para −1
  assert.equal(roundsToZero(-0.005, 2), false)
  assert.equal(roundsToZero(-1, 0), false)
})

test('formatCurrency nunca escreve "-0"', () => {
  assert.equal(eur0(-0), '0 €')
  assert.equal(eur0(-0.4), '0 €')
  assert.equal(eur2(-0.001), '0,00 €')
  assert.equal(eur0(0), '0 €')
  // Os negativos verdadeiros continuam negativos.
  assert.match(eur0(-12), /^-12 €$/)
  assert.match(eur2(-0.01), /^-0,01 €$/)
})

test('withMinus: sinal escrito à mão some quando o valor é zero', () => {
  assert.equal(withMinus(0, eur0), '0 €')          // Créditos sem dívida no Início
  assert.equal(withMinus(-0, eur0), '0 €')
  assert.equal(withMinus(0.2, eur0), '0 €')
  assert.equal(withMinus(728, eur0), '−728 €')
  assert.equal(withMinus(-728, eur0), '−728 €')     // o sinal vem sempre do "−"
  assert.equal(withMinus(302.4, eur2, 2, true), '− 302,40 €')
  assert.equal(withMinus(0.001, eur2, 2, true), '0,00 €')
})

test('withSign: "+" e "−" só quando o valor não arredonda a zero', () => {
  assert.equal(withSign(0, eur0), '0 €')          // antes "+0 €" na vista Total
  assert.equal(withSign(-0.3, eur0), '0 €')
  assert.equal(withSign(180, eur0), '+180 €')
  assert.equal(withSign(-180, eur0), '−180 €')
  assert.equal(withSign(0.004, eur2, 2), '0,00 €')
})

// ── Percentagens na língua da app ────────────────────────────────────────────

test('formatPercent: vírgula em pt e es, ponto em en', () => {
  assert.equal(plain(formatPercent(0.999, 'pt')), '99,9%')
  assert.equal(plain(formatPercent(0.8696, 'pt', 2)), '86,96%')
  assert.equal(plain(formatPercent(0.999, 'en')), '99.9%')
  assert.equal(plain(formatPercent(0.342, 'es')), '34,2 %')
})

test('formatPercent: sem "-0,0%"', () => {
  assert.equal(plain(formatPercent(-0.0001, 'pt')), '0,0%')
  assert.equal(plain(formatPercent(-0, 'pt', 0)), '0%')
  assert.equal(plain(formatPercent(-0.012, 'pt')), '-1,2%')
})

test('formatPercent: minDecimals tira os zeros à direita', () => {
  assert.equal(plain(formatPercent(0.25, 'pt', 2, 0)), '25%')
  assert.equal(plain(formatPercent(0.125, 'pt', 2, 0)), '12,5%')
})

test('formatSignedPercent: "+" só nos positivos', () => {
  assert.equal(plain(formatSignedPercent(0.0523, 'pt')), '+5,2%')
  assert.equal(plain(formatSignedPercent(-0.0523, 'pt')), '-5,2%')
  assert.equal(plain(formatSignedPercent(0, 'pt')), '0,0%')
  assert.equal(plain(formatSignedPercent(-0.00001, 'pt', 2)), '0,00%')
})

test('formatPercentPoints: valores guardados em pontos (TAEG, tetos)', () => {
  assert.equal(plain(formatPercentPoints(6.72, 'pt', 2)), '6,72%')
  assert.equal(plain(formatPercentPoints(12.9, 'pt', 2, 0)), '12,9%')
  assert.equal(plain(formatPercentPoints(12.9, 'en', 2)), '12.90%')
})

test('formatPct: sem o 28.000000000000004 nem "-0"', () => {
  assert.equal(formatPct(0.28 * 100, 'pt'), '28')
  assert.equal(formatPct(-0.001, 'pt', 2, 2), '0,00')
})

test('formatPrice: preço de mercado na língua da app', () => {
  assert.equal(plain(formatPrice(128.2, 'USD', 'pt')), '128,20 $')      // TickerBar
  assert.equal(plain(formatPrice(166.24, 'EUR', 'pt')), '166,24 €')
  assert.equal(plain(formatPrice(128.2, 'USD', 'en')), '$128.20')
  assert.equal(plain(formatPrice(128.2, 'USD', 'es')), '128,20 $')
  assert.equal(plain(formatPrice(43867.7, 'EUR', 'pt')), '43 867,70 €')
  assert.equal(plain(formatPrice(12.5, 'SEK', 'en')), '12.50 SEK')    // sem símbolo conhecido: código
  assert.equal(plain(formatPrice(-0.001, 'USD', 'pt')), '0,00 $')
})
