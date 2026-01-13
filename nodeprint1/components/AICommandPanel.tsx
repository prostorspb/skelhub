
import React, { useState, useRef, useEffect } from 'react';
import { useStore } from '../store';
import { Sparkles, Send, Loader2, X } from 'lucide-react';

// MiniMax API - uses base path from Vite config
const getApiUrl = () => {
  const base = import.meta.env.BASE_URL || '/';
  return `${base}api/minimax/v1/messages`.replace(/\/+/g, '/').replace(':/', '://');
};
const MINIMAX_API_URL = getApiUrl();
const MINIMAX_MODEL = 'MiniMax-M2.1';

interface AINode {
  id: string;
  position: [number, number, number];
}

interface AIEdge {
  fromNode: string;
  toNode: string;
}

interface AIResponse {
  nodes: AINode[];
  edges: AIEdge[];
}

const AICommandPanel: React.FC = () => {
  const { activeTool, setTool, setGraph, t, language } = useStore();
  const T = t().ai_panel;
  const [prompt, setPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (activeTool === 'ai') {
      inputRef.current?.focus();
    }
  }, [activeTool]);

  if (activeTool !== 'ai') return null;

  const handleGenerate = async () => {
    if (!prompt.trim() || isGenerating) return;

    setIsGenerating(true);
    setError(null);

    try {
      const systemPrompt = `You are a 3D FRAME STRUCTURE generator for CAD software.
You create WIREFRAME skeletons (nodes connected by edges), NOT solid objects.

CRITICAL RULES:
1. ALL nodes MUST be connected - no isolated/floating parts
2. Structure must be ONE connected piece (every node reachable from any other)
3. Default size: 100x100x100mm (if user doesn't specify dimensions)
4. Center at [0,0,0], Y-axis pointing UP
5. Units: millimeters (mm)

COMMON STRUCTURES:
- CUBE/BOX: 8 nodes (corners) + 12 edges (4 bottom + 4 top + 4 vertical)
- PYRAMID: 5 nodes (4 base + 1 apex) + 8 edges (4 base + 4 to apex)
- TETRAHEDRON: 4 nodes + 6 edges (all nodes connected to each other)
- PRISM: 6 nodes + 9 edges (2 triangles + 3 vertical)

CUBE EXAMPLE (100mm):
Nodes: [-50,0,-50], [50,0,-50], [50,0,50], [-50,0,50] (bottom)
       [-50,100,-50], [50,100,-50], [50,100,50], [-50,100,50] (top)
Edges: 4 bottom edges + 4 top edges + 4 VERTICAL edges connecting corners

IMPORTANT: Respond ONLY with valid JSON:
{
  "nodes": [{"id": "n1", "position": [x, y, z]}],
  "edges": [{"fromNode": "n1", "toNode": "n2"}]
}`;

      const userMessage = `Generate a 3D frame structure for: ${prompt}`;

      const response = await fetch(MINIMAX_API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: MINIMAX_MODEL,
          max_tokens: 4096,
          system: systemPrompt,
          messages: [
            { role: 'user', content: userMessage }
          ]
        })
      });

      if (!response.ok) {
        throw new Error(`API error: ${response.status}`);
      }

      const result = await response.json();

      // Extract text content from MiniMax response (Anthropic format)
      let textContent = '';
      if (result.content && Array.isArray(result.content)) {
        const textBlock = result.content.find((block: any) => block.type === 'text');
        if (textBlock) {
          textContent = textBlock.text;
        }
      }

      if (!textContent) {
        throw new Error('No text content in response');
      }

      // Parse JSON from response (may be wrapped in markdown code block)
      let jsonStr = textContent;
      const jsonMatch = textContent.match(/```(?:json)?\s*([\s\S]*?)```/);
      if (jsonMatch) {
        jsonStr = jsonMatch[1].trim();
      }

      const data: AIResponse = JSON.parse(jsonStr);

      if (data.nodes && data.edges && data.nodes.length > 0) {
        setGraph(data.nodes, data.edges);
        setPrompt('');
        setTool('select');
      } else {
        throw new Error('Invalid format: missing nodes or edges');
      }
    } catch (err: any) {
      console.error('AI Generation error:', err);
      setError(T.error);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="absolute bottom-24 left-1/2 -translate-x-1/2 w-full max-w-xl px-6 z-50">
      <div className="bg-slate-900/90 backdrop-blur-2xl border border-white/20 p-2 rounded-[24px] shadow-2xl overflow-hidden ring-4 ring-blue-500/20">
        <div className="flex items-center gap-2 px-4 py-3">
          <div className="bg-blue-600 p-2 rounded-xl text-white animate-pulse">
            <Sparkles size={18} />
          </div>
          <input
            ref={inputRef}
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleGenerate()}
            placeholder={T.placeholder}
            className="flex-1 bg-transparent border-none outline-none text-white font-bold placeholder:text-slate-500 text-sm"
            disabled={isGenerating}
          />
          <button
            onClick={() => setTool('select')}
            className="text-slate-500 hover:text-white transition-colors"
          >
            <X size={18} />
          </button>
          <button
            onClick={handleGenerate}
            disabled={isGenerating || !prompt.trim()}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-black text-xs transition-all ${
              isGenerating || !prompt.trim()
                ? 'bg-slate-800 text-slate-600'
                : 'bg-white text-slate-900 hover:bg-blue-50 hover:scale-105 active:scale-95'
            }`}
          >
            {isGenerating ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <Send size={16} />
            )}
            {isGenerating ? T.generating : T.create}
          </button>
        </div>

        {error && (
          <div className="px-4 pb-3 text-red-400 text-[10px] font-bold uppercase tracking-widest text-center animate-bounce">
            {error}
          </div>
        )}

        {isGenerating && (
          <div className="px-4 pb-3">
             <div className="w-full bg-slate-800 h-1 rounded-full overflow-hidden">
                <div className="bg-blue-500 h-full w-1/3 animate-[loading_1.5s_infinite_ease-in-out]" />
             </div>
             <style>{`
                @keyframes loading {
                  0% { transform: translateX(-100%); }
                  100% { transform: translateX(300%); }
                }
             `}</style>
          </div>
        )}
      </div>
    </div>
  );
};

export default AICommandPanel;
