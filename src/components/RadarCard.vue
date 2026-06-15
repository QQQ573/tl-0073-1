<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useInventoryStore } from '@/stores/inventoryStore'
import { useFilterStore } from '@/stores/filterStore'
import { useDevice } from '@/composables/useDevice'
import { useRadarChart } from '@/composables/useRadarChart'
import type { RadarChartContext } from '@/types/echarts'
import type { SeriesInventory } from '@/types'

const props = defineProps<{
  machineId: number
}>()

const emit = defineEmits<{
  (e: 'dblclick', machineId: number): void
}>()

const inventoryStore = useInventoryStore()
const filterStore = useFilterStore()
const { isReadOnly } = useDevice()

const chartContainer = ref<HTMLElement | null>(null)

const machine = computed(() => inventoryStore.getMachineById(props.machineId))
const isHighlighted = computed(() => filterStore.isMachineHighlighted(props.machineId))
const hasLowStock = computed(() => inventoryStore.hasLowStock(props.machineId))
const lowStockIndices = computed((): number[] => {
  if (!machine.value) return []
  return machine.value.series
    .map((s, i) => (s.isLowStock && !s.isRestocked) ? i : -1)
    .filter(i => i >= 0)
})

function getContext(): RadarChartContext | null {
  if (!machine.value) return null
  return {
    seriesList: inventoryStore.seriesList,
    machineSeries: machine.value.series,
  }
}

function getLowStockIndices(): number[] {
  return lowStockIndices.value
}

function handleDblclick(id: number) {
  emit('dblclick', id)
}

function handleRadarClick(index: number) {
  if (!machine.value || isReadOnly.value) return
  const targetSeries = machine.value.series[index]
  if (targetSeries.isLowStock && !targetSeries.isRestocked) {
    inventoryStore.markRestocked(props.machineId, targetSeries.seriesId)
  }
}

function checkReadOnly(): boolean {
  return isReadOnly.value
}

const { getSeriesColor, updateChart } = useRadarChart({
  machineId: props.machineId,
  chartContainer,
  getContext,
  getLowStockIndices,
  onDblclick: handleDblclick,
  onRadarClick: handleRadarClick,
  isReadOnly: checkReadOnly,
})

watch(isHighlighted, () => {
  updateChart()
})

function handleLegendClick(index: number) {
  if (!machine.value || isReadOnly.value) return
  const series = machine.value.series[index]
  if (series.isLowStock && !series.isRestocked) {
    inventoryStore.markRestocked(props.machineId, series.seriesId)
  }
}
</script>

<template>
  <div
    class="radar-card"
    :class="{
      'opacity-30': !isHighlighted,
      'low-stock-active': hasLowStock && isHighlighted,
      'read-only': isReadOnly,
    }"
  >
    <div class="card-header">
      <span class="machine-id">机器 #{{ machineId }}</span>
      <span v-if="hasLowStock && isHighlighted" class="low-stock-dot"></span>
    </div>

    <div ref="chartContainer" class="chart-container"></div>

    <div class="stock-legend" v-if="machine">
      <div
        v-for="(series, index) in machine.series"
        :key="series.seriesId"
        class="legend-item"
        :class="{
          'low-stock': series.isLowStock && !series.isRestocked,
          'restocked': series.isRestocked,
          'clickable': series.isLowStock && !series.isRestocked && !isReadOnly,
        }"
        @click="handleLegendClick(index)"
      >
        <span
          class="legend-dot"
          :style="{ backgroundColor: getSeriesColor(series as SeriesInventory, index) }"
        ></span>
        <span class="legend-text">{{ inventoryStore.seriesList[index].name }}</span>
        <span class="legend-stock">{{ series.stock }}</span>
        <span
          v-if="series.isLowStock && !series.isRestocked && !isReadOnly"
          class="restock-badge"
          @click.stop="handleLegendClick(index)"
        >
          补货
        </span>
        <span
          v-if="series.isRestocked"
          class="restocked-badge"
        >
          已补货
        </span>
      </div>
    </div>
    <div v-if="!isReadOnly && hasLowStock && isHighlighted" class="restock-hint">
      点击红色系列或「补货」按钮标记补货
    </div>
  </div>
