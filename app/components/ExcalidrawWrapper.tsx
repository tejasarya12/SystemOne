'use client'

import React, { useEffect, useState } from "react";
import { Excalidraw } from "@excalidraw/excalidraw";
import "@excalidraw/excalidraw/index.css";
import { convertToExcalidrawElements } from "@excalidraw/excalidraw";
import { graphToExcalidraw } from "../lib/graphToExcalidraw";
import { DEFAULT_FONT_SIZE } from "../lib/constants";
import { loadSettingsFromStorage, forceApplySettings, applySettingsToExistingElements } from "../lib/settingsUtils";
import type { MermaidData, ActiveTestCaseIndex } from "./types";
import CustomToolbar from "./CustomToolbar";
import { ShapeInserter } from "./shapes";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
}

interface ExcalidrawWrapperProps {
  mermaidDefinition: MermaidData["definition"];
  mermaidOutput: MermaidData["output"];
  mermaidData: MermaidData;
  onChange: (
    definition: MermaidData["definition"],
    activeTestCaseIndex: ActiveTestCaseIndex
  ) => void;
  initialChatMessages?: ChatMessage[];
  showAIPanel?: boolean;
  onCloseAIPanel?: () => void;
}

const ExcalidrawWrapper = ({
  mermaidDefinition,
  mermaidOutput,
  mermaidData,
  onChange,
  initialChatMessages = [],
  showAIPanel = false,
  onCloseAIPanel,
}: ExcalidrawWrapperProps) => {
  const [excalidrawAPI, setExcalidrawAPI] = useState<any | null>(null);
  const [shapeInserter, setShapeInserter] = useState<ShapeInserter | null>(null);
  const [savedSettings, setSavedSettings] = useState(() => loadSettingsFromStorage());

  // Initialize ShapeInserter and apply default settings when API is ready
  useEffect(() => {
    if (excalidrawAPI) {
      setShapeInserter(new ShapeInserter(excalidrawAPI));
      
      // Apply saved settings with a delay to ensure Excalidraw is fully initialized
      setTimeout(() => {
        forceApplySettings(excalidrawAPI, savedSettings);
      }, 100);
    }
  }, [excalidrawAPI]); // Removed savedSettings from dependency array to prevent infinite loop

  // Convert mermaid output to Excalidraw elements when mermaidOutput changes
  useEffect(() => {
    if (!excalidrawAPI || !mermaidOutput) {
      return;
    }

    try {
      console.log("Converting mermaid to Excalidraw...", mermaidOutput);
      
      // Step 1: Get skeleton elements from mermaid
      const { elements: skeletonElements, files } = graphToExcalidraw(mermaidOutput, {
        fontSize: DEFAULT_FONT_SIZE,
      });

      console.log("Skeleton elements from mermaid:", skeletonElements);

      if (!skeletonElements || skeletonElements.length === 0) {
        console.log("No skeleton elements to convert");
        return;
      }

      // Step 2: Convert skeleton elements to proper Excalidraw elements
      const excalidrawElements = convertToExcalidrawElements(skeletonElements);
      
      console.log("Converted Excalidraw elements:", excalidrawElements);

      // Reset scene and add elements
      excalidrawAPI.resetScene();
      
      setTimeout(() => {
        try {
          excalidrawAPI.updateScene({ 
            elements: excalidrawElements,
            appState: {
              viewBackgroundColor: savedSettings.viewBackgroundColor
            }
          });
          console.log("Added", excalidrawElements.length, "properly converted elements");
          
          // Add files if any
          if (files && Object.keys(files).length > 0) {
            excalidrawAPI.addFiles(Object.values(files));
            console.log("Added files");
          }
          
          // Re-apply settings after mermaid conversion to ensure they stick
          setTimeout(() => {
            // Apply settings to newly created elements
            applySettingsToExistingElements(excalidrawAPI, savedSettings);
            
            // Force apply general settings
            forceApplySettings(excalidrawAPI, savedSettings, () => {
              // Scroll to content after settings are fully applied
              if (excalidrawAPI.scrollToContent) {
                excalidrawAPI.scrollToContent();
              }
            });
          }, 100);
          
        } catch (innerError) {
          console.error("Error adding elements:", innerError);
        }
      }, 50);
      
    } catch (error) {
      console.error("Error converting mermaid:", error);
    }
  }, [excalidrawAPI, mermaidOutput]);

  const handleShapeSelect = (shapeType: string) => {
    if (shapeInserter) {
      const success = shapeInserter.insertShape(shapeType);
      if (!success) {
        console.error(`Failed to insert shape: ${shapeType}`);
      }
    }
  };

  return (
    <div className="h-full w-full">
      <CustomToolbar
        excalidrawAPI={excalidrawAPI}
        onShapeSelect={handleShapeSelect}
        mermaidData={mermaidData}
        onChange={onChange}
        initialChatMessages={initialChatMessages}
        showAIPanel={showAIPanel}
        onCloseAIPanel={onCloseAIPanel}
      />
      
      <div className="h-full w-full">
        <Excalidraw
          initialData={{
            appState: {
              currentItemFontFamily: savedSettings.font === 'Virgil' ? 1 : savedSettings.font === 'Helvetica' ? 2 : 3,
              currentItemFontSize: savedSettings.fontSize,
              currentItemStrokeColor: savedSettings.strokeColor,
              currentItemBackgroundColor: savedSettings.backgroundColor,
              currentItemStrokeWidth: savedSettings.strokeWidth,
              currentItemOpacity: savedSettings.opacity,
              currentItemRoughness: savedSettings.roughness,
              currentItemFillStyle: "solid",
              gridSize: savedSettings.gridMode ? 20 : null,
              zenModeEnabled: savedSettings.zenMode,
              viewBackgroundColor: savedSettings.viewBackgroundColor
            }
          }}
          UIOptions={{
            canvasActions: {
              loadScene: false,
              export: false,
              saveToActiveFile: false,
              toggleTheme: false,
              clearCanvas: false
            },
            tools: {
              image: true
            }
          }}
          excalidrawAPI={(api) => {
            setExcalidrawAPI(api);
          }}
        />
      </div>
    </div>
  );
};

export default ExcalidrawWrapper;
