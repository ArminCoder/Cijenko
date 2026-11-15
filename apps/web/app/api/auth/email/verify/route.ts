import { signIn } from '@/lib/session'

export async function POST(req: Request) {
  return signIn('auth/email/verify', await req.text())
}
