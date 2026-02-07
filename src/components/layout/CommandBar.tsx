/**
 * Command Bar
 *
 * Bottom-center input for AI frame generation and STL import.
 * Glassmorphism style matching nodeprint1.
 *
 * STL Import Workflow:
 * 1. User loads STL → auto-simplify to 1000 nodes
 * 2. User enters target dimension (mm) → scale model
 * 3. Calculate node limits based on 5mm min edge
 * 4. User adjusts node count with slider (real-time preview)
 */

import { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import { Paperclip, Send, Loader2, X, FileBox, Sparkles, Box, Ruler, ArrowRight, RefreshCw, Check } from 'lucide-react';
import * as THREE from 'three';
import { useUIStore } from '../../stores/uiStore';
import { useProjectStore } from '../../stores/projectStore';
import { findClosestProfile } from '../../services/profileUtils';
import {
  searchModels,
  loadModel,
  type SearchResult as Thingi10kResult,
} from '../../services/thingi10kService';
import {
  searchCatalog,
  generateFromEntry,
} from '../../services/frameCatalog';
import {
  parseSTLFile,
  parseSTLBuffer,
  simplifyMesh,
  scaleMesh,
  calculateNodeLimits,
  convertToProjectFormat,
  INITIAL_TARGET_NODES,
  MIN_EDGE_LENGTH,
  type ParsedMesh,
  type ScaledMesh,
  type SimplifiedFrame,
  type NodeLimits,
} from '../../services/stlImportService';

// Minimum delay times for "thinking" animation (ms)
const MIN_GENERATE_TIME = 2500;
const MIN_NEXT_TIME = 1500;

type ImportStage = 'loading' | 'set_dimension' | 'adjust_nodes';

interface ImportState {
  stage: ImportStage;
  file: File | null;
  originalMesh: ParsedMesh | null;
  scaledMesh: ScaledMesh | null;
  simplifiedFrame: SimplifiedFrame | null;
  targetDimension: string; // String for input field
  targetNodeCount: number;
  nodeLimits: NodeLimits | null;
}

const initialImportState: ImportState = {
  stage: 'loading',
  file: null,
  originalMesh: null,
  scaledMesh: null,
  simplifiedFrame: null,
  targetDimension: '',
  targetNodeCount: 100,
  nodeLimits: null,
};

export function CommandBar() {
  const language = useUIStore((s) => s.language);
  const aiFlowState = useUIStore((s) => s.aiFlowState);
  const setAIError = useUIStore((s) => s.setAIError);
  const resetAIFlow = useUIStore((s) => s.resetAIFlow);
  const isImporting = useUIStore((s) => s.isImporting);
  const setIsImporting = useUIStore((s) => s.setIsImporting);
  const setActiveProfileId = useUIStore((s) => s.setActiveProfileId);

  // Thingi10K Generation Session
  const generationSession = useUIStore((s) => s.generationSession);
  const startGeneration = useUIStore((s) => s.startGeneration);
  const setGenerationResults = useUIStore((s) => s.setGenerationResults);
  const setGenerationStage = useUIStore((s) => s.setGenerationStage);
  const setGenerationError = useUIStore((s) => s.setGenerationError);
  const rejectCurrentAndNext = useUIStore((s) => s.rejectCurrentAndNext);
  const acceptGeneration = useUIStore((s) => s.acceptGeneration);
  const cancelGeneration = useUIStore((s) => s.cancelGeneration);

  const profiles = useProjectStore((s) => s.profiles);
  const customProfiles = useProjectStore((s) => s.customProfiles);
  const setGraph = useProjectStore((s) => s.setGraph);

  const [prompt, setPrompt] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  // STL import state
  const [importState, setImportState] = useState<ImportState>(initialImportState);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dimensionInputRef = useRef<HTMLInputElement>(null);

  const isProcessing =
    aiFlowState.stage === 'analyzing' ||
    aiFlowState.stage === 'generating' ||
    isImporting ||
    generationSession?.stage === 'generating' ||
    generationSession?.stage === 'refining';

  // Get default profile ID
  const defaultProfileId = Object.keys(profiles)[0] || 'default';

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 120)}px`;
    }
  }, [prompt]);

  // Focus dimension input when stage changes
  useEffect(() => {
    if (importState.stage === 'set_dimension' && dimensionInputRef.current) {
      dimensionInputRef.current.focus();
    }
  }, [importState.stage]);

  // Re-simplify when node count changes (debounced effect)
  useEffect(() => {
    if (importState.stage !== 'adjust_nodes' || !importState.scaledMesh) return;

    const timer = setTimeout(() => {
      const simplified = simplifyMesh(importState.scaledMesh!, importState.targetNodeCount);
      setImportState((prev) => ({ ...prev, simplifiedFrame: simplified }));
    }, 50); // Small debounce for smoother slider

    return () => clearTimeout(timer);
  }, [importState.targetNodeCount, importState.scaledMesh, importState.stage]);

  // Calculate original mesh dimensions for display
  const originalDimensions = useMemo(() => {
    if (!importState.originalMesh) return null;
    const size = new THREE.Vector3();
    importState.originalMesh.boundingBox.getSize(size);
    return {
      x: Math.round(size.x),
      y: Math.round(size.y),
      z: Math.round(size.z),
      max: Math.round(Math.max(size.x, size.y, size.z)),
    };
  }, [importState.originalMesh]);

  // Parse STL file when selected
  const handleSTLFile = useCallback(
    async (file: File) => {
      setImportState({ ...initialImportState, stage: 'loading', file });
      setIsImporting(true);

      try {
        // Step 1: Parse STL
        const mesh = await parseSTLFile(file);

        // Step 2: Initial simplification to INITIAL_TARGET_NODES
        const initialSimplified = simplifyMesh(mesh, INITIAL_TARGET_NODES, 0); // No min edge filter yet

        setImportState({
          ...initialImportState,
          stage: 'set_dimension',
          file,
          originalMesh: mesh,
          simplifiedFrame: initialSimplified,
          targetDimension: '',
        });
      } catch (error) {
        console.error('Failed to parse STL:', error);
        setAIError(language === 'ru' ? 'Ошибка чтения STL' : 'Failed to read STL');
        setImportState(initialImportState);
      } finally {
        setIsImporting(false);
      }
    },
    [language, setAIError, setIsImporting]
  );

  // Handle dimension submit
  const handleDimensionSubmit = useCallback(() => {
    const dimension = parseFloat(importState.targetDimension);
    if (isNaN(dimension) || dimension <= 0 || !importState.originalMesh || !importState.simplifiedFrame) return;

    // Scale mesh to target dimension
    const scaled = scaleMesh(importState.originalMesh, dimension);

    // Calculate node limits based on scaled size
    const limits = calculateNodeLimits(scaled);

    // Limit max by the number of nodes from initial simplification
    const initialNodeCount = importState.simplifiedFrame.stats.resultNodes;
    limits.max = Math.min(limits.max, initialNodeCount);
    limits.recommended = Math.min(limits.recommended, initialNodeCount);

    // Simplify with recommended node count
    const simplified = simplifyMesh(scaled, limits.recommended);

    setImportState((prev) => ({
      ...prev,
      stage: 'adjust_nodes',
      scaledMesh: scaled,
      simplifiedFrame: simplified,
      targetNodeCount: limits.recommended,
      nodeLimits: limits,
    }));
  }, [importState.targetDimension, importState.originalMesh, importState.simplifiedFrame]);

  // Helper: Load model and convert to frame
  const loadModelAsFrame = useCallback(
    async (fileId: string, targetSize = 100) => {
      console.log(`[Generation] Loading model ${fileId}...`);

      // Load STL
      const buffer = await loadModel(fileId);
      console.log(`[Generation] Loaded ${(buffer.byteLength / 1024).toFixed(1)} KB`);

      // Parse mesh
      const mesh = parseSTLBuffer(buffer);
      console.log(`[Generation] Parsed: ${mesh.vertices.length} vertices, ${mesh.edges.length} edges`);

      // Scale to target size
      const scaled = scaleMesh(mesh, targetSize);
      console.log(`[Generation] Scaled to ${targetSize}mm`);

      // Simplify
      const simplified = simplifyMesh(scaled, 200); // Target ~200 nodes
      console.log(`[Generation] Simplified: ${simplified.stats.resultNodes} nodes, ${simplified.edges.length} edges`);

      // Convert to project format
      const { nodes, edges } = convertToProjectFormat(simplified, defaultProfileId);

      // Auto-select profile
      const avgDim = (simplified.stats.boundingSize[0] + simplified.stats.boundingSize[1] + simplified.stats.boundingSize[2]) / 3;
      const suggestedDiameter = Math.max(1, Math.min(avgDim / 60, 25));
      const allProfiles = { ...profiles, ...customProfiles };
      const closestProfile = findClosestProfile(Object.values(allProfiles), suggestedDiameter);

      if (closestProfile) {
        setActiveProfileId(closestProfile.id);
        for (const edgeId of Object.keys(edges)) {
          edges[edgeId].profileId = closestProfile.id;
        }
      }

      setGraph(nodes, edges);
      console.log(`[Generation] Frame created successfully!`);
    },
    [defaultProfileId, profiles, customProfiles, setActiveProfileId, setGraph]
  );

  // Helper: Ensure minimum delay for "thinking" animation
  const withMinDelay = async <T,>(promise: Promise<T>, minTime: number): Promise<T> => {
    const start = Date.now();
    const result = await promise;
    const elapsed = Date.now() - start;
    if (elapsed < minTime) {
      await new Promise((resolve) => setTimeout(resolve, minTime - elapsed));
    }
    return result;
  };

  const handleSubmit = async () => {
    if (!prompt.trim() || isProcessing) return;

    const query = prompt.trim();
    setPrompt('');

    // Start generation session
    startGeneration(query);
    console.log(`[Generation] Starting search for: "${query}"`);

    try {
      // 1. First, search catalog (primitives → community → user)
      const catalogResults = searchCatalog(query);
      if (catalogResults.length > 0) {
        console.log(`[Generation] Found ${catalogResults.length} catalog entries: ${catalogResults.map(r => r.entry.id).join(', ')}`);

        // Add artificial delay for UX
        await new Promise((resolve) => setTimeout(resolve, MIN_GENERATE_TIME));

        // Generate first entry
        const firstResult = catalogResults[0];
        const frame = generateFromEntry(firstResult.entry, defaultProfileId);
        if (frame) {
          setGraph(frame.nodes, frame.edges);

          // Store as results for variant switching
          setGenerationResults(
            catalogResults.map((r) => ({
              fileId: `catalog:${r.entry.id}`,
              score: r.score,
              name: language === 'ru' ? r.entry.name.ru : r.entry.name.en,
            }))
          );

          setGenerationStage('ready');
          console.log(`[Generation] Catalog entry "${firstResult.entry.id}" generated (${firstResult.entry.nodeCount} nodes)`);
          return;
        }
      }

      // 2. If no catalog entries found, search Thingi10K
      console.log('[Generation] Searching Thingi10K...');
      const results: Thingi10kResult[] = await withMinDelay(
        searchModels(query, 50),
        MIN_GENERATE_TIME
      );
      console.log(`[Generation] Found ${results.length} Thingi10K results`);

      if (results.length === 0) {
        setGenerationError(language === 'ru' ? 'Ничего не найдено' : 'No results found');
        return;
      }

      // Store results
      setGenerationResults(
        results.map((r) => ({ fileId: r.fileId, score: r.score, name: r.name }))
      );

      // Load first model
      console.log(`[Generation] Loading first result: ${results[0].fileId} (score: ${results[0].score.toFixed(3)})`);
      await loadModelAsFrame(results[0].fileId);

      setGenerationStage('ready');
      console.log('[Generation] Complete!');
    } catch (error) {
      console.error('[Generation] Error:', error);
      const errorMessage = error instanceof Error ? error.message : String(error);
      setGenerationError(
        language === 'ru' ? `Ошибка: ${errorMessage}` : `Error: ${errorMessage}`
      );
    }
  };

  // Handle "Next variant" button
  const handleNextVariant = useCallback(async () => {
    const nextFileId = rejectCurrentAndNext();
    if (!nextFileId) return;

    console.log(`[Generation] Loading next variant: ${nextFileId}`);
    try {
      // Check if it's a catalog entry (primitive, community, or user)
      if (nextFileId.startsWith('catalog:')) {
        const entryId = nextFileId.replace('catalog:', '');
        await new Promise((resolve) => setTimeout(resolve, MIN_NEXT_TIME));

        // Find entry in catalog results
        const catalogResults = generationSession?.allResults || [];
        const matchingResult = catalogResults.find((r: { fileId: string }) => r.fileId === nextFileId);

        if (matchingResult) {
          // Re-search catalog to get the full entry (results only store fileId/score/name)
          const allResults = searchCatalog(generationSession?.query || '');
          const fullEntry = allResults.find(r => r.entry.id === entryId);

          if (fullEntry) {
            const frame = generateFromEntry(fullEntry.entry, defaultProfileId);
            if (frame) {
              setGraph(frame.nodes, frame.edges);
              setGenerationStage('ready');
              console.log(`[Generation] Catalog entry "${entryId}" loaded`);
              return;
            }
          }
        }
      }

      // Otherwise load from Thingi10K
      await withMinDelay(loadModelAsFrame(nextFileId), MIN_NEXT_TIME);
      setGenerationStage('ready');
    } catch (error) {
      console.error('[Generation] Next variant error:', error);
      const errorMessage = error instanceof Error ? error.message : String(error);
      setGenerationError(language === 'ru' ? `Ошибка: ${errorMessage}` : `Error: ${errorMessage}`);
    }
  }, [rejectCurrentAndNext, loadModelAsFrame, setGenerationStage, setGenerationError, language, defaultProfileId, setGraph, generationSession]);

  // Handle accept
  const handleAccept = useCallback(() => {
    acceptGeneration();
  }, [acceptGeneration]);

  // Handle cancel
  const handleCancel = useCallback(() => {
    cancelGeneration();
    // Clear the graph
    setGraph({}, {});
  }, [cancelGeneration, setGraph]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleDimensionKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleDimensionSubmit();
    }
  };

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);

  const importFromFile = useProjectStore((s) => s.importFromFile);

  const handleDrop = useCallback(
    async (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(false);

      const file = e.dataTransfer.files?.[0];
      if (!file) return;

      const name = file.name.toLowerCase();
      if (name.endsWith('.stl')) {
        handleSTLFile(file);
      } else if (name.endsWith('.json') || name.endsWith('.nprint')) {
        // Import NodePrint project (JSON or NPrint format)
        try {
          await importFromFile(file);
        } catch (error) {
          console.error('Failed to import file:', error);
        }
      }
    },
    [handleSTLFile, importFromFile]
  );

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const name = file.name.toLowerCase();
      if (name.endsWith('.stl')) {
        handleSTLFile(file);
      } else if (name.endsWith('.json') || name.endsWith('.nprint')) {
        try {
          await importFromFile(file);
        } catch (error) {
          console.error('Failed to import file:', error);
        }
      }
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSTLImport = () => {
    if (!importState.simplifiedFrame) return;

    // Convert to project format and set
    const { nodes, edges } = convertToProjectFormat(importState.simplifiedFrame, defaultProfileId);
    setGraph(nodes, edges);

    // Auto-select profile based on model dimensions
    const stats = importState.simplifiedFrame.stats;
    const avgDimension = (stats.boundingSize[0] + stats.boundingSize[1] + stats.boundingSize[2]) / 3;
    const suggestedDiameter = Math.max(1, Math.min(avgDimension / 60, 25));

    // Find closest profile to suggested diameter
    const allProfiles = { ...profiles, ...customProfiles };
    const profileList = Object.values(allProfiles);
    const closestProfile = findClosestProfile(profileList, suggestedDiameter);

    if (closestProfile) {
      setActiveProfileId(closestProfile.id);

      // Update all edges with the suggested profile
      for (const edgeId of Object.keys(edges)) {
        edges[edgeId].profileId = closestProfile.id;
      }
      // Re-set graph with updated profile
      setGraph(nodes, edges);
    }

    // Clear state
    setImportState(initialImportState);
  };

  const handleCancelSTL = () => {
    setImportState(initialImportState);
  };

  const getStatusText = () => {
    if (generationSession?.stage === 'generating') {
      return language === 'ru' ? 'Создаю каркас...' : 'Creating frame...';
    }
    if (generationSession?.stage === 'refining') {
      return language === 'ru' ? 'Подбираю варианты...' : 'Finding variants...';
    }
    if (aiFlowState.stage === 'analyzing') {
      return language === 'ru' ? 'Анализ запроса...' : 'Analyzing...';
    }
    if (aiFlowState.stage === 'generating') {
      return language === 'ru' ? 'Генерация...' : 'Generating...';
    }
    return '';
  };

  // Calculate variant info for display
  const getVariantInfo = () => {
    if (!generationSession) return null;
    const { rejectedIds, totalAvailable } = generationSession;
    const availableCount = totalAvailable - rejectedIds.length;
    return {
      current: rejectedIds.length + 1,
      total: totalAvailable,
      remaining: availableCount,
    };
  };

  return (
    <div className="absolute bottom-6 left-1/2 -translate-x-1/2 w-full max-w-2xl px-4 z-30 pointer-events-none">
      {/* STL Import Panel */}
      {importState.file && (
        <div className="pointer-events-auto mb-3 bg-white/95 backdrop-blur-xl rounded-2xl shadow-2xl border border-slate-200 p-4">
          {/* Header */}
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-blue-100 rounded-xl flex items-center justify-center">
                <FileBox className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <div className="text-sm font-bold text-slate-800">{importState.file.name}</div>
                <div className="text-[10px] font-medium text-slate-400">
                  {(importState.file.size / 1024).toFixed(1)} KB
                </div>
              </div>
            </div>
            <button
              onClick={handleCancelSTL}
              className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
            >
              <X size={16} className="text-slate-400" />
            </button>
          </div>

          {/* Loading state */}
          {importState.stage === 'loading' && (
            <div className="flex items-center justify-center py-4">
              <Loader2 size={24} className="animate-spin text-blue-500" />
              <span className="ml-2 text-sm font-medium text-slate-500">
                {language === 'ru' ? 'Обработка...' : 'Processing...'}
              </span>
            </div>
          )}

          {/* Stage 1: Set Dimension */}
          {importState.stage === 'set_dimension' && (
            <div className="space-y-4">
              {/* Original stats */}
              {importState.simplifiedFrame && (
                <div className="grid grid-cols-2 gap-2">
                  <div className="bg-slate-50 p-2 rounded-lg text-center">
                    <div className="text-[10px] font-black text-slate-400 uppercase">
                      {language === 'ru' ? 'Узлов' : 'Nodes'}
                    </div>
                    <div className="text-lg font-black text-blue-600">
                      {importState.simplifiedFrame.stats.resultNodes}
                    </div>
                  </div>
                  <div className="bg-slate-50 p-2 rounded-lg text-center">
                    <div className="text-[10px] font-black text-slate-400 uppercase">
                      {language === 'ru' ? 'Рёбер' : 'Edges'}
                    </div>
                    <div className="text-lg font-black text-slate-700">
                      {importState.simplifiedFrame.edges.length}
                    </div>
                  </div>
                </div>
              )}

              {/* Dimension input */}
              <div className="bg-blue-50 p-4 rounded-xl border border-blue-200">
                <div className="flex items-center gap-2 mb-3">
                  <Ruler size={16} className="text-blue-600" />
                  <span className="text-xs font-black text-blue-800 uppercase">
                    {language === 'ru' ? 'Укажите габарит' : 'Set Target Size'}
                  </span>
                </div>
                <p className="text-[11px] text-blue-700 mb-3">
                  {language === 'ru'
                    ? 'Введите максимальный размер модели в миллиметрах (по наибольшей оси)'
                    : 'Enter the maximum model size in millimeters (largest axis)'}
                </p>
                <div className="flex items-center gap-2">
                  <input
                    ref={dimensionInputRef}
                    type="number"
                    min="10"
                    max="10000"
                    step="1"
                    value={importState.targetDimension}
                    onChange={(e) =>
                      setImportState((prev) => ({ ...prev, targetDimension: e.target.value }))
                    }
                    onKeyDown={handleDimensionKeyDown}
                    placeholder={language === 'ru' ? 'напр. 200' : 'e.g. 200'}
                    className="flex-1 px-3 py-2 bg-white border border-blue-300 rounded-lg text-sm font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <span className="text-sm font-bold text-blue-600">mm</span>
                  <button
                    onClick={handleDimensionSubmit}
                    disabled={!importState.targetDimension || parseFloat(importState.targetDimension) <= 0}
                    className="p-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <ArrowRight size={18} />
                  </button>
                </div>
                {originalDimensions && (
                  <p className="text-[10px] text-blue-500 mt-2">
                    {language === 'ru'
                      ? `Исходный размер: ${originalDimensions.x}×${originalDimensions.y}×${originalDimensions.z} (макс: ${originalDimensions.max})`
                      : `Original size: ${originalDimensions.x}×${originalDimensions.y}×${originalDimensions.z} (max: ${originalDimensions.max})`}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Stage 2: Adjust Nodes */}
          {importState.stage === 'adjust_nodes' && importState.simplifiedFrame && importState.nodeLimits && (
            <div className="space-y-4">
              {/* Stats */}
              <div className="grid grid-cols-3 gap-2">
                <div className="bg-slate-50 p-2 rounded-lg text-center">
                  <div className="text-[10px] font-black text-slate-400 uppercase">
                    {language === 'ru' ? 'Узлов' : 'Nodes'}
                  </div>
                  <div className="text-lg font-black text-blue-600">
                    {importState.simplifiedFrame.stats.resultNodes}
                  </div>
                </div>
                <div className="bg-slate-50 p-2 rounded-lg text-center">
                  <div className="text-[10px] font-black text-slate-400 uppercase">
                    {language === 'ru' ? 'Рёбер' : 'Edges'}
                  </div>
                  <div className="text-lg font-black text-slate-700">
                    {importState.simplifiedFrame.edges.length}
                  </div>
                </div>
                <div className="bg-slate-50 p-2 rounded-lg text-center">
                  <div className="text-[10px] font-black text-slate-400 uppercase">
                    {language === 'ru' ? 'Размер' : 'Size'}
                  </div>
                  <div className="text-xs font-bold text-slate-600">
                    {importState.simplifiedFrame.stats.boundingSize[0]}×
                    {importState.simplifiedFrame.stats.boundingSize[1]}×
                    {importState.simplifiedFrame.stats.boundingSize[2]}
                  </div>
                </div>
              </div>

              {/* Edge length info */}
              <div className="flex items-center gap-2 text-[10px] font-medium text-slate-500">
                <Box size={12} />
                <span>
                  {language === 'ru' ? 'Длина рёбер:' : 'Edge length:'}{' '}
                  {importState.simplifiedFrame.stats.minEdgeLength}–
                  {importState.simplifiedFrame.stats.maxEdgeLength} mm
                </span>
                {importState.simplifiedFrame.stats.minEdgeLength < MIN_EDGE_LENGTH && (
                  <span className="text-orange-500 font-bold">
                    ({language === 'ru' ? `мин. ${MIN_EDGE_LENGTH}mm` : `min ${MIN_EDGE_LENGTH}mm`})
                  </span>
                )}
              </div>

              {/* Node count slider */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-black text-slate-500 uppercase">
                    {language === 'ru' ? 'Количество узлов' : 'Node Count'}
                  </span>
                  <span className="text-xs font-mono font-bold text-blue-600">
                    {importState.targetNodeCount}
                  </span>
                </div>
                <input
                  type="range"
                  min={importState.nodeLimits.min}
                  max={importState.nodeLimits.max}
                  step="1"
                  value={importState.targetNodeCount}
                  onChange={(e) =>
                    setImportState((prev) => ({
                      ...prev,
                      targetNodeCount: Number(e.target.value),
                    }))
                  }
                  className="w-full h-2 bg-slate-200 rounded-full appearance-none cursor-pointer accent-blue-600"
                />
                <div className="flex justify-between mt-1 text-[9px] font-bold text-slate-300 uppercase">
                  <span>
                    {importState.nodeLimits.min} ({language === 'ru' ? 'мин' : 'min'})
                  </span>
                  <span className="text-blue-400">
                    {importState.nodeLimits.recommended} ({language === 'ru' ? 'рек.' : 'rec.'})
                  </span>
                  <span>
                    {importState.nodeLimits.max} ({language === 'ru' ? 'макс' : 'max'})
                  </span>
                </div>
              </div>

              {/* Import button */}
              <div className="flex items-center justify-between pt-2">
                <button
                  onClick={() => setImportState((prev) => ({ ...prev, stage: 'set_dimension' }))}
                  className="text-xs font-bold text-slate-500 hover:text-slate-700 transition-colors"
                >
                  ← {language === 'ru' ? 'Назад' : 'Back'}
                </button>
                <button
                  onClick={handleSTLImport}
                  className="px-5 py-2.5 bg-blue-600 text-white rounded-xl text-xs font-black uppercase hover:bg-blue-700 transition-all shadow-lg shadow-blue-200"
                >
                  {language === 'ru' ? 'Импортировать' : 'Import'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Error Message */}
      {aiFlowState.error && (
        <div className="pointer-events-auto mb-3 bg-red-50 border border-red-200 rounded-2xl p-3 flex items-center justify-between">
          <span className="text-sm font-bold text-red-600">{aiFlowState.error}</span>
          <button
            onClick={resetAIFlow}
            className="p-1 hover:bg-red-100 rounded-lg transition-colors"
          >
            <X size={16} className="text-red-400" />
          </button>
        </div>
      )}

      {/* Generation Error */}
      {generationSession?.error && (
        <div className="pointer-events-auto mb-3 bg-red-50 border border-red-200 rounded-2xl p-3 flex items-center justify-between">
          <span className="text-sm font-bold text-red-600">{generationSession.error}</span>
          <button
            onClick={cancelGeneration}
            className="p-1 hover:bg-red-100 rounded-lg transition-colors"
          >
            <X size={16} className="text-red-400" />
          </button>
        </div>
      )}

      {/* Generation Feedback Bar */}
      {generationSession?.stage === 'ready' && (
        <div className="pointer-events-auto mb-3 bg-white/95 backdrop-blur-xl rounded-2xl shadow-2xl border border-slate-200 p-4">
          {/* Query display */}
          <div className="flex items-center gap-2 mb-3">
            <Sparkles size={14} className="text-blue-500" />
            <span className="text-xs font-bold text-slate-600 truncate">
              "{generationSession.query}"
            </span>
          </div>

          {/* Variant info */}
          {getVariantInfo() && (
            <div className="text-[10px] font-bold text-slate-400 mb-3">
              {language === 'ru'
                ? `Вариант ${getVariantInfo()!.current} из ${getVariantInfo()!.total}`
                : `Variant ${getVariantInfo()!.current} of ${getVariantInfo()!.total}`}
            </div>
          )}

          {/* Action buttons */}
          <div className="flex items-center gap-2">
            <button
              onClick={handleAccept}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-green-500 text-white rounded-xl text-xs font-black uppercase hover:bg-green-600 transition-all shadow-lg shadow-green-200"
            >
              <Check size={16} />
              {language === 'ru' ? 'Принять' : 'Accept'}
            </button>
            <button
              onClick={handleNextVariant}
              disabled={isProcessing || (getVariantInfo()?.remaining ?? 0) <= 1}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-500 text-white rounded-xl text-xs font-black uppercase hover:bg-blue-600 transition-all shadow-lg shadow-blue-200 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <RefreshCw size={16} className={isProcessing ? 'animate-spin' : ''} />
              {language === 'ru' ? 'Другой' : 'Next'}
            </button>
            <button
              onClick={handleCancel}
              className="px-4 py-2.5 bg-slate-100 text-slate-600 rounded-xl text-xs font-black uppercase hover:bg-slate-200 transition-all"
            >
              <X size={16} />
            </button>
          </div>
        </div>
      )}

      {/* Main Command Bar */}
      <div
        className={`pointer-events-auto bg-white/95 backdrop-blur-xl rounded-2xl shadow-2xl border transition-all ${
          isDragging ? 'border-blue-400 ring-4 ring-blue-100' : 'border-slate-200'
        }`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <div className="flex items-end gap-2 p-2">
          {/* File Button */}
          <button
            onClick={() => fileInputRef.current?.click()}
            className="p-3 hover:bg-slate-100 rounded-xl transition-colors text-slate-400 hover:text-slate-600"
            title={language === 'ru' ? 'Загрузить файл (STL/JSON/NPrint)' : 'Upload file (STL/JSON/NPrint)'}
          >
            <Paperclip size={18} />
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".stl,.json,.nprint"
            onChange={handleFileSelect}
            className="hidden"
          />

          {/* Textarea */}
          <div className="flex-1 relative">
            <textarea
              ref={textareaRef}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                isDragging
                  ? language === 'ru'
                    ? 'Отпустите файл здесь...'
                    : 'Drop file here...'
                  : language === 'ru'
                    ? 'Опишите каркас или перетащите файл...'
                    : 'Describe a frame or drop file...'
              }
              disabled={isProcessing}
              rows={1}
              className="w-full bg-transparent border-none outline-none resize-none text-sm text-slate-800 placeholder:text-slate-400 py-3 px-2 max-h-[120px]"
            />
          </div>

          {/* Submit Button */}
          <button
            onClick={handleSubmit}
            disabled={isProcessing || !prompt.trim()}
            className={`p-3 rounded-xl transition-all ${
              isProcessing || !prompt.trim()
                ? 'bg-slate-100 text-slate-400'
                : 'bg-blue-600 text-white hover:bg-blue-700 shadow-lg shadow-blue-200'
            }`}
          >
            {isProcessing ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
          </button>
        </div>

        {/* Status Bar */}
        {isProcessing && !importState.file && (
          <div className="px-4 pb-3">
            <div className="flex items-center gap-2 text-[10px] font-bold text-slate-500 uppercase">
              <Sparkles size={12} className="text-blue-500" />
              {getStatusText()}
            </div>
            <div className="mt-2 w-full bg-slate-100 h-1 rounded-full overflow-hidden">
              <div className="bg-blue-500 h-full w-1/3 animate-pulse rounded-full" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
