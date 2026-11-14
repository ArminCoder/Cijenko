import { tokens } from '@cijenko/core'

const vars = (c: Record<string, string>) =>
  Object.entries(c)
    .map(([k, v]) => `--${k.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}:${v}`)
    .join(';')

/** CSS variables from the shared design tokens, light and dark. */
export const tokensCss = [
  `:root{${vars(tokens.color)};--font-display:${tokens.font.display};--font-body:${tokens.font.body};--touch:${tokens.touch}px;--r-sm:${tokens.radius.sm}px;--r-md:${tokens.radius.md}px;--r-lg:${tokens.radius.lg}px;--on-green:#FFFFFF;--hero:#0B7A4B;color-scheme:light}`,
  `@media (prefers-color-scheme: dark){:root{${vars(tokens.colorDark)};--on-green:#0E1512;--hero:#0B6B42;color-scheme:dark}}`,
].join('\n')
