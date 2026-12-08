import type { Metadata, Viewport } from 'next'
import '@fontsource-variable/manrope'
import '@fontsource/montserrat/500.css'
import './globals.css'

export const metadata: Metadata = {
  title: { default: 'Vouch', template: '%s · Vouch' },
  description: 'Permissioned x402 payments for AI agents on Arc.',
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f5f2eb' },
    { media: '(prefers-color-scheme: dark)', color: '#0c0d0f' },
  ],
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
