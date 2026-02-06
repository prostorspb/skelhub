/**
 * Auto-Persist Hook for Project State
 *
 * Automatically saves the current project state to localStorage
 * when changes are detected, with debouncing to avoid excessive writes.
 *
 * Optimization: Uses object reference equality as change token instead of
 * expensive JSON.stringify. Since Zustand uses immutable updates, changed
 * state always has a new object reference.
 */

import { useEffect, useRef, useCallback } from 'react';
import { useProjectStore } from '../stores/projectStore';
import { useProjectsStore } from '../stores/projectsStore';
import { saveProjectCurrent } from '../services/projectStorage';

const DEBOUNCE_MS = 1500; // 1.5 seconds debounce

/**
 * Hook that auto-persists project state changes to localStorage.
 * Call this once at the app root level.
 */
export function useProjectAutoPersist() {
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastRefsRef = useRef<{
    nodes: object | null;
    edges: object | null;
    arcEdges: object | null;
    panels: object | null;
    constraints: object | null;
    constructionLines: object | null;
    referencePoints: object | null;
    connectorConfig: object | null;
    customProfiles: object | null;
    name: string;
  }>({
    nodes: null,
    edges: null,
    arcEdges: null,
    panels: null,
    constraints: null,
    constructionLines: null,
    referencePoints: null,
    connectorConfig: null,
    customProfiles: null,
    name: '',
  });

  // Get current project ID from projects store
  const activeProjectId = useProjectsStore((s) => s.activeProjectId);

  // Get state that should trigger auto-save
  const nodes = useProjectStore((s) => s.nodes);
  const edges = useProjectStore((s) => s.edges);
  const arcEdges = useProjectStore((s) => s.arcEdges);
  const panels = useProjectStore((s) => s.panels);
  const constraints = useProjectStore((s) => s.constraints);
  const constructionLines = useProjectStore((s) => s.constructionLines);
  const referencePoints = useProjectStore((s) => s.referencePoints);
  const connectorConfig = useProjectStore((s) => s.connectorConfig);
  const customProfiles = useProjectStore((s) => s.customProfiles);
  const name = useProjectStore((s) => s.name);

  // Get the toProjectData method
  const toProjectData = useProjectStore((s) => s.toProjectData);

  // Check if state has changed using reference equality
  const hasStateChanged = useCallback(() => {
    const lastRefs = lastRefsRef.current;
    return (
      lastRefs.nodes !== nodes ||
      lastRefs.edges !== edges ||
      lastRefs.arcEdges !== arcEdges ||
      lastRefs.panels !== panels ||
      lastRefs.constraints !== constraints ||
      lastRefs.constructionLines !== constructionLines ||
      lastRefs.referencePoints !== referencePoints ||
      lastRefs.connectorConfig !== connectorConfig ||
      lastRefs.customProfiles !== customProfiles ||
      lastRefs.name !== name
    );
  }, [nodes, edges, arcEdges, panels, constraints, constructionLines, referencePoints, connectorConfig, customProfiles, name]);

  // Update refs after save
  const updateLastRefs = useCallback(() => {
    lastRefsRef.current = {
      nodes,
      edges,
      arcEdges,
      panels,
      constraints,
      constructionLines,
      referencePoints,
      connectorConfig,
      customProfiles,
      name,
    };
  }, [nodes, edges, arcEdges, panels, constraints, constructionLines, referencePoints, connectorConfig, customProfiles, name]);

  // Debounced save function
  const debouncedSave = useCallback(() => {
    if (!activeProjectId) return;

    // Clear existing timeout
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    // Set new timeout
    timeoutRef.current = setTimeout(() => {
      try {
        // Only save if state has actually changed (reference equality)
        if (hasStateChanged()) {
          const data = toProjectData(activeProjectId);
          saveProjectCurrent(activeProjectId, data);
          updateLastRefs();
          console.log('[AutoPersist] Saved project:', activeProjectId);
        }
      } catch (error) {
        console.error('[AutoPersist] Failed to save:', error);
      }
    }, DEBOUNCE_MS);
  }, [activeProjectId, toProjectData, hasStateChanged, updateLastRefs]);

  // Trigger save when relevant state changes
  useEffect(() => {
    debouncedSave();
  }, [
    nodes,
    edges,
    arcEdges,
    panels,
    constraints,
    constructionLines,
    referencePoints,
    connectorConfig,
    customProfiles,
    name,
    debouncedSave,
  ]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  // Reset refs when switching projects
  useEffect(() => {
    lastRefsRef.current = {
      nodes: null,
      edges: null,
      arcEdges: null,
      panels: null,
      constraints: null,
      constructionLines: null,
      referencePoints: null,
      connectorConfig: null,
      customProfiles: null,
      name: '',
    };
  }, [activeProjectId]);
}

/**
 * Hook to save project immediately (bypasses debounce).
 * Returns a function that saves the current state.
 */
export function useSaveProjectNow() {
  const activeProjectId = useProjectsStore((s) => s.activeProjectId);
  const toProjectData = useProjectStore((s) => s.toProjectData);

  return useCallback(() => {
    if (!activeProjectId) return false;

    try {
      const data = toProjectData(activeProjectId);
      saveProjectCurrent(activeProjectId, data);
      console.log('[Save] Saved project:', activeProjectId);
      return true;
    } catch (error) {
      console.error('[Save] Failed:', error);
      return false;
    }
  }, [activeProjectId, toProjectData]);
}
