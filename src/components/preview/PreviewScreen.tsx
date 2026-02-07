/**
 * PreviewScreen Component
 *
 * Read-only preview mode for shared projects.
 * Accessed via /preview/{shareId} URL.
 * Shows 3D viewport without editing tools.
 */

import { useEffect, useState, useMemo } from 'react';
import { Box, Eye, Copy, AlertCircle } from 'lucide-react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera, Environment } from '@react-three/drei';
import { useProjectsStore } from '../../stores/projectsStore';
import { useProjectStore } from '../../stores/projectStore';
import { useUIStore } from '../../stores/uiStore';
import { GroundPlane } from '../viewport';
import type { ProjectData, Node, Edge } from '../../types';
import * as THREE from 'three';

interface PreviewScreenProps {
  shareId: string;
}

// Simple edge mesh for preview
function PreviewEdgeMesh({
  fromNode,
  toNode,
  diameter = 6,
}: {
  edge: Edge;
  fromNode: Node;
  toNode: Node;
  diameter?: number;
}) {
  const from = new THREE.Vector3(...fromNode.position);
  const to = new THREE.Vector3(...toNode.position);
  const direction = to.clone().sub(from);
  const length = direction.length();
  const midpoint = from.clone().add(to).multiplyScalar(0.5);

  const geometry = useMemo(() => {
    return new THREE.CylinderGeometry(diameter / 2, diameter / 2, length, 16);
  }, [diameter, length]);

  // Calculate rotation to align cylinder with edge direction
  const quaternion = useMemo(() => {
    const up = new THREE.Vector3(0, 1, 0);
    const dir = direction.clone().normalize();
    return new THREE.Quaternion().setFromUnitVectors(up, dir);
  }, [direction]);

  return (
    <mesh position={midpoint} quaternion={quaternion} geometry={geometry}>
      <meshStandardMaterial color="#94a3b8" metalness={0.3} roughness={0.7} />
    </mesh>
  );
}

// Simple connector mesh for preview
function PreviewConnectorMesh({
  node,
}: {
  node: Node;
  edges: Edge[];
  allNodes: Record<string, Node>;
}) {
  const geometry = useMemo(() => {
    // Create a simple sphere for the connector
    const radius = 8;
    return new THREE.SphereGeometry(radius, 16, 16);
  }, []);

  return (
    <mesh position={node.position} geometry={geometry}>
      <meshStandardMaterial color="#6366f1" metalness={0.4} roughness={0.6} />
    </mesh>
  );
}

