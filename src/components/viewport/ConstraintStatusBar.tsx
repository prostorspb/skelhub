/**
 * ConstraintStatusBar
 *
 * Displays the current constraint system status:
 * - Under-constrained (blue): DOF > 0, geometry can move
 * - Well-constrained (green): DOF = 0, fully defined
 * - Over-constrained (red): Conflicting constraints
 * - Inconsistent (orange): Cannot be solved
 *
 * Uses ConstraintOrchestrator API for:
 * - Accurate DOF calculation
 * - Conflict detection
 * - Redundancy detection
 * - Suggested fixes
 */

import { useState, useMemo } from 'react';
import { useProjectStore } from '../../stores/projectStore';
import { useConstraintStore } from '../../stores/constraintStore';
import { ConstraintOrchestrator } from '../../services';
import type { ConstraintSystemStatus, ConstraintFix } from '../../types/constraints';

interface StatusConfig {
  label: string;
  color: string;
  bgColor: string;
  icon: string;
}

const STATUS_CONFIG: Record<ConstraintSystemStatus, StatusConfig> = {
  'under-constrained': {
    label: 'Under-constrained',
    color: '#3b82f6',
    bgColor: 'rgba(59, 130, 246, 0.1)',
    icon: '◯',
  },
  'well-constrained': {
    label: 'Fully Defined',
    color: '#22c55e',
    bgColor: 'rgba(34, 197, 94, 0.1)',
    icon: '●',
  },
  'over-constrained': {
    label: 'Over-constrained',
    color: '#ef4444',
    bgColor: 'rgba(239, 68, 68, 0.1)',
    icon: '⊘',
  },
  'inconsistent': {
    label: 'Inconsistent',
    color: '#f97316',
    bgColor: 'rgba(249, 115, 22, 0.1)',
    icon: '⚠',
  },
};

interface IssuesPanelProps {
  conflicts: string[];
  redundant: string[];
  violated: string[];
  suggestedFixes: ConstraintFix[];
  constraints: Record<string, { type: string; entityIds: string[] }>;
  onApplyFix: (fix: ConstraintFix) => void;
  onClose: () => void;
}

