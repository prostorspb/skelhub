/**
 * KeyboardHandler
 *
 * Handles keyboard shortcuts for viewport operations.
 * Uses e.code (physical key position) instead of e.key for layout-independent shortcuts.
 */

import { useEffect, useRef } from 'react';
import { useUIStore } from '../../stores/uiStore';
import { useProjectStore, useHistory } from '../../stores/projectStore';
import { useConstraintStore } from '../../stores/constraintStore';

export function KeyboardHandler() {
  const mousePositionRef = useRef({ x: 0, y: 0 });

  const activeTool = useUIStore((s) => s.activeTool);
  const setTool = useUIStore((s) => s.setTool);
  const selection = useUIStore((s) => s.selection);
  const clearSelection = useUIStore((s) => s.clearSelection);
  const toggleGrid = useUIStore((s) => s.toggleGrid);
  const cyclePlane = useUIStore((s) => s.cyclePlane);
  const toggleAxisSnap = useUIStore((s) => s.toggleAxisSnap);
  const toggleQuickToolbar = useUIStore((s) => s.toggleQuickToolbar);
  const requestView = useUIStore((s) => s.requestView);
  const requestZoom = useUIStore((s) => s.requestZoom);
  const requestFocusOnSelection = useUIStore((s) => s.requestFocusOnSelection);
  const toggleConstructionMode = useUIStore((s) => s.toggleConstructionMode);
  const constructionMode = useUIStore((s) => s.constructionMode);

  // Track mouse position for quick toolbar
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      mousePositionRef.current = { x: e.clientX, y: e.clientY };
    };
    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  const nodes = useProjectStore((s) => s.nodes);
  const edges = useProjectStore((s) => s.edges);
  const deleteNode = useProjectStore((s) => s.deleteNode);
  const deleteEdge = useProjectStore((s) => s.deleteEdge);
  const duplicateNode = useProjectStore((s) => s.duplicateNode);
  const setHighlightedNodes = useUIStore((s) => s.setHighlightedNodes);
  const setSelection = useUIStore((s) => s.setSelection);
  const convertEdgeToConstructionLine = useProjectStore((s) => s.convertEdgeToConstructionLine);
  const convertNodeToReferencePoint = useProjectStore((s) => s.convertNodeToReferencePoint);
  const convertConstructionLineToEdge = useProjectStore((s) => s.convertConstructionLineToEdge);
  const convertReferencePointToNode = useProjectStore((s) => s.convertReferencePointToNode);
  const activeProfileId = useUIStore((s) => s.activeProfileId);
  const profiles = useProjectStore((s) => s.profiles);
  const constructionLines = useProjectStore((s) => s.constructionLines);
  const referencePoints = useProjectStore((s) => s.referencePoints);
  const deleteConstructionLine = useProjectStore((s) => s.deleteConstructionLine);
  const deleteReferencePoint = useProjectStore((s) => s.deleteReferencePoint);
  const addConstraint = useProjectStore((s) => s.addConstraint);

  const { undo, redo, canUndo, canRedo } = useHistory();

  // Helper to apply a constraint to selected edge
  const applyConstraintToSelection = (type: 'ALONG_X' | 'ALONG_Y' | 'EQUAL_LENGTH' | 'PARALLEL') => {
    if (!selection || selection.type !== 'edge') return;
    addConstraint(type, [selection.id], false);
  };

  // Constraint store
  const toggleGridVisibility = useConstraintStore((s) => s.toggleGridVisibility);
  const toggleConstraintVisibility = useConstraintStore((s) => s.toggleConstraintVisibility);
  const toggleDimensionVisibility = useConstraintStore((s) => s.toggleDimensionVisibility);
  const setDimensionToolActive = useConstraintStore((s) => s.setDimensionToolActive);
  const dimensionToolActive = useConstraintStore((s) => s.dimensionToolActive);

  useEffect(() => {
    console.log('[KeyboardHandler] Mounting, adding keydown listener');

    const handleKeyDown = (e: KeyboardEvent) => {
      console.log('[KeyboardHandler] keydown received:', e.code);

      // Ignore if typing in input
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        console.log('[KeyboardHandler] Ignoring - typing in input');
        return;
      }

      // Use e.code for layout-independent shortcuts (physical key position)
      const code = e.code;

      // Handle Ctrl/Cmd shortcuts first
      if (e.ctrlKey || e.metaKey) {
        switch (code) {
          case 'KeyZ':
            e.preventDefault();
            e.stopPropagation();
            if (e.shiftKey) {
              // Ctrl+Shift+Z = Redo
              if (canRedo) redo();
            } else {
              // Ctrl+Z = Undo
              if (canUndo) undo();
            }
            return;

          case 'KeyY':
            e.preventDefault();
            if (canRedo) redo();
            return;

          case 'KeyA': {
            e.preventDefault();
            // Select all nodes
            const allNodeIds = Object.keys(nodes);
            setHighlightedNodes(allNodeIds);
            return;
          }

          case 'KeyD':
            e.preventDefault();
            // Duplicate selected node
            if (selection?.type === 'node') {
              const newNodeId = duplicateNode(selection.id);
              if (newNodeId) {
                setSelection({ type: 'node', id: newNodeId });
              }
            }
            return;

          case 'KeyS':
            e.preventDefault();
            // Project auto-saves to localStorage, show confirmation
            console.log('Project saved to localStorage');
            return;

          case 'KeyX':
            e.preventDefault();
            // Ctrl+X: Convert selected element to/from construction
            if (selection) {
              const getProfileId = (): string => {
                if (activeProfileId && profiles[activeProfileId]) {
                  return activeProfileId;
                }
                const profileList = Object.values(profiles);
                return profileList.length > 0 ? profileList[0].id : 'default';
              };

              if (selection.type === 'edge') {
                if (selection.id.startsWith('construction:')) {
                  // Convert construction line to edge
                  const lineId = selection.id.replace('construction:', '');
                  const newEdgeId = convertConstructionLineToEdge(lineId, getProfileId());
                  if (newEdgeId) {
                    setSelection({ type: 'edge', id: newEdgeId });
                  }
                } else {
                  // Convert edge to construction line
                  const newLineId = convertEdgeToConstructionLine(selection.id);
                  if (newLineId) {
                    setSelection({ type: 'edge', id: `construction:${newLineId}` });
                  }
                }
              } else if (selection.type === 'node') {
                if (selection.id.startsWith('reference:')) {
                  // Convert reference point to node
                  const pointId = selection.id.replace('reference:', '');
                  const newNodeId = convertReferencePointToNode(pointId);
                  if (newNodeId) {
                    setSelection({ type: 'node', id: newNodeId });
                  }
                } else {
                  // Convert node to reference point
                  const newPointId = convertNodeToReferencePoint(selection.id);
                  if (newPointId) {
                    setSelection({ type: 'node', id: `reference:${newPointId}` });
                  }
                }
              }
            }
            return;
        }
      }

      // Regular shortcuts (no Ctrl/Cmd modifier)
      switch (code) {
        // Tool shortcuts
        case 'KeyV':
          setTool('select');
          break;

        case 'KeyL':
          setTool('draw');
          break;

        case 'KeyD':
          // D without Ctrl
          if (!e.ctrlKey && !e.metaKey) {
            if (e.shiftKey) {
              // Shift+D: Toggle dimension visibility
              e.preventDefault();
              toggleDimensionVisibility();
            } else {
              // D = dimension tool (was draw, now L is draw)
              setTool('dimension');
            }
          }
          break;

        case 'KeyE':
          // E = Equal length constraint (when edge selected)
          if (!e.ctrlKey && !e.metaKey && !e.shiftKey) {
            if (selection?.type === 'edge') {
              e.preventDefault();
              applyConstraintToSelection('EQUAL_LENGTH');
            }
          }
          break;

        case 'KeyX':
          // X without Ctrl = toggle construction mode (like Fusion 360)
          if (!e.ctrlKey && !e.metaKey) {
            toggleConstructionMode();
          }
          break;

        case 'KeyR':
          // Rectangle tool
          setTool('rectangle');
          break;

        case 'KeyP':
          // P = Parallel constraint (when edge selected), otherwise Polygon tool
          if (selection?.type === 'edge') {
            e.preventDefault();
            applyConstraintToSelection('PARALLEL');
          } else {
            setTool('polygon');
          }
          break;

        case 'KeyZ':
          // Z without Ctrl/Cmd = Fillet tool
          if (!e.ctrlKey && !e.metaKey) {
            setTool('fillet');
          }
          break;

        case 'KeyC':
          // Shift+C: Toggle constraint visibility
          // C without modifier: Switch to constraint tool
          console.log('[KeyboardHandler] KeyC pressed, shiftKey:', e.shiftKey);
          if (e.shiftKey) {
            e.preventDefault();
            toggleConstraintVisibility();
          } else {
            console.log('[KeyboardHandler] Calling setTool(constraint)');
            setTool('constraint');
          }
          break;

        // Escape - clear selection or switch to select tool
        case 'Escape':
          if (selection) {
            clearSelection();
          } else if (activeTool !== 'select') {
            setTool('select');
          }
          break;

        // Delete/Backspace - delete selected element
        case 'Delete':
        case 'Backspace':
          if (selection) {
            if (selection.type === 'node') {
              if (selection.id.startsWith('reference:')) {
                // Delete reference point
                const pointId = selection.id.replace('reference:', '');
                deleteReferencePoint(pointId);
              } else {
                deleteNode(selection.id);
              }
            } else if (selection.type === 'edge') {
              if (selection.id.startsWith('construction:')) {
                // Delete construction line
                const lineId = selection.id.replace('construction:', '');
                deleteConstructionLine(lineId);
              } else {
                deleteEdge(selection.id);
              }
            }
            clearSelection();
          }
          break;

        // Grid toggle (both legacy and constraint grid)
        case 'KeyG':
          toggleGrid();
          toggleGridVisibility();
          break;

        // Axis snap toggle
        case 'KeyA':
          // A without Ctrl = axis snap toggle
          if (!e.ctrlKey && !e.metaKey) {
            toggleAxisSnap();
          }
          break;

        // Quick toolbar
        case 'KeyS':
          // S without Ctrl = quick toolbar
          if (!e.ctrlKey && !e.metaKey) {
            e.preventDefault();
            toggleQuickToolbar(mousePositionRef.current.x, mousePositionRef.current.y);
          }
          break;

        // Plane cycling (Tab key)
        case 'Tab':
          e.preventDefault();
          cyclePlane();
          break;

        // View presets (number keys)
        case 'Digit1':
        case 'Numpad1':
          requestView('top');
          break;
        case 'Digit2':
        case 'Numpad2':
          requestView('front');
          break;
        case 'Digit3':
        case 'Numpad3':
          requestView('right');
          break;
        case 'Digit4':
        case 'Numpad4':
          requestView('iso');
          break;

        // Zoom controls
        case 'Equal':
        case 'NumpadAdd':
          requestZoom('in');
          break;
        case 'Minus':
        case 'NumpadSubtract':
          requestZoom('out');
          break;
        case 'Digit0':
        case 'Numpad0':
          requestZoom('reset');
          break;
        case 'KeyH':
          // H = Horizontal constraint (when edge selected), otherwise reset zoom
          if (selection?.type === 'edge') {
            e.preventDefault();
            applyConstraintToSelection('ALONG_X');
          } else {
            requestZoom('reset');
          }
          break;

        // Focus on selection
        case 'KeyF':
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
    cyclePlane,
    toggleAxisSnap,
    toggleQuickToolbar,
    requestView,
    requestZoom,
    requestFocusOnSelection,
    toggleConstructionMode,
    constructionMode,
    undo,
    redo,
    canUndo,
    canRedo,
    nodes,
    edges,
    duplicateNode,
    setHighlightedNodes,
    setSelection,
    convertEdgeToConstructionLine,
    convertNodeToReferencePoint,
    convertConstructionLineToEdge,
    convertReferencePointToNode,
    activeProfileId,
    profiles,
    constructionLines,
    referencePoints,
    deleteConstructionLine,
    deleteReferencePoint,
    toggleGridVisibility,
    toggleConstraintVisibility,
    toggleDimensionVisibility,
    setDimensionToolActive,
    dimensionToolActive,
    addConstraint,
    applyConstraintToSelection,
  ]);

  return null;
}
