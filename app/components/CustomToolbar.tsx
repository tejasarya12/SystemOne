'use client'

import React, { useState, useEffect } from 'react';
import { cn } from '../lib/utils';
import GenAI from './GenAI';
import IconsPanel from './IconsPanel';
import { SettingsDialog } from './SettingsDialog';
import { AlertDialog } from './ui/AlertDialog';

import { Dropdown } from './ui/dropdown';
import { loadSettingsFromStorage, ensureSettingsApplied } from '../lib/settingsUtils';
import type { MermaidData, ActiveTestCaseIndex } from './types';
import { 
  MousePointer2, 
  Hand, 
  Pencil, 
  Eraser, 
  Type, 
  Image,
  Square,
  Circle,
  ArrowRight,
  Minus,
  Edit,
  Lock, 
  Unlock,
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Zap,
  X,
  Focus,
  Shapes,
  Settings,
  Save,
  Download,
  Upload,
  FileText,
  Plus,
  RefreshCw,
  Github,
  MessageCircle
} from 'lucide-react';

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
}

interface CustomToolbarProps {
  excalidrawAPI: any;
  onShapeSelect: (shapeType: string) => void;
  mermaidData: MermaidData;
  onChange: (definition: MermaidData["definition"], activeTestCaseIndex: ActiveTestCaseIndex) => void;
  initialChatMessages?: ChatMessage[];
  showAIPanel?: boolean;
  onCloseAIPanel?: () => void;
}

type ToolType = 'selection' | 'hand' | 'pencil' | 'eraser' | 'text' | 'image' | 'rectangle' | 'circle' | 'arrow' | 'line';
type PanelType = 'ai' | 'icons' | null;

