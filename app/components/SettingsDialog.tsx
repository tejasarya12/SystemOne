import React, { useState, useEffect } from 'react';
import { Dialog } from './ui/Dialog';
import { Button } from './ui/button';
import { DEFAULT_EXCALIDRAW_SETTINGS, type ExcalidrawDefaultSettings } from '../lib/defaults';
import { saveSettingsToStorage, forceApplySettings, applySettingsToExistingElements, getSettingsFromExcalidraw } from '../lib/settingsUtils';
import { Type, Edit, Paintbrush, RotateCcw } from 'lucide-react';

interface SettingsDialogProps {
  isOpen: boolean;
  onClose: () => void;
  excalidrawAPI: any;
}

export const SettingsDialog: React.FC<SettingsDialogProps> = ({
  isOpen,
  onClose,
  excalidrawAPI
}) => {
  const [settings, setSettings] = useState<ExcalidrawDefaultSettings>(DEFAULT_EXCALIDRAW_SETTINGS);

  // Load current settings from Excalidraw when dialog opens
  useEffect(() => {
    if (isOpen && excalidrawAPI) {
      // Small delay to ensure dialog is fully rendered before loading settings
      const timeoutId = setTimeout(() => {
        try {
          const currentSettings = getSettingsFromExcalidraw(excalidrawAPI);
          setSettings(currentSettings);
        } catch (error) {
          console.warn('Failed to load current settings, using defaults:', error);
          setSettings(DEFAULT_EXCALIDRAW_SETTINGS);
        }
      }, 50);
      
      return () => clearTimeout(timeoutId);
    } else if (!isOpen) {
      // Reset to defaults when dialog closes to prevent flash of old values next time
      setSettings(DEFAULT_EXCALIDRAW_SETTINGS);
    }
  }, [isOpen, excalidrawAPI]);

  const fontOptions = [
    { value: 'Virgil', label: 'Virgil (Hand-drawn)' },
    { value: 'Helvetica', label: 'Helvetica' },
    { value: 'Cascadia', label: 'Cascadia Code' }
  ];

  const handleSettingChange = (key: keyof ExcalidrawDefaultSettings, value: any) => {
    setSettings(prev => ({ ...prev, [key]: value }));
  };

  const applySettings = () => {
    if (!excalidrawAPI) return;

    try {
      // Apply settings to existing elements first
      applySettingsToExistingElements(excalidrawAPI, settings);
      
      // Apply general settings to Excalidraw with force
      forceApplySettings(excalidrawAPI, settings);
      
      // Save settings to localStorage
      saveSettingsToStorage(settings);
      
      onClose();
    } catch (error) {
      console.error('Failed to apply settings:', error);
    }
  };

  const resetToDefaults = () => {
    setSettings(DEFAULT_EXCALIDRAW_SETTINGS);
  };

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title="Turify Diagrams Settings"
    >
      <style jsx>{`
        input[type="range"] {
          -webkit-appearance: none;
          appearance: none;
          background: linear-gradient(to right, #8b5cf6 0%, #8b5cf6 ${((settings.fontSize - 10) / (96 - 10)) * 100}%, #e5e7eb ${((settings.fontSize - 10) / (96 - 10)) * 100}%, #e5e7eb 100%);
          cursor: pointer;
          height: 6px;
          border-radius: 3px;
          outline: none;
        }

        input[type="range"]::-webkit-slider-track {
          background: transparent;
          height: 6px;
          border-radius: 3px;
        }

        input[type="range"]::-webkit-slider-thumb {
          -webkit-appearance: none;
          appearance: none;
          height: 18px;
          width: 18px;
          border-radius: 50%;
          background: #8b5cf6;
          border: 2px solid white;
          cursor: pointer;
          transition: all 0.2s ease;
          box-shadow: 0 2px 6px rgba(139, 92, 246, 0.3);
        }

        input[type="range"]::-webkit-slider-thumb:hover {
          background: #7c3aed;
          transform: scale(1.1);
          box-shadow: 0 4px 12px rgba(139, 92, 246, 0.4);
        }

        input[type="range"]:focus::-webkit-slider-thumb {
          outline: none;
          box-shadow: 0 0 0 3px rgba(139, 92, 246, 0.3), 0 2px 6px rgba(139, 92, 246, 0.3);
        }

        input[type="range"]::-moz-range-track {
          background: linear-gradient(to right, #8b5cf6 0%, #8b5cf6 50%, #e5e7eb 50%, #e5e7eb 100%);
          height: 6px;
          border-radius: 3px;
          border: none;
        }

        input[type="range"]::-moz-range-thumb {
          height: 18px;
          width: 18px;
          border-radius: 50%;
          background: #8b5cf6;
          border: 2px solid white;
          cursor: pointer;
          transition: all 0.2s ease;
          box-shadow: 0 2px 6px rgba(139, 92, 246, 0.3);
        }

        input[type="range"]::-moz-range-thumb:hover {
          background: #7c3aed;
          transform: scale(1.1);
          box-shadow: 0 4px 12px rgba(139, 92, 246, 0.4);
        }

        input[type="range"]:focus::-moz-range-thumb {
          outline: none;
          box-shadow: 0 0 0 3px rgba(139, 92, 246, 0.3), 0 2px 6px rgba(139, 92, 246, 0.3);
        }

        .section-separator {
          display: flex;
          align-items: center;
          margin: 1.5rem 0;
        }

        .section-separator::before,
        .section-separator::after {
          content: '';
          flex: 1;
          height: 1px;
          background: #e5e7eb;
        }

        .section-separator::before {
          margin-right: 0.5rem;
        }

        .section-separator::after {
          margin-left: 0.5rem;
        }

        .dot-separator {
          width: 4px;
          height: 4px;
          background: #8b5cf6;
          border-radius: 50%;
        }

        .range-slider-font {
          background: linear-gradient(to right, #8b5cf6 0%, #8b5cf6 ${((settings.fontSize - 10) / (96 - 10)) * 100}%, #e5e7eb ${((settings.fontSize - 10) / (96 - 10)) * 100}%, #e5e7eb 100%) !important;
        }

        .range-slider-stroke {
          background: linear-gradient(to right, #2563eb 0%, #2563eb ${((settings.strokeWidth - 1) / (10 - 1)) * 100}%, #e5e7eb ${((settings.strokeWidth - 1) / (10 - 1)) * 100}%, #e5e7eb 100%) !important;
        }

        .range-slider-opacity {
          background: linear-gradient(to right, #2563eb 0%, #2563eb ${((settings.opacity - 10) / (100 - 10)) * 100}%, #e5e7eb ${((settings.opacity - 10) / (100 - 10)) * 100}%, #e5e7eb 100%) !important;
        }

        .range-slider-roughness {
          background: linear-gradient(to right, #2563eb 0%, #2563eb ${(settings.roughness / 2) * 100}%, #e5e7eb ${(settings.roughness / 2) * 100}%, #e5e7eb 100%) !important;
        }
      `}</style>
      
      <div className="max-h-[75vh] overflow-y-auto">
        <div className="p-6 space-y-6">
          {/* Typography Section */}
          <div className="border-b border-gray-200 pb-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-8 h-8 bg-primary-50 border border-primary-200 rounded-md flex items-center justify-center">
                <Type size={16} className="text-primary-600" />
              </div>
              <h3 className="font-medium text-gray-900">Typography</h3>
              <div className="flex gap-1 ml-2">
                <div className="w-1.5 h-1.5 bg-primary-400 rounded-full"></div>
                <div className="w-1.5 h-1.5 bg-primary-300 rounded-full"></div>
                <div className="w-1.5 h-1.5 bg-primary-200 rounded-full"></div>
              </div>
            </div>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Font Family</label>
                <select
                  value={settings.font}
                  onChange={(e) => handleSettingChange('font', e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-primary focus:border-primary bg-white transition-colors"
                >
                  {fontOptions.map(option => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-sm font-medium text-gray-700">Font Size</label>
                  <span className="text-sm text-primary-600 bg-primary-50 px-2 py-1 rounded font-medium">{settings.fontSize}px</span>
                </div>
                <input
                  type="range"
                  min="10"
                  max="96"
                  value={settings.fontSize}
                  onChange={(e) => handleSettingChange('fontSize', parseInt(e.target.value))}
                  className="w-full range-slider-font"
                />
              </div>
            </div>
          </div>

          {/* Section Separator with Dot */}
          <div className="section-separator">
            <div className="dot-separator"></div>
          </div>

          {/* Drawing Section */}
          <div className="border-b border-gray-200 pb-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-8 h-8 bg-blue-50 border border-blue-200 rounded-md flex items-center justify-center">
                <Edit size={16} className="text-blue-600" />
              </div>
              <h3 className="font-medium text-gray-900">Drawing</h3>
              <div className="flex gap-1 ml-2">
                <div className="w-1.5 h-1.5 bg-blue-400 rounded-full"></div>
                <div className="w-1.5 h-1.5 bg-blue-300 rounded-full"></div>
                <div className="w-1.5 h-1.5 bg-blue-200 rounded-full"></div>
              </div>
            </div>
            
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-sm font-medium text-gray-700">Stroke Width</label>
                    <span className="text-sm text-blue-600 bg-blue-50 px-2 py-1 rounded font-medium">{settings.strokeWidth}px</span>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="10"
                    value={settings.strokeWidth}
                    onChange={(e) => handleSettingChange('strokeWidth', parseInt(e.target.value))}
                    className="w-full range-slider-stroke"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-sm font-medium text-gray-700">Opacity</label>
                    <span className="text-sm text-blue-600 bg-blue-50 px-2 py-1 rounded font-medium">{settings.opacity}%</span>
                  </div>
                  <input
                    type="range"
                    min="10"
                    max="100"
                    value={settings.opacity}
                    onChange={(e) => handleSettingChange('opacity', parseInt(e.target.value))}
                    className="w-full range-slider-opacity"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Stroke Color</label>
                  <input
                    type="color"
                    value={settings.strokeColor}
                    onChange={(e) => handleSettingChange('strokeColor', e.target.value)}
                    className="w-full h-10 border border-gray-300 rounded-md cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-sm font-medium text-gray-700">Style</label>
                    <span className="text-sm text-blue-600 bg-blue-50 px-2 py-1 rounded font-medium">
                      {settings.roughness === 0 ? 'Precise' : settings.roughness === 1 ? 'Artistic' : 'Sketchy'}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="2"
                    step="1"
                    value={settings.roughness}
                    onChange={(e) => handleSettingChange('roughness', parseInt(e.target.value))}
                    className="w-full range-slider-roughness"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Section Separator with Dot */}
          <div className="section-separator">
            <div className="dot-separator"></div>
          </div>

          {/* Canvas Section */}
          <div>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-8 h-8 bg-green-50 border border-green-200 rounded-md flex items-center justify-center">
                <Paintbrush size={16} className="text-green-600" />
              </div>
              <h3 className="font-medium text-gray-900">Canvas</h3>
              <div className="flex gap-1 ml-2">
                <div className="w-1.5 h-1.5 bg-green-400 rounded-full"></div>
                <div className="w-1.5 h-1.5 bg-green-300 rounded-full"></div>
                <div className="w-1.5 h-1.5 bg-green-200 rounded-full"></div>
              </div>
            </div>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Background Color</label>
                <input
                  type="color"
                  value={settings.viewBackgroundColor}
                  onChange={(e) => handleSettingChange('viewBackgroundColor', e.target.value)}
                  className="w-full h-10 border border-gray-300 rounded-md cursor-pointer"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <label className="flex items-center space-x-3 p-3 border border-gray-200 rounded-md hover:bg-gray-50 hover:border-primary-300 cursor-pointer transition-colors">
                  <input
                    type="checkbox"
                    id="gridMode"
                    checked={settings.gridMode}
                    onChange={(e) => handleSettingChange('gridMode', e.target.checked)}
                    className="w-4 h-4 text-primary-600 bg-gray-100 border-gray-300 rounded focus:ring-primary"
                  />
                  <span className="text-sm font-medium text-gray-700">Show Grid</span>
                </label>

                <label className="flex items-center space-x-3 p-3 border border-gray-200 rounded-md hover:bg-gray-50 hover:border-primary-300 cursor-pointer transition-colors">
                  <input
                    type="checkbox"
                    id="zenMode"
                    checked={settings.zenMode}
                    onChange={(e) => handleSettingChange('zenMode', e.target.checked)}
                    className="w-4 h-4 text-primary-600 bg-gray-100 border-gray-300 rounded focus:ring-primary"
                  />
                  <span className="text-sm font-medium text-gray-700">Zen Mode</span>
                </label>
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="sticky bottom-0 bg-white border-t border-gray-200 px-6 py-4">
          <div className="flex justify-between items-center">
            <Button
              variant="outline"
              onClick={resetToDefaults}
              className="text-sm px-4 py-2 border-gray-300 text-gray-700 hover:bg-gray-50 hover:border-primary-300 flex items-center gap-2 transition-colors"
            >
              <RotateCcw size={14} />
              Reset to Defaults
            </Button>
            
            <div className="flex gap-3">
              <Button
                variant="outline"
                onClick={onClose}
                className="text-sm px-6 py-2 border-gray-300 text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </Button>
              <Button
                onClick={applySettings}
                className="text-sm px-6 py-2 bg-primary text-white hover:bg-primary-700 shadow-md hover:shadow-lg transition-all"
              >
                Apply Settings
              </Button>
            </div>
          </div>
        </div>
      </div>
    </Dialog>
  );
}; 