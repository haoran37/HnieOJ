type ImageToken = {
  attrGet(name: string): string | null
  attrSet(name: string, value: string): void
}
type ImageRule = (tokens: ImageToken[], index: number, ...args: unknown[]) => string
type Parser = {
  renderer: { rules: { image: ImageRule } }
}

export function imageWidths(parser: Parser) {
  const rules = parser.renderer.rules
  const render = rules.image
  rules.image = function (tokens, index, ...args) {
    const image = tokens[index]
    const options = (image.attrGet('title') ?? '').trim().split(/\s+/)
    for (const option of options) {
      const width = /^width=([1-9]\d?%|100%|[1-9]\d{0,3}px)$/.exec(option)
      if (width && parseInt(width[1], 10) <= 4096) {
        image.attrSet('width', width[1].replace(/px$/, ''))
      }
      const align = /^align=(left|center|right)$/.exec(option)
      if (align) image.attrSet('class', 'md-align-' + align[1])
    }
    return render.call(this, tokens, index, ...args)
  }
}
