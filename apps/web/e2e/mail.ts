import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const MAILDIR = '/tmp/cijenko-e2e-mail'

/** The newest sign-in code sent to this address (Django writes each email to a file). */
export async function codeFor(email: string, timeoutMs = 10_000): Promise<string> {
  const until = Date.now() + timeoutMs
  while (Date.now() < until) {
    let files: string[] = []
    try {
      files = readdirSync(MAILDIR).sort().reverse()
    } catch {
      // folder appears with the first email
    }
    for (const f of files) {
      const text = readFileSync(join(MAILDIR, f), 'utf8')
      if (text.includes(`To: ${email}`)) {
        const m = text.match(/Subject: Cijenko kod za prijavu: (\d{6})/)
        if (m) return m[1]
      }
    }
    await new Promise((r) => setTimeout(r, 200))
  }
  throw new Error(`no sign-in code for ${email}`)
}

export const uniqueEmail = (tag: string) => `${tag}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`
