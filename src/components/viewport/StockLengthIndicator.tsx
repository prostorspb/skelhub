/**
 * StockLengthIndicator
 *
 * Visual indicator showing stock length suggestions for edges.
 * Displays:
 * - Current length vs suggested stock length
 * - Difference and action (extend/shorten)
 * - Quick action buttons to apply stock length
 */

import { useMemo, useState } from 'react';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { useProjectStore } from '../../stores/projectStore';
import { useConstraintStore } from '../../stores/constraintStore';
import {
  getStockSuggestions,
  formatStockLength,
  type StockSuggestion,
} from '../../services/stockLengthService';

interface EdgeStockIndicatorProps {
  suggestion: StockSuggestion;
  midpoint: THREE.Vector3;
  onApply: (edgeId: string, targetLength: number) => void;
}

function EdgeStockIndicator({ suggestion, midpoint, onApply }: EdgeStockIndicatorProps) {
  const [hovered, setHovered] = useState(false);

  const { action, difference, percentDiff, suggestedStock, currentLength, edgeId } = suggestion;

  // Color based on action
  const color = action === 'exact' ? '#22c55e' : action === 'extend' ? '#3b82f6' : '#f59e0b';
  const bgColor =
    action === 'exact'
      ? 'rgba(34, 197, 94, 0.1)'
      : action === 'extend'
      ? 'rgba(59, 130, 246, 0.1)'
      : 'rgba(245, 158, 11, 0.1)';

  const icon = action === 'exact' ? '✓' : action === 'extend' ? '↔' : '↕';
  const actionText =
    action === 'exact' ? 'Matches stock' : action === 'extend' ? 'Extend' : 'Shorten';

  return (
    <Html position={midpoint} center style={{ pointerEvents: hovered ? 'auto' : 'none' }}>
      <div
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '4px',
          padding: hovered ? '8px 12px' : '4px 8px',
          background: hovered ? 'rgba(255, 255, 255, 0.98)' : 'rgba(255, 255, 255, 0.9)',
          backdropFilter: 'blur(8px)',
          borderRadius: hovered ? '10px' : '6px',
          border: `2px solid ${color}`,
          boxShadow: hovered ? '0 4px 12px rgba(0,0,0,0.15)' : '0 2px 4px rgba(0,0,0,0.1)',
          transition: 'all 0.15s ease',
          cursor: 'pointer',
          minWidth: hovered ? '140px' : 'auto',
        }}
      >
        {/* Compact view */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
          }}
        >
          <span style={{ color, fontSize: '14px' }}>{icon}</span>
          <span style={{ color: '#1e293b', fontWeight: 600, fontSize: '11px' }}>
            {formatStockLength(suggestedStock)}
          </span>
          {action !== 'exact' && (
            <span
              style={{
                fontSize: '10px',
                color: color,
                fontWeight: 500,
                padding: '1px 4px',
                borderRadius: '3px',
                background: bgColor,
              }}
            >
              {difference > 0 ? '+' : ''}
              {difference.toFixed(1)}mm
            </span>
          )}
        </div>

        {/* Expanded view */}
        {hovered && action !== 'exact' && (
          <>
            <div
              style={{
                width: '100%',
                borderTop: '1px solid #e2e8f0',
                paddingTop: '6px',
                marginTop: '2px',
              }}
            >
              <div style={{ fontSize: '10px', color: '#64748b', marginBottom: '4px' }}>
                Current: {currentLength.toFixed(1)}mm
              </div>
              <div style={{ fontSize: '10px', color: '#64748b', marginBottom: '6px' }}>
                {actionText}: {percentDiff > 0 ? '+' : ''}
                {percentDiff.toFixed(1)}%
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onApply(edgeId, suggestedStock);
                }}
                style={{
                  width: '100%',
                  padding: '4px 8px',
                  background: color,
                  color: 'white',
                  border: 'none',
                  borderRadius: '4px',
                  cursor: 'pointer',
                  fontSize: '10px',
                  fontWeight: 600,
                }}
              >
                Apply {formatStockLength(suggestedStock)}
              </button>
            </div>
          </>
        )}
      </div>
    </Html>
  );
}

interface StockLengthIndicatorProps {
  enabled?: boolean;
  maxExtendPercent?: number;
  maxShortenPercent?: number;
}

