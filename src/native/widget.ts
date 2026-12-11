import { Capacitor, registerPlugin } from '@capacitor/core'

export interface WidgetData {
  kg: number | null
  avg7: number | null
  rateKgWeek: number | null
  day: string
}

interface WidgetBridgePlugin {
  update(data: { kg: number; avg7: number; rate: number; day: string; hasKg: boolean; hasAvg: boolean; hasRate: boolean }): Promise<void>
}

const WidgetBridge = registerPlugin<WidgetBridgePlugin>('WidgetBridge')

export async function updateWidget(data: WidgetData): Promise<void> {
  if (!Capacitor.isNativePlatform()) return
  try {
    await WidgetBridge.update({
      kg: data.kg ?? 0,
      avg7: data.avg7 ?? 0,
      rate: data.rateKgWeek ?? 0,
      day: data.day,
      hasKg: data.kg !== null,
      hasAvg: data.avg7 !== null,
      hasRate: data.rateKgWeek !== null,
    })
  } catch {
    /* the widget is optional */
  }
}
