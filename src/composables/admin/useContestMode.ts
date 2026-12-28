import { api, loadData } from '@/utils/api'
import type { ContestAccessMode } from '@/utils/dto'
import { computed, onMounted, onUnmounted, ref } from 'vue'

export type ContestModeInfo = {
  id: number
  title: string
  source: string
  start: number
  end: number
  accessMode: ContestAccessMode
  rankPrivate: boolean
  teamSize: number
  ipRestricted: boolean
  serverTime?: number
}

export function useContestMode() {
  const contestInfo = ref<ContestModeInfo>()
  const loading = ref(false)
  const now = ref(Date.now())
  const latency = ref('--')
  const clockOffset = ref(0)
  let timer = 0
  const started = computed(() => !!contestInfo.value && now.value >= contestInfo.value.start * 1000)
  const ended = computed(() => !!contestInfo.value && contestInfo.value.end > 0 && now.value >= contestInfo.value.end * 1000)
  const timeRemaining = computed(() => {
    const target = started.value ? contestInfo.value?.end || 0 : contestInfo.value?.start || 0
    const difference = Math.max(0, target * 1000 - now.value)
    const seconds = Math.ceil(difference / 1000)
    const pad = (num: number) => String(num).padStart(2, '0')
    return {
      hours: pad(Math.floor(seconds / 3600)),
      minutes: pad(Math.floor(seconds / 60) % 60),
      seconds: pad(seconds % 60),
    }
  })
  const systemTime = computed(() => new Date(now.value).toLocaleString())
  onMounted(async () => {
    timer = window.setInterval(() => {
      now.value = Date.now() + clockOffset.value
    }, 1000)
    await loadData(loading, async () => {
      const before = Date.now()
      const [contest, clock] = await Promise.all([
        api<ContestModeInfo>('/system/contest-mode'),
        api<{ timestamp: number }>('/system/time'),
      ])
      const after = Date.now()
      contestInfo.value = contest
      latency.value = after - before + ' ms'
      clockOffset.value = clock.timestamp - Math.round((before + after) / 2)
      now.value = after + clockOffset.value
    })
  })
  onUnmounted(() => window.clearInterval(timer))
  return {
    contestInfo,
    loading,
    started,
    ended,
    timeRemaining,
    systemTime,
    latency,
    hostname: location.hostname,
  }
}
