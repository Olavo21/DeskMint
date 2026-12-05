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

  // Barras
  track: '#EEF2F6',        // fundo de barras de progresso
  neutralBar: '#CBD5E1',   // segmento neutro (ex.: dinheiro livre)
  marker: '#334155',       // marcador de meta nas barras

  // Semânticas (não são cor de destaque)
  expense: '#F97316',      // despesas
  wants: '#6366F1',        // lazer / desejos (categorias WANTS)
  danger: '#EF4444',       // valores negativos, erros, apagar
  warning: '#F59E0B',      // metas, Founder, avisos
}

module.exports = { colors }
