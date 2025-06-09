# 🎨 Turify Diagrams

**Transform your ideas into beautiful diagrams with the power of AI** ✨

[![Open Source](https://img.shields.io/badge/Open%20Source-💚-brightgreen)](https://github.com/your-repo/turify-diagram)
[![Contributors Welcome](https://img.shields.io/badge/Contributors-Welcome-blue)](#contributing)
[![AI Powered](https://img.shields.io/badge/AI%20Powered-🤖-purple)](https://openai.com)
[![Built with Next.js](https://img.shields.io/badge/Built%20with-Next.js%2015-black)](https://nextjs.org)

Turify Diagram is an open-source tool that revolutionizes diagram creation by combining the power of **AI-driven natural language processing** with the beautiful hand-drawn aesthetics of **Excalidraw**. Simply describe what you want to visualize, and watch as AI generates professional diagrams instantly.

![Turify Diagram Main Interface](public/images/Turify_diagram_main.png)

## 🚀 Key Features

- 🤖 **AI-Powered Generation**: Describe your diagram in plain English - let AI do the rest
- 🎨 **Beautiful Hand-Drawn Style**: Powered by Excalidraw's signature aesthetic
- 📊 **Multiple Diagram Types**: Flowcharts, sequence diagrams, class diagrams, ER diagrams, and more
- ⚡ **Real-Time Conversion**: Mermaid syntax to Excalidraw in seconds
- 🔧 **Highly Customizable**: Adjust colors, fonts, and styles to match your brand
- 🌐 **100% Open Source**: Free forever, community-driven development

## 💡 How It Works

### 1. **Describe Your Vision**
Tell Turify what you want to create using natural language:

*"Create a user authentication flow with login, registration, password reset, and email verification"*

![Example Generation](public/images/Turify_diagram_example.png)

### 2. **AI Creates the Diagram**
Our AI understands your requirements and generates perfect Mermaid syntax automatically.

### 3. **Customize & Export**
Fine-tune your diagram with Excalidraw's powerful editing tools, then export in multiple formats.

![Customization Example](public/images/Turify_diagram_example_adjust.png)

## 🛠️ Quick Start

### Prerequisites
- Node.js 18+ 
- pnpm (recommended) or npm

### Installation

```bash
# Clone the repository
git clone https://github.com/your-username/turify-diagram.git
cd turify-diagram

# Install dependencies
pnpm install

# Set up environment variables (see below)
cp example.env .env.local

# Start development server
pnpm run dev
```

Open [http://localhost:3000](http://localhost:3000) to see Turify Diagram in action! 🎉

### Environment Setup

To enable AI-powered diagram generation, you'll need an OpenAI API key:

1. Get your API key from [OpenAI Platform](https://platform.openai.com/api-keys)
2. Copy `example.env` to `.env.local`
3. Add your API key to the environment file
4. Restart the development server

## 🎯 Example Use Cases

### Business Processes
*"Show me a customer onboarding workflow with document upload, verification, and approval steps"*

### Software Architecture
*"Create a microservices diagram for an e-commerce platform with user service, product service, payment service, and API gateway"*

### Database Design
*"Design an entity relationship diagram for a social media app with users, posts, comments, and likes"*

### User Experience
*"Generate a user journey map for a mobile banking app from login to money transfer"*

## 🏗️ Technology Stack

- **⚡ Next.js 15** - Modern React framework with App Router
- **🤖 OpenAI GPT-4** - Advanced AI for natural language understanding
- **🎨 Excalidraw 0.18.0** - Hand-drawn style diagramming
- **📊 Mermaid.js** - Diagram syntax and parsing
- **🎭 TailwindCSS v4** - Utility-first styling
- **📦 TypeScript** - Type-safe development

## 🤝 Contributing

We believe in the power of community! Turify Diagram is **open source** and welcomes contributors of all skill levels.

### How to Contribute

1. **🍴 Fork the repository**
2. **🌟 Create a feature branch** (`git checkout -b feature/amazing-feature`)
3. **💻 Make your changes**
4. **✅ Add tests** if applicable
5. **📝 Commit your changes** (`git commit -m 'Add amazing feature'`)
6. **🚀 Push to the branch** (`git push origin feature/amazing-feature`)
7. **🎉 Open a Pull Request**

### Areas Where We Need Help

- 🎨 **UI/UX Design** - Make Turify even more beautiful
- 🤖 **AI Prompts** - Improve diagram generation accuracy
- 📊 **New Diagram Types** - Add support for more Mermaid diagram types
- 🌐 **Internationalization** - Help translate to other languages
- 📚 **Documentation** - Improve guides and tutorials
- 🐛 **Bug Fixes** - Help make Turify more stable
- ⚡ **Performance** - Optimize for speed and efficiency

### Development Commands

```bash
# Development
pnpm run dev          # Start development server
pnpm run build        # Build for production
pnpm run start        # Start production server
pnpm run lint         # Run ESLint
pnpm run type-check   # Check TypeScript types
```

## 📖 API Reference

### Basic Usage

```typescript
import { parseMermaidToExcalidraw } from "@excalidraw/mermaid-to-excalidraw";

const { elements, files } = await parseMermaidToExcalidraw(
  diagramDefinition,
  {
    themeVariables: {
      fontSize: "20px",
    },
  }
);
```

### Configuration Options

```typescript
interface MermaidConfig {
  startOnLoad?: boolean;           // Auto-start diagram rendering
  flowchart?: {
    curve?: "linear" | "basis";    // Flowchart curve style
  };
  themeVariables?: {
    fontSize?: string;             // Font size for text elements
  };
  maxEdges?: number;               // Maximum edges to render (default: 500)
  maxTextSize?: number;            // Maximum text size (default: 50000)
}
```

## 📄 License

This project is licensed under the **MIT License** - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- **Excalidraw Team** - For the amazing hand-drawn diagramming library
- **Mermaid.js** - For the powerful diagram syntax
- **OpenAI** - For enabling AI-powered diagram generation
- **All Contributors** - For making Turify Diagram better every day

## 📞 Support & Community

- 🐛 **Bug Reports**: [GitHub Issues](https://github.com/your-username/turify-diagram/issues)
- 💡 **Feature Requests**: [GitHub Discussions](https://github.com/your-username/turify-diagram/discussions)
- 💬 **Community Chat**: [Discord Server](https://discord.gg/your-server)
- 📧 **Email**: turify@yourdomain.com

---

<div align="center">

**⭐ Star this repo if you find it useful! ⭐**

Made with ❤️ by the open source community

[Get Started](https://github.com/your-username/turify-diagram) • [Documentation](https://docs.turify.com) • [Live Demo](https://turify-diagram.vercel.app)

</div>
