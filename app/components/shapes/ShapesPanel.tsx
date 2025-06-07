'use client'

import React, { useState, useMemo } from 'react';
import { shapesByCategory, type ShapeDefinition } from './shapeDefinitions';
import { iconShapesByCategory, searchIconShapes, type IconShapeDefinition, getAllIconShapes } from './iconShapeDefinitions';
import { Button } from '../ui/button';
import { cn } from '../../lib/utils';
import IconImage from './IconImage';

interface ShapesPanelProps {
  onShapeSelect: (shapeType: string) => void;
  onClose: () => void;
}

const ShapesPanel: React.FC<ShapesPanelProps> = ({ onShapeSelect, onClose }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set(['basic']));

  const categories = [
    { 
      key: 'basic' as const, 
      label: 'Basic Shapes', 
      icon: '○', 
      type: 'shapes' as const,
      color: 'text-gray-600'
    },
    { 
      key: 'geometric' as const, 
      label: 'Geometric', 
      icon: '△', 
      type: 'shapes' as const,
      color: 'text-gray-600'
    },
    { 
      key: 'aws' as const, 
      label: 'AWS Services', 
      icon: '☁', 
      type: 'icons' as const,
      color: 'text-orange-600'
    },
    { 
      key: 'azure' as const, 
      label: 'Azure Services', 
      icon: '⧉', 
      type: 'icons' as const,
      color: 'text-blue-600'
    },
    { 
      key: 'general' as const, 
      label: 'Tech & Tools', 
      icon: '⚙', 
      type: 'icons' as const,
      color: 'text-purple-600'
    },
  ];

  // Get shapes for each category
  const getShapesForCategory = (categoryKey: string) => {
    const category = categories.find(cat => cat.key === categoryKey);
    if (!category) return [];
    
    if (category.type === 'shapes') {
      const categoryShapes = shapesByCategory[category.key as keyof typeof shapesByCategory] || [];
      if (!searchQuery.trim()) {
        return categoryShapes;
      }
      const searchTerm = searchQuery.toLowerCase();
      return categoryShapes.filter(shape => 
        shape.name.toLowerCase().includes(searchTerm) ||
        shape.description.toLowerCase().includes(searchTerm)
      );
    } else {
      if (!searchQuery.trim()) {
        return iconShapesByCategory[category.key as keyof typeof iconShapesByCategory] || [];
      }
      return searchIconShapes(searchQuery, category.key);
    }
  };

  const toggleCategory = (categoryKey: string) => {
    const newExpanded = new Set(expandedCategories);
    if (newExpanded.has(categoryKey)) {
      newExpanded.delete(categoryKey);
    } else {
      newExpanded.add(categoryKey);
    }
    setExpandedCategories(newExpanded);
  };

  const handleShapeClick = (shapeType: string) => {
    onShapeSelect(shapeType);
  };

  const renderShapeButton = (shape: ShapeDefinition | IconShapeDefinition) => {
    const isIconShape = 'filename' in shape;
    
    return (
      <button
        key={shape.type}
        onClick={() => handleShapeClick(shape.type)}
        className={cn(
          "group flex flex-col items-center justify-center",
          "h-20 w-full rounded-lg border border-gray-200",
          "bg-white hover:bg-blue-50 hover:border-blue-300",
          "transition-all duration-150 ease-out",
          "active:scale-95 active:bg-blue-100 shadow-sm hover:shadow-md"
        )}
        title={shape.description}
      >
        {isIconShape ? (
          <IconImage 
            filename={(shape as IconShapeDefinition).filename}
            className="w-8 h-8 mb-1"
            fallback={
              <div className="w-8 h-8 mb-1 bg-gray-300 rounded flex items-center justify-center">
                <span className="text-sm text-gray-600">📄</span>
              </div>
            }
          />
        ) : (
          <svg 
            className="w-7 h-7 text-gray-700 mb-1" 
            fill="none" 
            stroke="currentColor" 
            viewBox="0 0 24 24"
            strokeWidth={1.5}
          >
            {(shape as ShapeDefinition).svg}
          </svg>
        )}
        <span className="text-xs text-gray-700 font-medium text-center leading-tight px-1">
          {shape.name}
        </span>
      </button>
    );
  };

  const renderCategorySection = (category: typeof categories[0]) => {
    const shapes = getShapesForCategory(category.key);
    const isExpanded = expandedCategories.has(category.key);
    const hasShapes = shapes.length > 0;

    return (
      <div key={category.key} className="border-b border-gray-100 last:border-b-0">
        {/* Category Header */}
        <button
          onClick={() => toggleCategory(category.key)}
          className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
        >
          <div className="flex items-center gap-3">
            <span className={`text-lg ${category.color}`}>{category.icon}</span>
            <div className="text-left">
              <h3 className="text-sm font-semibold text-gray-900">{category.label}</h3>
              <p className="text-xs text-gray-500">{shapes.length} items</p>
            </div>
          </div>
          <svg 
            className={`w-4 h-4 text-gray-400 transition-transform duration-200 ${
              isExpanded ? 'rotate-180' : ''
            }`}
            fill="none" 
            stroke="currentColor" 
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>

        {/* Category Content */}
        {isExpanded && (
          <div className="px-4 pb-4">
            {hasShapes ? (
              <div className="grid grid-cols-3 gap-2">
                {shapes.map(renderShapeButton)}
              </div>
            ) : (
              <div className="text-center text-gray-500 text-sm py-6">
                {searchQuery ? 'No matching shapes found' : 'No shapes available'}
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  // Filter categories that have matching shapes when searching
  const visibleCategories = useMemo(() => {
    if (!searchQuery.trim()) {
      return categories;
    }
    return categories.filter(category => getShapesForCategory(category.key).length > 0);
  }, [searchQuery]);

  return (
    <div className="h-full flex flex-col bg-white">
      {/* Search Bar */}
      <div className="p-4 border-b border-gray-200">
        <div className="relative">
          <svg className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            placeholder="Search shapes and icons..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-gray-50 focus:bg-white transition-colors"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>
      </div>

      {/* Categories */}
      <div className="flex-1 overflow-y-auto">
        {visibleCategories.length > 0 ? (
          visibleCategories.map(renderCategorySection)
        ) : (
          <div className="flex flex-col items-center justify-center h-full text-center p-6">
            <svg className="w-12 h-12 text-gray-300 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <p className="text-gray-500 text-sm">No shapes found for "{searchQuery}"</p>
            <button
              onClick={() => setSearchQuery('')}
              className="text-blue-600 hover:text-blue-700 text-sm mt-2 underline"
            >
              Clear search
            </button>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="p-3 border-t border-gray-100 bg-gray-50">
        <div className="text-xs text-gray-500 text-center">
          Click any shape to add it to your diagram
        </div>
      </div>
    </div>
  );
};

export default ShapesPanel; 