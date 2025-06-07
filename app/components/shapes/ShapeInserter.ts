import { getShapeByType, type ShapeDefinition } from './shapeDefinitions';
import { getIconShapeByType, type IconShapeDefinition } from './iconShapeDefinitions';
import { nanoid } from 'nanoid';

export class ShapeInserter {
  private excalidrawAPI: any;

  constructor(excalidrawAPI: any) {
    this.excalidrawAPI = excalidrawAPI;
  }

  // Generate a unique ID for elements
  private generateId(): string {
    return Math.random().toString(36).substr(2, 9);
  }

  // Insert a shape by type (handles both regular shapes and icon shapes)
  insertShape(shapeType: string, centerX: number = 300, centerY: number = 300): boolean {
    if (!this.excalidrawAPI) {
      console.error('Excalidraw API not available');
      return false;
    }

    // Try regular shapes first, then icon shapes
    let shapeDefinition: ShapeDefinition | IconShapeDefinition | undefined = getShapeByType(shapeType);
    let isIconShape = false;
    
    if (!shapeDefinition) {
      shapeDefinition = getIconShapeByType(shapeType);
      isIconShape = true;
    }
    
    if (!shapeDefinition) {
      console.error(`Shape type "${shapeType}" not found`);
      return false;
    }

    try {
      // Get current elements
      const currentElements = this.excalidrawAPI.getSceneElements();
      
      // Create new element using the shape definition
      const newElement = shapeDefinition.elementConfig(centerX, centerY, this.generateId.bind(this));
      
      // For icon shapes, we need to handle image loading
      if (isIconShape && newElement.type === "image") {
        const iconShape = shapeDefinition as IconShapeDefinition;
        // Load the SVG file and add it to Excalidraw
        this.loadAndInsertImage(newElement, iconShape.filename);
      } else {
        // Add regular shape to scene
        const updatedElements = [...currentElements, newElement];
        this.excalidrawAPI.updateScene({
          elements: updatedElements,
        });

        // Optionally scroll to the new element
        this.excalidrawAPI.scrollToContent([newElement], {
          fitToContent: false,
        });
      }

      return true;
    } catch (error) {
      console.error('Error inserting shape:', error);
      return false;
    }
  }

