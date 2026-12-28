import { api, loadData } from '@/utils/api'
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { useMessage } from 'naive-ui'

interface Group {
  title: string
  tags: string[]
}

interface TagGroup extends Group {
  _id: number
}

function readGroups(value: string): Group[] {
  const parsed: unknown = JSON.parse(value)
  if (!Array.isArray(parsed) || !parsed.every((group) =>
    group && typeof group.title === 'string' && Array.isArray(group.tags) &&
    group.tags.every((tag: unknown) => typeof tag === 'string'),
  )) throw new Error('配置应为包含分类名称和标签数组的列表')
  return parsed.map(({ title, tags }) => ({ title, tags }))
}

export function useTagManage() {
  const message = useMessage()
  const loading = ref(false)
  const ready = ref(false)
  const tagGroups = ref<TagGroup[]>([])
  const jsonString = ref('')
  const jsonError = ref<string | null>(null)
  const savedJSON = ref('')
  const showRename = ref(false)
  const renameForm = reactive({ from: null as string | null, to: '' })
  let nextId = 0
  let editingJSON = false

  const cleanGroups = computed(() => tagGroups.value.map(({ title, tags }) => ({ title, tags })))
  const isDirty = computed(() => jsonError.value !== null || JSON.stringify(cleanGroups.value) !== savedJSON.value)
  const tagOptions = computed(() => cleanGroups.value.flatMap((g) => g.tags.map((tag) => ({
    label: tag, value: tag,
  }))))

  async function reloadGroups() {
    const groups = await api<Group[]>('/admin/tag-groups')
    tagGroups.value = groups.map((group) => ({ ...group, _id: nextId++ }))
    jsonString.value = JSON.stringify(groups, null, 2)
    jsonError.value = null
    savedJSON.value = JSON.stringify(groups)
    ready.value = true
  }
  const fetchTagGroups = () => loadData(loading, reloadGroups)
  const saveTagGroups = () => loadData(loading, async () => {
    if (!ready.value || jsonError.value) return
    await api('/admin/tag-groups', cleanGroups.value, 'PUT')
    await reloadGroups()
    message.success('标签配置已保存')
  })
  const addTagGroup = () => {
    tagGroups.value.push({ _id: nextId++, title: '', tags: [] })
  }
  const removeTagGroup = (index: number) => {
    tagGroups.value.splice(index, 1)
  }
  const moveTagGroup = (index: number, direction: 'up' | 'down') => {
    const target = index + (direction === 'up' ? -1 : 1)
    if (target < 0 || target >= tagGroups.value.length) return
    const [group] = tagGroups.value.splice(index, 1)
    if (group) tagGroups.value.splice(target, 0, group)
  }

  async function handleJsonInput(value: string) {
    if (value === JSON.stringify(cleanGroups.value, null, 2)) {
      jsonError.value = null
      return
    }
    try {
      const groups = readGroups(value)
      editingJSON = true
      tagGroups.value = groups.map((group, i) => ({ ...group, _id: tagGroups.value[i]?._id ?? nextId++ }))
      jsonError.value = null
      await nextTick()
    } catch (error) {
      jsonError.value = (error as Error).message
    } finally {
      editingJSON = false
    }
  }
  watch(cleanGroups, (groups) => {
    if (editingJSON) return
    jsonString.value = JSON.stringify(groups, null, 2)
    jsonError.value = null
  }, { deep: true })

  function openRename() {
    renameForm.from = null
    renameForm.to = ''
    showRename.value = true
  }
  const renameTag = () => loadData(loading, async () => {
    if (!renameForm.from || !renameForm.to.trim()) throw new Error('请选择标签并填写新名称')
    await api('/admin/tag-groups/rename', renameForm, 'PUT')
    showRename.value = false
    await reloadGroups()
    message.success('标签及题目关联已更新')
  })

  return {
    loading, ready, isDirty, tagGroups, jsonString, jsonError, fetchTagGroups, saveTagGroups,
    addTagGroup, removeTagGroup, moveTagGroup, handleJsonInput, showRename, renameForm,
    tagOptions, openRename, renameTag,
  }
}
