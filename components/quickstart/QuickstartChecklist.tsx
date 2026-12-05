import { View, Text, TouchableOpacity } from 'react-native'
import { router } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useTutorial } from '../../hooks/useTutorial'
import { colors } from '../../lib/theme'

export default function QuickstartChecklist() {
  const { steps, completedCount, total, isVisible, complete } = useTutorial()

  if (!isVisible) return null

  return (
    <View
      className="rounded-2xl mb-4 overflow-hidden"
      style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line }}
    >
      {/* Header */}
      <View style={{ backgroundColor: colors.accentSoft, paddingHorizontal: 16, paddingVertical: 12 }}>
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center gap-2">
            <Text style={{ fontSize: 16 }}>🚀</Text>
            <Text style={{ color: colors.ink, fontWeight: '700', fontSize: 14 }}>Primeiros Passos</Text>
          </View>
          <View className="flex-row items-center gap-3">
            <Text style={{ color: colors.accent, fontSize: 12, fontWeight: '600' }}>
              {completedCount} / {total}
            </Text>
            <TouchableOpacity onPress={() => complete.mutate()} hitSlop={8}>
              <Ionicons name="close" size={16} color={colors.inkSoft} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Progress bar */}
        <View
          className="mt-3 rounded-full overflow-hidden"
          style={{ height: 3, backgroundColor: colors.track }}
        >
          <View
            className="h-full rounded-full"
            style={{ width: `${(completedCount / total) * 100}%`, backgroundColor: colors.accent }}
          />
        </View>
      </View>

      {/* Steps */}
      <View className="px-4 py-3 gap-1">
        {steps.map((step, i) => (
          <TouchableOpacity
            key={step.key}
            onPress={() => step.route && router.push(step.route as any)}
            activeOpacity={step.route ? 0.7 : 1}
            className="flex-row items-center gap-3 py-2"
          >
            {/* Circle / Check */}
            <View
              className="w-6 h-6 rounded-full items-center justify-center"
              style={{
                backgroundColor: step.done ? colors.accent : 'transparent',
                borderWidth: step.done ? 0 : 1.5,
                borderColor: colors.subtle,
              }}
            >
              {step.done
                ? <Ionicons name="checkmark" size={13} color={colors.onBrand} />
                : <Text style={{ color: colors.inkSoft, fontSize: 10, fontWeight: '700' }}>{i + 1}</Text>
              }
            </View>

            <Text
              style={{
                flex: 1,
                fontSize: 13,
                color: step.done ? colors.muted : colors.ink,
                textDecorationLine: step.done ? 'line-through' : 'none',
              }}
            >
              {step.label}
            </Text>

            {!step.done && step.route && (
              <Ionicons name="chevron-forward" size={14} color={colors.inkSoft} />
            )}
          </TouchableOpacity>
        ))}
      </View>
    </View>
  )
}
