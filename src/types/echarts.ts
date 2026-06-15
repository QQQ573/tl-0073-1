import type { Ref } from 'vue'

export type EChartsInstance = {
  resize: () => void
  dispose: () => void
  setOption: (option: any, notMerge?: boolean) => void
  on: (event: string, handler: (params: any) => void) => void
} | null

export type EChartsRef = Ref<EChartsInstance>

export interface RadarChartContext {
  seriesList: { id: string; name: string; color: string }[]
  machineSeries: {
    seriesId: string
    stock: number
    isLowStock: boolean
    isRestocked: boolean
  }[]
}
