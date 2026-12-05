// Ícone de linha (Ionicons) e cor para uma despesa do Orçamento, em vez do emoji.
// Não mexe na base de dados: dm_expense_categories.icon (emoji) fica como está,
// para o caso de um dia o utilizador escolher ícones; aqui só se decide o que
// se desenha. Ordem: palavras-chave na descrição → nome da categoria → tipo.
import type { ComponentProps } from 'react'
import type { Ionicons } from '@expo/vector-icons'
import { colors } from './theme'

export type IoniconName = ComponentProps<typeof Ionicons>['name']
export type ExpenseIcon = { icon: IoniconName; color: string }

type CategoryType = 'NEEDS' | 'WANTS' | 'SAVINGS' | string | null | undefined

// A cor é a do tipo de categoria: necessidades = despesa, desejos = lazer,
// poupança = destaque.
export function colorForType(type: CategoryType): string {
  if (type === 'SAVINGS') return colors.accent
  if (type === 'WANTS') return colors.wants
  return colors.expense
}

const TYPE_ICON: Record<string, IoniconName> = {
  NEEDS: 'receipt-outline',
  WANTS: 'happy-outline',
  SAVINGS: 'wallet-outline',
}

// As mesmas palavras-chave que lib/expenseEmoji.ts usava.
const KEYWORD_ICON: Array<{ keywords: string[]; icon: IoniconName }> = [
  { keywords: ['peugeot', '208', 'carro', 'seguro carro', 'gasolina', 'combustível', 'combustivel'], icon: 'car-outline' },
  { keywords: ['passe', 'metro', 'comboio', 'autocarro', 'transporte'], icon: 'bus-outline' },
  { keywords: ['casa', 'habitação', 'habitacao', 'renda', 'condomínio', 'condominio'], icon: 'home-outline' },
  { keywords: ['ginásio', 'ginasio'], icon: 'barbell-outline' },
  { keywords: ['saúde', 'saude', 'médico', 'medico', 'farmácia', 'farmacia'], icon: 'medkit-outline' },
  { keywords: ['fundo de emergência', 'fundo de emergencia'], icon: 'shield-checkmark-outline' },
  { keywords: ['investimento', 'investimentos', 'xtb'], icon: 'trending-up-outline' },
  { keywords: ['depósito', 'deposito', 'poupança', 'poupanca'], icon: 'wallet-outline' },
]

// Categorias criadas por omissão (seed_default_expense_categories), pelo nome.
const CATEGORY_ICON: Record<string, IoniconName> = {
  'habitação': 'home-outline',
  'alimentação': 'cart-outline',
  'transporte': 'car-outline',
  'saúde': 'medkit-outline',
  'saúde & bem-estar': 'medkit-outline',
  'contas & serviços': 'flash-outline',
  'lazer & entretenimento': 'game-controller-outline',
  'compras': 'bag-handle-outline',
  'restaurantes': 'restaurant-outline',
  'poupança': 'wallet-outline',
  'fundo de emergência': 'shield-checkmark-outline',
  'investimentos': 'trending-up-outline',
}

export function getExpenseIcon(
  description: string,
  category?: { name?: string | null; type?: CategoryType } | null,
): ExpenseIcon {
  const color = colorForType(category?.type)
  const desc = description.toLowerCase()
  for (const { keywords, icon } of KEYWORD_ICON) {
    if (keywords.some((kw) => desc.includes(kw))) return { icon, color }
  }
  const byName = category?.name ? CATEGORY_ICON[category.name.trim().toLowerCase()] : undefined
  if (byName) return { icon: byName, color }
  return { icon: TYPE_ICON[category?.type ?? ''] ?? 'cash-outline', color }
}
