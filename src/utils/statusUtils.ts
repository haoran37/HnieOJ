import { h } from 'vue'
import { NIcon } from 'naive-ui'
import {
  CheckmarkCircle as CheckIcon,
  CloseCircle as CloseIcon,
  RemoveOutline as TodoIcon,
} from '@vicons/ionicons5'

export const getStatusConfig = (status: string) => {
  switch (status) {
    case 'AC':
      return { color: '#10b981', icon: CheckIcon, label: '已通过' }
    case 'WA':
      return { color: '#ef4444', icon: CloseIcon, label: '未通过' }
    default:
      return { color: 'var(--oj-text-tertiary)', icon: TodoIcon, label: '未开始' }
  }
}

export const renderStatusIcon = (status: string, size = 18) => {
  const config = getStatusConfig(status)
  return h(NIcon, { size, color: config.color }, { default: () => h(config.icon) })
}
