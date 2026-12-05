export type Colors = {
  brand: string
  accent: string
  accentSoft: string
  canvas: string
  surface: string
  surfaceMuted: string
  pressed: string
  line: string
  ink: string
  inkSoft: string
  muted: string
  subtle: string
  onBrand: string
  onBrandSoft: string
  onBrandMuted: string
  onBrandNegative: string
  brandTile: string
  logoBackdrop: string
  track: string
  neutralBar: string
  marker: string
  expense: string
  wants: string
  danger: string
  dangerText: string
  warning: string
  warningSoft: string
  warningLine: string
  warningText: string
  wantsSoft: string
  dangerSoft: string
  shadow: string
  tooltip: string
  scrim: string
}

export type PortfolioGroupKey = 'core' | 'thematic' | 'individual' | 'crypto' | 'other'
export type GroupShades = Record<PortfolioGroupKey, string[]>

export declare const colors: Colors
export declare const groupShades: GroupShades

export type SectorColorKey = 'tech' | 'diversified' | 'crypto' | 'health' | 'finance' | 'energy' | 'industrial' | 'consumer' | 'realEstate' | 'other'
export type SectorColors = Record<SectorColorKey, string>
export declare const sectorColors: SectorColors
export declare const goalColors: string[]

export type AssetClassColors = { equities: string; emerging: string; bonds: string; cash: string }
export declare const assetClassColors: AssetClassColors
export declare const chartPalette: string[]
export declare const newsColors: Record<string, string>
export declare const regionColors: Record<'EUA' | 'Europa' | 'Asia' | 'Resto', string>
export declare const brokerColors: Record<'trading212' | 'degiro' | 'xtb' | 'traderepublic' | 'ibkr' | 'revolut', [string, string]>
export declare const etfProviderColors: Record<'Vanguard' | 'iShares' | 'VanEck' | 'LGIM' | 'Direxion' | 'Amundi' | 'Invesco' | 'Xtrackers', string>
