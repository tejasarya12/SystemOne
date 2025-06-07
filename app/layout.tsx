import React from 'react'
import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './styles/globals.css'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'AI Diagram Generator - Mermaid to Excalidraw',
  description: 'Transform your ideas into professional diagrams using natural language. Convert Mermaid diagrams to interactive Excalidraw visualizations.',
  keywords: ['mermaid', 'excalidraw', 'diagrams', 'AI', 'flowchart', 'visualization'],
  authors: [{ name: 'Excalidraw Team' }],
  openGraph: {
    title: 'AI Diagram Generator',
    description: 'Transform your ideas into professional diagrams using natural language',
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
      <body className={inter.className}>
        {children}
      </body>
    </html>
  )
} 