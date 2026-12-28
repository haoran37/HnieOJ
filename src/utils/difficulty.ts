export interface DifficultyBadgeStyle {
  color: string
  textColor: string
  borderColor: string
}

const DIFFICULTY_STYLES: Record<string, DifficultyBadgeStyle> = {
  入门: {
    color: 'var(--oj-diff-entry-bg)',
    textColor: 'var(--oj-diff-entry-text)',
    borderColor: 'var(--oj-diff-entry-border)',
  },
  简单: {
    color: 'var(--oj-diff-easy-bg)',
    textColor: 'var(--oj-diff-easy-text)',
    borderColor: 'var(--oj-diff-easy-border)',
  },
  中等: {
    color: 'var(--oj-diff-medium-bg)',
    textColor: 'var(--oj-diff-medium-text)',
    borderColor: 'var(--oj-diff-medium-border)',
  },
  困难: {
    color: 'var(--oj-diff-hard-bg)',
    textColor: 'var(--oj-diff-hard-text)',
    borderColor: 'var(--oj-diff-hard-border)',
  },
  挑战: {
    color: 'var(--oj-diff-challenge-bg)',
    textColor: 'var(--oj-diff-challenge-text)',
    borderColor: 'var(--oj-diff-challenge-border)',
  },
}

const DEFAULT_STYLE: DifficultyBadgeStyle = {
  color: 'var(--oj-diff-unknown-bg)',
  textColor: 'var(--oj-diff-unknown-text)',
  borderColor: 'var(--oj-diff-unknown-border)',
}

export function getDifficultyBadgeStyle(difficulty: string): DifficultyBadgeStyle {
  return DIFFICULTY_STYLES[difficulty] ?? DEFAULT_STYLE
}