function IssuesPanel({
  conflicts,
  redundant,
  violated,
  suggestedFixes,
  constraints,
  onApplyFix,
  onClose,
}: IssuesPanelProps) {
  const hasIssues = conflicts.length > 0 || redundant.length > 0 || violated.length > 0;

  return (
    <div
      style={{
        position: 'absolute',
        bottom: '100%',
        left: 0,
        marginBottom: '8px',
        minWidth: '320px',
        maxWidth: '400px',
        background: 'rgba(255, 255, 255, 0.98)',
        backdropFilter: 'blur(12px)',
        borderRadius: '12px',
        border: '1px solid rgba(226, 232, 240, 1)',
        boxShadow: '0 4px 20px rgba(0,0,0,0.15)',
        fontSize: '12px',
        overflow: 'hidden',
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '10px 14px',
          borderBottom: '1px solid #e2e8f0',
          background: 'rgba(248, 250, 252, 1)',
        }}
      >
        <span style={{ fontWeight: 600, color: '#1e293b' }}>Constraint Issues</span>
        <button
          onClick={onClose}
          style={{
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            color: '#64748b',
            fontSize: '16px',
            padding: '2px',
          }}
        >
          ×
        </button>
      </div>

      {/* Content */}
      <div style={{ maxHeight: '300px', overflow: 'auto' }}>
        {!hasIssues ? (
          <div style={{ padding: '20px', textAlign: 'center', color: '#64748b' }}>
            <span style={{ fontSize: '24px', display: 'block', marginBottom: '8px' }}>✓</span>
            No issues found
          </div>
        ) : (
          <>
            {/* Conflicts */}
            {conflicts.length > 0 && (
              <div style={{ padding: '10px 14px', borderBottom: '1px solid #f1f5f9' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px' }}>
                  <span style={{ color: '#ef4444' }}>⊘</span>
                  <span style={{ fontWeight: 600, color: '#ef4444' }}>
                    {conflicts.length} Conflict{conflicts.length > 1 ? 's' : ''}
                  </span>
                </div>
                {conflicts.map((id) => {
                  const c = constraints[id];
                  return (
                    <div
                      key={id}
                      style={{
                        padding: '6px 10px',
                        marginBottom: '4px',
                        background: 'rgba(239, 68, 68, 0.08)',
                        borderRadius: '6px',
                        color: '#7f1d1d',
                        fontSize: '11px',
                      }}
                    >
                      {c?.type || id}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Redundant */}
            {redundant.length > 0 && (
              <div style={{ padding: '10px 14px', borderBottom: '1px solid #f1f5f9' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px' }}>
                  <span style={{ color: '#f59e0b' }}>≡</span>
                  <span style={{ fontWeight: 600, color: '#f59e0b' }}>
                    {redundant.length} Redundant
                  </span>
                </div>
                {redundant.map((id) => {
                  const c = constraints[id];
                  return (
                    <div
                      key={id}
                      style={{
                        padding: '6px 10px',
                        marginBottom: '4px',
                        background: 'rgba(245, 158, 11, 0.08)',
                        borderRadius: '6px',
                        color: '#78350f',
                        fontSize: '11px',
                      }}
                    >
                      {c?.type || id}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Violated */}
            {violated.length > 0 && (
              <div style={{ padding: '10px 14px', borderBottom: '1px solid #f1f5f9' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px' }}>
                  <span style={{ color: '#f97316' }}>⚠</span>
                  <span style={{ fontWeight: 600, color: '#f97316' }}>
                    {violated.length} Violated
                  </span>
                </div>
                {violated.slice(0, 5).map((id) => {
                  const c = constraints[id];
                  return (
                    <div
                      key={id}
                      style={{
                        padding: '6px 10px',
                        marginBottom: '4px',
                        background: 'rgba(249, 115, 22, 0.08)',
                        borderRadius: '6px',
                        color: '#7c2d12',
                        fontSize: '11px',
                      }}
                    >
                      {c?.type || id}
                    </div>
                  );
                })}
                {violated.length > 5 && (
                  <div style={{ color: '#64748b', fontSize: '11px', paddingLeft: '10px' }}>
                    +{violated.length - 5} more...
                  </div>
                )}
              </div>
            )}

            {/* Suggested Fixes */}
            {suggestedFixes.length > 0 && (
              <div style={{ padding: '10px 14px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px' }}>
                  <span style={{ color: '#22c55e' }}>💡</span>
                  <span style={{ fontWeight: 600, color: '#1e293b' }}>Suggested Fixes</span>
                </div>
                {suggestedFixes.slice(0, 3).map((fix, i) => (
                  <div
                    key={i}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '8px 10px',
                      marginBottom: '4px',
                      background: 'rgba(34, 197, 94, 0.08)',
                      borderRadius: '6px',
                    }}
                  >
                    <span style={{ color: '#166534', fontSize: '11px' }}>{fix.description}</span>
                    <button
                      onClick={() => onApplyFix(fix)}
                      style={{
                        padding: '3px 8px',
                        background: '#22c55e',
                        color: 'white',
                        border: 'none',
                        borderRadius: '4px',
                        cursor: 'pointer',
                        fontSize: '10px',
                        fontWeight: 600,
                      }}
                    >
                      Apply
                    </button>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export function ConstraintStatusBar() {
  const [showIssues, setShowIssues] = useState(false);

  const nodes = useProjectStore((s) => s.nodes);
  const edges = useProjectStore((s) => s.edges);
  const constraints = useProjectStore((s) => s.constraints);
  const deleteConstraint = useProjectStore((s) => s.deleteConstraint);
  const addConstraint = useProjectStore((s) => s.addConstraint);

  const showConstraints = useConstraintStore((s) => s.showConstraints);
  const toggleConstraintVisibility = useConstraintStore((s) => s.toggleConstraintVisibility);
  const showDimensions = useConstraintStore((s) => s.showDimensions);
  const toggleDimensionVisibility = useConstraintStore((s) => s.toggleDimensionVisibility);

  // Solve constraints using advanced solver
  const solverResult = useMemo(() => {
    return ConstraintOrchestrator.solve({ nodes, edges, constraints });
  }, [constraints, nodes, edges]);

  const config = STATUS_CONFIG[solverResult.status];
  const constraintCount = Object.keys(constraints).length;
  const hasIssues =
    solverResult.conflictingConstraints.length > 0 ||
    solverResult.redundantConstraints.length > 0 ||
    solverResult.violatedConstraints.length > 0;

  const handleApplyFix = (fix: ConstraintFix) => {
    if (fix.type === 'remove' && fix.constraintId) {
      deleteConstraint(fix.constraintId);
    } else if (fix.type === 'add' && fix.newConstraint) {
      addConstraint(
        fix.newConstraint.type!,
        fix.newConstraint.entityIds!,
        fix.newConstraint.auto
      );
    }
  };

  return (
    <div style={{ position: 'relative' }}>
      {showIssues && (
        <IssuesPanel
          conflicts={solverResult.conflictingConstraints}
          redundant={solverResult.redundantConstraints}
          violated={solverResult.violatedConstraints}
          suggestedFixes={solverResult.suggestedFixes || []}
          constraints={constraints as Record<string, { type: string; entityIds: string[] }>}
          onApplyFix={handleApplyFix}
          onClose={() => setShowIssues(false)}
        />
      )}

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          padding: '6px 12px',
          background: 'rgba(255, 255, 255, 0.95)',
          backdropFilter: 'blur(8px)',
          borderRadius: '8px',
          border: '1px solid rgba(226, 232, 240, 1)',
          boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
          fontSize: '12px',
        }}
      >
        {/* Status indicator */}
        <button
          onClick={() => setShowIssues(!showIssues)}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: '4px 10px',
            borderRadius: '6px',
            background: config.bgColor,
            border: 'none',
            cursor: 'pointer',
          }}
        >
          <span style={{ color: config.color, fontSize: '14px' }}>{config.icon}</span>
          <span style={{ color: config.color, fontWeight: 600 }}>{config.label}</span>
          {hasIssues && (
            <span
              style={{
                width: '8px',
                height: '8px',
                borderRadius: '50%',
                background: '#ef4444',
                marginLeft: '4px',
              }}
            />
          )}
        </button>

        {/* DOF count */}
        <div style={{ color: '#64748b' }}>
          DOF:{' '}
          <span style={{ fontWeight: 600, color: '#1e293b' }}>
            {solverResult.degreesOfFreedom}
          </span>
        </div>

        {/* Constraint count */}
        <div style={{ color: '#64748b' }}>
          Constraints:{' '}
          <span style={{ fontWeight: 600, color: '#1e293b' }}>{constraintCount}</span>
        </div>

        {/* Divider */}
        <div style={{ width: '1px', height: '16px', background: '#e2e8f0' }} />

        {/* Toggle buttons */}
        <button
          onClick={toggleConstraintVisibility}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
            padding: '4px 8px',
            borderRadius: '4px',
            border: 'none',
            background: showConstraints ? 'rgba(59, 130, 246, 0.1)' : 'transparent',
            color: showConstraints ? '#3b82f6' : '#94a3b8',
            cursor: 'pointer',
            fontSize: '11px',
            fontWeight: 500,
          }}
          title="Toggle constraint visibility (Shift+C)"
        >
          <span>◎</span>
          <span>Constraints</span>
        </button>

        <button
          onClick={toggleDimensionVisibility}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
            padding: '4px 8px',
            borderRadius: '4px',
            border: 'none',
            background: showDimensions ? 'rgba(14, 165, 233, 0.1)' : 'transparent',
            color: showDimensions ? '#0ea5e9' : '#94a3b8',
            cursor: 'pointer',
            fontSize: '11px',
            fontWeight: 500,
          }}
          title="Toggle dimension visibility (Shift+D)"
        >
          <span>↔</span>
          <span>Dimensions</span>
        </button>

        {/* Quick issue indicator */}
        {hasIssues && (
          <button
            onClick={() => setShowIssues(true)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              padding: '4px 8px',
              borderRadius: '4px',
              background: 'rgba(239, 68, 68, 0.1)',
              color: '#ef4444',
              border: 'none',
              cursor: 'pointer',
              fontSize: '11px',
              fontWeight: 500,
            }}
          >
            <span>⚠</span>
            <span>
              {solverResult.conflictingConstraints.length +
                solverResult.redundantConstraints.length +
                solverResult.violatedConstraints.length}{' '}
              issues
            </span>
          </button>
        )}

        {/* Solve time (debug) */}
        {solverResult.solveTime !== undefined && solverResult.solveTime > 10 && (
          <div style={{ color: '#94a3b8', fontSize: '10px' }}>
            {solverResult.solveTime.toFixed(1)}ms
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * ConstraintStatusIndicator - Minimal version for StatusBar integration
 */
export function ConstraintStatusIndicator() {
  const nodes = useProjectStore((s) => s.nodes);
  const edges = useProjectStore((s) => s.edges);
  const constraints = useProjectStore((s) => s.constraints);

  const solverResult = useMemo(() => {
    return ConstraintOrchestrator.solve({ nodes, edges, constraints });
  }, [constraints, nodes, edges]);

  const config = STATUS_CONFIG[solverResult.status];
  const hasIssues =
    solverResult.conflictingConstraints.length > 0 ||
    solverResult.redundantConstraints.length > 0;

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '4px',
        padding: '2px 8px',
        borderRadius: '4px',
        background: config.bgColor,
        fontSize: '11px',
      }}
      title={`${config.label} (DOF: ${solverResult.degreesOfFreedom})${
        hasIssues ? ' - Click for details' : ''
      }`}
    >
      <span style={{ color: config.color }}>{config.icon}</span>
      <span style={{ color: config.color, fontWeight: 600 }}>
        DOF: {solverResult.degreesOfFreedom}
      </span>
      {hasIssues && (
        <span
          style={{
            width: '6px',
            height: '6px',
            borderRadius: '50%',
            background: '#ef4444',
          }}
        />
      )}
    </div>
  );
}
