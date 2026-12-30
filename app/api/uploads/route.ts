import { NextRequest, NextResponse } from 'next/server'
import path from 'path'
import fs from 'fs/promises'
import { requireAuth } from '@/lib/apiAuth'

const ALLOWED_EXTS = new Set(['.pdf', '.png', '.jpg', '.jpeg', '.webp', '.doc', '.docx'])

export async function POST(req: NextRequest) {
  const auth = await requireAuth('workforce:write')
  if (auth.error) return auth.error

  try {
    const formData = await req.formData()
    const file = formData.get('file') as File | null
    if (!file) {
      return NextResponse.json({ error: 'No file provided.' }, { status: 400 })
    }

    const ext = path.extname(file.name).toLowerCase()
    if (!ALLOWED_EXTS.has(ext)) {
      return NextResponse.json(
        { error: 'Unsupported file type. Allowed: PDF, PNG, JPG, WEBP, DOC, DOCX.' },
        { status: 400 }
      )
    }

    const safeBase = path
      .basename(file.name, ext)
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 48)
    const fileName = `${Date.now()}-${safeBase}${ext}`
    const uploadDir = path.join(process.cwd(), 'uploads', 'documents')
    await fs.mkdir(uploadDir, { recursive: true })

    const bytes = Buffer.from(await file.arrayBuffer())
    await fs.writeFile(path.join(uploadDir, fileName), bytes)

    return NextResponse.json({ filePath: `uploads/documents/${fileName}`, fileName }, { status: 201 })
  } catch (err) {
    console.error('Upload error:', err)
    return NextResponse.json({ error: 'File upload failed.' }, { status: 500 })
  }
}
