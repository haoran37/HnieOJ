import { computed, ref } from 'vue'
import { createDiscreteApi, darkTheme, type ConfigProviderProps } from 'naive-ui'
import { getThemeOverrides } from '@/styles/theme'

const darkState = ref(localStorage.getItem('darkMode') === 'true')

export function syncDiscreteTheme(isDark: boolean) {
  darkState.value = isDark
}

const configProviderProps = computed<ConfigProviderProps>(() => ({
  theme: darkState.value ? darkTheme : undefined,
  themeOverrides: getThemeOverrides(darkState.value),
}))

export const { message, dialog, loadingBar, notification } = createDiscreteApi(
  ['message', 'dialog', 'loadingBar', 'notification'],
  { configProviderProps },
)
