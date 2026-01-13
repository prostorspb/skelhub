/**
 * KeyboardHandler
 *
 * Handles keyboard shortcuts for viewport operations.
 */

import { useEffect } from 'react';
import { useUIStore, useProjectStore, useHistory } from '../../stores';

export function KeyboardHandler() {
  const activeTool = useUIStore((s) => s.activeTool);
  const setTool = useUIStore((s) => s.setTool);
  const selection = useUIStore((s) => s.selection);
  const clearSelection = useUIStore((s) => s.clearSelection);
  const toggleGrid = useUIStore((s) => s.toggleGrid);
  const requestView = useUIStore((s) => s.requestView);
  const requestZoom = useUIStore((s) => s.requestZoom);
  const requestFocusOnSelection = useUIStore((s) => s.requestFocusOnSelection);

  const nodes = useProjectStore((s) => s.nodes);
  const deleteNode = useProjectStore((s) => s.deleteNode);
  const deleteEdge = useProjectStore((s) => s.deleteEdge);
  const duplicateNode = useProjectStore((s) => s.duplicateNode);
  const setHighlightedNodes = useUIStore((s) => s.setHighlightedNodes);
  const setSelection = useUIStore((s) => s.setSelection);

  const { undo, redo, canUndo, canRedo } = useHistory();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if typing in input
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      // Handle Ctrl/Cmd shortcuts first
      if (e.ctrlKey || e.metaKey) {
        switch (e.key.toLowerCase()) {
          case 'z':
            e.preventDefault();
            if (e.shiftKey) {
              // Ctrl+Shift+Z = Redo
              if (canRedo) redo();
            } else {
              // Ctrl+Z = Undo
              if (canUndo) undo();
            }
            return;

          case 'y':
            e.preventDefault();
            if (canRedo) redo();
            return;

          case 'a':
            e.preventDefault();
            // Select all nodes
            const allNodeIds = Object.keys(nodes);
            setHighlightedNodes(allNodeIds);
            return;

          case 'd':
            e.preventDefault();
            // Duplicate selected node
            if (selection?.type === 'node') {
              const newNodeId = duplicateNode(selection.id);
              if (newNodeId) {
                setSelection({ type: 'node', id: newNodeId });
              }
            }
            return;

          case 's':
            e.preventDefault();
            // Project auto-saves to localStorage, show confirmation
            console.log('Project saved to localStorage');
            return;
        }
      }

      switch (e.key.toLowerCase()) {
        // Tool shortcuts
        case 'v':
          setTool('select');
          break;

        case 'l':
        case 'd':
          setTool('draw');
          break;

        case 'x':
          setTool('delete');
          break;

        // Escape - clear selection or switch to select tool
        case 'escape':
          if (selection) {
            clearSelection();
          } else if (activeTool !== 'select') {
            setTool('select');
          }
          break;

        // Delete/Backspace - delete selected element
        case 'delete':
        case 'backspace':
          if (selection) {
            if (selection.type === 'node') {
              deleteNode(selection.id);
            } else if (selection.type === 'edge') {
              deleteEdge(selection.id);
            }
            clearSelection();
          }
          break;

        // Grid toggle
        case 'g':
          toggleGrid();
          break;

        // View presets
        case '1':
          requestView('top');
          break;
        case '2':
          requestView('front');
          break;
        case '3':
          requestView('right');
          break;
        case '4':
          requestView('iso');
          break;

        // Zoom controls
        case '+':
        case '=':
          requestZoom('in');
          break;
        case '-':
          requestZoom('out');
          break;
        case '0':
        case 'h':
          requestZoom('reset');
          break;

        // Focus on selection
        case 'f':
          if (selection) {
            requestFocusOnSelection();
          }
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    activeTool,
    setTool,
    selection,
    clearSelection,
    deleteNode,
    deleteEdge,
    toggleGrid,
    requestView,
    requestZoom,
    requestFocusOnSelection,
    undo,
    redo,
    canUndo,
    canRedo,
    nodes,
    duplicateNode,
    setHighlightedNodes,
    setSelection,
  ]);

  return null;
}
