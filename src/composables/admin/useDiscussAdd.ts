import { api, message, useData } from '@/utils/api'
import type { Problem } from '@/utils/dto'
import { ref, computed, onScopeDispose, watch } from 'vue'
import { useRouter, useRoute, onBeforeRouteLeave } from 'vue-router'
import { useUserStore } from '@/stores/userStore'

export function useDiscussAdd() {
  const user = useUserStore()
  const router = useRouter()
  const route = useRoute()
  const initialId = typeof route.query.problemId === 'string' ? route.query.problemId : ''
  const title = ref('')
  const category = ref<'Problem' | 'Site'>('Problem')
  const problemId = ref(initialId)
  const isTop = ref(false)
  const content = ref('')
  const publishing = ref(false)
  const published = ref(false)
  const attempted = ref(false)
  const isProblem = computed(() => category.value === 'Problem')
  const id = computed(() => (isProblem.value ? problemId.value.trim() : ''))
  const lookup = ref(id.value)
  watch(id, (value, _, cleanup) => {
    lookup.value = ''
    if (!value) return
    const timer = window.setTimeout(() => {
      lookup.value = value
    }, 450)
    cleanup(() => clearTimeout(timer))
  })
  const {
    data: problem,
    error,
    loading,
    reload,
  } = useData<Problem>(() => (lookup.value ? '/problems/' + encodeURIComponent(lookup.value) : ''))
  const checking = computed(() => !!id.value && (lookup.value !== id.value || loading.value))
  const problemError = computed(() => {
    if (!isProblem.value || checking.value) return ''
    if (!id.value) return attempted.value ? '请填写关联的公开题号' : ''
    if (error.value) return '无法读取题目，请检查题号和公开状态'
    return problem.value?.public ? '' : '只能关联公开题目'
  })
  const titleError = computed(() => {
    if (!title.value.trim()) return attempted.value ? '请填写标题' : ''
    return new TextEncoder().encode(title.value.trim()).length > 240
      ? '标题过长，最多 240 字节（约 80 个汉字）'
      : ''
  })
  const bodyError = computed(() => {
    if (!content.value.trim()) return attempted.value ? '请填写讨论内容' : ''
    return new TextEncoder().encode(content.value).length > 128 * 1024 ? '正文不能超过 128 KiB' : ''
  })

  const dirty = computed(
    () =>
      !published.value &&
      !!(title.value || content.value || problemId.value !== initialId || isTop.value),
  )
  function warn(event: BeforeUnloadEvent) {
    if (!dirty.value) return
    event.preventDefault()
    event.returnValue = ''
  }
  window.addEventListener('beforeunload', warn)
  onScopeDispose(() => window.removeEventListener('beforeunload', warn))
  onBeforeRouteLeave(
    () =>
      !dirty.value ||
      (!publishing.value && window.confirm('讨论尚未发布，确定放弃已填写的内容吗？')),
  )

  async function handlePublish() {
    if (publishing.value || checking.value) return
    attempted.value = true
    if (titleError.value || bodyError.value || problemError.value) {
      message.warning(titleError.value || problemError.value || bodyError.value)
      return
    }
    publishing.value = true
    try {
      const post = await api<{ id: number }>('/posts', {
        kind: 'discuss',
        title: title.value.trim(),
        body: content.value,
        problem: id.value,
        pinned: user.isAdmin && !isProblem.value && isTop.value,
        published: true,
      })
      published.value = true
      await router.replace('/discuss/' + post.id)
    } catch (err) {
      message.error((err as Error).message)
    } finally {
      publishing.value = false
    }
  }
  function handleCancel() {
    if (window.history.state?.back) router.back()
    else void router.replace('/discuss')
  }
  return {
    user,
    title,
    category,
    problemId,
    isProblem,
    isTop,
    content,
    problem,
    checking,
    reload,
    titleError,
    problemError,
    bodyError,
    publishing,
    handlePublish,
    handleCancel,
  }
}
