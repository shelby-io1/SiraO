import { NextRequest, NextResponse } from 'next/server'
import path from 'path'
import fs from 'fs/promises'
import { requireAuth } from '@/lib/apiAuth'

const MIME_MAP: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
}

export async function GET(
  _req: NextRequest,
  { params }: { params: { filename: string } }
) {
  const auth = await requireAuth()
  if (auth.error) return auth.error

  const safeName = path.basename(params.filename || '')
  if (!safeName || safeName !== params.filename || safeName.includes('..')) {
    return NextResponse.json({ error: 'Invalid filename.' }, { status: 400 })
  }

  const filePath = path.join(process.cwd(), 'uploads', 'documents', safeName)
  try {
    const data = await fs.readFile(filePath)
    const ext = path.extname(safeName).toLowerCase()
    const contentType = MIME_MAP[ext] || 'application/octet-stream'
    return new NextResponse(new Uint8Array(data), {
      headers: {
        'Content-Type': contentType,
        'Content-Disposition': `inline; filename="${safeName}"`,
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch {
    return NextResponse.json({ error: 'File not found.' }, { status: 404 })
  }
}
