function hashHue(str: string): number {
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash)
  }
  return Math.abs(hash) % 360
}

/**
 * 根据字符串生成柔和透明背景色（同时适配浅色与深色背景）
 */
export const stringToColor = (str: string) => {
  const h = hashHue(str)
  return `hsla(${h}, 68%, 52%, 0.13)`
}

/**
 * 获取对应的高可读性文字颜色
 */
export const stringToTextColor = (str: string) => {
  const h = hashHue(str)
  return `hsl(${h}, 64%, 42%)`
}
