/**
 * AI Service
 *
 * Handles LLM API calls for frame generation.
 * Uses MiniMax API (Anthropic-compatible format).
 */

// API configuration
const getApiUrl = () => {
  const base = import.meta.env.BASE_URL || '/';
  return `${base}api/minimax/v1/messages`.replace(/\/+/g, '/').replace(':/', '://');
};

const MINIMAX_API_URL = getApiUrl();
const MINIMAX_MODEL = 'MiniMax-M2.1';

export interface AINode {
  id: string;
  position: [number, number, number];
}

export interface AIEdge {
  fromNode: string;
  toNode: string;
}

export interface AIFrameResponse {
  nodes: AINode[];
  edges: AIEdge[];
}

export interface ClarificationQuestion {
  question: string;
  fieldType: 'select' | 'number' | 'text';
  options: Array<{ label: string; value: string }>;
}

export interface AIAnalysisResponse {
  needsClarification: boolean;
  clarifications: ClarificationQuestion[];
  directFrame?: AIFrameResponse;
}

// System prompt for frame generation
const FRAME_GENERATION_PROMPT = `You are a 3D FRAME STRUCTURE generator for CAD software.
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

/**
 * Generate a frame structure from a text prompt
 */
export async function generateFrameFromPrompt(
  prompt: string,
  clarifiedAnswers?: Record<string, string>
): Promise<AIFrameResponse> {
  let userMessage = `Generate a 3D frame structure for: ${prompt}`;

  if (clarifiedAnswers && Object.keys(clarifiedAnswers).length > 0) {
    userMessage += '\n\nUser specifications:\n';
    for (const [key, value] of Object.entries(clarifiedAnswers)) {
      userMessage += `- ${key}: ${value}\n`;
    }
  }

  const response = await fetch(MINIMAX_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: MINIMAX_MODEL,
      max_tokens: 4096,
      system: FRAME_GENERATION_PROMPT,
      messages: [{ role: 'user', content: userMessage }],
    }),
  });

  if (!response.ok) {
    throw new Error(`API error: ${response.status}`);
  }

  const result = await response.json();

  // Extract text content from MiniMax response (Anthropic format)
  let textContent = '';
  if (result.content && Array.isArray(result.content)) {
    const textBlock = result.content.find((block: { type: string }) => block.type === 'text');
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

  const data: AIFrameResponse = JSON.parse(jsonStr);

  if (!data.nodes || !data.edges || data.nodes.length === 0) {
    throw new Error('Invalid format: missing nodes or edges');
  }

  // Validate connectivity
  validateConnectivity(data);

  return data;
}

/**
 * Validate that all nodes are connected (no isolated parts)
 */
function validateConnectivity(frame: AIFrameResponse): void {
  if (frame.nodes.length === 0) return;

  const nodeIds = new Set(frame.nodes.map((n) => n.id));
  const adjacency = new Map<string, Set<string>>();

  // Build adjacency list
  for (const node of frame.nodes) {
    adjacency.set(node.id, new Set());
  }

  for (const edge of frame.edges) {
    if (nodeIds.has(edge.fromNode) && nodeIds.has(edge.toNode)) {
      adjacency.get(edge.fromNode)?.add(edge.toNode);
      adjacency.get(edge.toNode)?.add(edge.fromNode);
    }
  }

  // BFS to find all connected nodes
  const visited = new Set<string>();
  const queue = [frame.nodes[0].id];
  visited.add(frame.nodes[0].id);

  while (queue.length > 0) {
    const current = queue.shift()!;
    const neighbors = adjacency.get(current) || new Set();

    for (const neighbor of neighbors) {
      if (!visited.has(neighbor)) {
        visited.add(neighbor);
        queue.push(neighbor);
      }
    }
  }

  if (visited.size !== nodeIds.size) {
    const isolated = frame.nodes.filter((n) => !visited.has(n.id));
    console.warn(
      `Frame has ${isolated.length} isolated nodes:`,
      isolated.map((n) => n.id)
    );
  }
}

/**
 * Check if API is available
 */
export async function checkAIAvailability(): Promise<boolean> {
  try {
    // Simple health check - try to reach the endpoint
    const response = await fetch(MINIMAX_API_URL, {
      method: 'OPTIONS',
    });
    return response.ok || response.status === 405; // 405 = method not allowed is OK
  } catch {
    return false;
  }
}