export function StockLengthIndicator({
  enabled = true,
  maxExtendPercent = 10,
  maxShortenPercent = 5,
}: StockLengthIndicatorProps) {
  const nodes = useProjectStore((s) => s.nodes);
  const edges = useProjectStore((s) => s.edges);
  const updateNode = useProjectStore((s) => s.updateNode);

  const stockLengthConfig = useConstraintStore((s) => s.stockLengthConfig);

  // Get stock suggestions
  const suggestions = useMemo(() => {
    if (!enabled || !stockLengthConfig.enabled) return [];

    return getStockSuggestions(
      edges,
      nodes,
      stockLengthConfig.stockLengths,
      maxExtendPercent,
      maxShortenPercent
    );
  }, [edges, nodes, stockLengthConfig, enabled, maxExtendPercent, maxShortenPercent]);

  // Calculate edge midpoints
  const indicatorData = useMemo(() => {
    return suggestions
      .filter((s) => s.action !== 'exact') // Only show non-exact matches
      .map((suggestion) => {
        const edge = edges[suggestion.edgeId];
        if (!edge) return null;

        const fromNode = nodes[edge.fromNode];
        const toNode = nodes[edge.toNode];
        if (!fromNode || !toNode) return null;

        const midpoint = new THREE.Vector3(
          (fromNode.position[0] + toNode.position[0]) / 2,
          (fromNode.position[1] + toNode.position[1]) / 2,
          (fromNode.position[2] + toNode.position[2]) / 2
        );

        // Offset slightly above the edge
        midpoint.y += 5;

        return { suggestion, midpoint };
      })
      .filter(Boolean) as Array<{ suggestion: StockSuggestion; midpoint: THREE.Vector3 }>;
  }, [suggestions, edges, nodes]);

  // Handle apply stock length
  const handleApply = (edgeId: string, targetLength: number) => {
    const edge = edges[edgeId];
    if (!edge) return;

    const fromNode = nodes[edge.fromNode];
    const toNode = nodes[edge.toNode];
    if (!fromNode || !toNode) return;

    // Calculate new position for toNode
    const dx = toNode.position[0] - fromNode.position[0];
    const dy = toNode.position[1] - fromNode.position[1];
    const dz = toNode.position[2] - fromNode.position[2];
    const currentLength = Math.sqrt(dx * dx + dy * dy + dz * dz);

    if (currentLength < 0.0001) return;

    const scale = targetLength / currentLength;
    const newPos: [number, number, number] = [
      fromNode.position[0] + dx * scale,
      fromNode.position[1] + dy * scale,
      fromNode.position[2] + dz * scale,
    ];

    updateNode(edge.toNode, { position: newPos });
  };

  if (!enabled || !stockLengthConfig.enabled || !stockLengthConfig.showSuggestion) {
    return null;
  }

  return (
    <>
      {indicatorData.map(({ suggestion, midpoint }) => (
        <EdgeStockIndicator
          key={suggestion.edgeId}
          suggestion={suggestion}
          midpoint={midpoint}
          onApply={handleApply}
        />
      ))}
    </>
  );
}

/**
 * StockLengthPanel - Summary panel showing all non-matching edges
 */
export function StockLengthPanel() {
  const nodes = useProjectStore((s) => s.nodes);
  const edges = useProjectStore((s) => s.edges);
  const stockLengthConfig = useConstraintStore((s) => s.stockLengthConfig);

  const suggestions = useMemo(() => {
    if (!stockLengthConfig.enabled) return [];

    return getStockSuggestions(edges, nodes, stockLengthConfig.stockLengths, 20, 10);
  }, [edges, nodes, stockLengthConfig]);

  const nonExact = suggestions.filter((s) => s.action !== 'exact');
  const exact = suggestions.filter((s) => s.action === 'exact');

  if (!stockLengthConfig.enabled) return null;

  return (
    <div
      style={{
        padding: '12px',
        background: 'rgba(255, 255, 255, 0.95)',
        backdropFilter: 'blur(8px)',
        borderRadius: '10px',
        border: '1px solid #e2e8f0',
        fontSize: '12px',
      }}
    >
      <div style={{ fontWeight: 600, marginBottom: '8px', color: '#1e293b' }}>
        Stock Length Status
      </div>

      <div style={{ display: 'flex', gap: '12px', marginBottom: '8px' }}>
        <div
          style={{
            padding: '4px 8px',
            background: 'rgba(34, 197, 94, 0.1)',
            borderRadius: '4px',
            color: '#166534',
          }}
        >
          <span style={{ fontWeight: 600 }}>{exact.length}</span> matching
        </div>
        <div
          style={{
            padding: '4px 8px',
            background: 'rgba(59, 130, 246, 0.1)',
            borderRadius: '4px',
            color: '#1e40af',
          }}
        >
          <span style={{ fontWeight: 600 }}>{nonExact.length}</span> adjustable
        </div>
      </div>

      {nonExact.length > 0 && (
        <div style={{ color: '#64748b', fontSize: '11px' }}>
          {nonExact.length} edge{nonExact.length > 1 ? 's' : ''} can be adjusted to match stock
          lengths
        </div>
      )}
    </div>
  );
}
