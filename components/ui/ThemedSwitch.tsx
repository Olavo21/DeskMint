import { Switch, Platform, type SwitchProps } from 'react-native'
import { colors } from '../../lib/theme'

// Interruptor com as cores do tema. No Android/iOS chegam `trackColor` e
// `thumbColor`; o React Native Web pinta a bolinha ligada com
// `activeThumbColor` (por omissão um verde-azulado próprio, diferente do accent) e ignora
// o `thumbColor` nesse estado, por isso passam-se também as props da web.
const WEB_PROPS = Platform.OS === 'web'
  ? ({ activeThumbColor: colors.surface, activeTrackColor: colors.accent } as object)
  : {}

export default function ThemedSwitch(props: Omit<SwitchProps, 'trackColor' | 'thumbColor'>) {
  return (
    <Switch
      {...props}
      trackColor={{ false: colors.neutralBar, true: colors.accent }}
      thumbColor={colors.surface}
      {...WEB_PROPS}
    />
  )
}
