import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export async function GET() {
  try {
    const iconsDirectory = path.join(process.cwd(), 'public', 'icons');
    
    // Check if directory exists
    if (!fs.existsSync(iconsDirectory)) {
      return NextResponse.json([], { status: 200 });
    }
    
    // Read all files in the icons directory
    const files = fs.readdirSync(iconsDirectory);
    
    // Filter for SVG files only
    const svgFiles = files
      .filter(file => file.endsWith('.svg'))
      .sort(); // Sort alphabetically
    
    return NextResponse.json(svgFiles);
  } catch (error) {
    console.error('Error reading icons directory:', error);
    return NextResponse.json([], { status: 500 });
  }
} 