import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import * as echarts from 'echarts'
import { useSingleResize } from '@/composables/useResize'
import type { EChartsInstance, RadarChartContext } from '@/types/echarts'
import type { SeriesInventory } from '@/types'

const FLASH_PERIOD = 1200
const FLASH_INTERVAL = FLASH_PERIOD / 2
const CLICK_DELAY = 300

export function buildRadarOption(
  ctx: RadarChartContext,
  flashState: number
): echarts.EChartsOption {
  const { seriesList, machineSeries } = ctx

  const indicators = seriesList.map((seriesDef, index) => {
    const seriesInv = machineSeries[index]
    let nameColor = '#a1a1aa'
    if (seriesInv.isLowStock && !seriesInv.isRestocked) {
      nameColor = flashState > 0.5 ? '#ff3b30' : '#ff6b60'
    } else if (seriesInv.isRestocked) {
      nameColor = '#007aff'
    }
    return {
      name: seriesDef.name,
      max: 12,
      color: nameColor,
    }
  })

  const stockValues = machineSeries.map(s => s.stock)

  return {
    radar: {
      indicator: indicators,
      shape: 'polygon',
      splitNumber: 4,
      center: ['50%', '55%'],
      radius: '65%',
      axisName: {
        color: ((params: any) => {
          const idx = params.indicatorIndex ?? params.dataIndex
          if (idx == null) return '#a1a1aa'
          const seriesInv = machineSeries[idx]
          if (!seriesInv) return '#a1a1aa'
          if (seriesInv.isLowStock && !seriesInv.isRestocked) {
            return flashState > 0.5 ? '#ff3b30' : '#ff6b60'
          } else if (seriesInv.isRestocked) {
            return '#007aff'
          }
          return '#a1a1aa'
        }) as any,
        fontSize: 10,
        fontFamily: 'Space Grotesk, sans-serif',
        fontWeight: ((params: any) => {
          const idx = params.indicatorIndex ?? params.dataIndex
          if (idx == null) return 'normal'
          const seriesInv = machineSeries[idx]
          return (seriesInv?.isLowStock && !seriesInv?.isRestocked) ? 'bold' : 'normal'
        }) as any,
      },
      splitLine: {
        lineStyle: {
          color: 'rgba(255,255,255,0.08)',
        },
      },
      splitArea: {
        show: false,
      },
      axisLine: {
        lineStyle: {
          color: 'rgba(255,255,255,0.1)',
        },
      },
    },
    series: [
      {
        type: 'radar',
        data: [
          {
            value: stockValues,
            name: '库存',
            symbol: 'circle',
            symbolSize: 10,
            areaStyle: {
              color: new echarts.graphic.RadialGradient(0.5, 0.5, 1, [
                { offset: 0, color: 'rgba(139,92,246,0.4)' },
                { offset: 1, color: 'rgba(255,45,120,0.15)' },
              ]),
            },
            lineStyle: {
              width: 2,
              color: '#8b5cf6',
            },
            itemStyle: {
              color: '#ff2d78',
              borderColor: '#fff',
              borderWidth: 2,
              shadowColor: 'rgba(255,45,120,0.6)',
              shadowBlur: 8,
            },
            emphasis: {
              itemStyle: {
                borderWidth: 3,
                shadowBlur: 12,
              },
            },
          },
        ],
        z: 1,
      },
    ],
    tooltip: {
      trigger: 'item',
      backgroundColor: 'rgba(10,10,15,0.95)',
      borderColor: 'rgba(139,92,246,0.5)',
      borderWidth: 1,
      textStyle: {
        color: '#fff',
        fontSize: 12,
      },
      formatter: () => {
        return machineSeries
          .map((s, i) => {
            const series = seriesList[i]
            let flag = ''
            if (s.isLowStock && !s.isRestocked) flag = ' 🔴低库存'
            else if (s.isRestocked) flag = ' 🔵已补货'
            return `${series.name}: ${s.stock} 盒${flag}`
          })
          .join('<br/>')
      },
    },
  }
}

