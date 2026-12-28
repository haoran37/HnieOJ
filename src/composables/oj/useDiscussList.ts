import { useRoute } from 'vue-router'
import { pageData, loadData } from '@/utils/api'
import { type Post, date } from '@/utils/dto'
import { ref, watch } from 'vue'

export interface DiscussItem {
  uid?: number
  id: number
  title: string
  username: string
  avatar?: string
  date: string
  problemId: string | null
  category: 'Site' | 'Problem'
  replyCount: number
  isTop: boolean
  contentSnippet: string // 简略内容，用于搜索
}

export function useDiscussList() {
  const loading = ref(false)
  const displayList = ref<DiscussItem[]>([]) // 存储所有数据
  const page = ref(1)
  const pageSize = ref(10)

  const category = useRoute().query.category
  const activeCategory = ref<'All' | 'Site' | 'Problem'>(
    category === 'Site' || category === 'Problem' ? category : 'All',
  )
  const searchText = ref('')
  const sortBy = ref<'Latest' | 'Hot'>('Latest')

  const total = ref(0)
  const fetchDiscussions = () =>
    loadData(loading, async () => {
      const res = await pageData<Post>('/posts', {
        kind: 'discuss',
        category: activeCategory.value,
        sort: sortBy.value,
        q: searchText.value,
        page: page.value,
        size: pageSize.value,
      })
      displayList.value = res.rows.map((p) => ({
        uid: p.user,
        id: p.id,
        title: p.title,
        username: p.author,
        avatar:p.avatar,
        date: date(p.created),
        problemId: p.problem || null,
        category: p.problem ? 'Problem' : 'Site',
        replyCount: p.replies,
        isTop: p.pinned,
        contentSnippet: p.body.slice(0, 150),
      }))
      total.value = res.total
    })
  watch([page, pageSize, activeCategory, searchText, sortBy], () => fetchDiscussions())
  const handlePageChange = (p: number) => {
    page.value = p
    // window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return {
    loading,
    displayList,
    total,
    page,
    pageSize,
    activeCategory,
    searchText,
    sortBy,
    fetchDiscussions,
    handlePageChange,
  }
}
