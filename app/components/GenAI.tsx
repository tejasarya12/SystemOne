import React, { useState, useCallback, useEffect } from "react";
import { ChatOpenAI } from "@langchain/openai";
import { ChatPromptTemplate } from "@langchain/core/prompts";
import { SYSTEM_PROMPTS } from "../prompts";
import type { ActiveTestCaseIndex, MermaidData } from "./types";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
}

interface GenAIProps {
  onChange: (
    definition: MermaidData["definition"],
    activeTestCaseIndex: ActiveTestCaseIndex
  ) => void;
  mermaidData: MermaidData;
  activeTestCaseIndex: ActiveTestCaseIndex;
  initialChatMessages?: ChatMessage[];
  clearChatTrigger?: boolean;
}

const CHART_TYPES = [
  { value: "auto", label: "Auto detect (default)" },
  { value: "sequence", label: "Sequence" },
  { value: "entity-relationship", label: "Entity relationship" },
  { value: "cloud-architecture", label: "Cloud architecture" },
  { value: "flowchart", label: "Flowchart" },
];

const PRESETS = [
  { value: "", label: "None (default)" },
  { 
    value: "stripe-payment", 
    label: "Stripe payment flow",
    recommendedChartType: "flowchart",
    prompt: "Create a flowchart showing a complete Stripe payment flow including customer checkout, payment processing, webhook handling, and order fulfillment. Include decision points for payment success/failure and retry logic."
  },
  { 
    value: "chatbot-architecture", 
    label: "Chatbot architecture",
    recommendedChartType: "cloud-architecture",
    prompt: "Design a flowchart diagram for a chatbot system including user interface, natural language processing, intent recognition, database for conversation history, and integration with external APIs."
  },
  { 
    value: "auth0-flow", 
    label: "Auth0 auth flow",
    recommendedChartType: "sequence",
    prompt: "Create a sequence diagram showing the Auth0 authentication flow including user login, authorization server interaction, token exchange, and API access with JWT validation."
  },
  { 
    value: "gig-marketplace", 
    label: "Gig marketplace architecture",
    recommendedChartType: "cloud-architecture",
    prompt: "Design a flowchart diagram for a gig marketplace platform like Fiverr, including user management, gig listings, search functionality, payment processing, messaging system, and review management."
  },
  { 
    value: "microservices-product", 
    label: "Product page with microservices",
    recommendedChartType: "cloud-architecture",
    prompt: "Create a flowchart diagram showing a product page built with microservices including product catalog service, inventory service, pricing service, recommendation engine, and API gateway."
  },
  { 
    value: "music-class-model", 
    label: "Music site class model",
    recommendedChartType: "entity-relationship",
    prompt: "Generate a class diagram for a music streaming site including User, Artist, Album, Song, Playlist, and Subscription classes with proper relationships and key methods."
  },
  { 
    value: "ecommerce-classes", 
    label: "eCommerce class model",
    recommendedChartType: "entity-relationship",
    prompt: "Create a class diagram for an eCommerce system including Customer, Product, Category, Order, OrderItem, Payment, and ShippingAddress classes with appropriate relationships and methods."
  },
  { 
    value: "social-media-classes", 
    label: "Social media class model",
    recommendedChartType: "entity-relationship",
    prompt: "Design a class diagram for a Twitter-like social media platform including User, Tweet, Follow, Like, Retweet, Hashtag, and DirectMessage classes with appropriate relationships."
  },
  { 
    value: "bmi-calculator", 
    label: "C# BMI calculator",
    recommendedChartType: "flowchart",
    prompt: "Create a flowchart for a C# BMI calculator application showing user input validation, BMI calculation logic, category determination (underweight, normal, overweight, obese), and result display."
  },
  { 
    value: "expense-report", 
    label: "Node.js expense report generator",
    recommendedChartType: "flowchart",
    prompt: "Design a flowchart for a Node.js expense report generator including expense data input, validation, categorization, PDF generation, email sending, and database storage."
  },
  { 
    value: "puppy-training", 
    label: "Puppy training user journey",
    recommendedChartType: "flowchart",
    prompt: "Create a flowchart showing the user journey for a puppy training app including onboarding, puppy profile setup, training module selection, progress tracking, and achievement rewards."
  },
  { 
    value: "support-desk", 
    label: "Support desk call flow",
    recommendedChartType: "flowchart",
    prompt: "Design a flowchart for a customer support desk call flow including call routing, agent assignment, ticket creation, escalation process, resolution tracking, and customer satisfaction survey."
  },
  { 
    value: "data-pipeline-aws", 
    label: "AWS Data Pipeline Architecture",
    recommendedChartType: "cloud-architecture",
    prompt: "Create a cloud architecture showing a complete data pipeline with e-commerce platform and mobile app as data sources on the left, Amazon Kinesis Streams for ingestion in the middle-left, Amazon S3 for data storage in the center, Amazon Redshift for analytics processing in the middle-right, and outputs to marketing analytics and customer segmentation systems on the right. Use flowchart LR format with proper service names in brackets and clear data flow arrows. Group related services logically."
  },
];

