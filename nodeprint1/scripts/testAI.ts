/**
 * Test AI Frame Generation with MiniMax API
 */

const MINIMAX_API_URL = 'https://api.minimax.io/anthropic/v1/messages';
const MINIMAX_API_KEY = 'sk-cp-ZZffB7JqBixXuE3Os_zHG-_lNhWNZPOW1kq37ZpXoEvEcHUuqABdV2wG-mFFcGsd8gR6gwImgAr-NQSH9fow8reuRkQ6Iky7gazzWNctD4_DKF-FnlWQc_Q';
const MINIMAX_MODEL = 'MiniMax-M2.1';

const SYSTEM_PROMPT = `You are a 3D FRAME STRUCTURE generator for CAD software.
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

interface TestCase {
  name: string;
  prompt: string;
  expectedNodes: number;
  expectedEdges: number;
}

const TEST_CASES: TestCase[] = [
  { name: 'Cube', prompt: 'cube', expectedNodes: 8, expectedEdges: 12 },
  { name: 'Pyramid', prompt: 'pyramid', expectedNodes: 5, expectedEdges: 8 },
  { name: 'Tetrahedron', prompt: 'tetrahedron', expectedNodes: 4, expectedEdges: 6 },
];

async function testAIGeneration(testCase: TestCase) {
  console.log(`\n🧪 Testing: "${testCase.prompt}"...`);

  try {
    const response = await fetch(MINIMAX_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': MINIMAX_API_KEY,
      },
      body: JSON.stringify({
        model: MINIMAX_MODEL,
        max_tokens: 4096,
        system: SYSTEM_PROMPT,
        messages: [
          { role: 'user', content: `Generate a 3D frame structure for: ${testCase.prompt}` }
        ]
      })
    });

    if (!response.ok) {
      console.log(`   ❌ API Error: ${response.status}`);
      return false;
    }

    const result = await response.json();

    // Extract text content
    let textContent = '';
    if (result.content && Array.isArray(result.content)) {
      const textBlock = result.content.find((block: any) => block.type === 'text');
      if (textBlock) {
        textContent = textBlock.text;
      }
    }

    // Parse JSON
    let jsonStr = textContent;
    const jsonMatch = textContent.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (jsonMatch) {
      jsonStr = jsonMatch[1].trim();
    }

    const data = JSON.parse(jsonStr);
    const nodes = data.nodes?.length || 0;
    const edges = data.edges?.length || 0;

    // Check connectivity
    const nodeIds = new Set(data.nodes.map((n: any) => n.id));
    const connectedNodes = new Set<string>();
    data.edges.forEach((e: any) => {
      connectedNodes.add(e.fromNode);
      connectedNodes.add(e.toNode);
    });
    const allConnected = data.nodes.every((n: any) => connectedNodes.has(n.id));

    const nodesOk = nodes === testCase.expectedNodes;
    const edgesOk = edges === testCase.expectedEdges;

    console.log(`   Nodes: ${nodes} (expected ${testCase.expectedNodes}) ${nodesOk ? '✅' : '❌'}`);
    console.log(`   Edges: ${edges} (expected ${testCase.expectedEdges}) ${edgesOk ? '✅' : '❌'}`);
    console.log(`   All connected: ${allConnected ? '✅' : '❌'}`);

    if (!allConnected) {
      const isolated = data.nodes.filter((n: any) => !connectedNodes.has(n.id));
      console.log(`   ⚠️  Isolated nodes: ${isolated.map((n: any) => n.id).join(', ')}`);
    }

    return nodesOk && edgesOk && allConnected;

  } catch (err) {
    console.log(`   ❌ Error: ${err}`);
    return false;
  }
}

async function main() {
  console.log('🔧 AI Frame Generation Test Suite\n');
  console.log('Testing with improved prompt...');

  let passed = 0;
  let total = TEST_CASES.length;

  for (const testCase of TEST_CASES) {
    const success = await testAIGeneration(testCase);
    if (success) passed++;
  }

  console.log(`\n📊 Results: ${passed}/${total} passed`);

  if (passed === total) {
    console.log('✨ All tests passed!');
  } else {
    console.log('⚠️  Some tests failed');
  }
}

main();
