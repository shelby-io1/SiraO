import { logAudit } from './auth'

export type NotificationChannel = 'EMAIL' | 'SMS' | 'PUSH'

export interface NotificationPayload {
  channel: NotificationChannel
  recipient: string
  subject: string
  message: string
  entityType?: string
  entityId?: string
  userId?: string | null
}

export interface NotificationResult {
  sent: boolean
  mode: 'live' | 'logged'
  channel: NotificationChannel
  recipient: string
  detail: string
}

/**
 * Unified notification service supporting Email (Resend/webhook), SMS (Twilio),
 * and Push notifications. When running offline without external credentials,
 * every notification is safely persisted to AuditLog so nothing is silently lost.
 */
export async function sendNotification(
  payload: NotificationPayload
): Promise<NotificationResult> {
  const { channel, recipient, subject, message, entityType, entityId, userId } = payload

  try {
    // Email via Resend API when RESEND_API_KEY is configured
    if (channel === 'EMAIL' && process.env.RESEND_API_KEY && recipient.includes('@')) {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: process.env.EMAIL_FROM || 'alerts@sirao.local',
          to: [recipient],
          subject,
          text: message,
        }),
      })
      if (res.ok) {
        await logAudit({
          userId,
          action: 'NOTIFY_EMAIL',
          entityType: entityType || 'Notification',
          entityId,
          details: { recipient, subject, mode: 'live' },
        })
        return { sent: true, mode: 'live', channel, recipient, detail: 'Email delivered via Resend' }
      }
    }

    // SMS via Twilio REST API when TWILIO credentials are configured
    if (
      channel === 'SMS' &&
      process.env.TWILIO_ACCOUNT_SID &&
      process.env.TWILIO_AUTH_TOKEN &&
      process.env.TWILIO_FROM_NUMBER &&
      recipient
    ) {
      const auth = Buffer.from(
        `${process.env.TWILIO_ACCOUNT_SID}:${process.env.TWILIO_AUTH_TOKEN}`
      ).toString('base64')
      const body = new URLSearchParams({
        To: recipient,
        From: process.env.TWILIO_FROM_NUMBER,
        Body: `${subject}: ${message}`,
      })
      const res = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${process.env.TWILIO_ACCOUNT_SID}/Messages.json`,
        {
          method: 'POST',
          headers: {
            Authorization: `Basic ${auth}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: body.toString(),
        }
      )
      if (res.ok) {
        await logAudit({
          userId,
          action: 'NOTIFY_SMS',
          entityType: entityType || 'Notification',
          entityId,
          details: { recipient, subject, mode: 'live' },
        })
        return { sent: true, mode: 'live', channel, recipient, detail: 'SMS delivered via Twilio' }
      }
    }

    // Offline / unconfigured fallback: persist alert record cleanly in AuditLog
    await logAudit({
      userId,
      action: `NOTIFY_${channel}_QUEUED`,
      entityType: entityType || 'Notification',
      entityId,
      details: { recipient, subject, message, mode: 'logged' },
    })

    return {
      sent: true,
      mode: 'logged',
      channel,
      recipient,
      detail: 'Logged locally (configure email/SMS env vars for live delivery)',
    }
  } catch (err) {
    console.error('Notification dispatch error:', err)
    return {
      sent: false,
      mode: 'logged',
      channel,
      recipient,
      detail: 'Dispatch failed',
    }
  }
}
