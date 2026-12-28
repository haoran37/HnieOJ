import { defineStore } from 'pinia'
import { darkTheme } from 'naive-ui'
import { MobileWidth } from '@/configs'
import { syncDiscreteTheme } from '@/utils/discreteApi'

export type Locale = 'zh' | 'en'

export interface AppState {
  isMobile: boolean
  darkMode: boolean
  locale: Locale
  collapsed: boolean
}

function applyThemeAttribute(isDark: boolean) {
  document.documentElement.dataset.theme = isDark ? 'dark' : 'light'
  syncDiscreteTheme(isDark)
}

const initialDark = localStorage.getItem('darkMode') === 'true'
applyThemeAttribute(initialDark)

export const useAppStore = defineStore('app', {
  state: (): AppState => ({
    isMobile: typeof window !== 'undefined' ? window.innerWidth < MobileWidth : false,
    darkMode: initialDark,
    locale: 'zh',
    collapsed: false,
  }),

  getters: {
    naiveTheme(state) {
      return state.darkMode ? darkTheme : null
    },
  },

  actions: {
    setWidth(width: number) {
      this.isMobile = width < MobileWidth
    },

    setDarkMode(darkMode: boolean) {
      this.darkMode = darkMode
      localStorage.setItem('darkMode', darkMode.toString())
      applyThemeAttribute(darkMode)
    },

    toggleDarkMode() {
      this.setDarkMode(!this.darkMode)
    },

    toggleSider() {
      this.collapsed = !this.collapsed
    },

    setLocale(locale: Locale) {
      this.locale = locale
    },
  },
})
