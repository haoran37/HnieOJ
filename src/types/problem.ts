export interface ProblemRow {
  id: string
  title: string
  difficulty: string
  difficultyRating?: number
  tags: string[]
  passRate: number
  accepted?: number
  total?: number
  submitted?: number
  rate?: string
}

export interface ProblemSearchParams {
  keyword: string
  source: string[]
  tags: string[]
  difficulty: string
  searchInContent: boolean
}
