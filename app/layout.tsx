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
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Google+Sans:wght@600&family=JetBrains+Mono:wght@300&family=Nunito:wght@800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="antialiased font-sans font-semibold bg-[#F2EEE4] text-[#0F172A]">
        {children}
      </body>
    </html>
  )
}
