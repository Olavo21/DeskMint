// Resposta a "Investes?" do onboarding, guardada no dispositivo (sem coluna na
// base de dados). Serve só para mostrar o passo "Adiciona os teus
// investimentos" na lista do Início a quem disse que investe.
let _AsyncStorage: { getItem: (k: string) => Promise<string | null>; setItem: (k: string, v: string) => Promise<void> } | null = null
try {
  _AsyncStorage = require('@react-native-async-storage/async-storage').default
} catch {}

export type InvestsAnswer = 'xtb' | 't212' | 'other' | 'no'

const KEY = '@deskmint_onboarding_invests'
const VALID: InvestsAnswer[] = ['xtb', 't212', 'other', 'no']

export async function setInvestsAnswer(answer: InvestsAnswer): Promise<void> {
  try { await _AsyncStorage?.setItem(KEY, answer) } catch {}
}

export async function getInvestsAnswer(): Promise<InvestsAnswer | null> {
  try {
    const v = await _AsyncStorage?.getItem(KEY)
    return v && (VALID as string[]).includes(v) ? (v as InvestsAnswer) : null
  } catch {
    return null
  }
}
