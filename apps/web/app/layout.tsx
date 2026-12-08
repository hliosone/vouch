import type { Metadata, Viewport } from 'next'
import '@fontsource-variable/manrope'
import '@fontsource/montserrat/500.css'
import './globals.css'

export const metadata: Metadata = {
  title: { default: 'Vouch', template: '%s · Vouch' },
  description: 'Your AI agent pays. You vouch for it. Permissioned x402 on Arc.',
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f3f5fa' },
    { media: '(prefers-color-scheme: dark)', color: '#0a0d14' },
  ],
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