  // Handle image loading for icon shapes
  private async loadAndInsertImage(element: any, filename: string): Promise<void> {
    try {
      console.log(`Attempting to load icon: ${filename}`);
      
      // Fetch the SVG file
      const response = await fetch(`/icons/${filename}`);
      if (!response.ok) {
        console.error(`Failed to fetch ${filename}: ${response.status} ${response.statusText}`);
        throw new Error(`Failed to load icon: ${filename}`);
      }
      
      // Get SVG content
      const svgText = await response.text();
      console.log(`Successfully fetched SVG content for ${filename}`);
      
      // Create icon name for display
      const iconName = filename
        .replace('.svg', '')
        .replace('aws-', '')
        .replace('azure-', '')
        .replace(/-/g, ' ')
        .toLowerCase()
        .split(' ')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ');
      
      // Generate file ID using nanoid (following GraphImageConverter pattern)
      const fileId = nanoid();
      console.log(`Generated file ID: ${fileId}`);
      
      // Convert SVG to data URL
      const dataURL = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svgText)))}`;
      
      // Generate IDs for grouping
      const groupId = this.generateId();
      const imageId = this.generateId();
      const textId = this.generateId();
      
      // Create image element with proper structure (following GraphImageConverter pattern)
      const imageElement = {
        type: "image",
        version: 1,
        versionNonce: Math.random() * 1000000,
        isDeleted: false,
        id: imageId,
        x: element.x,
        y: element.y,
        width: 64,
        height: 64,
        angle: 0,
        strokeColor: "transparent",
        backgroundColor: "transparent",
        fillStyle: "solid",
        strokeWidth: 0,
        strokeStyle: "solid",
        roughness: 0,
        opacity: 100,
        groupIds: [groupId],
        frameId: null,
        roundness: null,
        seed: Math.floor(Math.random() * 100000),
        boundElements: null,
        updated: 1,
        link: null,
        locked: false,
        fileId: fileId,
        status: "saved",
        mimeType: "image/svg+xml",
        scale: [1, 1]
      };
      
      // Create text label below the image
      const textElement = {
        type: "text",
        version: 1,
        versionNonce: Math.random() * 1000000,
        isDeleted: false,
        id: textId,
        x: element.x - 10,
        y: element.y + 70,
        width: 84,
        height: 20,
        angle: 0,
        strokeColor: "#1e1e1e",
        backgroundColor: "transparent",
        fillStyle: "solid",
        strokeWidth: 1,
        strokeStyle: "solid",
        roughness: 0,
        opacity: 100,
        groupIds: [groupId],
        frameId: null,
        roundness: null,
        seed: Math.floor(Math.random() * 100000),
        boundElements: null,
        updated: 1,
        link: null,
        locked: false,
        fontSize: 12,
        fontFamily: 1,
        text: iconName,
        textAlign: "center",
        verticalAlign: "top",
        containerId: null,
        originalText: iconName,
        lineHeight: 1.25
      };
      
      // Create BinaryFiles object (following GraphImageConverter pattern)
      const files = {
        [fileId]: {
          id: fileId,
          mimeType: "image/svg+xml",
          dataURL: dataURL,
          created: Date.now()
        }
      };
      
      console.log(`Created BinaryFiles entry for ${filename}:`, files[fileId]);
      
      // Add both elements to scene
      const currentElements = this.excalidrawAPI.getSceneElements();
      const updatedElements = [...currentElements, imageElement, textElement];
      
      console.log(`Adding SVG image elements to scene - Image ID: ${imageId}, Text ID: ${textId}, Group ID: ${groupId}, File ID: ${fileId}`);
      
      // Update scene with the new elements
      this.excalidrawAPI.updateScene({
        elements: updatedElements,
      });
      
      // Add files to Excalidraw (following ExcalidrawWrapper pattern)
      try {
        await this.excalidrawAPI.addFiles(Object.values(files));
        console.log(`Successfully added file to Excalidraw: ${fileId}`);
      } catch (fileError) {
        console.error('Error adding files to Excalidraw:', fileError);
        throw fileError;
      }

      // Scroll to the new elements
      this.excalidrawAPI.scrollToContent([imageElement, textElement], {
        fitToContent: false,
      });

      console.log(`SVG icon loaded successfully: ${filename} (${iconName})`);
      
    } catch (error) {
      console.error('Error loading SVG icon:', error);
      
      // Fallback: create a styled rectangle with icon name and symbol
      const iconName = filename
        .replace('.svg', '')
        .replace('aws-', '')
        .replace('azure-', '')
        .replace(/-/g, ' ')
        .toLowerCase()
        .split(' ')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ');
      
      const groupId = this.generateId();
      
      // Create icon symbol 
      const iconSymbol = filename.includes('lambda') ? 'λ' :
                         filename.includes('vpc') ? '🌐' :
                         filename.includes('s3') ? '🗄️' :
                         filename.includes('rds') ? '🗃️' :
                         filename.includes('ec2') ? '💻' :
                         filename.includes('docker') ? '🐋' :
                         filename.includes('kubernetes') ? '☸️' :
                         filename.includes('github') ? '⚡' :
                         filename.includes('node') ? '⬢' :
                         filename.includes('redis') ? '◆' :
                         filename.includes('postgresql') ? '🐘' :
                         filename.includes('nginx') ? '🔧' :
                         '⚙️';
      
      const fallbackElement = {
        type: "rectangle",
        version: 1,
        versionNonce: Math.random() * 1000000,
        isDeleted: false,
        id: this.generateId(),
        x: element.x,
        y: element.y,
        width: 64,
        height: 64,
        angle: 0,
        strokeColor: "#1971c2",
        backgroundColor: "#e3f2fd",
        fillStyle: "solid",
        strokeWidth: 2,
        strokeStyle: "solid",
        roughness: 0,
        opacity: 100,
        groupIds: [groupId],
        frameId: null,
        roundness: { type: 3, value: 8 },
        seed: Math.floor(Math.random() * 100000),
        boundElements: null,
        updated: 1,
        link: null,
        locked: false
      };
      
      const symbolElement = {
        type: "text",
        version: 1,
        versionNonce: Math.random() * 1000000,
        isDeleted: false,
        id: this.generateId(),
        x: element.x + 16,
        y: element.y + 20,
        width: 32,
        height: 24,
        angle: 0,
        strokeColor: "#1971c2",
        backgroundColor: "transparent",
        fillStyle: "solid",
        strokeWidth: 1,
        strokeStyle: "solid",
        roughness: 0,
        opacity: 100,
        groupIds: [groupId],
        frameId: null,
        roundness: null,
        seed: Math.floor(Math.random() * 100000),
        boundElements: null,
        updated: 1,
        link: null,
        locked: false,
        fontSize: 24,
        fontFamily: 1,
        text: iconSymbol,
        textAlign: "center",
        verticalAlign: "middle",
        containerId: null,
        originalText: iconSymbol,
        lineHeight: 1.25
      };
      
      // Add text label below
      const textElement = {
        type: "text",
        version: 1,
        versionNonce: Math.random() * 1000000,
        isDeleted: false,
        id: this.generateId(),
        x: element.x - 10,
        y: element.y + 70,
        width: 84,
        height: 20,
        angle: 0,
        strokeColor: "#1e1e1e",
        backgroundColor: "transparent",
        fillStyle: "solid",
        strokeWidth: 1,
        strokeStyle: "solid",
        roughness: 0,
        opacity: 100,
        groupIds: [groupId],
        frameId: null,
        roundness: null,
        seed: Math.floor(Math.random() * 100000),
        boundElements: null,
        updated: 1,
        link: null,
        locked: false,
        fontSize: 12,
        fontFamily: 1,
        text: iconName,
        textAlign: "center",
        verticalAlign: "top",
        containerId: null,
        originalText: iconName,
        lineHeight: 1.25
      };
      
      const currentElements = this.excalidrawAPI.getSceneElements();
      const updatedElements = [...currentElements, fallbackElement, symbolElement, textElement];
      this.excalidrawAPI.updateScene({
        elements: updatedElements,
      });

      console.log(`Fallback created for: ${filename} (${iconName})`);
    }
  }

  // Insert multiple shapes at once
  insertShapes(shapes: Array<{ type: string; x?: number; y?: number }>): boolean {
    if (!this.excalidrawAPI) {
      console.error('Excalidraw API not available');
      return false;
    }

    try {
      // Process each shape individually to handle both regular and icon shapes
      for (const shape of shapes) {
        this.insertShape(shape.type, shape.x, shape.y);
      }
      return true;
    } catch (error) {
      console.error('Error inserting shapes:', error);
      return false;
    }
  }

  // Clear all elements
  clearScene(): void {
    if (this.excalidrawAPI) {
      this.excalidrawAPI.resetScene();
    }
  }

  // Get current scene stats
  getSceneStats(): { elementCount: number; shapeTypes: string[] } {
    if (!this.excalidrawAPI) {
      return { elementCount: 0, shapeTypes: [] };
    }

    const elements = this.excalidrawAPI.getSceneElements();
    const typeSet = new Set<string>();
    elements.forEach((el: any) => {
      if (typeof el.type === 'string') {
        typeSet.add(el.type);
      }
    });
    
    return {
      elementCount: elements.length,
      shapeTypes: Array.from(typeSet)
    };
  }
} 