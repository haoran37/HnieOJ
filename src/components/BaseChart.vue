<template>
  <div ref="chartRef" :style="{ width, height }" />
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch, markRaw } from 'vue'
import * as echarts from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import { LineChart, PieChart, BarChart } from 'echarts/charts'
import {
  GridComponent,
  TooltipComponent,
  LegendComponent,
  TitleComponent,
} from 'echarts/components'
import { useResizeObserver } from '@vueuse/core'
import { useAppStore } from '@/stores/app'

echarts.use([
  CanvasRenderer,
  LineChart,
  PieChart,
  BarChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  TitleComponent,
])

const props = withDefaults(
  defineProps<{
    option: echarts.EChartsCoreOption
    width?: string
    height?: string
  }>(),
  {
    width: '100%',
    height: '300px',
  },
)

const chartRef = ref<HTMLElement | null>(null)
const chartInstance = ref<echarts.ECharts | null>(null)
const appStore = useAppStore()

const applyOption = () => {
  if (!chartInstance.value) return
  chartInstance.value.setOption({
    backgroundColor: 'transparent',
    ...props.option,
  })
}

const initChart = () => {
  if (!chartRef.value) return
  chartInstance.value = markRaw(
    echarts.init(chartRef.value, appStore.darkMode ? 'dark' : undefined),
  )
  applyOption()
}

watch(
  () => props.option,
  () => {
    applyOption()
  },
  { deep: true },
)

watch(
  () => appStore.darkMode,
  () => {
    if (chartInstance.value) {
      chartInstance.value.dispose()
      initChart()
    }
  },
)

useResizeObserver(chartRef, () => {
  chartInstance.value?.resize()
})

onMounted(() => {
  initChart()
})

onUnmounted(() => {
  chartInstance.value?.dispose()
})
</script>
