import { onMounted, onUnmounted, type Ref } from 'vue'
import { useDebounceFn } from '@vueuse/core'
import type { EChartsInstance } from '@/types/echarts'

export function useResize(chartRefs: Ref<EChartsInstance>[], delay = 300) {
  const debouncedResize = useDebounceFn(() => {
    chartRefs.forEach(chartRef => {
      chartRef.value?.resize()
    })
  }, delay)

  onMounted(() => {
    window.addEventListener('resize', debouncedResize)
  })

  onUnmounted(() => {
    window.removeEventListener('resize', debouncedResize)
  })

  return {
    debouncedResize,
  }
}

export function useSingleResize(chartRef: Ref<EChartsInstance>, delay = 300) {
  const debouncedResize = useDebounceFn(() => {
    chartRef.value?.resize()
  }, delay)

  onMounted(() => {
    window.addEventListener('resize', debouncedResize)
  })

  onUnmounted(() => {
    window.removeEventListener('resize', debouncedResize)
  })

  return {
    debouncedResize,
  }
}