</template>

<style scoped>
.radar-card {
  background: linear-gradient(135deg, rgba(20,20,30,0.8) 0%, rgba(15,15,25,0.9) 100%);
  border: 1px solid rgba(139,92,246,0.2);
  border-radius: 16px;
  padding: 12px;
  transition: all 0.3s ease;
  position: relative;
  overflow: hidden;
}

.radar-card::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(139,92,246,0.5), transparent);
  opacity: 0;
  transition: opacity 0.3s ease;
}

.radar-card:hover::before {
  opacity: 1;
}

.radar-card:hover {
  border-color: rgba(139,92,246,0.4);
  transform: translateY(-2px);
  box-shadow: 0 8px 32px rgba(139,92,246,0.15);
}

.radar-card.low-stock-active {
  border-color: rgba(255,59,48,0.4);
  animation: border-pulse 2s ease-in-out infinite;
}

.radar-card.read-only {
  cursor: default;
}

@keyframes border-pulse {
  0%, 100% { box-shadow: 0 0 0 0 rgba(255,59,48,0.2); }
  50% { box-shadow: 0 0 0 8px rgba(255,59,48,0); }
}

.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 4px;
}

.machine-id {
  font-family: 'Space Grotesk', sans-serif;
  font-size: 13px;
  font-weight: 600;
  color: #e4e4e7;
  letter-spacing: 0.5px;
}

.low-stock-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #ff3b30;
  animation: pulse-red 1.2s ease-in-out infinite;
  box-shadow: 0 0 8px rgba(255,59,48,0.6);
}

@keyframes pulse-red {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.5; transform: scale(1.2); }
}

.chart-container {
  width: 100%;
  height: 180px;
}

.stock-legend {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 6px 12px;
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid rgba(255,255,255,0.05);
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 10px;
  color: #a1a1aa;
  transition: all 0.2s ease;
  border-radius: 4px;
  padding: 2px 4px;
  margin: -2px -4px;
}

.legend-item.clickable {
  cursor: pointer;
}

.legend-item.clickable:hover {
  background: rgba(255,59,48,0.15);
  transform: scale(1.02);
}

.legend-item.low-stock {
  animation: text-pulse 1.2s ease-in-out infinite;
}

.legend-item.restocked {
  color: #007aff;
}

@keyframes text-pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.6; }
}

.legend-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex-shrink: 0;
}

.legend-item.low-stock .legend-dot {
  box-shadow: 0 0 6px rgba(255,59,48,0.8);
}

.legend-item.restocked .legend-dot {
  box-shadow: 0 0 6px rgba(0,122,255,0.6);
}

.legend-text {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 9px;
}

.legend-stock {
  font-weight: 600;
  color: #e4e4e7;
  font-family: 'Space Grotesk', sans-serif;
  font-size: 10px;
}

.legend-item.low-stock .legend-stock {
  color: #ff3b30;
}

.legend-item.restocked .legend-stock {
  color: #007aff;
}

.restock-hint {
  position: absolute;
  bottom: 8px;
  right: 12px;
  font-size: 9px;
  color: #ff3b30;
  opacity: 0.7;
  animation: text-pulse 1.5s ease-in-out infinite;
}

.restock-badge {
  font-size: 9px;
  font-weight: 600;
  padding: 1px 6px;
  border-radius: 4px;
  background: linear-gradient(135deg, #ff3b30 0%, #ff6b60 100%);
  color: #fff;
  margin-left: auto;
  cursor: pointer;
  transition: all 0.2s ease;
  box-shadow: 0 2px 8px rgba(255,59,48,0.4);
}

.restock-badge:hover {
  transform: scale(1.05);
  box-shadow: 0 3px 12px rgba(255,59,48,0.6);
}

.restocked-badge {
  font-size: 9px;
  font-weight: 600;
  padding: 1px 6px;
  border-radius: 4px;
  background: rgba(0,122,255,0.2);
  color: #007aff;
  margin-left: auto;
  border: 1px solid rgba(0,122,255,0.4);
}

.legend-item {
  position: relative;
}

.legend-item.clickable {
  cursor: pointer;
}
</style>
