import path from 'path'
import fs from 'fs/promises'

export interface StoredFileResult {
  provider: 'local' | 's3'
  filePath: string
  fileName: string
  url: string
}

/**
 * Unified storage adapter supporting S3-compatible object storage (when configured via env)
 * with automatic fallback to local disk storage for offline/desktop environments.
 *
 * Cloud Env Vars:
 *   STORAGE_PROVIDER=s3
 *   S3_ENDPOINT=https://s3.eu-west-2.amazonaws.com
 *   S3_BUCKET=sirao-documents
 *   S3_ACCESS_KEY_ID=...
 *   S3_SECRET_ACCESS_KEY=...
 */
export async function storeDocument(file: File): Promise<StoredFileResult> {
  const ext = path.extname(file.name).toLowerCase()
  const safeBase = path
    .basename(file.name, ext)
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 48)
  const fileName = `${Date.now()}-${safeBase}${ext}`
  const bytes = Buffer.from(await file.arrayBuffer())

  const useS3 =
    process.env.STORAGE_PROVIDER === 's3' &&
    Boolean(process.env.S3_BUCKET) &&
    Boolean(process.env.S3_ENDPOINT)

  if (useS3) {
    // PUT to pre-configured S3-compatible endpoint (Cloudflare R2 / MinIO / AWS S3)
    const objectKey = `documents/${fileName}`
    const targetUrl = `${process.env.S3_ENDPOINT!.replace(/\/$/, '')}/${process.env.S3_BUCKET}/${objectKey}`
    const headers: Record<string, string> = {
      'Content-Type': file.type || 'application/octet-stream',
    }
    if (process.env.S3_BEARER_TOKEN) {
      headers.Authorization = `Bearer ${process.env.S3_BEARER_TOKEN}`
    }
    const res = await fetch(targetUrl, { method: 'PUT', headers, body: bytes })
    if (res.ok) {
      return {
        provider: 's3',
        filePath: `s3://${process.env.S3_BUCKET}/${objectKey}`,
        fileName,
        url: targetUrl,
      }
    }
    console.warn(`S3 upload returned ${res.status}, falling back to local disk storage.`)
  }

  const uploadDir = path.join(process.cwd(), 'uploads', 'documents')
  await fs.mkdir(uploadDir, { recursive: true })
  await fs.writeFile(path.join(uploadDir, fileName), bytes)

  return {
    provider: 'local',
    filePath: `uploads/documents/${fileName}`,
    fileName,
    url: `/api/uploads/${fileName}`,
  }
}
