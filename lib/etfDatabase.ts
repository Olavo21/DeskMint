import { etfProviderColors } from './theme'
export type EtfInfo = {
  provider: string
  description: string
  providerColor: string
  providerDomain: string
}

const DB: Record<string, EtfInfo> = {
  // ── Vanguard ──────────────────────────────────────────────────────────────
  VWCE: { provider: 'Vanguard', description: 'FTSE All-World (ACC)',          providerColor: etfProviderColors.Vanguard, providerDomain: 'vanguard.com' },
  VWRL: { provider: 'Vanguard', description: 'FTSE All-World (DIST)',         providerColor: etfProviderColors.Vanguard, providerDomain: 'vanguard.com' },
  VWRP: { provider: 'Vanguard', description: 'FTSE All-World (ACC)',          providerColor: etfProviderColors.Vanguard, providerDomain: 'vanguard.com' },
  VUSA: { provider: 'Vanguard', description: 'S&P 500 (DIST)',                providerColor: etfProviderColors.Vanguard, providerDomain: 'vanguard.com' },
  VUSD: { provider: 'Vanguard', description: 'S&P 500 (ACC)',                 providerColor: etfProviderColors.Vanguard, providerDomain: 'vanguard.com' },
  VEUR: { provider: 'Vanguard', description: 'FTSE Developed Europe (DIST)',  providerColor: etfProviderColors.Vanguard, providerDomain: 'vanguard.com' },
  VAGU: { provider: 'Vanguard', description: 'Global Bond EUR Hdg (ACC)',     providerColor: etfProviderColors.Vanguard, providerDomain: 'vanguard.com' },
  // ── iShares (BlackRock) ───────────────────────────────────────────────────
  CSPX: { provider: 'iShares',  description: 'Core S&P 500 (ACC)',            providerColor: etfProviderColors.iShares, providerDomain: 'blackrock.com' },
  SXRV: { provider: 'iShares',  description: 'NASDAQ 100 (ACC)',               providerColor: etfProviderColors.iShares, providerDomain: 'blackrock.com' },
  IWDA: { provider: 'iShares',  description: 'MSCI World (ACC)',              providerColor: etfProviderColors.iShares, providerDomain: 'blackrock.com' },
  SWDA: { provider: 'iShares',  description: 'MSCI World (DIST)',             providerColor: etfProviderColors.iShares, providerDomain: 'blackrock.com' },
  SSAC: { provider: 'iShares',  description: 'MSCI ACWI (ACC)',               providerColor: etfProviderColors.iShares, providerDomain: 'blackrock.com' },
  ISAC: { provider: 'iShares',  description: 'MSCI ACWI (DIST)',              providerColor: etfProviderColors.iShares, providerDomain: 'blackrock.com' },
  IUSA: { provider: 'iShares',  description: 'S&P 500 (DIST)',                providerColor: etfProviderColors.iShares, providerDomain: 'blackrock.com' },
  SPYL: { provider: 'iShares',  description: 'S&P 500 (USD, ACC)',            providerColor: etfProviderColors.iShares, providerDomain: 'blackrock.com' },
  IUQQ: { provider: 'iShares',  description: 'NASDAQ 100 (ACC)',              providerColor: etfProviderColors.iShares, providerDomain: 'blackrock.com' },
  CSUS: { provider: 'iShares',  description: 'Core S&P 500 (USD, ACC)',       providerColor: etfProviderColors.iShares, providerDomain: 'blackrock.com' },
  EMIM: { provider: 'iShares',  description: 'MSCI EM IMI (ACC)',             providerColor: etfProviderColors.iShares, providerDomain: 'blackrock.com' },
  EIMI: { provider: 'iShares',  description: 'MSCI Emerging Markets (ACC)',   providerColor: etfProviderColors.iShares, providerDomain: 'blackrock.com' },
  IUSQ: { provider: 'iShares',  description: 'MSCI World Quality (ACC)',      providerColor: etfProviderColors.iShares, providerDomain: 'blackrock.com' },
  AGGH: { provider: 'iShares',  description: 'Global Aggregate Bond (ACC)',   providerColor: etfProviderColors.iShares, providerDomain: 'blackrock.com' },
  IGLO: { provider: 'iShares',  description: 'Global Govt Bond (DIST)',       providerColor: etfProviderColors.iShares, providerDomain: 'blackrock.com' },
  IGLT: { provider: 'iShares',  description: 'UK Gilts (DIST)',               providerColor: etfProviderColors.iShares, providerDomain: 'blackrock.com' },
  IBTS: { provider: 'iShares',  description: '$ Treasury 1-3yr (DIST)',       providerColor: etfProviderColors.iShares, providerDomain: 'blackrock.com' },
  IBGL: { provider: 'iShares',  description: 'Global Inflation Bond (ACC)',   providerColor: etfProviderColors.iShares, providerDomain: 'blackrock.com' },
  // ── VanEck ────────────────────────────────────────────────────────────────
  QUTM: { provider: 'VanEck',   description: 'Future of Quantum Computing',   providerColor: etfProviderColors.VanEck, providerDomain: 'vaneck.com' },
  // ── LGIM (Legal & General) ────────────────────────────────────────────────
  LSMC: { provider: 'LGIM',     description: 'Global Semiconductors (ACC)',   providerColor: etfProviderColors.LGIM, providerDomain: 'lgim.com' },
  // ── Direxion ──────────────────────────────────────────────────────────────
  DFEN: { provider: 'Direxion', description: 'Aerospace & Defense Bull 3X',   providerColor: etfProviderColors.Direxion, providerDomain: 'direxion.com' },
  // ── Amundi ────────────────────────────────────────────────────────────────
  FWRA: { provider: 'Amundi',   description: 'FTSE All-World (ACC)',          providerColor: etfProviderColors.Amundi, providerDomain: 'amundi.com' },
  // ── Invesco ───────────────────────────────────────────────────────────────
  ACWI: { provider: 'Invesco',  description: 'MSCI ACWI (DIST)',              providerColor: etfProviderColors.Invesco, providerDomain: 'invesco.com' },
  // ── Xtrackers (DWS) ───────────────────────────────────────────────────────
  EUNA: { provider: 'Xtrackers', description: 'MSCI Eurozone (ACC)',          providerColor: etfProviderColors.Xtrackers, providerDomain: 'xtrackers.com' },
  DXEU: { provider: 'Xtrackers', description: 'STOXX Europe 600 (ACC)',       providerColor: etfProviderColors.Xtrackers, providerDomain: 'xtrackers.com' },
}

export function getEtfInfo(ticker: string): EtfInfo | null {
  const clean = ticker.split('.')[0].toUpperCase()
  return DB[clean] ?? null
}
