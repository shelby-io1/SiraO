import './globals.css'
import type { Metadata } from 'next'
import { Toaster } from 'sonner'

export const metadata: Metadata = {
  title: 'SiraO — Security Operations ERP',
  description: 'Modern security workforce, rostering, compliance, and finance operations platform.',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="font-sans antialiased bg-[#F8FAFC] text-[#0F172A] selection:bg-teal-600/15 selection:text-teal-950">
        {children}
        <Toaster position="top-right" richColors closeButton duration={3500} />
      </body>
    </html>
  )
}
