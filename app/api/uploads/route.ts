import { NextRequest, NextResponse } from 'next/server'
import path from 'path'
import { getCurrentUser, hasPermission } from '@/lib/auth'
import { storeDocument } from '@/lib/storage'

const ALLOWED_EXTS = new Set(['.pdf', '.png', '.jpg', '.jpeg', '.webp', '.doc', '.docx'])
const MAX_BYTES = 10 * 1024 * 1024 // 10 MB

export async function POST(req: NextRequest) {
  const user = await getCurrentUser()
  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 })
  }
  if (!hasPermission(user, 'workforce:write') && !hasPermission(user, 'events:write')) {
    return NextResponse.json(
      { error: 'Permission denied: requires workforce:write or events:write' },
      { status: 403 }
    )
  }

  try {
    const formData = await req.formData()
    const file = formData.get('file') as File | null
    if (!file) {
      return NextResponse.json({ error: 'No file provided.' }, { status: 400 })
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: 'File exceeds 10 MB limit.' }, { status: 400 })
    }

    const ext = path.extname(file.name).toLowerCase()
    if (!ALLOWED_EXTS.has(ext)) {
      return NextResponse.json(
        { error: 'Unsupported file type. Allowed: PDF, PNG, JPG, WEBP, DOC, DOCX.' },
        { status: 400 }
      )
    }

    const stored = await storeDocument(file)
    return NextResponse.json(stored, { status: 201 })
  } catch (err) {
    console.error('Upload error:', err)
    return NextResponse.json({ error: 'File upload failed.' }, { status: 500 })
  }
}
