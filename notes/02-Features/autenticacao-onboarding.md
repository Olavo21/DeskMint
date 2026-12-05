---
tipo: feature
estado: feita
versao: 1.0.0
criado: 2026-07-15
---
# Autenticação e Onboarding

## Objetivo
Registar e autenticar utilizadores, recolher o perfil de investidor e configurar as regras orçamentais iniciais.

## Comportamento esperado
- Login/registo com Supabase Auth (email + password)
- **Onboarding num só ecrã (1.9.0, 5 dez 2026):** nome, rendimento líquido mensal (grava em
  `dm_income` do mês, como o lápis do Início) e "Investes?" (XTB / Trading 212 / outra / ainda
  não). Perfil de investidor e horizonte ficam Moderado e > 10 anos (os valores pré-selecionados
  do onboarding antigo) e mudam-se nas Definições. Saiu o "objetivo" (`invest_goal`), que não era
  usado, também das Definições.
- A resposta a "Investes?" fica no dispositivo (`lib/onboardingAnswers.ts`, AsyncStorage): quem
  investe vê o passo "Adiciona os teus investimentos" na lista do Início (`useTutorial`).
- Antes (até à 1.8.0): 4 passos — nome, perfil, objetivo, horizonte + aporte; o aporte era gravado
  também como primeiro património líquido (`dm_net_worth_snapshots`), o que estava errado e saiu.
- `fetchProfile` em `_layout.tsx` é a única autoridade de routing — decide entre Dashboard, Onboarding e Auth
- `PASSWORD_RECOVERY` não navega; flag `recovering` em `authStore` garante que o `USER_UPDATED` seguinte encaminha para a Dashboard

## Notas técnicas
- Ficheiros/ecrãs afetados: `app/_layout.tsx`, `app/(auth)/login.tsx`, `app/(auth)/onboarding.tsx`, `app/(auth)/recuperar.tsx`
- Supabase: `dm_profiles`, `dm_budget_rules`, `dm_net_worth_snapshots` criados em `handleFinish`
- Regra da password: só símbolos ASCII aceites pelo Supabase (ç/acentos não contam) — `lib/passwordRule.ts`

## Ligações
- [[05-Releases/v1.0.0]]
- [[05-Releases/v1.6.0]]
- [[02-Features/recuperacao-password]]
