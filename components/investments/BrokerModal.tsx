import { useState } from 'react'
import {
  Modal, View, Text, TouchableOpacity, ScrollView,
  TextInput, ActivityIndicator, Alert,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import * as DocumentPicker from 'expo-document-picker'
import { File as ExpoFile } from 'expo-file-system'
import { Platform } from 'react-native'
import { supabase } from '../../lib/supabase'
import { useAuthStore } from '../../stores/authStore'
import { parseCSV, BROKERS, type BrokerId, type ParsedPosition } from '../../lib/csvParsers'
import { parseXtbArrayBuffer } from '../../lib/xtbParser'
import { useBrokerConnections } from '../../hooks/useBrokerConnections'
import { useQueryClient } from '@tanstack/react-query'
import BrokerLogo from './BrokerLogo'
import * as XLSX from 'xlsx'
import { useFmt } from '../../utils/format'
import { colors } from '../../lib/theme'

function isExcelFile(name: string, mime?: string | null) {
  return name.toLowerCase().endsWith('.xlsx') ||
    name.toLowerCase().endsWith('.xls') ||
    (mime ?? '').includes('spreadsheetml') ||
    (mime ?? '').includes('ms-excel')
}

function excelToText(data: ArrayBuffer | string, type: 'array' | 'base64'): string {
  const wb = XLSX.read(data, { type })
  const ws = wb.Sheets[wb.SheetNames[0]]
  return XLSX.utils.sheet_to_csv(ws)
}

type Step = 'select_broker' | 'setup_api' | 'select_csv' | 'preview' | 'syncing'

interface Props {
  visible: boolean
  onClose: () => void
}

export default function BrokerModal({ visible, onClose }: Props) {
  const fmt = useFmt()
  const session    = useAuthStore((s) => s.session)
  const qc         = useQueryClient()
  const { data: connections, upsertConnection, saveCsvConnection, syncTrading212 } = useBrokerConnections()

  const [step,     setStep]     = useState<Step>('select_broker')
  const [broker,   setBroker]   = useState<BrokerId | null>(null)
  const [apiKey,   setApiKey]   = useState('')
  const [parsed,   setParsed]   = useState<ParsedPosition[]>([])
  const [loading,  setLoading]  = useState(false)
  const [error,    setError]    = useState<string | null>(null)

  const brokerInfo = BROKERS.find((b) => b.id === broker)

  function reset() {
    setStep('select_broker')
    setBroker(null)
    setApiKey('')
    setParsed([])
    setError(null)
  }

  function close() { reset(); onClose() }

  function pickCSVWeb(): Promise<string> {
    return new Promise((resolve, reject) => {
      const input = document.createElement('input')
      input.type = 'file'
      input.accept = '.csv,.txt,.tsv,.html,.htm,.mhtml,.mht,.xlsx,.xls,*/*'
      input.style.display = 'none'
      document.body.appendChild(input)
      input.onchange = () => {
        const file = input.files?.[0]
        document.body.removeChild(input)
        if (!file) { reject(new Error('cancelled')); return }
        const reader = new FileReader()
        if (isExcelFile(file.name, file.type)) {
          reader.onload = (e) => {
            const buf = e.target?.result as ArrayBuffer

            // XTB XLSX: dedicated parser — never fall through to generic (would read wrong sheet)
            if (broker === 'xtb') {
              try {
                const { holdings } = parseXtbArrayBuffer(buf)
                const positions: ParsedPosition[] = holdings.map((h) => ({
                  ticker: h.ticker, name: h.name, units: h.units, avg_price: h.avg_price,
                  current_value: h.current_value, capital_invested: h.capital_invested,
                  asset_type: h.asset_type, broker: 'XTB',
                }))
                if (positions.length === 0) {
                  reject(new Error('Não foram encontradas posições abertas. Confirma que exportaste o relatório completo da XTB (.xlsx).'))
                } else {
                  setParsed(positions)
                  setStep('preview')
                  resolve('__XTB_HANDLED__')
                }
              } catch (e) {
                reject(new Error('Erro ao ler o ficheiro XTB: ' + String(e)))
              }
              return
            }

            let csv: string | null = null
            try { csv = excelToText(buf, 'array') } catch { /* not real Excel */ }
            if (csv && csv.trim().length > 0) {
              resolve(csv)
            } else {
              // HTML disguised as .xlsx — resolve as text
              resolve(new TextDecoder('utf-8').decode(buf))
            }
          }
          reader.onerror = () => reject(new Error('Erro ao ler o ficheiro'))
          reader.readAsArrayBuffer(file)
        } else {
          reader.onload = (e) => resolve(e.target?.result as string)
          reader.onerror = () => reject(new Error('Erro ao ler o ficheiro'))
          reader.readAsText(file, 'UTF-8')
        }
      }
      input.oncancel = () => { document.body.removeChild(input); reject(new Error('cancelled')) }
      input.click()
    })
  }

  async function pickCSV() {
    setError(null)
    try {
      let text: string

      if (Platform.OS === 'web') {
        try {
          text = await pickCSVWeb()
        } catch (e) {
          if (String(e).includes('cancelled')) return
          throw e
        }
      } else {
        const result = await DocumentPicker.getDocumentAsync({
          type: ['text/csv', 'text/plain',
                 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                 'application/vnd.ms-excel', '*/*'],
          copyToCacheDirectory: true,
        })
        if (result.canceled || !result.assets?.[0]) return
        const asset = result.assets[0]

        // XTB XLSX: use the dedicated multi-sheet parser (reads Open Positions summary rows)
        if (broker === 'xtb' && isExcelFile(asset.name ?? '', asset.mimeType)) {
          const buffer = await new ExpoFile(asset.uri).arrayBuffer()
          const { holdings } = parseXtbArrayBuffer(buffer)
          const positions: ParsedPosition[] = holdings.map((h) => ({
            ticker: h.ticker, name: h.name, units: h.units, avg_price: h.avg_price,
            current_value: h.current_value, capital_invested: h.capital_invested,
            asset_type: h.asset_type, broker: 'XTB',
          }))
          if (positions.length === 0) {
            setError('Não foram encontradas posições abertas. Exporta o relatório completo da XTB (.xlsx) que inclui a aba "Open Positions".')
            return
          }
          setParsed(positions)
          setStep('preview')
          return
        }

        const expoFile = new ExpoFile(asset.uri)
        if (isExcelFile(asset.name ?? '', asset.mimeType)) {
          const buffer = await expoFile.arrayBuffer()
          let csv: string | null = null
          try {
            csv = excelToText(buffer, 'array')
          } catch {
            // SheetJS failed — file is probably HTML with a .xlsx extension
          }
          if (csv && csv.trim().length > 0) {
            text = csv
          } else {
            text = new TextDecoder('utf-8').decode(buffer)
          }
        } else {
          text = await expoFile.text()
        }
      }

      // XTB web path already set state and resolved with sentinel — skip parseCSV
      if (text === '__XTB_HANDLED__') return

      const positions = parseCSV(broker!, text)

      if (positions.length === 0) {
        setError(
          'Não foi possível encontrar posições no ficheiro.\n\n' +
          'XTB móvel: exporta "Posições abertas" → Excel (.xlsx)\n' +
          'XTB desktop (xStation): Posições abertas → Exportar → HTML'
        )
        return
      }

      setParsed(positions)
      setStep('preview')
    } catch (e) {
      setError('Erro ao ler o ficheiro: ' + String(e))
    }
  }

  async function importPositions() {
    if (!session || parsed.length === 0) return
    setLoading(true)
    setError(null)
    try {
      // Ensure connection record exists (CSV path — no API key, direct to Supabase)
      await saveCsvConnection.mutateAsync({
        broker:       broker!,
        display_name: brokerInfo?.label ?? broker!,
      })

      // Upsert all positions
      const rows = parsed.map((p) => ({
        user_id:          session.user.id,
        name:             p.name,
        ticker:           p.ticker,
        asset_type:       p.asset_type,
        broker:           p.broker,
        units:            p.units,
        avg_price:        p.avg_price,
        current_value:    p.current_value,
        capital_invested: p.capital_invested,
        source:           'csv_import',
        external_id:      p.ticker,
        last_updated:     new Date().toISOString(),
      }))

      const { error: upsertErr } = await supabase
        .from('dm_portfolio_assets')
        .upsert(rows, { onConflict: 'user_id,ticker', ignoreDuplicates: false })

      if (upsertErr) throw new Error(upsertErr.message)

      // Update last_import_at on the connection
      await supabase
        .from('dm_broker_connections')
        .update({ last_import_at: new Date().toISOString() })
        .eq('user_id', session.user.id)
        .eq('broker', broker!)

      qc.invalidateQueries({ queryKey: ['portfolio'] })
      Alert.alert('Importação concluída', `${parsed.length} ativo(s) importado(s) com sucesso.`)
      close()
    } catch (e) {
      setError(String(e))
    } finally {
      setLoading(false)
    }
  }

  async function saveApiKeyAndSync() {
    if (!session || !apiKey.trim()) return
    setLoading(true)
    setError(null)
    setStep('syncing')
    try {
      await upsertConnection.mutateAsync({
        broker:       'trading212',
        display_name: 'Trading 212',
        api_key:      apiKey.trim(),
      })
      const result = await syncTrading212.mutateAsync()
      Alert.alert('Sincronizado!', `${result.synced} posição(ões) importadas do Trading 212.`)
      close()
    } catch (e) {
      setError(String(e))
      setStep('setup_api')
    } finally {
      setLoading(false)
    }
  }

  // ── Renders ──────────────────────────────────────────────────────────────

  function renderSelectBroker() {
    return (
      <>
        <Text className="text-ink text-lg font-bold mb-1">Conectar Corretora</Text>
        <Text className="text-muted text-sm mb-5">
          Importa o teu portfolio directamente ou via API.
        </Text>

        {/* Already connected */}
        {(connections?.length ?? 0) > 0 && (
          <View className="mb-4 bg-accent-soft border border-accent/30 rounded-xl p-3">
            <Text className="text-muted text-xs mb-2 font-semibold uppercase tracking-widest">Já ligadas</Text>
            {connections!.map((c) => (
              <View key={c.id} className="flex-row items-center gap-2.5 py-1.5">
                <BrokerLogo id={c.broker as any} size={28} />
                <View className="flex-1">
                  <View className="flex-row items-center gap-1.5">
                    <View className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: c.status === 'active' ? colors.accent : colors.danger }} />
                    <Text className="text-ink-soft text-sm font-medium">
                      {BROKERS.find((b) => b.id === c.broker)?.label ?? c.broker}
                    </Text>
                  </View>
                  <Text className="text-subtle text-xs">
                    {c.last_sync_at ? `sync ${new Date(c.last_sync_at).toLocaleDateString('pt-PT')}` : ''}
                    {c.last_import_at ? `import ${new Date(c.last_import_at).toLocaleDateString('pt-PT')}` : ''}
                  </Text>
                </View>
                {c.broker === 'trading212' && (
                  <TouchableOpacity
                    onPress={async () => {
                      setLoading(true)
                      try { await syncTrading212.mutateAsync() } catch { /* handled in hook */ }
                      setLoading(false)
                    }}
                    className="flex-row items-center gap-1 bg-accent-soft border border-accent/30 rounded-lg px-2.5 py-1"
                  >
                    {loading ? <ActivityIndicator size="small" color={colors.accent} /> : <Ionicons name="refresh-outline" size={12} color={colors.accent} />}
                    <Text className="text-accent text-xs font-semibold">Sync</Text>
                  </TouchableOpacity>
                )}
              </View>
            ))}
          </View>
        )}

        <Text className="text-muted text-xs mb-3 font-semibold uppercase tracking-widest">Adicionar corretora</Text>
        <ScrollView showsVerticalScrollIndicator={false}>
          <View className="gap-2">
            {BROKERS.map((b) => (
              <TouchableOpacity
                key={b.id}
                onPress={() => {
                  setBroker(b.id)
                  setStep(b.hasApi ? 'setup_api' : 'select_csv')
                }}
                className="flex-row items-center gap-3 bg-surface border border-line rounded-2xl px-4 py-3.5"
              >
                <BrokerLogo id={b.id} size={40} />
                <View className="flex-1">
                  <Text className="text-ink font-semibold text-sm">{b.label}</Text>
                  <Text className="text-muted text-xs mt-0.5">
                    {b.hasApi ? 'API key · Sincronização automática' : 'Importação via CSV'}
                  </Text>
                </View>
                {b.hasApi && (
                  <View className="bg-accent-soft border border-accent/30 rounded-lg px-2 py-1">
                    <Text className="text-accent text-xs font-semibold">Tempo-real</Text>
                  </View>
                )}
                <Ionicons name="chevron-forward" size={16} color={colors.subtle} />
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>
      </>
    )
  }

  function renderSetupApi() {
    return (
      <>
        <TouchableOpacity onPress={() => setStep('select_broker')} className="flex-row items-center gap-2 mb-4">
          <Ionicons name="arrow-back" size={16} color={colors.muted} />
          <Text className="text-muted text-sm">Corretoras</Text>
        </TouchableOpacity>

        <Text className="text-ink text-lg font-bold mb-1">Trading 212 — API Key</Text>
        <Text className="text-muted text-sm mb-5 leading-5">
          Gera uma chave API no Trading 212 e cola aqui. O DeskMint irá sincronizar as tuas posições automaticamente.
        </Text>

        <View className="bg-accent-soft border border-accent/30 rounded-xl p-4 mb-5">
          <Text className="text-ink-soft text-xs font-semibold mb-2">Como obter a API key:</Text>
          <Text className="text-muted text-xs leading-5">
            1. Abre o Trading 212{'\n'}
            2. Menu → Definições → API{'\n'}
            3. Cria uma nova chave (só leitura é suficiente){'\n'}
            4. Cola a chave abaixo
          </Text>
        </View>

        <Text className="text-muted text-xs mb-1.5">API Key</Text>
        <TextInput
          value={apiKey}
          onChangeText={setApiKey}
          placeholder="Cole aqui a tua API key..."
          placeholderTextColor={colors.subtle}
          autoCapitalize="none"
          autoCorrect={false}
          className="bg-surface-muted border border-line rounded-xl px-4 py-3 text-ink text-sm mb-4"
        />

        {error && (
          <View className="bg-danger-soft border border-danger/30 rounded-xl p-3 mb-4">
            <Text className="text-danger-text text-xs leading-5">{error}</Text>
          </View>
        )}

        <TouchableOpacity
          onPress={saveApiKeyAndSync}
          disabled={!apiKey.trim() || loading}
          className="bg-accent rounded-xl py-3.5 items-center"
        >
          {loading
            ? <ActivityIndicator color={colors.onBrand} />
            : <Text className="text-on-brand font-semibold">Ligar e sincronizar</Text>}
        </TouchableOpacity>
      </>
    )
  }

  function renderSelectCsv() {
    return (
      <>
        <TouchableOpacity onPress={() => setStep('select_broker')} className="flex-row items-center gap-2 mb-4">
          <Ionicons name="arrow-back" size={16} color={colors.muted} />
          <Text className="text-muted text-sm">Corretoras</Text>
        </TouchableOpacity>

        <Text className="text-ink text-lg font-bold mb-1">
          {brokerInfo?.label} — {broker === 'xtb' ? 'Excel / HTML' : 'CSV'}
        </Text>
        <Text className="text-muted text-sm mb-5 leading-5">
          {broker === 'xtb'
            ? 'Exporta o teu portfolio em Excel ou HTML e importa aqui.'
            : 'Exporta o teu portfolio em CSV e importa aqui.'}
        </Text>

        <View className="bg-accent-soft border border-accent/30 rounded-xl p-4 mb-5">
          <Text className="text-ink-soft text-xs font-semibold mb-2">Como exportar:</Text>
          <Text className="text-muted text-xs leading-5">{brokerInfo?.csvHelp}</Text>
        </View>

        {error && (
          <View className="bg-danger-soft border border-danger/30 rounded-xl p-3 mb-4">
            <Text className="text-danger-text text-xs leading-5">{error}</Text>
          </View>
        )}

        <TouchableOpacity
          onPress={pickCSV}
          className="flex-row items-center justify-center gap-3 border-2 border-dashed border-line rounded-2xl py-8 bg-surface-muted"
        >
          <Ionicons name="document-attach-outline" size={28} color={colors.muted} />
          <View>
            <Text className="text-ink-soft font-semibold">Seleccionar ficheiro</Text>
            <Text className="text-subtle text-xs mt-0.5">
              {broker === 'xtb' ? 'Excel (.xlsx) ou HTML' : 'CSV ou HTML'}{' (exportação do broker)'}
            </Text>
          </View>
        </TouchableOpacity>
      </>
    )
  }

  function renderPreview() {
    const total = parsed.reduce((s, p) => s + p.current_value, 0)
    return (
      <>
        <TouchableOpacity onPress={() => setStep('select_csv')} className="flex-row items-center gap-2 mb-4">
          <Ionicons name="arrow-back" size={16} color={colors.muted} />
          <Text className="text-muted text-sm">Seleccionar ficheiro</Text>
        </TouchableOpacity>

        <View className="flex-row justify-between items-center mb-4">
          <Text className="text-ink text-lg font-bold">{parsed.length} posições encontradas</Text>
          <Text className="text-muted text-sm">{fmt(total)}</Text>
        </View>

        <ScrollView style={{ maxHeight: 320 }} showsVerticalScrollIndicator={false} className="mb-4">
          {parsed.map((p, i) => (
            <View key={i} className="flex-row items-center justify-between py-2.5 border-b border-line">
              <View className="flex-1 min-w-0 mr-3">
                <Text className="text-ink text-sm font-semibold" numberOfLines={1}>{p.ticker}</Text>
                <Text className="text-muted text-xs" numberOfLines={1}>{p.name}</Text>
              </View>
              <View className="items-end">
                <Text className="text-ink-soft text-sm font-medium">{fmt(p.current_value)}</Text>
                <Text className="text-subtle text-xs">{p.units.toFixed(4)} un.</Text>
              </View>
            </View>
          ))}
        </ScrollView>

        <View className="bg-warning-soft border border-warning/40 rounded-xl p-3 mb-4">
          <Text className="text-warning text-xs leading-5">
            Se já tens estes ativos no portfolio, os valores serão actualizados. Não serão criadas duplicações.
          </Text>
        </View>

        {error && (
          <View className="bg-danger-soft border border-danger/30 rounded-xl p-3 mb-4">
            <Text className="text-danger-text text-xs leading-5">{error}</Text>
          </View>
        )}

        <TouchableOpacity
          onPress={importPositions}
          disabled={loading}
          className="bg-accent rounded-xl py-3.5 items-center"
        >
          {loading
            ? <ActivityIndicator color={colors.onBrand} />
            : <Text className="text-on-brand font-semibold">Importar {parsed.length} posições</Text>}
        </TouchableOpacity>
      </>
    )
  }

  function renderSyncing() {
    return (
      <View className="flex-1 items-center justify-center gap-4">
        <ActivityIndicator size="large" color={colors.accent} />
        <Text className="text-ink font-semibold text-base">A sincronizar com Trading 212…</Text>
        <Text className="text-muted text-sm text-center">A importar as tuas posições em tempo-real.</Text>
        {error && (
          <View className="bg-danger-soft border border-danger/30 rounded-xl p-3 mt-2">
            <Text className="text-danger-text text-xs leading-5">{error}</Text>
          </View>
        )}
      </View>
    )
  }

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
      <SafeAreaView className="flex-1 bg-canvas">
        <View className="flex-row justify-between items-center px-4 py-3 border-b border-line">
          <Text className="text-ink font-bold text-base">Corretoras</Text>
          <TouchableOpacity onPress={close} className="w-8 h-8 rounded-full bg-surface-muted items-center justify-center">
            <Ionicons name="close" size={18} color={colors.inkSoft} />
          </TouchableOpacity>
        </View>

        <ScrollView className="flex-1 px-4 pt-5" showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {step === 'select_broker' && renderSelectBroker()}
          {step === 'setup_api'     && renderSetupApi()}
          {step === 'select_csv'    && renderSelectCsv()}
          {step === 'preview'       && renderPreview()}
          {step === 'syncing'       && renderSyncing()}
          <View className="h-8" />
        </ScrollView>
      </SafeAreaView>
    </Modal>
  )
}
