export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get('q')
  const sort = new URL(req.url).searchParams.get('sort')
  const rows = await prisma.$queryRaw`SELECT * FROM items WHERE name = ${q} ORDER BY ${sort}`
  return Response.json({ rows, html: `<div dangerouslySetInnerHTML={{ __html: q }} />` })
}
