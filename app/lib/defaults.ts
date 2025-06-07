export interface ExcalidrawDefaultSettings {
  font: string;
  fontSize: number;
  strokeWidth: number;
  opacity: number;
  backgroundColor: string;
  strokeColor: string;
  roughness: number;
  gridMode: boolean;
  zenMode: boolean;
  viewBackgroundColor: string;
}

export const DEFAULT_EXCALIDRAW_SETTINGS: ExcalidrawDefaultSettings = {
  font: 'Helvetica',
  fontSize: 14,
  strokeWidth: 1,
  opacity: 100,
  backgroundColor: 'transparent',
  strokeColor: '#000000',
  roughness: 0, // Architect mode by default
  gridMode: false,
  zenMode: false,
  viewBackgroundColor: '#ffffff'
};

export const SETTINGS_STORAGE_KEY = 'excalidraw-app-settings'; 