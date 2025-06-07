import { DEFAULT_EXCALIDRAW_SETTINGS, SETTINGS_STORAGE_KEY, type ExcalidrawDefaultSettings } from './defaults';

export const loadSettingsFromStorage = (): ExcalidrawDefaultSettings => {
  if (typeof window === 'undefined') {
    return DEFAULT_EXCALIDRAW_SETTINGS;
  }

  try {
    const saved = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      // Merge with defaults to handle missing properties in saved settings
      return { ...DEFAULT_EXCALIDRAW_SETTINGS, ...parsed };
    }
  } catch (error) {
    console.warn('Failed to load settings from localStorage:', error);
  }

  return DEFAULT_EXCALIDRAW_SETTINGS;
};

export const saveSettingsToStorage = (settings: ExcalidrawDefaultSettings): void => {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch (error) {
    console.warn('Failed to save settings to localStorage:', error);
  }
};

export const applySettingsToExcalidraw = (excalidrawAPI: any, settings: ExcalidrawDefaultSettings): void => {
  if (!excalidrawAPI) return;

  try {
    // Apply settings multiple times to ensure they stick
    const appState = {
      currentItemFontFamily: settings.font === 'Virgil' ? 1 : settings.font === 'Helvetica' ? 2 : 3,
      currentItemFontSize: settings.fontSize,
      currentItemStrokeWidth: settings.strokeWidth,
      currentItemOpacity: settings.opacity,
      currentItemBackgroundColor: settings.backgroundColor,
      currentItemStrokeColor: settings.strokeColor,
      currentItemRoughness: settings.roughness,
      currentItemFillStyle: "solid" as const,
      gridSize: settings.gridMode ? 20 : null,
      zenModeEnabled: settings.zenMode,
      viewBackgroundColor: settings.viewBackgroundColor
    };

    // Apply immediately
    excalidrawAPI.updateScene({ appState });
    
    // Apply again after a short delay to override any defaults
    setTimeout(() => {
      excalidrawAPI.updateScene({ appState });
    }, 50);
    
    // Apply once more to be absolutely sure
    setTimeout(() => {
      excalidrawAPI.updateScene({ appState });
    }, 200);
    
  } catch (error) {
    console.error('Failed to apply settings to Excalidraw:', error);
  }
};

export const getSettingsFromExcalidraw = (excalidrawAPI: any): ExcalidrawDefaultSettings => {
  if (!excalidrawAPI) {
    return DEFAULT_EXCALIDRAW_SETTINGS;
  }

  try {
    const appState = excalidrawAPI.getAppState();
    
    return {
      font: appState.currentItemFontFamily === 1 ? 'Virgil' : appState.currentItemFontFamily === 2 ? 'Helvetica' : 'Cascadia',
      fontSize: appState.currentItemFontSize || DEFAULT_EXCALIDRAW_SETTINGS.fontSize,
      strokeWidth: appState.currentItemStrokeWidth || DEFAULT_EXCALIDRAW_SETTINGS.strokeWidth,
      opacity: appState.currentItemOpacity || DEFAULT_EXCALIDRAW_SETTINGS.opacity,
      backgroundColor: appState.currentItemBackgroundColor || DEFAULT_EXCALIDRAW_SETTINGS.backgroundColor,
      strokeColor: appState.currentItemStrokeColor || DEFAULT_EXCALIDRAW_SETTINGS.strokeColor,
      roughness: appState.currentItemRoughness !== undefined ? appState.currentItemRoughness : DEFAULT_EXCALIDRAW_SETTINGS.roughness,
      gridMode: appState.gridSize !== null && appState.gridSize !== undefined,
      zenMode: appState.zenModeEnabled || false,
      viewBackgroundColor: appState.viewBackgroundColor || DEFAULT_EXCALIDRAW_SETTINGS.viewBackgroundColor
    };
  } catch (error) {
    console.error('Failed to get settings from Excalidraw:', error);
    return DEFAULT_EXCALIDRAW_SETTINGS;
  }
};

// Force apply settings more aggressively
export const forceApplySettings = (excalidrawAPI: any, settings: ExcalidrawDefaultSettings, callback?: () => void): void => {
  if (!excalidrawAPI) return;

  const appState = {
    currentItemFontFamily: settings.font === 'Virgil' ? 1 : settings.font === 'Helvetica' ? 2 : 3,
    currentItemFontSize: settings.fontSize,
    currentItemStrokeWidth: settings.strokeWidth,
    currentItemOpacity: settings.opacity,
    currentItemBackgroundColor: settings.backgroundColor,
    currentItemStrokeColor: settings.strokeColor,
    currentItemRoughness: settings.roughness,
    currentItemFillStyle: "solid" as const,
    gridSize: settings.gridMode ? 20 : null,
    zenModeEnabled: settings.zenMode,
    viewBackgroundColor: settings.viewBackgroundColor
  };

  // Apply multiple times with different intervals to ensure it sticks
  const intervals = [0, 25, 50, 100, 200];
  let completedIntervals = 0;
  
  intervals.forEach((delay, index) => {
    setTimeout(() => {
      try {
        excalidrawAPI.updateScene({ appState });
        completedIntervals++;
        
        // Call callback after the last interval
        if (callback && completedIntervals === intervals.length) {
          callback();
        }
      } catch (error) {
        console.warn(`Failed to apply settings at ${delay}ms:`, error);
      }
    }, delay);
  });
};

// Apply settings to existing elements in the scene
export const applySettingsToExistingElements = (excalidrawAPI: any, settings: ExcalidrawDefaultSettings): void => {
  if (!excalidrawAPI) return;

  try {
    const elements = excalidrawAPI.getSceneElements();
    
    if (elements && elements.length > 0) {
      const updatedElements = elements.map((element: any) => {
        // Don't modify images, only shapes and text
        if (element.type === 'image') {
          return element;
        }

        return {
          ...element,
          strokeColor: settings.strokeColor,
          backgroundColor: element.type === 'text' ? settings.backgroundColor : element.backgroundColor,
          strokeWidth: settings.strokeWidth,
          opacity: settings.opacity,
          roughness: settings.roughness,
          fontSize: element.type === 'text' ? settings.fontSize : element.fontSize,
          fontFamily: element.type === 'text' ? (settings.font === 'Virgil' ? 1 : settings.font === 'Helvetica' ? 2 : 3) : element.fontFamily,
        };
      });

      excalidrawAPI.updateScene({ elements: updatedElements });
    }
  } catch (error) {
    console.warn('Failed to apply settings to existing elements:', error);
  }
};

// Get current settings and apply them to Excalidraw - use this for consistency
export const ensureSettingsApplied = (excalidrawAPI: any): void => {
  const currentSettings = loadSettingsFromStorage();
  forceApplySettings(excalidrawAPI, currentSettings);
}; 