const CustomToolbar: React.FC<CustomToolbarProps> = ({ 
  excalidrawAPI, 
  onShapeSelect, 
  mermaidData, 
  onChange,
  initialChatMessages = [],
  showAIPanel = false,
  onCloseAIPanel
}) => {
  const [activeTool, setActiveTool] = useState<ToolType>('selection');
  const [activePanel, setActivePanel] = useState<PanelType>(showAIPanel ? 'ai' : null);
  const [isLocked, setIsLocked] = useState(false);
  const [isSettingsDialogOpen, setIsSettingsDialogOpen] = useState(false);

  const [clearChatTrigger, setClearChatTrigger] = useState(false);
  const [isNewChatAlertOpen, setIsNewChatAlertOpen] = useState(false);

  const handleClearChat = () => {
    if (excalidrawAPI) {
      excalidrawAPI.resetScene();
    }
    setClearChatTrigger(prev => !prev);
  };

  // Sync external showAIPanel prop with internal state
  useEffect(() => {
    if (showAIPanel && activePanel !== 'ai') {
      setActivePanel('ai');
    }
  }, [showAIPanel, activePanel]);

  // Add click-outside functionality to close panels
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      
      // Check if the click is outside the panels and toolbar
      const isClickOnPanel = target.closest('[data-panel="icons"]') || 
                            target.closest('[data-panel="ai"]');
      const isClickOnToolbar = target.closest('[data-toolbar="main"]');
      const isClickOnButton = target.closest('button');
      
      // If clicking outside panels and toolbar (i.e., on canvas), close panels
      if (!isClickOnPanel && !isClickOnToolbar && !isClickOnButton && activePanel) {
        setActivePanel(null);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [activePanel]);

  const tools = [
    { type: 'selection' as ToolType, icon: MousePointer2, title: 'Select (V)' },
    { type: 'hand' as ToolType, icon: Hand, title: 'Hand (H)' },
    { type: 'rectangle' as ToolType, icon: Square, title: 'Rectangle (R)' },
    { type: 'circle' as ToolType, icon: Circle, title: 'Ellipse (O)' },
    { type: 'arrow' as ToolType, icon: ArrowRight, title: 'Arrow (A)' },
    { type: 'line' as ToolType, icon: Minus, title: 'Line (L)' },
    { type: 'pencil' as ToolType, icon: Edit, title: 'Draw (D)' },
    { type: 'text' as ToolType, icon: Type, title: 'Text (T)' },
    { type: 'image' as ToolType, icon: Image, title: 'Image (I)' },
    { type: 'eraser' as ToolType, icon: Eraser, title: 'Eraser (E)' }
  ];

  const handleToolSelect = (toolType: ToolType) => {
    setActiveTool(toolType);
    if (excalidrawAPI) {
      const excalidrawTool = toolType === 'pencil' ? 'freedraw' : 
                           toolType === 'hand' ? 'hand' :
                           toolType === 'eraser' ? 'eraser' :
                           toolType === 'rectangle' ? 'rectangle' :
                           toolType === 'circle' ? 'ellipse' :
                           toolType === 'arrow' ? 'arrow' :
                           toolType === 'line' ? 'line' :
                           toolType;
      
      // Set the tool
      excalidrawAPI.setActiveTool({ type: excalidrawTool });
      
      // Ensure current settings are applied consistently
      ensureSettingsApplied(excalidrawAPI);
    }
  };

  const handleImageInsert = () => {
    if (excalidrawAPI) {
      excalidrawAPI.setActiveTool({ type: "image", insertOnCanvasDirectly: true });
      setActiveTool('image');
    }
  };

  const handleShapeSelect = (shapeType: string) => {
    if (excalidrawAPI) {
      onShapeSelect(shapeType);
      setActivePanel(null);
    }
  };

  const toggleLock = () => {
    setIsLocked(!isLocked);
    if (excalidrawAPI) {
      excalidrawAPI.updateScene({ appState: { viewModeEnabled: !isLocked } });
    }
  };

  const togglePanel = (panelType: PanelType) => {
    const isClosing = activePanel === panelType;
    setActivePanel(isClosing ? null : panelType);
    
    // Call external close handler if closing AI panel
    if (isClosing && panelType === 'ai' && onCloseAIPanel) {
      onCloseAIPanel();
    }
  };

  const handleIconsToggle = () => {
    togglePanel('icons');
  };

  const handleIconSelect = async (iconPath: string) => {
    if (excalidrawAPI) {
      try {
        console.log('Loading icon:', iconPath);
        
        // Fetch the icon as a blob
        const response = await fetch(iconPath);
        if (!response.ok) {
          throw new Error(`Failed to fetch icon: ${response.status}`);
        }
        
        const blob = await response.blob();
        const filename = iconPath.split('/').pop() || 'icon.svg';
        
                // Create a File object
        const file = new File([blob], filename, { type: blob.type });
        
        // Get the Excalidraw container
        const excalidrawContainer = document.querySelector('.excalidraw') as HTMLElement;
        if (!excalidrawContainer) {
          throw new Error('Excalidraw container not found');
        }
        
        // Create a DataTransfer object with the file
        const dataTransfer = new DataTransfer();
        dataTransfer.items.add(file);
        
        // Calculate drop position (center of viewport)
        const rect = excalidrawContainer.getBoundingClientRect();
        const centerX = rect.width / 2;
        const centerY = rect.height / 2;
        
        // Create and dispatch a drop event
        const dropEvent = new DragEvent('drop', {
          bubbles: true,
          cancelable: true,
          dataTransfer: dataTransfer,
          clientX: rect.left + centerX,
          clientY: rect.top + centerY
        });
        
        // Dispatch the drop event to the Excalidraw container
        excalidrawContainer.dispatchEvent(dropEvent);
        
        // Wait for the image to be added, then modify it
        setTimeout(() => {
          try {
            // Get the newly added elements
            const currentElements = excalidrawAPI.getSceneElements();
            const newImageElement = currentElements[currentElements.length - 1];
            
            if (newImageElement && newImageElement.type === 'image') {
              // Create a text label below the image
              const iconName = filename.replace('.svg', '').replace(/-/g, ' ');
              const groupId = `group-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
              
              // Use current global settings for text element
              const currentSettings = loadSettingsFromStorage();
              
              // Calculate accurate text width based on font settings
              const getTextWidth = (text: string, fontSize: number, fontFamily: string): number => {
                // Create a temporary canvas to measure text width accurately
                const canvas = document.createElement('canvas');
                const context = canvas.getContext('2d');
                if (context) {
                  // Set font based on Excalidraw font families
                  const fontName = fontFamily === 'Virgil' ? 'Virgil, Segoe UI Emoji' : 
                                  fontFamily === 'Helvetica' ? 'Helvetica, Segoe UI Emoji' : 
                                  'Cascadia, Segoe UI Emoji';
                  context.font = `${fontSize}px ${fontName}`;
                  return context.measureText(text).width;
                }
                // Fallback calculation if canvas context fails
                const charWidth = fontFamily === 'Cascadia' ? fontSize * 0.6 : 
                                 fontFamily === 'Helvetica' ? fontSize * 0.55 : 
                                 fontSize * 0.65; // Virgil is wider
                return text.length * charWidth;
              };
              
              const textWidth = getTextWidth(iconName, currentSettings.fontSize, currentSettings.font);
              const actualTextWidth = Math.max(textWidth + 20, newImageElement.width); // Add 20px padding
              
              // Update the image element to be part of a group
              const updatedImageElement = {
                ...newImageElement,
                groupIds: [groupId]
              };
              
              const textElement = {
                id: `text-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
                type: "text" as const,
                x: newImageElement.x + newImageElement.width / 2 - actualTextWidth / 2, // Properly center text under icon
                y: newImageElement.y + newImageElement.height + 10,
                width: actualTextWidth,
                height: Math.max(currentSettings.fontSize * 1.4, 25), // Height based on font size with minimum
                angle: 0,
                strokeColor: currentSettings.strokeColor,
                backgroundColor: currentSettings.backgroundColor,
                fillStyle: "solid" as const,
                strokeWidth: currentSettings.strokeWidth,
                strokeStyle: "solid" as const,
                roughness: currentSettings.roughness,
                opacity: currentSettings.opacity,
                points: [],
                versionNonce: Math.floor(Math.random() * 1000000),
                isDeleted: false,
                groupIds: [groupId],
                frameId: null,
                roundness: null,
                boundElements: null,
                updated: Date.now(),
                link: null,
                locked: false,
                text: iconName,
                fontSize: currentSettings.fontSize,
                fontFamily: currentSettings.font === 'Virgil' ? 1 : currentSettings.font === 'Helvetica' ? 2 : 3,
                textAlign: "center" as const,
                verticalAlign: "top" as const,
                containerId: null,
                originalText: iconName,
                lineHeight: 1.25
              };
              
              // Update the scene with grouped elements
              const updatedElements = [
                ...currentElements.slice(0, -1), // All elements except the last one
                updatedImageElement, // Updated image with group ID
                textElement // New text element
              ];
              
              excalidrawAPI.updateScene({
                elements: updatedElements,
                appState: {
                  selectedElementIds: {
                    [updatedImageElement.id]: true,
                    [textElement.id]: true
                  }
                }
              });
              
              console.log('Icon with label added successfully:', filename);
            }
          } catch (error) {
            console.error('Error adding label to icon:', error);
          }
        }, 100); // Reduced timeout to 100ms for faster response
        
        console.log('Icon with label added successfully:', filename);
        
      } catch (error) {
        console.error('Error loading icon:', error);
        alert(`Failed to load icon: ${error.message}`);
      }
    }
    setActivePanel(null);
  };

  const handleZoomIn = () => {
    if (excalidrawAPI) {
      const currentZoom = excalidrawAPI.getAppState().zoom.value;
      excalidrawAPI.updateScene({ appState: { zoom: { value: Math.min(currentZoom * 1.2, 30) } } });
    }
  };

  const handleZoomOut = () => {
    if (excalidrawAPI) {
      const currentZoom = excalidrawAPI.getAppState().zoom.value;
      excalidrawAPI.updateScene({ appState: { zoom: { value: Math.max(currentZoom / 1.2, 0.1) } } });
    }
  };

  const handleZoomReset = () => {
    if (excalidrawAPI) {
      excalidrawAPI.updateScene({ appState: { zoom: { value: 1 } } });
    }
  };

  const handleUndo = () => {
    if (excalidrawAPI) {
      const event = new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true });
      document.dispatchEvent(event);
    }
  };

  const handleRedo = () => {
    if (excalidrawAPI) {
      const event = new KeyboardEvent('keydown', { key: 'y', ctrlKey: true, bubbles: true });
      document.dispatchEvent(event);
    }
  };

  const handleZoomToFit = () => {
    if (excalidrawAPI) {
      try {
        const elements = excalidrawAPI.getSceneElements();
        if (elements && elements.length > 0) {
          // Try different zoom methods
          if (excalidrawAPI.scrollToContent) {
            excalidrawAPI.scrollToContent(elements, {
              fitToContent: true,
              animate: true,
            });
          } else if (excalidrawAPI.zoomToFit) {
            excalidrawAPI.zoomToFit(elements, 50);
          } else {
            // Manual calculation
            const bounds = elements.reduce((acc, el) => ({
              minX: Math.min(acc.minX, el.x),
              minY: Math.min(acc.minY, el.y), 
              maxX: Math.max(acc.maxX, el.x + el.width),
              maxY: Math.max(acc.maxY, el.y + el.height),
            }), { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity });

            const centerX = (bounds.minX + bounds.maxX) / 2;
            const centerY = (bounds.minY + bounds.maxY) / 2;
            
            excalidrawAPI.updateScene({
              appState: {
                ...excalidrawAPI.getAppState(),
                scrollX: -centerX + window.innerWidth / 2,
                scrollY: -centerY + window.innerHeight / 2,
                zoom: { value: 0.8 }
              }
            });
          }
        }
      } catch (error) {
        console.error("Error zooming to fit:", error);
      }
    }
  };

  // Settings dropdown handlers
  const handleSaveDiagram = () => {
    if (excalidrawAPI) {
      try {
        const elements = excalidrawAPI.getSceneElements();
        const appState = excalidrawAPI.getAppState();
        const diagramData = {
          elements,
          appState,
          timestamp: new Date().toISOString()
        };
        
        const dataStr = JSON.stringify(diagramData);
        const dataBlob = new Blob([dataStr], { type: 'application/json' });
        
        const link = document.createElement('a');
        link.href = URL.createObjectURL(dataBlob);
        link.download = `diagram-${new Date().toISOString().split('T')[0]}.excalidraw`;
        link.click();
        
        URL.revokeObjectURL(link.href);
      } catch (error) {
        console.error('Failed to save diagram:', error);
      }
    }
  };

  const handleExportDiagram = () => {
    if (excalidrawAPI) {
      try {
        // Export as PNG
        excalidrawAPI.exportToCanvas({
          elements: excalidrawAPI.getSceneElements(),
          appState: excalidrawAPI.getAppState(),
          files: excalidrawAPI.getFiles(),
          mimeType: 'image/png',
          quality: 1,
        }).then((canvas: HTMLCanvasElement) => {
          const link = document.createElement('a');
          link.download = `diagram-${new Date().toISOString().split('T')[0]}.png`;
          link.href = canvas.toDataURL();
          link.click();
        });
      } catch (error) {
        console.error('Failed to export diagram:', error);
      }
    }
  };

  const handleLoadDiagram = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.excalidraw';
    
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = (event) => {
          try {
            const data = JSON.parse(event.target?.result as string);
            if (excalidrawAPI && data.elements) {
              excalidrawAPI.updateScene({
                elements: data.elements,
                appState: data.appState || {}
              });
            }
          } catch (error) {
            console.error('Failed to load diagram:', error);
            alert('Failed to load diagram. Please check the file format.');
          }
        };
        reader.readAsText(file);
      }
    };
    
    input.click();
  };

  const handleOpenSettings = () => {
    setIsSettingsDialogOpen(true);
  };

  const settingsDropdownItems = [
    {
      label: 'Save Diagram',
      icon: <Save size={16} />,
      onClick: handleSaveDiagram
    },
    {
      label: 'Export as PNG',
      icon: <Download size={16} />,
      onClick: handleExportDiagram
    },
    {
      label: 'Load Diagram',
      icon: <Upload size={16} />,
      onClick: handleLoadDiagram
    },
    {
      label: 'Settings',
      icon: <Settings size={16} />,
      onClick: handleOpenSettings
    }
  ];



  return (
    <>
      {/* Clean Modern Toolbar */}
      <div className="!fixed !top-4 !left-1/2 !transform !-translate-x-1/2 !z-[1000]" data-toolbar="main">
        <div className="!bg-white !border !border-gray-200/60 !rounded-3xl !shadow-sm !backdrop-blur-sm !px-4 !py-3">
          <div className="!flex !items-center !gap-1">
            
            {/* Lock Button */}
            <div className="!relative group">
              <button
                onClick={toggleLock}
                className={cn(
                  "!w-10 !h-10 !rounded-xl !flex !items-center !justify-center !transition-colors !duration-200 !border-0 !outline-none",
                  isLocked 
                    ? "!bg-red-50 !text-red-600" 
                    : "!text-gray-600 hover:!bg-gray-50"
                )}
              >
                {isLocked ? <Lock size={18} /> : <Unlock size={18} />}
              </button>
              <div className="!absolute !top-full !left-1/2 !transform !-translate-x-1/2 !mt-2 !bg-gray-800 !text-white !text-xs !px-2 !py-1 !rounded !opacity-0 group-hover:!opacity-100 !transition-opacity !pointer-events-none !whitespace-nowrap">
                {isLocked ? "Unlock" : "Lock"}
              </div>
            </div>

            <div className="!w-px !h-6 !bg-gray-200 !mx-2" />

            {/* Drawing Tools */}
            {tools.map((tool, index) => {
              const IconComponent = tool.icon;
              return (
                <div key={tool.type} className="!relative group">
                  <button
                    onClick={() => tool.type === 'image' ? handleImageInsert() : handleToolSelect(tool.type)}
                    className={cn(
                      "!w-10 !h-10 !rounded-xl !flex !items-center !justify-center !transition-colors !duration-200 !border-0 !outline-none !relative",
                      activeTool === tool.type 
                        ? "!bg-primary-100 !text-primary-700" 
                        : "!text-gray-600 hover:!bg-gray-50"
                    )}
                  >
                    <IconComponent size={18} />
                    <span className="!absolute !-bottom-1 !right-0 !text-[10px] !text-gray-400 !font-medium">
                      {index + 1}
                    </span>
                  </button>
                  <div className="!absolute !top-full !left-1/2 !transform !-translate-x-1/2 !mt-2 !bg-gray-800 !text-white !text-xs !px-2 !py-1 !rounded !opacity-0 group-hover:!opacity-100 !transition-opacity !pointer-events-none !whitespace-nowrap">
                    {tool.title}
                  </div>
                </div>
              );
            })}

            <div className="!w-px !h-6 !bg-gray-200 !mx-2" />

            {/* Zoom to Fit Button */}
            <div className="!relative group">
              <button
                onClick={handleZoomToFit}
                className="!w-10 !h-10 !rounded-xl !flex !items-center !justify-center !transition-colors !duration-200 !border-0 !outline-none !text-gray-600 hover:!bg-gray-50"
              >
                <Focus size={18} />
              </button>
              <div className="!absolute !top-full !left-1/2 !transform !-translate-x-1/2 !mt-2 !bg-gray-800 !text-white !text-xs !px-2 !py-1 !rounded !opacity-0 group-hover:!opacity-100 !transition-opacity !pointer-events-none !whitespace-nowrap">
                Zoom to Fit
              </div>
            </div>



            <div className="!w-px !h-6 !bg-gray-200 !mx-2" />

            {/* Icons Library */}
            <div className="!relative group">
              <button
                onClick={handleIconsToggle}
                className={cn(
                  "!w-10 !h-10 !rounded-xl !flex !items-center !justify-center !transition-colors !duration-200 !border-0 !outline-none",
                  activePanel === 'icons' 
                    ? "!bg-primary-100 !text-primary-700" 
                    : "!text-gray-600 hover:!bg-gray-50"
                )}
              >
                <Shapes size={18} />
              </button>
              <div className="!absolute !top-full !left-1/2 !transform !-translate-x-1/2 !mt-2 !bg-gray-800 !text-white !text-xs !px-2 !py-1 !rounded !opacity-0 group-hover:!opacity-100 !transition-opacity !pointer-events-none !whitespace-nowrap">
                Icons Library
              </div>
            </div>

            {/* AI Assistant */}
            <div className="!relative group">
              <button
                onClick={() => togglePanel('ai')}
                className={cn(
                  "!w-10 !h-10 !rounded-xl !flex !items-center !justify-center !transition-colors !duration-200 !border-0 !outline-none",
                  activePanel === 'ai' 
                    ? "!bg-primary-100 !text-primary-700" 
                    : "!text-gray-600 hover:!bg-gray-50"
                )}
              >
                <Zap size={18} />
              </button>
              <div className="!absolute !top-full !left-1/2 !transform !-translate-x-1/2 !mt-2 !bg-gray-800 !text-white !text-xs !px-2 !py-1 !rounded !opacity-0 group-hover:!opacity-100 !transition-opacity !pointer-events-none !whitespace-nowrap">
                AI Assistant
              </div>
            </div>

            <div className="!w-px !h-6 !bg-gray-200 !mx-2" />

            {/* Settings Dropdown */}
            <Dropdown
              trigger={
                <div className="!relative group">
                  <button className="!w-10 !h-10 !rounded-xl !flex !items-center !justify-center !transition-colors !duration-200 !border-0 !outline-none !text-gray-600 hover:!bg-gray-50">
                    <Settings size={18} />
                  </button>
                  <div className="!absolute !top-full !left-1/2 !transform !-translate-x-1/2 !mt-2 !bg-gray-800 !text-white !text-xs !px-2 !py-1 !rounded !opacity-0 group-hover:!opacity-100 !transition-opacity !pointer-events-none !whitespace-nowrap">
                    Settings & Export
                  </div>
                </div>
              }
              items={settingsDropdownItems}
              align="right"
            />
          </div>
        </div>
      </div>

      {/* Clean App Title */}
      <div className="!fixed !top-4 !left-4 !z-[999]">
        <div className="!flex !items-center !gap-3">
          <div className="!w-8 !h-8 !bg-gradient-to-br !from-primary-600 !to-primary-700 !rounded-lg !flex !items-center !justify-center">
            <Zap size={16} className="!text-white" />
          </div>
          <span className="!font-medium !text-gray-900 !text-sm !hidden sm:!block">Turify Diagrams</span>
        </div>
      </div>

      {/* Professional Social Links */}
      <div className="!fixed !top-4 !right-4 !z-[999]">
      <div className="flex items-center gap-2">
              <a 
                href="https://discord.gg/wbXhARAPvK" 
                className="group inline-flex items-center space-x-2 px-4 py-2 text-muted-foreground hover:text-foreground hover:bg-gray-50/80 rounded-lg font-medium transition-all duration-200 hover:scale-105 hover:shadow-sm"
                target="_blank"
                rel="noopener noreferrer"
              >
                <MessageCircle className="w-4 h-4 group-hover:rotate-12 transition-transform duration-200" />
                <span className="text-sm group-hover:translate-x-0.5 transition-transform duration-200">Discord</span>
              </a>
              <a 
                href="https://github.com/turify" 
                className="group inline-flex items-center space-x-2 px-4 py-2 text-muted-foreground hover:text-foreground hover:bg-gray-50/80 rounded-lg font-medium transition-all duration-200 hover:scale-105 hover:shadow-sm"
                target="_blank"
                rel="noopener noreferrer"
              >
                <Github className="w-4 h-4 group-hover:scale-110 transition-transform duration-200" />
                <span className="text-sm group-hover:translate-x-0.5 transition-transform duration-200">GitHub</span>
              </a>
            </div>
      </div>

      {/* Icons Panel */}
      {activePanel === 'icons' && (
        <div className="!fixed !top-0 !left-0 !h-full !bg-white !shadow-xl !border-r !border-gray-200 !z-[1001] !w-96 !backdrop-blur-sm" data-panel="icons">
          <IconsPanel 
            onIconSelect={handleIconSelect}
            onClose={() => setActivePanel(null)}
          />
        </div>
      )}

      {/* AI Panel */}
      {activePanel === 'ai' && (
        <div className="!fixed !top-0 !left-0 !h-full !bg-white !shadow-xl !border-r !border-gray-200 !z-[1001] !w-96 !backdrop-blur-sm" data-panel="ai">
          <div className="!flex !items-center !justify-between !p-4 !border-b !border-gray-200">
            <div className="!flex !items-center !gap-3">
              <div className="!w-8 !h-8 !bg-gradient-to-br !from-primary-600 !to-primary-700 !rounded-lg !flex !items-center !justify-center">
                <Zap size={16} className="!text-white" />
              </div>
              <div>
                <h2 className="!font-medium !text-gray-900">AI Assistant</h2>
                <p className="!text-xs !text-gray-500">Generate diagrams</p>
              </div>
            </div>
            <div className="!flex !items-center !gap-2">
              <button 
                onClick={() => setIsNewChatAlertOpen(true)} 
                className="!w-8 !h-8 !flex !items-center !justify-center !rounded-lg hover:!bg-gray-100 !transition-colors !text-gray-400 hover:!text-gray-600"
                title="New Diagram"
              >
                <RefreshCw size={16} />
              </button>
              <button 
                onClick={() => setActivePanel(null)} 
                className="!w-8 !h-8 !flex !items-center !justify-center !rounded-lg hover:!bg-gray-100 !transition-colors !text-gray-400 hover:!text-gray-600"
              >
                <X size={18} />
              </button>
            </div>
          </div>
          <div className="!h-full !pb-16 !overflow-hidden">
            <GenAI activeTestCaseIndex="genai" mermaidData={mermaidData} onChange={onChange} initialChatMessages={initialChatMessages} clearChatTrigger={clearChatTrigger} />
          </div>
        </div>
      )}

      {/* Settings Dialog */}
      <SettingsDialog
        isOpen={isSettingsDialogOpen}
        onClose={() => setIsSettingsDialogOpen(false)}
        excalidrawAPI={excalidrawAPI}
      />

      {/* New Diagram Alert */}
      <AlertDialog
        isOpen={isNewChatAlertOpen}
        onClose={() => setIsNewChatAlertOpen(false)}
        onConfirm={() => {
          handleClearChat();
        }}
        title="Start New Diagram"
        description="This will clear the current board and chat history. Are you sure you want to continue?"
        confirmText="Start New"
        cancelText="Cancel"
        variant="destructive"
      />

      {/* NO BACKDROP - this was causing the overlay issue */}
    </>
  );
};

export default CustomToolbar; 