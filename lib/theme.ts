// Cores para estilos inline (style={{ color: colors.ink }}). A definição está em
// theme/tokens.js, partilhada com o tailwind.config.js. Ver a decisão em
// notes/03-Decisoes/tema-unico-cores.md.
import {
  colors, groupShades, sectorColors, goalColors, assetClassColors,
  chartPalette, newsColors, regionColors, brokerColors, etfProviderColors,
} from '../theme/tokens'

export {
  colors, groupShades, sectorColors, goalColors, assetClassColors,
  chartPalette, newsColors, regionColors, brokerColors, etfProviderColors,
}
export type { Colors, GroupShades, PortfolioGroupKey, SectorColors, SectorColorKey, AssetClassColors } from '../theme/tokens'
