import { ref } from 'vue'
import { api, loadData } from '@/utils/api'
export function useTags(manage = false) {
  const tagData = ref<{ id: string; name: string; groups: { title: string; tags: string[] }[] }[]>(
    [],
  )
  const loading = ref(false)
  const fetchTags = () =>
    loadData(loading, async () => {
      const [groups, tags, sources] = await Promise.all([
        api<{ title: string; tags: string[] }[]>(manage ? '/admin/tag-groups' : '/tag-groups'),
        manage ? Promise.resolve([] as string[]) : api<string[]>('/tags'),
        api<string[]>(manage ? '/admin/sources' : '/sources'),
      ])
      const used = new Set(groups.flatMap((g) => g.tags))
      const rest = tags.filter((t) => !used.has(t))
      if (rest.length) {
        const uncategorized = groups.find((group) => group.title === '未分类')
        if (uncategorized) uncategorized.tags.push(...rest)
        else groups.push({ title: groups.length ? '未分类' : '算法标签', tags: rest })
      }
      tagData.value = [
        { id: 'algorithm', name: '算法', groups },
        { id: 'source', name: '来源', groups: [{ title: '题目来源', tags: sources }] },
      ]
    })
  return { tagData, loading, fetchTags }
}
