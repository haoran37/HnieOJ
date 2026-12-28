import { api, useData } from '@/utils/api'
import { type Post, date } from '@/utils/dto'
import { computed } from 'vue'

export interface AnnouncementDetail {
  id: string
  kind: string
  category: string
  title: string
  author: string
  createTime: string
  content: string
  viewCount: number
}

export function useAnnouncementDetail(id: () => string) {
  const { data: row, loading, error, reload } = useData<Post>(() => '/posts/' + id())
  const detail = computed<AnnouncementDetail | undefined>(() => {
    const post = row.value
    if (!post || post.kind !== 'announcement') return
    return {
      id: String(post.id),
      kind: post.kind,
      category: post.category || 'NORMAL',
      title: post.title,
      author: post.author,
      content: post.body,
      createTime: date(post.created),
      viewCount: post.views,
    }
  })
  const invalidKind = computed(() => Boolean(row.value && row.value.kind !== 'announcement'))
  const deleteAnnouncement = (targetId: string) => api('/posts/' + targetId, undefined, 'DELETE')
  const updateAnnouncement = async (
    targetId: string,
    v: Pick<AnnouncementDetail, 'title' | 'content'>,
  ) => {
    await api('/posts/' + targetId, { ...row.value, body: v.content, title: v.title }, 'PUT')
    await reload()
  }
  return { loading, detail, invalidKind, error, reload, deleteAnnouncement, updateAnnouncement }
}
