import { api, pageData, loadData } from '@/utils/api'
import { useUserStore } from '@/stores/userStore'
import type { Post } from '@/utils/dto'
import { ref, reactive, onMounted } from 'vue'
import { useMessage } from 'naive-ui'
import { formatFullTime } from '@/composables/useTime'

export interface DiscussItem {
  id: number
  title: string
  uid: string
  author: string
  category: 'Site' | 'Problem'
  createTime: string
  status: 'Normal' | 'Top' | 'Closed'
  content?: string
  problem: string
}

export function useDiscussManage() {
  const message = useMessage()
  const userStore = useUserStore()

  const loading = ref(false)
  const error = ref('')
  const discussList = ref<DiscussItem[]>([])

  const policyLoading = ref(false)
  const policy = reactive({
    discussEnabled: true,
    discussPostingEnabled: true,
  })

  const fetchPolicy = async () => {
    try {
      const cfg = await api<{ discussEnabled?: boolean; discussPostingEnabled?: boolean }>(
        '/admin/config',
      )
      policy.discussEnabled = cfg.discussEnabled !== false
      policy.discussPostingEnabled = cfg.discussPostingEnabled !== false
    } catch {
      // ignore non-fatal policy load error
    }
  }

  const updatePolicy = (patch: Partial<typeof policy>) =>
    loadData(policyLoading, async () => {
      const prev = { ...policy }
      Object.assign(policy, patch)
      try {
        await api('/admin/config', patch, 'PUT')
        await userStore.refresh()
        message.success('讨论区策略已更新')
      } catch (err) {
        Object.assign(policy, prev)
        throw err
      }
    })

  const pagination = reactive({
    page: 1,
    pageSize: 10,
    itemCount: 0,
    onChange: (page: number) => {
      pagination.page = page
      void fetchDiscussList()
    },
    onUpdatePageSize: (pageSize: number) => {
      pagination.pageSize = pageSize
      pagination.page = 1
      void fetchDiscussList()
    },
  })

  const searchForm = reactive({
    keyword: '',
  })

  let listReqId = 0
  const fetchDiscussList = async () => {
    const req = ++listReqId
    loading.value = true
    error.value = ''
    try {
      const data = await pageData<Post>('/posts', {
        kind: 'discuss',
        manage: 1,
        page: pagination.page,
        size: pagination.pageSize,
        q: searchForm.keyword.trim(),
      })
      if (req !== listReqId) return
      const lastPage = Math.max(1, Math.ceil(data.total / pagination.pageSize))
      if (pagination.page > lastPage) {
        pagination.page = lastPage
        await fetchDiscussList()
        return
      }
      pagination.itemCount = data.total
      discussList.value = data.rows.map((p) => ({
        id: p.id,
        uid: String(p.user),
        author: p.author,
        title: p.title,
        content: p.body,
        problem: p.problem,
        category: p.problem ? 'Problem' : 'Site',
        createTime: formatFullTime(new Date(p.created * 1000)),
        status: !p.published ? 'Closed' : p.pinned ? 'Top' : 'Normal',
      }))
    } catch (err) {
      if (req === listReqId) {
        error.value = (err as Error).message || '加载讨论列表失败'
      }
    } finally {
      if (req === listReqId) loading.value = false
    }
  }

  const handleSearch = () => {
    pagination.page = 1
    void fetchDiscussList()
  }

  const showEditModal = ref(false)
  const editLoading = ref(false)

  const editForm = reactive({
    id: 0,
    title: '',
    status: 'Normal' as 'Normal' | 'Top' | 'Closed',
    category: 'Problem' as 'Site' | 'Problem',
    content: '',
    problem: '',
  })

  const openEditModal = (row: DiscussItem) => {
    editForm.id = row.id
    editForm.title = row.title
    editForm.status = row.status
    editForm.category = row.category
    editForm.content = row.content || ''
    editForm.problem = row.problem
    showEditModal.value = true
  }

  const handleSaveEdit = () =>
    loadData(editLoading, async () => {
      const problem = editForm.problem.trim()
      if (editForm.category === 'Problem' && !problem) throw Error('请输入关联的公开题号')
      await api(
        '/posts/' + editForm.id,
        {
          title: editForm.title,
          problem: editForm.category === 'Problem' ? problem : '',
          body: editForm.content,
          pinned: editForm.status === 'Top',
          published: editForm.status !== 'Closed',
        },
        'PUT',
      )
      showEditModal.value = false
      message.success('修改已保存')
      await fetchDiscussList()
    })

  const handleDelete = (row: DiscussItem) =>
    loadData(loading, async () => {
      await api('/posts/' + row.id, undefined, 'DELETE')
      await fetchDiscussList()
    })

  onMounted(() => {
    void fetchPolicy()
    void fetchDiscussList()
  })

  return {
    loading,
    error,
    policy,
    policyLoading,
    updatePolicy,
    discussList,
    pagination,
    searchForm,
    handleSearch,
    fetchDiscussList,
    showEditModal,
    editLoading,
    editForm,
    openEditModal,
    handleSaveEdit,
    handleDelete,
  }
}