interface UseRadarChartOptions {
  machineId: number
  chartContainer: ReturnType<typeof ref<HTMLElement | null>>
  getContext: () => RadarChartContext | null
  getLowStockIndices: () => number[]
  onDblclick: (machineId: number) => void
  onRadarClick: (index: number) => void
  isReadOnly: () => boolean
}

export function useRadarChart(options: UseRadarChartOptions) {
  const {
    machineId,
    chartContainer,
    getContext,
    getLowStockIndices,
    onDblclick,
    onRadarClick,
    isReadOnly,
  } = options

  const chartInstance = ref<EChartsInstance>(null)
  const lastClickTime = ref(0)
  const flashState = ref(0)

  let animationTimer: number | null = null
  let flashOn = false

  function updateChart() {
    if (!chartInstance.value) return
    const ctx = getContext()
    if (!ctx) return
    const option = buildRadarOption(ctx, flashState.value)
    chartInstance.value.setOption(option, false)
  }

  function startAnimation() {
    stopAnimation()
    if (getLowStockIndices().length > 0) {
      flashOn = true
      flashState.value = 1
      updateChart()
      animationTimer = window.setInterval(() => {
        flashOn = !flashOn
        flashState.value = flashOn ? 1 : 0
        updateChart()
      }, FLASH_INTERVAL)
    }
  }

  function stopAnimation() {
    if (animationTimer) {
      clearInterval(animationTimer)
      animationTimer = null
    }
    flashOn = false
  }

  function handleChartClick(params: any) {
    const now = Date.now()

    if (now - lastClickTime.value < CLICK_DELAY) {
      onDblclick(machineId)
      lastClickTime.value = 0
      return
    }

    lastClickTime.value = now

    setTimeout(() => {
      if (lastClickTime.value === now && !isReadOnly()) {
        dispatchRadarClick(params)
      }
    }, CLICK_DELAY)
  }

  function dispatchRadarClick(params: any) {
    const ctx = getContext()
    if (!ctx) return

    let targetIndex: number | null = null
    const len = ctx.machineSeries.length

    if (params.dataIndex != null && params.dataIndex >= 0 && params.dataIndex < len) {
      targetIndex = params.dataIndex
    }

    if (params.indicatorIndex != null && params.indicatorIndex >= 0 && params.indicatorIndex < len) {
      targetIndex = params.indicatorIndex
    }

    if (targetIndex == null && params.name && typeof params.name === 'string') {
      const foundIndex = ctx.seriesList.findIndex(s => s.name === params.name)
      if (foundIndex >= 0) {
        targetIndex = foundIndex
      }
    }

    if (targetIndex != null && targetIndex >= 0 && targetIndex < len) {
      const targetSeries = ctx.machineSeries[targetIndex]
      if (targetSeries.isLowStock && !targetSeries.isRestocked) {
        onRadarClick(targetIndex)
      }
    }
  }

  function initChart() {
    if (!chartContainer.value) return

    chartInstance.value = echarts.init(chartContainer.value, 'dark')
    updateChart()
    startAnimation()

    chartInstance.value.on('click', handleChartClick)
  }

  function getSeriesColor(series: SeriesInventory, index: number): string {
    const ctx = getContext()
    const seriesDef = ctx?.seriesList[index]
    if (!seriesDef) return '#a1a1aa'
    if (series.isLowStock && !series.isRestocked) return '#ff3b30'
    if (series.isRestocked) return '#007aff'
    return seriesDef.color
  }

  watch(
    () => {
      const ctx = getContext()
      return ctx?.machineSeries
    },
    () => {
      updateChart()
    },
    { deep: true }
  )

  watch(
    () => getLowStockIndices(),
    (newVal, oldVal) => {
      if (newVal.length > 0 && oldVal.length === 0) {
        startAnimation()
      } else if (newVal.length === 0 && oldVal.length > 0) {
        stopAnimation()
        flashState.value = 0
        updateChart()
      }
    }
  )

  useSingleResize(chartInstance, 300)

  onMounted(() => {
    initChart()
  })

  onUnmounted(() => {
    stopAnimation()
    chartInstance.value?.dispose()
  })

  return {
    chartInstance,
    updateChart,
    getSeriesColor,
  }
}
