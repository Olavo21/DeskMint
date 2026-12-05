// Cores da DeskMint: o único sítio onde se definem.
// Lido pelo tailwind.config.js (classes bg-surface, text-ink…) e por lib/theme.ts
// (estilos inline: style={{ color: colors.ink }}). Não escrever cores hex nos
// ecrãs: acrescentar aqui um nome com função, se faltar.
// Tema claro da 1.9.0 (maqueta "Início — proposta", dez 2026).

/** @type {import('./tokens').Colors} */
const colors = {
  // Marca e destaque
  brand: '#0B3B36',        // cartão principal (Património), fundos de marca
  accent: '#0F766E',       // ações, botões, valores positivos, separador ativo
  accentSoft: '#E6F4F1',   // fundo de chips/realces com accent

  // Superfícies
  canvas: '#F6F7F9',       // fundo dos ecrãs
  surface: '#FFFFFF',      // cartões, modais
  surfaceMuted: '#F1F4F8', // campos, superfícies dentro de cartões
  pressed: '#E9EDF2',      // estado premido
  line: '#EEF2F6',         // bordas e divisórias

  // Texto
  ink: '#0F172A',          // texto principal
  inkSoft: '#334155',      // texto forte secundário
  muted: '#64748B',        // texto secundário
  subtle: '#94A3B8',       // texto apagado, placeholders
  onBrand: '#FFFFFF',      // texto sobre brand/accent
  onBrandSoft: '#A7F3D0',  // rótulo em destaque sobre brand
  onBrandMuted: '#CBD5E1', // rótulos secundários sobre brand
  onBrandNegative: '#FECACA', // valores negativos sobre brand
  brandTile: 'rgba(255,255,255,0.08)', // mosaicos dentro do cartão brand
  logoBackdrop: '#0F172A', // fundo do logo (o lettering "Desk" do logo.png é branco); = adaptiveIcon.backgroundColor do app.json

  // Barras
  track: '#EEF2F6',        // fundo de barras de progresso
  neutralBar: '#CBD5E1',   // segmento neutro (ex.: dinheiro livre)
  marker: '#334155',       // marcador de meta nas barras

  // Semânticas (não são cor de destaque)
  expense: '#F97316',      // despesas
  wants: '#6366F1',        // lazer / desejos (categorias WANTS)
  danger: '#EF4444',       // valores negativos, erros, apagar
  dangerText: '#DC2626',   // texto negativo pequeno (contraste >= 4,5:1 sobre branco)
  warning: '#F59E0B',      // metas, Founder, avisos
  warningSoft: '#FFFBEB',  // fundo de blocos com warning (comissões pendentes, avisos)
  warningLine: '#FDE68A',  // borda de blocos de aviso
  warningText: '#92400E',  // texto dentro de blocos de aviso (contraste sobre warningSoft)
  wantsSoft: '#EEF2FF',    // fundo de blocos com wants (comissões por pagar)
  dangerSoft: '#FEF2F2',   // fundo de células/blocos negativos (dias com comissão cancelada)

  // Camadas
  shadow: '#0F172A',       // sombras (shadowColor)
  tooltip: 'rgba(15,23,42,0.92)', // fundo das dicas flutuantes dos gráficos (texto onBrand)
  scrim: 'rgba(15,23,42,0.35)', // fundo escurecido atrás de folhas e modais
}

// Grupos da Carteira (Investir, maqueta Carteira). Cada grupo tem tons do mais
// escuro para o mais claro: o 1.º é a cor do grupo, os seguintes pintam as
// posições dentro dele. Regras dos grupos: lib/portfolioGroups.ts.
/** @type {import('./tokens').GroupShades} */
const groupShades = {
  core:       ['#1D4ED8', '#60A5FA', '#93C5FD', '#BFDBFE'], // Núcleo (azuis)
  thematic:   ['#EA580C', '#FDBA74', '#FB923C', '#FED7AA'], // Temáticos (laranjas)
  individual: ['#0F766E', '#14B8A6', '#5EEAD4', '#99F6E4'], // Individuais (verde-azulados)
  crypto:     ['#7C3AED', '#A78BFA', '#C4B5FD', '#DDD6FE'], // Cripto (roxos)
  other:      ['#64748B', '#94A3B8', '#CBD5E1', '#E2E8F0'], // Outros (cinzentos)
}

// Setores da vista "Setores" (Análise do portfólio, Investir). Nomes dos
// setores: lib/assetSectors.ts.
/** @type {import('./tokens').SectorColors} */
const sectorColors = {
  tech:        '#6366F1',
  diversified: '#14B8A6',
  crypto:      '#F97316',
  health:      '#10B981',
  finance:     '#3B82F6',
  energy:      '#F59E0B',
  industrial:  '#8B5CF6',
  consumer:    '#EC4899',
  realEstate:  '#84CC16',
  other:       '#64748B',
}

// Cores que a pessoa escolhe para um objetivo de poupança (Orçamento). O valor
// fica gravado em dm_saving_buckets.color: mudar um valor aqui não muda os
// objetivos já criados.
const goalColors = ['#14b8a6', '#6366f1', '#f59e0b', '#ef4444', '#10b981', '#8b5cf6', '#f97316', '#06b6d4']

// Classes de ativos nas alocações de exemplo (Quiz do investidor, Ferramentas).
/** @type {import('./tokens').AssetClassColors} */
const assetClassColors = {
  equities: '#0F766E', // ações globais
  emerging: '#6366F1', // mercados emergentes
  bonds:    '#D97706', // obrigações
  cash:     '#94A3B8', // liquidez / depósitos
}

// Paleta de séries sem significado próprio (uma cor por ativo na Análise,
// Gerir ativos…), pela ordem em que se atribuem: lib/portfolioColors.ts.
const chartPalette = [
  '#14b8a6', '#6366f1', '#f59e0b', '#10b981', '#3b82f6', '#ec4899',
  '#8b5cf6', '#f97316', '#06b6d4', '#ef4444', '#84cc16', '#a855f7',
]

// Categorias das notícias de mercado (hooks/useMarketNews.ts).
/** @type {Record<string, string>} */
const newsColors = {
  portfolio: '#14b8a6', geral: '#6366f1', tech: '#3b82f6', semi: '#f59e0b', finance: '#10b981',
  health: '#ec4899', energy: '#f97316', consumer: '#8b5cf6', industry: '#64748b',
}

// Regiões da exposição geográfica (lib/assetRegions.ts).
const regionColors = { EUA: '#3b82f6', Europa: '#6366f1', Asia: '#f59e0b', Resto: '#14b8a6' }

// Cores de marca de terceiros: corretoras (BrokerLogo, [cor de cima, de baixo])
// e emitentes de ETF (lib/etfDatabase.ts). São das marcas, não do tema.
const brokerColors = {
  trading212:    ['#0FCC77', '#0EA669'],
  degiro:        ['#FF5400', '#D94600'],
  xtb:           ['#003FA5', '#002E7A'],
  traderepublic: ['#1A1A1A', '#101010'],
  ibkr:          ['#C8212B', '#A41B23'],
  revolut:       ['#141414', '#0A0A0A'],
}
const etfProviderColors = {
  Vanguard: '#8b1a1a', iShares: '#1a1a1a', VanEck: '#2c3e7c', LGIM: '#00a651',
  Direxion: '#c82020', Amundi: '#007b40', Invesco: '#005eb8', Xtrackers: '#007cc3',
}

module.exports = {
  colors, groupShades, sectorColors, goalColors, assetClassColors,
  chartPalette, newsColors, regionColors, brokerColors, etfProviderColors,
}
