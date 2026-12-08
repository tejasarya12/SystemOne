import React from 'react'
import type { Metadata } from 'next'
import './styles/globals.css'

export const metadata: Metadata = {
  title: 'System One Mini OS',
  description: 'Autonomous, spatial, canvas-native operating system built on top of Excalidraw',
  keywords: ['excalidraw', 'system one', 'spatial agent', 'mini os', 'mermaid', 'diagrams'],
  openGraph: {
    title: 'System One Mini OS',
    description: 'Autonomous, spatial, canvas-native operating system built on top of Excalidraw',
    type: 'website',
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className="antialiased font-sans bg-slate-900 text-slate-100">
        {children}
      </body>
    </html>
  )
}
