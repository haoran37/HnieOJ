<template>
  <BoardCard title="查询用户" class="user-search-card">
    <template #icon>
      <n-icon :size="20"><SearchIcon /></n-icon>
    </template>

    <n-form
      label-placement="left"
      label-align="left"
      label-width="46"
      size="small"
      :show-feedback="false"
      class="search-form"
      @submit.prevent="handleSearch"
    >
      <n-form-item label="姓名">
        <n-input
          v-model:value="searchForm.name"
          placeholder="输入姓名"
          clearable
          @keydown.enter.prevent="handleSearch"
        />
      </n-form-item>

      <n-form-item label="学号">
        <n-input
          v-model:value="searchForm.studentId"
          placeholder="输入学号"
          clearable
          @keydown.enter.prevent="handleSearch"
        />
      </n-form-item>

      <n-form-item label="班级">
        <n-input
          v-model:value="searchForm.className"
          placeholder="输入专业班级"
          clearable
          @keydown.enter.prevent="handleSearch"
        />
      </n-form-item>

      <div class="button-row">
        <n-button type="primary" secondary size="small" attr-type="submit" class="search-btn" :loading="loading">
          <template #icon><n-icon><SearchIcon /></n-icon></template>
          查询
        </n-button>
      </div>
    </n-form>
    <div v-if="endpoint" aria-live="polite" class="matches">
      <span v-if="error">{{ error }}</span>
      <span v-else-if="data?.total === 0">未找到匹配用户</span>
      <template v-else-if="data">
        <RouterLink v-for="user in data.rows" :key="user.id" :to="'/user/' + user.id">
          {{ user.name || '用户' }} · #{{ user.id }} {{ user.class }}
        </RouterLink>
        <n-pagination
          v-if="data.total > size"
          v-model:page="page"
          size="small"
          simple
          :page-size="size"
          :item-count="data.total"
        />
      </template>
    </div>
  </BoardCard>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'
import { computed, reactive, ref, watch } from 'vue'
import { query, useData } from '@/utils/api'
import { SearchOutline as SearchIcon } from '@vicons/ionicons5'
import BoardCard from '@/components/BoardCard.vue'

const searchForm = reactive({
  name: '',
  studentId: '',
  className: '',
})

const router = useRouter()
type Match = { id: number; name: string; class: string }
const size = 5
const page = ref(1)
const submitted = ref(false)
const endpoint = computed(() =>
  submitted.value
    ? '/users/search' + query({
        name: searchForm.name.trim(),
        studentId: searchForm.studentId.trim(),
        class: searchForm.className.trim(),
        page: page.value, size, paged: 1,
      })
    : '',
)
const { data, error, loading, reload } = useData<{ rows: Match[]; total: number }>(() => endpoint.value)
watch(searchForm, () => { submitted.value = false })
watch(data, (result) => {
  const user = result?.rows[0]
  if (user && result.total === 1 && (searchForm.studentId.trim() ||
      user.name.toLowerCase() === searchForm.name.trim().toLowerCase())) {
    void router.push('/user/' + user.id)
  }
})
function handleSearch() {
  if (submitted.value && page.value === 1) void reload()
  page.value = 1
  submitted.value = true
}
</script>

<style scoped lang="less">
.matches {
  display: grid;
  gap: 8px;
  margin-top: 12px;
  overflow-wrap: anywhere;
  color: var(--oj-text-secondary);

  a { color: var(--oj-color-primary); }
}

.search-form {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;

  :deep(.n-form-item) {
    --n-blank-height: 0px;
    --n-feedback-height: 0px;
    margin-bottom: 0;
    width: auto;
    max-width: 100%;

    .n-form-item-label {
      font-size: 14px;
      font-weight: 600;
      color: var(--oj-text-primary);
      justify-content: flex-start;
    }

    .n-form-item-blank {
      justify-content: flex-start;
    }

    .n-input {
      width: 186px;
      max-width: 100%;
    }
  }
}

.button-row {
  display: flex;
  justify-content: flex-end;
  width: 100%;
  margin-top: 4px;

  .search-btn {
    padding: 0 18px;
  }
}
</style>
