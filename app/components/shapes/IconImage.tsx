'use client'

import React, { useState, useEffect } from 'react';

interface IconImageProps {
  filename: string;
  className?: string;
  fallback?: React.ReactNode;
}

const IconImage: React.FC<IconImageProps> = ({ 
  filename, 
  className = "w-6 h-6", 
  fallback 
}) => {
  const [svgContent, setSvgContent] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    const loadSvg = async () => {
      try {
        setIsLoading(true);
        setHasError(false);
        
        const response = await fetch(`/icons/${filename}`);
        if (!response.ok) {
          throw new Error(`Failed to load ${filename}`);
        }
        
        const svgText = await response.text();
        setSvgContent(svgText);
      } catch (error) {
        console.error('Error loading SVG:', error);
        setHasError(true);
      } finally {
        setIsLoading(false);
      }
    };

    loadSvg();
  }, [filename]);

  if (isLoading) {
    return (
      <div className={`${className} bg-gray-200 animate-pulse rounded flex items-center justify-center`}>
        <div className="w-3 h-3 bg-gray-300 rounded"></div>
      </div>
    );
  }

  if (hasError || !svgContent) {
    return fallback || (
      <div className={`${className} bg-gray-100 rounded flex items-center justify-center text-gray-400`}>
        <span className="text-xs">?</span>
      </div>
    );
  }

  return (
    <div 
      className={className}
      dangerouslySetInnerHTML={{ __html: svgContent }}
    />
  );
};

export default IconImage; 