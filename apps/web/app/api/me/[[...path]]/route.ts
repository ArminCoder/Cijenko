import { forward } from '@/lib/session'

type Ctx = { params: Promise<{ path?: string[] }> }

async function handle(req: Request, { params }: Ctx) {
  const { path = [] } = await params
  if (path.some((p) => !/^[\w-]+$/.test(p))) return new Response(null, { status: 400 })
  const body = req.method === 'GET' || req.method === 'DELETE' ? undefined : await req.text()
  return forward(req.method, ['me', ...path].join('/'), body || undefined)
}

export { handle as DELETE, handle as GET, handle as PATCH, handle as POST, handle as PUT }
