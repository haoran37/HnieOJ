import type { FormInst } from 'naive-ui'
import type { Problem, TestPair } from '@/utils/dto'
import { languages, levels, options } from '@/utils/dto'
import { getDefaultDifficultyRating } from '@/utils/difficulty'
import { api, loadData } from '@/utils/api'
import { useRoute, useRouter } from 'vue-router'
import { ref, reactive, onMounted, computed } from 'vue'
import { useMessage } from 'naive-ui'

export function useProblemForm() {
  const message = useMessage()
  const router = useRouter()
  const route = useRoute()
  const id = computed(() => (route.params.id ? String(route.params.id) : ''))
  const isEdit = computed(() => Boolean(id.value))
  const formRef = ref<FormInst>()
  const loading = ref(false)
  const hasLoaded = ref(false)
  const loadError = ref('')
  const loadErrorStatus = ref<'403' | '404' | '500'>('404')
  const savedPairs = ref<TestPair[]>([])
  const uploadingTests = ref(false)
  const showSourceModal = ref(false)
  const showAlgorithmModal = ref(false)

  const languageOptions = options(languages)
  const difficultyOptions = levels.slice(1).map((label, index) => {
    const rating = getDefaultDifficultyRating(index + 1)
    return { label: rating != null ? `${label} (${rating})` : label, value: index + 1 }
  })

  const problem = reactive({
    judgeMode: 'default',
    languages: Object.keys(languages),
    tags: [] as string[],
    problem: {
      auth: 1,
      author: 'admin',
      isRemote: false,
      problemId: '',
      description: '',
      source: ['HNIEOJ'] as string[],
      title: '',
      type: 0,
      timeLimit: 1000,
      memoryLimit: 256,
      input: '',
      output: '',
      difficulty: 1,
      examples: [{ input: '', output: '' }],
      ioScore: 100,
      hint: '',
      isRemoveEndBlank: true,
      openCaseResult: true,
      judgeCaseMode: 'default',
      isFileIO: false,
      ioReadFileName: null,
      ioWriteFileName: null,
    },
    testData: { version: '', pairs: [] as TestPair[] },
    checker: { language: 'cpp', source: '' },
    codeTemplates: [],
    userExtraFile: {},
    judgeExtraFile: {},
  })

  const rules = {
    'problem.title': { required: true, message: '请输入标题', trigger: 'blur' },
    'problem.problemId': { required: true, message: '请输入Display ID', trigger: 'blur' },
  }

  const addExample = () => {
    problem.problem.examples.push({ input: '', output: '' })
  }

  const removeExample = (index: number) => {
    problem.problem.examples.splice(index, 1)
  }

  const handleSubmit = async (onSuccess?: () => void) => {
    if (loading.value || !formRef.value) return
    if (uploadingTests.value) return message.warning('请等待测试文件上传完成')
    if (!problem.testData.pairs.length) return message.warning('请上传至少一组测试数据')
    try {
      await formRef.value.validate()
    } catch {
      return message.error('请检查输入')
    }
    await loadData(loading, async () => {
      const p = problem.problem
      const body = {
        id: p.problemId,
        title: p.title,
        difficulty: p.difficulty,
        tags: problem.tags,
        source: p.source.join(','),
        public: p.auth === 1,
        body: p.description,
        input: p.input,
        output: p.output,
        hint: p.hint,
        examples: p.examples,
        languages: problem.languages,
        time: p.timeLimit,
        memory: p.memoryLimit,
        strict: !p.isRemoveEndBlank,
        mode: problem.judgeMode,
        testData: problem.testData,
        type: p.type,
        points: p.ioScore,
        hideCases: !p.openCaseResult,
        checker: problem.judgeMode === 'default' ? undefined : problem.checker,
      }
      await api('/admin/problems' + (id.value ? '/' + encodeURIComponent(id.value) : ''), body, id.value ? 'PUT' : 'POST')
      onSuccess?.()
      message.success('题目已保存')
      await router.push({ name: 'AdminProblemList' })
    })
  }

  const loadProblem = async () => {
    if (!id.value) {
      hasLoaded.value = true
      return
    }
    loading.value = true
    hasLoaded.value = false
    loadError.value = ''
    try {
      const p = await api<Problem>('/admin/problems/' + encodeURIComponent(id.value))
      Object.assign(problem.problem, {
        problemId: p.id,
        title: p.title,
        difficulty: p.difficulty,
        source: (p.source || '').split(',').map((name) => name.trim()).filter(Boolean),
        auth: p.public ? 1 : 2,
        description: p.body,
        input: p.input,
        output: p.output,
        hint: p.hint,
        examples: p.examples?.length ? p.examples : [{ input: '', output: '' }],
        timeLimit: p.time,
        memoryLimit: p.memory,
        isRemoveEndBlank: !p.strict,
        type: p.type || 0,
        ioScore: p.points ?? 100,
        openCaseResult: !p.hideCases,
      })
      problem.tags = p.tags
      problem.languages = p.languages
      if (!p.testData) throw Error('无法读取测试文件清单')
      problem.testData = p.testData
      savedPairs.value = [...p.testData.pairs]
      problem.judgeMode = p.mode
      if (p.checker) problem.checker = p.checker
      hasLoaded.value = true
    } catch (err) {
      const status = (err as { status?: number })?.status
      loadErrorStatus.value = status === 404 ? '404' : status === 403 || status === 401 ? '403' : '500'
      loadError.value = (err as Error).message || '无法加载该题目'
    } finally {
      loading.value = false
    }
  }

  onMounted(() => {
    void loadProblem()
  })

  return {
    id,
    isEdit,
    formRef,
    loading,
    hasLoaded,
    loadError,
    loadErrorStatus,
    savedPairs,
    uploadingTests,
    languageOptions,
    difficultyOptions,
    problem,
    rules,
    addExample,
    removeExample,
    showSourceModal,
    showAlgorithmModal,
    handleSubmit,
  }
}