export function PreviewScreen({ shareId }: PreviewScreenProps) {
  const language = useUIStore((s) => s.language);
  const theme = useUIStore((s) => s.theme);
  const setActiveModule = useUIStore((s) => s.setActiveModule);

  const getProjectByShareId = useProjectsStore((s) => s.getProjectByShareId);
  const createNewProject = useProjectsStore((s) => s.createProject);
  const loadFromProjectData = useProjectStore((s) => s.loadFromProjectData);

  const [projectData, setProjectData] = useState<ProjectData | null>(null);
  const [projectName, setProjectName] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const isDark = theme === 'dark';

  // Load project by share ID
  useEffect(() => {
    const result = getProjectByShareId(shareId);
    if (result) {
      setProjectData(result.data);
      setProjectName(result.metadata.name);
    } else {
      setError(language === 'ru' ? 'Проект не найден' : 'Project not found');
    }
  }, [shareId, getProjectByShareId, language]);

  // Copy link to clipboard
  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  // Open in editor (create a copy)
  const handleOpenInEditor = () => {
    if (!projectData) return;

    // Create a new project with the data
    const newId = createNewProject(`${projectName} (Copy)`);
    if (newId) {
      loadFromProjectData({ ...projectData, id: newId, name: `${projectName} (Copy)` });
      setActiveModule('frame');
    }
  };

  // Theme classes
  const bgMain = isDark ? 'bg-slate-900' : 'bg-slate-100';
  const bgPanel = isDark ? 'bg-slate-800' : 'bg-white';
  const textPrimary = isDark ? 'text-white' : 'text-slate-900';
  const textSecondary = isDark ? 'text-slate-400' : 'text-slate-500';
  const borderColor = isDark ? 'border-slate-700' : 'border-slate-200';

  const T = {
    preview: language === 'ru' ? 'Превью' : 'Preview',
    readOnly: language === 'ru' ? 'Только просмотр' : 'Read-only',
    copyLink: language === 'ru' ? 'Скопировать ссылку' : 'Copy Link',
    copied: language === 'ru' ? 'Скопировано!' : 'Copied!',
    openInEditor: language === 'ru' ? 'Открыть в редакторе' : 'Open in Editor',
    createsCopy: language === 'ru' ? 'Создаст копию' : 'Creates a copy',
    notFound: language === 'ru' ? 'Проект не найден' : 'Project not found',
    notFoundDesc: language === 'ru'
      ? 'Проект мог быть удалён или ссылка неверна'
      : 'The project may have been deleted or the link is invalid',
    nodes: language === 'ru' ? 'узлов' : 'nodes',
    edges: language === 'ru' ? 'рёбер' : 'edges',
  };

  // Error state
  if (error) {
    return (
      <div className={`w-full h-full ${bgMain} flex items-center justify-center`}>
        <div className={`${bgPanel} rounded-2xl p-8 border ${borderColor} text-center max-w-md`}>
          <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <h2 className={`text-xl font-bold ${textPrimary} mb-2`}>{T.notFound}</h2>
          <p className={`${textSecondary} mb-6`}>{T.notFoundDesc}</p>
          <button
            onClick={() => setActiveModule('create')}
            className="px-6 py-2 bg-blue-600 text-white rounded-xl font-bold hover:bg-blue-700 transition-colors"
          >
            {language === 'ru' ? 'Создать проект' : 'Create Project'}
          </button>
        </div>
      </div>
    );
  }

  // Loading state
  if (!projectData) {
    return (
      <div className={`w-full h-full ${bgMain} flex items-center justify-center`}>
        <div className="animate-pulse">
          <Box className="w-12 h-12 text-blue-500 mx-auto" />
        </div>
      </div>
    );
  }

  const nodeCount = Object.keys(projectData.nodes).length;
  const edgeCount = Object.keys(projectData.edges).length;

  return (
    <div className={`w-full h-full ${bgMain} flex flex-col`}>
      {/* Header */}
      <div className={`${bgPanel} border-b ${borderColor} px-6 py-4 flex items-center justify-between`}>
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-blue-700 rounded-xl flex items-center justify-center">
            <Box className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className={`font-bold ${textPrimary}`}>{projectName}</h1>
            <div className={`flex items-center gap-3 text-xs ${textSecondary}`}>
              <span className="flex items-center gap-1">
                <Eye size={12} />
                {T.preview} ({T.readOnly})
              </span>
              <span>{nodeCount} {T.nodes}</span>
              <span>{edgeCount} {T.edges}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleCopyLink}
            className={`flex items-center gap-2 px-4 py-2 ${bgPanel} border ${borderColor} rounded-xl text-sm font-medium ${textSecondary} hover:border-blue-500 hover:text-blue-500 transition-colors`}
          >
            <Copy size={14} />
            {copied ? T.copied : T.copyLink}
          </button>
          <button
            onClick={handleOpenInEditor}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-xl text-sm font-bold hover:bg-blue-700 transition-colors"
            title={T.createsCopy}
          >
            {T.openInEditor}
          </button>
        </div>
      </div>

      {/* Viewport */}
      <div className="flex-1 relative">
        <Canvas
          gl={{ antialias: true, preserveDrawingBuffer: true }}
          shadows
        >
          <PerspectiveCamera makeDefault position={[150, 120, 150]} fov={50} />
          <OrbitControls
            enablePan
            enableZoom
            enableRotate
            minDistance={50}
            maxDistance={500}
            target={[0, 0, 0]}
          />

          {/* Lighting */}
          <ambientLight intensity={0.4} />
          <directionalLight
            position={[50, 100, 50]}
            intensity={0.8}
            castShadow
            shadow-mapSize={[2048, 2048]}
          />
          <directionalLight position={[-50, 50, -50]} intensity={0.3} />

          <Environment preset="studio" background={false} />

          {/* Ground */}
          <GroundPlane />

          {/* Edges */}
          {Object.entries(projectData.edges).map(([edgeId, edge]) => {
            const fromNode = projectData.nodes[edge.fromNode];
            const toNode = projectData.nodes[edge.toNode];
            if (!fromNode || !toNode) return null;

            return (
              <PreviewEdgeMesh
                key={edgeId}
                edge={edge}
                fromNode={fromNode}
                toNode={toNode}
              />
            );
          })}

          {/* Connectors */}
          {Object.entries(projectData.nodes).map(([nodeId, node]) => {
            // Get connected edges
            const connectedEdges = Object.values(projectData.edges)
              .filter((e) => e.fromNode === nodeId || e.toNode === nodeId);

            if (connectedEdges.length < 2) return null;

            return (
              <PreviewConnectorMesh
                key={`connector-${nodeId}`}
                node={node}
                edges={connectedEdges}
                allNodes={projectData.nodes}
              />
            );
          })}
        </Canvas>
      </div>
    </div>
  );
}