const GenAI = ({ onChange, mermaidData, activeTestCaseIndex, initialChatMessages = [], clearChatTrigger }: GenAIProps) => {
  const [chartType, setChartType] = useState("auto");
  const [selectedPreset, setSelectedPreset] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(initialChatMessages);
  const [chatInput, setChatInput] = useState("");
  const [currentDiagram, setCurrentDiagram] = useState("");
  const [hasGeneratedDiagram, setHasGeneratedDiagram] = useState(false);
  
  const isActive = activeTestCaseIndex === "genai";
  
  // Get API key from environment variables
  const apiKey = process.env.NEXT_PUBLIC_OPENAI_API_KEY || "";

  const handlePresetChange = (presetValue: string) => {
    setSelectedPreset(presetValue);
    const preset = PRESETS.find(p => p.value === presetValue);
    if (preset) {
      // Auto-set recommended chart type
      if (preset.recommendedChartType) {
        setChartType(preset.recommendedChartType);
      }
      
      if (preset.prompt) {
        // Add preset as a user message to start the conversation
        const userMessage: ChatMessage = {
          role: "user",
          content: preset.prompt,
          timestamp: new Date()
        };
        setChatMessages(prev => [...prev, userMessage]);
        generateFromDescription(preset.prompt);
      }
    }
  };

  const generateFromDescription = useCallback(async (description: string) => {
    console.log("Generate button clicked!"); // Debug log
    console.log("Description:", description);
    console.log("API Key:", apiKey ? "Present" : "Missing");
    
    if (!description.trim()) {
      alert("Please provide a description");
      return;
    }

    if (!apiKey.trim()) {
      alert("OpenAI API key not found. Please add NEXT_PUBLIC_OPENAI_API_KEY to your .env file");
      return;
    }

    console.log("Starting generation..."); // Debug log
    setIsGenerating(true);
    
    try {
      console.log("Creating OpenAI client..."); // Debug log
      const model = new ChatOpenAI({
        apiKey: apiKey,
        model: "gpt-4",
        temperature: 0.3,
      });

      const chartTypeInstruction = chartType === "auto" 
        ? "Choose the most appropriate diagram type based on the description"
        : chartType === "cloud-architecture" 
        ? "Create a cloud architecture flowchart using left-to-right layout (flowchart LR)"
        : `Create a ${chartType} diagram`;

      console.log("Creating prompt..."); // Debug log
      const promptTemplate = SYSTEM_PROMPTS[chartType as keyof typeof SYSTEM_PROMPTS] || SYSTEM_PROMPTS.auto;
      const prompt = ChatPromptTemplate.fromTemplate(promptTemplate);

      const chain = prompt.pipe(model);
      
      console.log("Calling OpenAI API..."); // Debug log
      const result = await chain.invoke({
        description,
        chartTypeInstruction,
      });

      console.log("API response received:", result); // Debug log
      const mermaidDefinition = result.content.toString().trim();
      
      // Clean up any potential markdown formatting that might have leaked through
      const cleanDefinition = mermaidDefinition
        .replace(/^```mermaid\n?/, '')
        .replace(/\n?```$/, '')
        .trim();

      console.log("Clean definition:", cleanDefinition); // Debug log
      onChange(cleanDefinition, "genai");
      setCurrentDiagram(cleanDefinition);
      setHasGeneratedDiagram(true);
      
      // Add assistant response to chat
      const assistantMessage: ChatMessage = {
        role: "assistant",
        content: "I've generated your diagram! You can continue the conversation to refine it further.",
        timestamp: new Date()
      };
      setChatMessages(prev => [...prev, assistantMessage]);
      
      console.log("Generation completed successfully!"); // Debug log
    } catch (error) {
      console.error("Error generating Mermaid diagram:", error);
      
      // More detailed error handling
      if (error instanceof Error) {
        if (error.message.includes("401") || error.message.includes("Unauthorized")) {
          alert("Invalid API key. Please check your OpenAI API key and try again.");
        } else if (error.message.includes("429") || error.message.includes("rate limit")) {
          alert("Rate limit exceeded. Please wait a moment and try again.");
        } else if (error.message.includes("network") || error.message.includes("fetch")) {
          alert("Network error. Please check your internet connection and try again.");
        } else {
          alert(`Error generating diagram: ${error.message}`);
        }
      } else {
        alert(`Error generating diagram: ${String(error)}`);
      }
    } finally {
      setIsGenerating(false);
      console.log("Generation process finished."); // Debug log
    }
  }, [chartType, apiKey, onChange]);

  const sendChatMessage = useCallback(async () => {
    if (!chatInput.trim()) {
      return;
    }

    if (!apiKey.trim()) {
      alert("OpenAI API key not found. Please add NEXT_PUBLIC_OPENAI_API_KEY to your .env file");
      return;
    }

    // Add user message to chat
    const userMessage: ChatMessage = {
      role: "user",
      content: chatInput,
      timestamp: new Date()
    };
    setChatMessages(prev => [...prev, userMessage]);
    const currentInput = chatInput;
    setChatInput("");

    // If there's no current diagram, generate one from scratch
    if (!currentDiagram) {
      await generateFromDescription(currentInput);
      return;
    }

    setIsGenerating(true);

    try {
      const model = new ChatOpenAI({
        apiKey: apiKey,
        model: "gpt-4",
        temperature: 0.3,
      });

      const prompt = ChatPromptTemplate.fromTemplate(`
You are a Mermaid diagram expert helping to refine an existing diagram.

Current diagram:
{currentDiagram}

User's refinement request: {refinementRequest}

Please modify the diagram based on the user's request. Follow these constraints:
- ONLY generate diagrams of these supported types: flowchart, sequence, or class diagrams
- DO NOT generate ER diagrams (erDiagram), Gantt charts, state diagrams, journey diagrams, or any other unsupported types
- Return ONLY the Mermaid syntax, no explanations or markdown formatting
- Ensure the syntax is valid and follows Mermaid specifications
- Keep the overall structure but apply the requested changes
- If the request is unclear, make reasonable improvements while maintaining the diagram's purpose

Modified Mermaid diagram:
`);

      const chain = prompt.pipe(model);
      
      const result = await chain.invoke({
        currentDiagram,
        refinementRequest: currentInput,
      });

      const mermaidDefinition = result.content.toString().trim();
      
      // Clean up any potential markdown formatting
      const cleanDefinition = mermaidDefinition
        .replace(/^```mermaid\n?/, '')
        .replace(/\n?```$/, '')
        .trim();

      onChange(cleanDefinition, "genai");
      setCurrentDiagram(cleanDefinition);
      
      // Add assistant response to chat
      const assistantMessage: ChatMessage = {
        role: "assistant",
        content: "I've updated your diagram based on your request!",
        timestamp: new Date()
      };
      setChatMessages(prev => [...prev, assistantMessage]);
      
    } catch (error) {
      console.error("Error refining diagram:", error);
      alert(`Error refining diagram: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setIsGenerating(false);
    }
  }, [chatInput, currentDiagram, apiKey, onChange, generateFromDescription]);

  const clearChat = () => {
    setChatMessages([]);
    setCurrentDiagram("");
    setSelectedPreset("");
    setHasGeneratedDiagram(false);
  };

  // Clear chat when trigger changes
  useEffect(() => {
    if (clearChatTrigger) {
      clearChat();
    }
  }, [clearChatTrigger]);

  // Set hasGeneratedDiagram to true if there are initial chat messages (from welcome dialog)
  useEffect(() => {
    if (initialChatMessages && initialChatMessages.length > 0) {
      setHasGeneratedDiagram(true);
    }
  }, [initialChatMessages]);

  // Set hasGeneratedDiagram to true if mermaid data exists (diagram has been generated)
  useEffect(() => {
    if (mermaidData.definition && mermaidData.definition.trim()) {
      setHasGeneratedDiagram(true);
    }
  }, [mermaidData.definition]);

  return (
    <div className="flex flex-col h-full bg-white">
      {/* Professional Header with controls */}
      {!hasGeneratedDiagram && (
        <div className="bg-gray-50 border-b border-gray-200 p-4 flex-shrink-0">
          <div className="space-y-3">
            <div className="flex items-center space-x-2 mb-3">
              <div className="w-6 h-6 bg-blue-100 rounded-md flex items-center justify-center">
                <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 100 4m0-4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 100 4m0-4v2m0-6V4" />
                </svg>
              </div>
              <span className="text-sm font-medium text-gray-700">Configuration</span>
            </div>
            
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wide">
                  Template Library
                </label>
                <select
                  value={selectedPreset}
                  onChange={(e) => handlePresetChange(e.target.value)}
                  className="w-full text-sm border border-gray-300 rounded-lg px-3 py-2.5 bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all shadow-sm hover:border-gray-400"
                >
                  {PRESETS.map((preset) => (
                    <option key={preset.value} value={preset.value}>
                      {preset.label}
                    </option>
                  ))}
                </select>
              </div>
              
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wide">
                  Diagram Type
                </label>
                <select
                  value={chartType}
                  onChange={(e) => setChartType(e.target.value)}
                  className="w-full text-sm border border-gray-300 rounded-lg px-3 py-2.5 bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all shadow-sm hover:border-gray-400"
                >
                  {CHART_TYPES.map((type) => (
                    <option key={type.value} value={type.value}>
                      {type.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Professional Chat Area */}
      <div className="flex-1 flex flex-col min-h-0">
        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-gradient-to-b from-gray-50 to-white min-h-0">
          {chatMessages.length === 0 ? (
            <div className="text-center py-12">
              <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-3">
                Let's Create Something Amazing
              </h3>
              <p className="text-gray-600 text-sm mb-6 max-w-md mx-auto leading-relaxed">
                Choose a template above or describe your diagram in natural language. I'll help you create professional diagrams instantly.
              </p>
              <div className="bg-white rounded-xl p-6 text-left border border-gray-200 shadow-sm max-w-lg mx-auto">
                <div className="flex items-center space-x-2 mb-3">
                  <div className="w-5 h-5 bg-green-100 rounded-full flex items-center justify-center">
                    <svg className="w-3 h-3 text-green-600" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <span className="font-medium text-gray-900 text-sm">Try these examples:</span>
                </div>
                <ul className="space-y-2 text-sm text-gray-600">
                  <li className="flex items-start space-x-2">
                    <span className="text-blue-500 mt-0.5">•</span>
                    <span>"Create a user authentication flow with OAuth"</span>
                  </li>
                  <li className="flex items-start space-x-2">
                    <span className="text-blue-500 mt-0.5">•</span>
                    <span>"Design a microservices architecture diagram"</span>
                  </li>
                  <li className="flex items-start space-x-2">
                    <span className="text-blue-500 mt-0.5">•</span>
                    <span>"Show the payment processing workflow"</span>
                  </li>
                  <li className="flex items-start space-x-2">
                    <span className="text-blue-500 mt-0.5">•</span>
                    <span>"Make a class diagram for an e-commerce system"</span>
                  </li>
                </ul>
              </div>
            </div>
          ) : (
            chatMessages.map((message, index) => (
              <div
                key={index}
                className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div className={`max-w-[85%] flex ${message.role === "user" ? "flex-row-reverse" : "flex-row"} items-start space-x-3`}>
                  {/* Avatar */}
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                    message.role === "user" 
                      ? "bg-blue-500 ml-3" 
                      : "bg-gray-100 mr-3"
                  }`}>
                    {message.role === "user" ? (
                      <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clipRule="evenodd" />
                      </svg>
                    ) : (
                      <svg className="w-4 h-4 text-gray-600" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M3 3a1 1 0 000 2v8a2 2 0 002 2h2.586l-1.293 1.293a1 1 0 101.414 1.414L10 15.414l2.293 2.293a1 1 0 001.414-1.414L12.414 15H15a2 2 0 002-2V5a1 1 0 100-2H3zm11.707 4.707a1 1 0 00-1.414-1.414L10 9.586 8.707 8.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                      </svg>
                    )}
                  </div>
                  
                  {/* Message bubble */}
                  <div
                    className={`rounded-2xl px-4 py-3 shadow-sm ${
                      message.role === "user"
                        ? "bg-blue-500 text-white"
                        : "bg-white text-gray-800 border border-gray-200"
                    }`}
                  >
                    <div className="text-sm leading-relaxed">{message.content}</div>
                    <div
                      className={`text-xs mt-2 ${
                        message.role === "user" ? "text-blue-100" : "text-gray-400"
                      }`}
                    >
                      {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
          
          {isGenerating && (
            <div className="flex justify-start">
              <div className="flex items-start space-x-3">
                <div className="w-8 h-8 bg-gray-100 rounded-full flex items-center justify-center flex-shrink-0">
                  <svg className="w-4 h-4 text-gray-600" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M3 3a1 1 0 000 2v8a2 2 0 002 2h2.586l-1.293 1.293a1 1 0 101.414 1.414L10 15.414l2.293 2.293a1 1 0 001.414-1.414L12.414 15H15a2 2 0 002-2V5a1 1 0 100-2H3zm11.707 4.707a1 1 0 00-1.414-1.414L10 9.586 8.707 8.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                </div>
                <div className="bg-white border border-gray-200 rounded-2xl px-4 py-3 shadow-sm">
                  <div className="flex items-center space-x-2">
                    <div className="flex space-x-1">
                      <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce"></div>
                      <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                      <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                    </div>
                    <span className="text-sm text-gray-600">Generating your diagram...</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Professional Input Area */}
        <div className="bg-white border-t border-gray-200 p-4 flex-shrink-0">
          <div className="flex items-end space-x-3">
            <div className="flex-1">
              <div className="relative">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyPress={(e) => e.key === "Enter" && !e.shiftKey && sendChatMessage()}
                  placeholder={
                    chatMessages.length === 0 
                      ? "Describe the diagram you want to create..." 
                      : "Ask for changes or refinements..."
                  }
                  className="w-full border border-gray-300 rounded-xl px-4 py-3 pr-12 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all shadow-sm resize-none placeholder-gray-400"
                  disabled={isGenerating}
                />
                <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                  <kbd className="hidden sm:inline-block px-2 py-1 text-xs font-semibold text-gray-500 bg-gray-100 border border-gray-300 rounded">
                    ⏎
                  </kbd>
                </div>
              </div>
            </div>
            <button
              onClick={sendChatMessage}
              disabled={isGenerating || !chatInput.trim()}
              className="bg-blue-500 hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed text-white px-6 py-3 rounded-xl text-sm font-semibold transition-all shadow-sm hover:shadow-md focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
            >
              {isGenerating ? (
                <svg className="w-4 h-4 animate-spin" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
              ) : (
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                </svg>
              )}
            </button>
            {chatMessages.length > 0 && (
              <button
                onClick={clearChat}
                className="bg-gray-100 hover:bg-gray-200 text-gray-700 px-4 py-3 rounded-xl text-sm font-medium transition-all border border-gray-300 hover:border-gray-400"
                title="Clear conversation"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </button>
            )}
          </div>
          <div className="mt-2 text-xs text-gray-500 px-1">
            {apiKey ? (
              "Ready to generate diagrams • Press Enter to send"
            ) : (
              <span className="text-amber-600">⚠️ OpenAI API key required in .env file</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default GenAI; 