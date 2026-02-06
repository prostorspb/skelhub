/**
 * Engine Switcher Components
 *
 * Provides conditional rendering between local and engine components
 * based on feature flags. This enables gradual migration to @nodeprint/engine.
 *
 * Usage:
 *   import { SwitchableNodeMesh, SwitchableEdgeMesh } from './EngineSwitcher';
 *
 * Feature flags:
 *   - USE_ENGINE_NODE_MESH: Switch NodeMesh to engine
 *   - USE_ENGINE_EDGE_MESH: Switch EdgeMesh to engine
 *   - USE_ENGINE_REINFORCEMENT_TOOL: Switch ReinforcementTool to engine
 */

import { getFlag } from '../../config/featureFlags';
import type { Node, Edge } from '../../types';
import type { RodProfile } from '../../stores/projectStore';

// Local components
import { NodeMesh as LocalNodeMesh } from './NodeMesh';
import { EdgeMesh as LocalEdgeMesh } from './EdgeMesh';
import { ReinforcementTool as LocalReinforcementTool } from './ReinforcementTool';

// Engine components (lazy loaded to avoid bundle bloat when not used)
import {
  NodeMesh as EngineNodeMesh,
  EdgeMesh as EngineEdgeMesh,
  ReinforcementTool as EngineReinforcementTool,
} from '@nodeprint/engine';

// ============================================
// NodeMesh Switcher
// ============================================

interface NodeMeshProps {
  node: Node;
}

export function SwitchableNodeMesh({ node }: NodeMeshProps) {
  if (getFlag('USE_ENGINE_NODE_MESH') && getFlag('USE_ENGINE_PROVIDER')) {
    return <EngineNodeMesh node={node} />;
  }
  return <LocalNodeMesh node={node} />;
}

// ============================================
// EdgeMesh Switcher
// ============================================

interface EdgeMeshProps {
  edge: Edge;
  fromNode: Node;
  toNode: Node;
  profile?: RodProfile;
}

export function SwitchableEdgeMesh({ edge, fromNode, toNode, profile }: EdgeMeshProps) {
  if (getFlag('USE_ENGINE_EDGE_MESH') && getFlag('USE_ENGINE_PROVIDER')) {
    return <EngineEdgeMesh edge={edge} fromNode={fromNode} toNode={toNode} profile={profile} />;
  }
  return <LocalEdgeMesh edge={edge} fromNode={fromNode} toNode={toNode} profile={profile} />;
}

// ============================================
// ReinforcementTool Switcher
// ============================================

export function SwitchableReinforcementTool() {
  if (getFlag('USE_ENGINE_REINFORCEMENT_TOOL') && getFlag('USE_ENGINE_PROVIDER')) {
    return <EngineReinforcementTool />;
  }
  return <LocalReinforcementTool />;
}
