<template>
  <div ref="root">
    <div class="segments">
      <n-button v-for="(m, i) in detail.matches" :key="i" size="tiny" secondary
        :type="selected === i ? 'primary' : 'default'" @click="jump(i)">
        #{{ i + 1 }} · A {{ m.startA }}–{{ m.endA }} / B {{ m.startB }}–{{ m.endB }}
      </n-button>
      <n-text v-if="!detail.matches?.length" depth="3">本配对没有可定位的匹配片段</n-text>
    </div>
    <div class="columns">
      <section v-for="side in sides" :key="side.label">
        <strong>{{ side.label }} · {{ side.name }} · 覆盖率 {{ side.coverage }}</strong>
        <div class="source oj-mono" tabindex="0">
          <div v-for="(line, i) in side.lines" :key="i" class="line"
            :class="{ hit: side.hits.has(i), chosen: side.hits.get(i) === selected }"
            @click="jump(side.hits.get(i))"><span>{{ i + 1 }}</span>{{ line }}</div>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'

const props = defineProps<{ detail: {
  pair: { a: string; b: string }
  codeA: string; codeB: string; first: number; second: number
  matches: { startA: number; endA: number; startB: number; endB: number }[]
} }>()
const root = ref<HTMLElement>()
const selected = ref(-1)
const sides = computed(() => {
  const d = props.detail
  return (['A', 'B'] as const).map(label => {
    const left = label === 'A'
    const lines = (left ? d.codeA : d.codeB).split(/\r\n?|\n/)
    const hits = new Map<number, number>()
    d.matches?.forEach((m, index) => {
      const start = left ? m.startA : m.startB
      const end = left ? m.endA : m.endB
      for (let i = Math.max(0, start - 1); i < Math.min(lines.length, end); i++) hits.set(i, index)
    })
    return { label, lines, hits, name: left ? d.pair.a : d.pair.b,
      coverage: ((left ? d.first : d.second) * 100).toFixed(2) + '%' }
  })
})
function jump(index?: number) {
  if (index === undefined) return
  const match = props.detail.matches[index]
  if (!match) return
  selected.value = index
  root.value?.querySelectorAll<HTMLElement>('.source').forEach((panel, side) => {
    const target = panel.children[(side ? match.startB : match.startA) - 1] as HTMLElement | undefined
    if (target) panel.scrollTop = target.offsetTop - 44
  })
}
</script>

<style scoped>
.segments { display: flex; flex-wrap: wrap; gap: 6px; max-height: 80px; overflow: auto; margin-bottom: 12px; }
.columns { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; overflow-wrap: anywhere; }
.source {
  position: relative; white-space: pre; overflow: auto; height: 40vh; margin-top: 6px;
  line-height: 22px; font-size: 13px; tab-size: 4; border: 1px solid var(--oj-border-color);
  border-radius: var(--oj-radius-sm);
}
.line { min-width: 100%; width: max-content; }
.line span { display: inline-block; width: 5ch; padding-right: 1ch; margin-right: 1ch; user-select: none; text-align: right; color: var(--oj-text-secondary); }
.hit { background: var(--oj-color-primary-soft); cursor: pointer; }
.chosen { box-shadow: inset 3px 0 var(--oj-color-primary); background: color-mix(in srgb, var(--oj-color-primary) 22%, transparent); }
@media (max-width: 680px) {
  .columns { grid-template-columns: minmax(0, 1fr); }
  .source { height: 23vh; }
}
</style>
