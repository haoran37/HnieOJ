import { api, message, query, useData } from '@/utils/api'
import { date, type Post } from '@/utils/dto'
import { computed, ref, watch } from 'vue'
import { useUserStore } from '@/stores/userStore'

export type PostPage = { rows: Post[]; total: number }
export const author = (p: Post) => ({ id: String(p.user), username: p.author, avatar: p.avatar })

export function useDiscussDetail(id: () => string, manage: () => number | undefined) {
  const userStore = useUserStore()
  const {
    data,
    error,
    loading,
    reload: reloadPost,
  } = useData<Post>(() => '/posts/' + encodeURIComponent(id()) + query({ manage: manage() }))
  const post = computed(() => {
    const p = data.value
    if (!p || p.kind !== 'discuss' || String(p.id) !== id()) return
    return {
      id: p.id,
      title: p.title,
      content: p.body,
      pinned: p.pinned,
      published: p.published,
      user: author(p),
      time: date(p.created),
      problem: p.problem,
      viewCount: p.views,
      voteCount: p.votes,
      direction: p.direction,
    }
  })
  const answerPage = ref(1)
  const answerSize = 20
  watch(id, () => {
    answerPage.value = 1
  })
  const {
    data: result,
    error: answerError,
    loading: answersLoading,
    reload: reloadAnswers,
  } = useData<PostPage>(
    () =>
      post.value
        ? '/posts' +
          query({
            parent: post.value.id,
            manage: manage(),
            sort: 'Votes',
            paged: 1,
            page: answerPage.value,
            size: answerSize,
          })
        : '',
    undefined,
    { keepPrevious: true },
  )
  // Keep a previous page only within the same discussion.
  const answers = computed(() => {
    const first = result.value?.rows[0]
    return post.value && (!first || first.parent === post.value.id) ? result.value : undefined
  })
  watch(answers, (page) => {
    if (page && answerPage.value > 1 && !page.rows.length) answerPage.value--
  })
  const busy = ref(false)
  async function change(path: string, body: unknown, after: () => Promise<unknown>) {
    if (!userStore.isLogin || !post.value || busy.value) return false
    const current = id()
    busy.value = true
    try {
      await api(path, body)
      if (id() === current) await after()
      return true
    } catch (e) {
      message.error((e as Error).message)
      return false
    } finally {
      busy.value = false
    }
  }
  function handleVote(target: number, direction: string) {
    const current = post.value?.id === target ? post.value : answers.value?.rows.find(a => a.id === target)
    const requested = direction === 'up' ? 1 : -1
    return change(
      '/posts/' + target + '/vote',
      { direction: current?.direction === requested ? 0 : requested,
        requestId: Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-') },
      post.value?.id === target ? reloadPost : reloadAnswers,
    )
  }
  const submitAnswer = (body: string) =>
    change('/posts', { parent: post.value?.id, body }, reloadAnswers)
  return {
    loading,
    error,
    post,
    reloadPost,
    answers,
    answerPage,
    answerSize,
    answerError,
    answersLoading,
    reloadAnswers,
    busy,
    handleVote,
    submitAnswer,
  }
}
