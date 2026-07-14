import { getServerSession } from 'next-auth'
export async function POST(req: Request) {
  const session = await getServerSession()
  if (!session) return new Response('no', { status: 401 })
  return Response.json({ ok: true })
}
