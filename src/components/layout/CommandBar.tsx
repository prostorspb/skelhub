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
import { Paperclip, Send, Loader2, X, FileBox, Sparkles, Box, Ruler, ArrowRight } from 'lucide-react';
import * as THREE from 'three';
import { useUIStore, useProjectStore } from '../../stores';
import { generateFrameFromPrompt } from '../../services/aiService';
import { convertAIFrameToProject } from '../../services/frameGenerator';
import {
  parseSTLFile,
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
  const setAIFlowStage = useUIStore((s) => s.setAIFlowStage);
  const setAIOriginalPrompt = useUIStore((s) => s.setAIOriginalPrompt);
  const setAIError = useUIStore((s) => s.setAIError);
  const resetAIFlow = useUIStore((s) => s.resetAIFlow);
  const isImporting = useUIStore((s) => s.isImporting);
  const setIsImporting = useUIStore((s) => s.setIsImporting);

  const profiles = useProjectStore((s) => s.profiles);
  const setGraph = useProjectStore((s) => s.setGraph);

  const [prompt, setPrompt] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  // STL import state
  const [importState, setImportState] = useState<ImportState>(initialImportState);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dimensionInputRef = useRef<HTMLInputElement>(null);

  const isProcessing =
    aiFlowState.stage === 'analyzing' || aiFlowState.stage === 'generating' || isImporting;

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

  const handleSubmit = async () => {
    if (!prompt.trim() || isProcessing) return;

    setAIOriginalPrompt(prompt);
    setAIFlowStage('analyzing');

    try {
      // Generate frame from AI
      setAIFlowStage('generating');
      const aiFrame = await generateFrameFromPrompt(prompt);

      // Convert to project format
      const { nodes: newNodes, edges: newEdges } = convertAIFrameToProject(
        aiFrame,
        defaultProfileId
      );

      // Set the graph
      setGraph(newNodes, newEdges);

      // Reset state
      setPrompt('');
      resetAIFlow();
    } catch (error) {
      console.error('AI Generation error:', error);
      setAIError(language === 'ru' ? 'Ошибка генерации' : 'Generation error');
    }
  };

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

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(false);

      const file = e.dataTransfer.files?.[0];
      if (file && file.name.toLowerCase().endsWith('.stl')) {
        handleSTLFile(file);
      }
    },
    [handleSTLFile]
  );

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && file.name.toLowerCase().endsWith('.stl')) {
      handleSTLFile(file);
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSTLImport = () => {
    if (!importState.simplifiedFrame) return;

    // Convert to project format and set
    const { nodes, edges } = convertToProjectFormat(importState.simplifiedFrame, defaultProfileId);
    setGraph(nodes, edges);

    // Clear state
    setImportState(initialImportState);
  };

  const handleCancelSTL = () => {
    setImportState(initialImportState);
  };

  const getStatusText = () => {
    if (aiFlowState.stage === 'analyzing') {
      return language === 'ru' ? 'Анализ запроса...' : 'Analyzing...';
    }
    if (aiFlowState.stage === 'generating') {
      return language === 'ru' ? 'Генерация...' : 'Generating...';
    }
    return '';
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
            title={language === 'ru' ? 'Загрузить STL' : 'Upload STL'}
          >
            <Paperclip size={18} />
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".stl"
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
                    ? 'Опишите каркас или перетащите STL...'
                    : 'Describe a frame or drop STL...'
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
