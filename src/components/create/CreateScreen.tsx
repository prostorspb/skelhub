/**
 * CreateScreen Component - Variant B: Split Layout
 *
 * Split layout design:
 * - Left: New Project options (AI, Import STL, Draw, Primitives, Community)
 * - Right: Your Projects (recent/saved projects)
 *
 * Supports light/dark theme via uiStore.
 */

import { useState, useCallback, useRef, useEffect, useMemo } from 'react';
import {
  Loader2,
  ArrowRight,
  Upload,
  Pencil,
  Sparkles,
  X,
  Ruler,
  Box,
  Trash2,
  Copy,
  MoreVertical,
  Bone,
} from 'lucide-react';
import * as THREE from 'three';
import { useUIStore } from '../../stores/uiStore';
import { useProjectStore } from '../../stores/projectStore';
import { useProjectsStore } from '../../stores/projectsStore';
import {
  PRIMITIVE_LIBRARY,
  generatePrimitive,
} from '../../services/primitiveLibrary';
import {
  COMMUNITY_CATALOG,
  generateFromEntry,
  loadModularProject,
  isModularProject,
  type CatalogEntry,
} from '../../services/frameCatalog';
import {
  searchModels,
  loadModel,
  type SearchResult as Thingi10kResult,
} from '../../services/thingi10kService';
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
import { findClosestProfile } from '../../services/profileUtils';

type ImportStage = 'idle' | 'loading' | 'set_dimension' | 'adjust_nodes';

interface ImportState {
  stage: ImportStage;
  file: File | null;
  originalMesh: ParsedMesh | null;
  scaledMesh: ScaledMesh | null;
  simplifiedFrame: SimplifiedFrame | null;
  targetDimension: string;
  targetNodeCount: number;
  nodeLimits: NodeLimits | null;
}

const initialImportState: ImportState = {
  stage: 'idle',
  file: null,
  originalMesh: null,
  scaledMesh: null,
  simplifiedFrame: null,
  targetDimension: '',
  targetNodeCount: 100,
  nodeLimits: null,
};


export function CreateScreen() {
  const language = useUIStore((s) => s.language);
  const theme = useUIStore((s) => s.theme);
  const setActiveModule = useUIStore((s) => s.setActiveModule);
  const setAIError = useUIStore((s) => s.setAIError);
  const setIsImporting = useUIStore((s) => s.setIsImporting);
  const setActiveProfileId = useUIStore((s) => s.setActiveProfileId);

  const profiles = useProjectStore((s) => s.profiles);
  const customProfiles = useProjectStore((s) => s.customProfiles);
  const setGraph = useProjectStore((s) => s.setGraph);
  const loadFromProjectData = useProjectStore((s) => s.loadFromProjectData);

  // Projects store
  const projects = useProjectsStore((s) => s.projects);
  const createNewProject = useProjectsStore((s) => s.createProject);
  const openProject = useProjectsStore((s) => s.openProject);
  const deleteProject = useProjectsStore((s) => s.deleteProject);
  const duplicateProject = useProjectsStore((s) => s.duplicateProject);

  const [aiPrompt, setAiPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [importState, setImportState] = useState<ImportState>(initialImportState);
  const [projectMenuId, setProjectMenuId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const dimensionInputRef = useRef<HTMLInputElement>(null);

  const defaultProfileId = Object.keys(profiles)[0] || 'default';

  const isDark = theme === 'dark';

  const T = {
    newProject: language === 'ru' ? 'Новый проект' : 'New Project',
    chooseHow: language === 'ru' ? 'Выберите способ' : 'Choose how to start',
    aiAssistant: language === 'ru' ? 'AI Ассистент' : 'AI Assistant',
    aiDescription: language === 'ru' ? 'Опишите, что хотите построить' : 'Describe what you want to build',
    aiPlaceholder: language === 'ru' ? 'Полка для растений...' : 'A shelf for plants...',
    generate: language === 'ru' ? 'Создать' : 'Generate',
    importSTL: language === 'ru' ? 'Импорт STL' : 'Import STL',
    convertModel: language === 'ru' ? 'Конвертировать 3D модель' : 'Convert 3D model',
    drawManually: language === 'ru' ? 'Нарисовать' : 'Draw Manually',
    createFromScratch: language === 'ru' ? 'Создать с нуля' : 'Create from scratch',
    basicShapes: language === 'ru' ? 'Базовые формы' : 'Basic Shapes',
    community: language === 'ru' ? 'Коллекция' : 'Community Templates',
    yourProjects: language === 'ru' ? 'Ваши проекты' : 'Your Projects',
    continueWork: language === 'ru' ? 'Продолжите работу' : 'Continue where you left off',
    viewAll: language === 'ru' ? 'Смотреть все' : 'View All',
    open: language === 'ru' ? 'Открыть' : 'Open',
    nodes: language === 'ru' ? 'узлов' : 'nodes',
    edges: language === 'ru' ? 'рёбер' : 'edges',
    connectors: language === 'ru' ? 'коннекторов' : 'connectors',
    modified: language === 'ru' ? 'Изменено' : 'Modified',
    noProjects: language === 'ru' ? 'Начните новый проект' : 'Start a new project to see it here',
    more: language === 'ru' ? 'ещё' : 'more',
    processing: language === 'ru' ? 'Обработка...' : 'Processing...',
    setSize: language === 'ru' ? 'Укажите габарит' : 'Set Target Size',
    sizeHint: language === 'ru'
      ? 'Введите максимальный размер модели в миллиметрах'
      : 'Enter the maximum model size in millimeters',
    originalSize: language === 'ru' ? 'Исходный размер' : 'Original size',
    nodeCount: language === 'ru' ? 'Количество узлов' : 'Node Count',
    edgeLength: language === 'ru' ? 'Длина рёбер' : 'Edge length',
    import: language === 'ru' ? 'Импортировать' : 'Import',
    back: language === 'ru' ? 'Назад' : 'Back',
  };

  // Focus dimension input when stage changes
  useEffect(() => {
    if (importState.stage === 'set_dimension' && dimensionInputRef.current) {
      dimensionInputRef.current.focus();
    }
  }, [importState.stage]);

  // Re-simplify when node count changes
  useEffect(() => {
    if (importState.stage !== 'adjust_nodes' || !importState.scaledMesh) return;

    const timer = setTimeout(() => {
      const simplified = simplifyMesh(importState.scaledMesh!, importState.targetNodeCount);
      setImportState((prev) => ({ ...prev, simplifiedFrame: simplified }));
    }, 50);

    return () => clearTimeout(timer);
  }, [importState.targetNodeCount, importState.scaledMesh, importState.stage]);

  // Calculate original mesh dimensions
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

  // Handle AI generation
  const handleGenerate = useCallback(async () => {
    if (!aiPrompt.trim() || isGenerating) return;

    setIsGenerating(true);
    try {
      const results: Thingi10kResult[] = await searchModels(aiPrompt.trim(), 10);

      if (results.length === 0) {
        setAIError(language === 'ru' ? 'Ничего не найдено' : 'No results found');
        setIsGenerating(false);
        return;
      }

      const buffer = await loadModel(results[0].fileId);
      const mesh = parseSTLBuffer(buffer);
      const scaled = scaleMesh(mesh, 100);
      const simplified = simplifyMesh(scaled, 200);
      const { nodes, edges } = convertToProjectFormat(simplified, defaultProfileId);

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

      // Create new project
      createNewProject(aiPrompt.trim().slice(0, 50));
      setGraph(nodes, edges);
      setActiveModule('frame');
    } catch (error) {
      console.error('Generation error:', error);
      setAIError(language === 'ru' ? 'Ошибка генерации' : 'Generation failed');
    } finally {
      setIsGenerating(false);
    }
  }, [aiPrompt, isGenerating, profiles, customProfiles, defaultProfileId, language, setAIError, setActiveProfileId, setGraph, setActiveModule, createNewProject]);

  // Handle primitive click
  const handlePrimitiveClick = (primitiveId: string) => {
    const primitive = PRIMITIVE_LIBRARY.find((p) => p.id === primitiveId);
    const frame = generatePrimitive(primitiveId, 100);
    if (frame) {
      for (const edge of Object.values(frame.edges)) {
        edge.profileId = defaultProfileId;
      }
      // Create new project with primitive name
      const name = primitive
        ? (language === 'ru' ? primitive.nameRu : primitive.name)
        : primitiveId;
      createNewProject(name);
      setGraph(frame.nodes, frame.edges);
      setActiveModule('frame');
    }
  };

  // Handle catalog entry click
  const handleCatalogEntryClick = async (entry: CatalogEntry) => {
    const name = language === 'ru' ? entry.name.ru : entry.name.en;

    // Handle modular projects (async loading)
    if (isModularProject(entry)) {
      setIsImporting(true);
      try {
        const data = await loadModularProject(entry);
        if (data) {
          createNewProject(name);
          setGraph(data.nodes, data.edges);
          setActiveModule('frame');
        } else {
          setAIError(language === 'ru' ? 'Ошибка загрузки проекта' : 'Failed to load project');
        }
      } catch (error) {
        console.error('Error loading modular project:', error);
        setAIError(language === 'ru' ? 'Ошибка загрузки проекта' : 'Failed to load project');
      } finally {
        setIsImporting(false);
      }
      return;
    }

    // Handle regular catalog entries (sync)
    const frame = generateFromEntry(entry, defaultProfileId);
    if (frame) {
      createNewProject(name);
      setGraph(frame.nodes, frame.edges);
      setActiveModule('frame');
    }
  };

  // Handle STL file
  const handleSTLFile = useCallback(
    async (file: File) => {
      setImportState({ ...initialImportState, stage: 'loading', file });
      setIsImporting(true);

      try {
        const mesh = await parseSTLFile(file);
        const initialSimplified = simplifyMesh(mesh, INITIAL_TARGET_NODES, 0);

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

    const scaled = scaleMesh(importState.originalMesh, dimension);
    const limits = calculateNodeLimits(scaled);

    const initialNodeCount = importState.simplifiedFrame.stats.resultNodes;
    limits.max = Math.min(limits.max, initialNodeCount);
    limits.recommended = Math.min(limits.recommended, initialNodeCount);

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

  // Handle STL import final
  const handleSTLImport = () => {
    if (!importState.simplifiedFrame || !importState.file) return;

    const { nodes, edges } = convertToProjectFormat(importState.simplifiedFrame, defaultProfileId);

    const stats = importState.simplifiedFrame.stats;
    const avgDimension = (stats.boundingSize[0] + stats.boundingSize[1] + stats.boundingSize[2]) / 3;
    const suggestedDiameter = Math.max(1, Math.min(avgDimension / 60, 25));

    const allProfiles = { ...profiles, ...customProfiles };
    const closestProfile = findClosestProfile(Object.values(allProfiles), suggestedDiameter);

    if (closestProfile) {
      setActiveProfileId(closestProfile.id);
      for (const edgeId of Object.keys(edges)) {
        edges[edgeId].profileId = closestProfile.id;
      }
    }

    // Create new project with file name (without .stl extension)
    const name = importState.file.name.replace(/\.stl$/i, '');
    createNewProject(name);
    setGraph(nodes, edges);
    setImportState(initialImportState);
    setActiveModule('frame');
  };

  // Drag handlers
  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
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

  // Handle start from scratch (create new project)
  const handleStartEmpty = () => {
    const projectId = createNewProject(language === 'ru' ? 'Новый проект' : 'New Project');
    if (projectId) {
      setGraph({}, {});
      setActiveModule('frame');
    }
  };

  // Handle opening an existing project
  const handleOpenProject = (projectId: string) => {
    const data = openProject(projectId);
    if (data) {
      loadFromProjectData(data);
      setActiveModule('frame');
    }
  };

  // Handle duplicating a project
  const handleDuplicateProject = (projectId: string) => {
    const newId = duplicateProject(projectId);
    if (newId) {
      const data = openProject(newId);
      if (data) {
        loadFromProjectData(data);
        setActiveModule('frame');
      }
    }
    setProjectMenuId(null);
  };

  // Handle deleting a project
  const handleDeleteProject = (projectId: string) => {
    if (window.confirm(language === 'ru' ? 'Удалить проект?' : 'Delete project?')) {
      deleteProject(projectId);
    }
    setProjectMenuId(null);
  };

  // Community templates (first 7 + count)
  const visibleCommunity = COMMUNITY_CATALOG.slice(0, 7);
  const remainingCount = COMMUNITY_CATALOG.length - 7;

  // Time formatting
  const formatTime = (timestamp: number) => {
    const now = Date.now();
    const diff = now - timestamp;
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const days = Math.floor(hours / 24);

    if (hours < 1) return language === 'ru' ? 'только что' : 'just now';
    if (hours < 24) return language === 'ru' ? `${hours} ч. назад` : `${hours} hours ago`;
    if (days === 1) return language === 'ru' ? 'вчера' : 'yesterday';
    return language === 'ru' ? `${days} дн. назад` : `${days} days ago`;
  };

  // Theme-based classes
  const bgMain = isDark ? 'bg-slate-900' : 'bg-slate-50';
  const bgPanel = isDark ? 'bg-slate-900' : 'bg-white';
  const bgPanelSecondary = isDark ? 'bg-slate-950' : 'bg-slate-100';
  const borderColor = isDark ? 'border-slate-800' : 'border-slate-200';
  const textPrimary = isDark ? 'text-white' : 'text-slate-900';
  const textSecondary = isDark ? 'text-slate-400' : 'text-slate-500';
  const textMuted = isDark ? 'text-slate-500' : 'text-slate-400';
  const bgCard = isDark ? 'bg-slate-800' : 'bg-white';
  const bgCardHover = isDark ? 'hover:bg-slate-700' : 'hover:bg-slate-50';
  const borderCard = isDark ? 'border-slate-700' : 'border-slate-200';

  return (
    <div
      className={`w-full h-full ${bgMain} flex flex-col overflow-hidden`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Main Content - Split Layout */}
      <div className="flex-1 flex pt-16">
        {/* Left Panel - New Project Options */}
        <div className={`w-1/2 ${bgPanel} p-8 border-r ${borderColor} overflow-auto`}>
          <div className="max-w-lg mx-auto">
            <h1 className={`text-3xl font-black ${textPrimary} mb-2`}>{T.newProject}</h1>
            <p className={`${textSecondary} mb-8`}>{T.chooseHow}</p>

            {/* Import Modal (when file is being processed) */}
            {importState.stage !== 'idle' && importState.file && (
              <div className={`${bgCard} rounded-2xl p-6 mb-6 border ${borderCard}`}>
                {/* Header */}
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-blue-600/20 rounded-xl flex items-center justify-center">
                      <Upload className="w-5 h-5 text-blue-400" />
                    </div>
                    <div>
                      <div className={`text-sm font-bold ${textPrimary}`}>{importState.file.name}</div>
                      <div className={`text-[10px] font-medium ${textMuted}`}>
                        {(importState.file.size / 1024).toFixed(1)} KB
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => setImportState(initialImportState)}
                    className={`p-2 ${bgCardHover} rounded-lg transition-colors`}
                  >
                    <X size={16} className={textMuted} />
                  </button>
                </div>

                {/* Loading */}
                {importState.stage === 'loading' && (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 size={24} className="animate-spin text-blue-500" />
                    <span className={`ml-2 text-sm font-medium ${textSecondary}`}>{T.processing}</span>
                  </div>
                )}

                {/* Set Dimension */}
                {importState.stage === 'set_dimension' && (
                  <div className="space-y-4">
                    {importState.simplifiedFrame && (
                      <div className="grid grid-cols-2 gap-2">
                        <div className={`${isDark ? 'bg-slate-900' : 'bg-slate-100'} p-3 rounded-xl text-center`}>
                          <div className={`text-[10px] font-black ${textMuted} uppercase`}>{T.nodes}</div>
                          <div className="text-lg font-black text-blue-400">
                            {importState.simplifiedFrame.stats.resultNodes}
                          </div>
                        </div>
                        <div className={`${isDark ? 'bg-slate-900' : 'bg-slate-100'} p-3 rounded-xl text-center`}>
                          <div className={`text-[10px] font-black ${textMuted} uppercase`}>{T.edges}</div>
                          <div className={`text-lg font-black ${textPrimary}`}>
                            {importState.simplifiedFrame.edges.length}
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="bg-blue-600/10 p-4 rounded-xl border border-blue-600/30">
                      <div className="flex items-center gap-2 mb-3">
                        <Ruler size={16} className="text-blue-400" />
                        <span className="text-xs font-black text-blue-400 uppercase">{T.setSize}</span>
                      </div>
                      <p className={`text-[11px] ${isDark ? 'text-blue-300' : 'text-blue-600'} mb-3`}>{T.sizeHint}</p>
                      <div className="flex items-center gap-2">
                        <input
                          ref={dimensionInputRef}
                          type="number"
                          min="10"
                          max="10000"
                          value={importState.targetDimension}
                          onChange={(e) => setImportState((prev) => ({ ...prev, targetDimension: e.target.value }))}
                          onKeyDown={(e) => e.key === 'Enter' && handleDimensionSubmit()}
                          placeholder="e.g. 200"
                          className={`flex-1 px-3 py-2 ${isDark ? 'bg-slate-800 border-slate-600' : 'bg-white border-blue-300'} border rounded-lg text-sm font-bold ${textPrimary} focus:outline-none focus:ring-2 focus:ring-blue-500`}
                        />
                        <span className="text-sm font-bold text-blue-400">mm</span>
                        <button
                          onClick={handleDimensionSubmit}
                          disabled={!importState.targetDimension || parseFloat(importState.targetDimension) <= 0}
                          className="p-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
                        >
                          <ArrowRight size={18} />
                        </button>
                      </div>
                      {originalDimensions && (
                        <p className={`text-[10px] ${isDark ? 'text-blue-400' : 'text-blue-500'} mt-2`}>
                          {T.originalSize}: {originalDimensions.x}×{originalDimensions.y}×{originalDimensions.z}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* Adjust Nodes */}
                {importState.stage === 'adjust_nodes' && importState.simplifiedFrame && importState.nodeLimits && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-3 gap-2">
                      <div className={`${isDark ? 'bg-slate-900' : 'bg-slate-100'} p-3 rounded-xl text-center`}>
                        <div className={`text-[10px] font-black ${textMuted} uppercase`}>{T.nodes}</div>
                        <div className="text-lg font-black text-blue-400">
                          {importState.simplifiedFrame.stats.resultNodes}
                        </div>
                      </div>
                      <div className={`${isDark ? 'bg-slate-900' : 'bg-slate-100'} p-3 rounded-xl text-center`}>
                        <div className={`text-[10px] font-black ${textMuted} uppercase`}>{T.edges}</div>
                        <div className={`text-lg font-black ${textPrimary}`}>
                          {importState.simplifiedFrame.edges.length}
                        </div>
                      </div>
                      <div className={`${isDark ? 'bg-slate-900' : 'bg-slate-100'} p-3 rounded-xl text-center`}>
                        <div className={`text-[10px] font-black ${textMuted} uppercase`}>Size</div>
                        <div className={`text-xs font-bold ${textSecondary}`}>
                          {importState.simplifiedFrame.stats.boundingSize[0]}×
                          {importState.simplifiedFrame.stats.boundingSize[1]}×
                          {importState.simplifiedFrame.stats.boundingSize[2]}
                        </div>
                      </div>
                    </div>

                    <div className={`flex items-center gap-2 text-[10px] font-medium ${textMuted}`}>
                      <Box size={12} />
                      <span>
                        {T.edgeLength}: {importState.simplifiedFrame.stats.minEdgeLength}–
                        {importState.simplifiedFrame.stats.maxEdgeLength} mm
                      </span>
                      {importState.simplifiedFrame.stats.minEdgeLength < MIN_EDGE_LENGTH && (
                        <span className="text-orange-500 font-bold">(min {MIN_EDGE_LENGTH}mm)</span>
                      )}
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className={`text-[10px] font-black ${textMuted} uppercase`}>{T.nodeCount}</span>
                        <span className="text-xs font-mono font-bold text-blue-400">
                          {importState.targetNodeCount}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={importState.nodeLimits.min}
                        max={importState.nodeLimits.max}
                        value={importState.targetNodeCount}
                        onChange={(e) => setImportState((prev) => ({ ...prev, targetNodeCount: Number(e.target.value) }))}
                        className="w-full h-2 bg-slate-700 rounded-full appearance-none cursor-pointer accent-blue-600"
                      />
                      <div className={`flex justify-between mt-1 text-[9px] font-bold ${textMuted} uppercase`}>
                        <span>{importState.nodeLimits.min} (min)</span>
                        <span className="text-blue-400">{importState.nodeLimits.recommended} (rec.)</span>
                        <span>{importState.nodeLimits.max} (max)</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2">
                      <button
                        onClick={() => setImportState((prev) => ({ ...prev, stage: 'set_dimension' }))}
                        className={`text-xs font-bold ${textSecondary} hover:${textPrimary} transition-colors`}
                      >
                        ← {T.back}
                      </button>
                      <button
                        onClick={handleSTLImport}
                        className="px-5 py-2.5 bg-blue-600 text-white rounded-xl text-xs font-black uppercase hover:bg-blue-700 transition-all"
                      >
                        {T.import}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* AI Assistant - Featured */}
            {importState.stage === 'idle' && (
              <div className="bg-gradient-to-r from-violet-600 to-purple-600 rounded-2xl p-6 mb-6">
                <div className="flex items-start gap-4">
                  <div className="w-14 h-14 bg-white/20 rounded-xl flex items-center justify-center flex-shrink-0">
                    <Sparkles className="w-7 h-7 text-white" />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-lg font-bold text-white mb-1">{T.aiAssistant}</h3>
                    <p className="text-white/70 text-sm mb-3">{T.aiDescription}</p>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={aiPrompt}
                        onChange={(e) => setAiPrompt(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleGenerate()}
                        placeholder={T.aiPlaceholder}
                        className="flex-1 bg-white/10 border border-white/20 rounded-lg px-4 py-2 text-white placeholder:text-white/40 text-sm outline-none focus:border-white/40"
                      />
                      <button
                        onClick={handleGenerate}
                        disabled={!aiPrompt.trim() || isGenerating}
                        className="px-4 py-2 bg-white text-purple-600 rounded-lg font-bold text-sm hover:bg-purple-50 disabled:opacity-50"
                      >
                        {isGenerating ? <Loader2 size={16} className="animate-spin" /> : T.generate}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Options Grid */}
            {importState.stage === 'idle' && (
              <div className="grid grid-cols-2 gap-4 mb-8">
                {/* Import STL */}
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className={`${bgCard} rounded-2xl p-5 text-left transition-all border ${borderCard} hover:border-blue-500 group`}
                >
                  <div className="w-12 h-12 bg-blue-600/20 rounded-xl flex items-center justify-center mb-3 group-hover:bg-blue-600 transition-colors">
                    <Upload className="w-6 h-6 text-blue-400 group-hover:text-white transition-colors" />
                  </div>
                  <h3 className={`font-bold ${textPrimary} mb-1`}>{T.importSTL}</h3>
                  <p className={`${textMuted} text-xs`}>{T.convertModel}</p>
                </button>

                {/* Draw */}
                <button
                  onClick={handleStartEmpty}
                  className={`${bgCard} rounded-2xl p-5 text-left transition-all border ${borderCard} hover:border-amber-500 group`}
                >
                  <div className="w-12 h-12 bg-amber-600/20 rounded-xl flex items-center justify-center mb-3 group-hover:bg-amber-600 transition-colors">
                    <Pencil className="w-6 h-6 text-amber-400 group-hover:text-white transition-colors" />
                  </div>
                  <h3 className={`font-bold ${textPrimary} mb-1`}>{T.drawManually}</h3>
                  <p className={`${textMuted} text-xs`}>{T.createFromScratch}</p>
                </button>
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept=".stl"
              onChange={handleFileSelect}
              className="hidden"
            />

            {/* Primitives */}
            {importState.stage === 'idle' && (
              <div className="mb-8">
                <h2 className={`text-sm font-bold ${textMuted} uppercase tracking-wider mb-4`}>
                  {T.basicShapes}
                </h2>
                <div className="flex flex-wrap gap-2">
                  {PRIMITIVE_LIBRARY.map((primitive) => (
                    <button
                      key={primitive.id}
                      onClick={() => handlePrimitiveClick(primitive.id)}
                      className={`px-4 py-2 ${bgCard} border ${borderCard} rounded-xl text-sm font-medium ${isDark ? 'text-slate-300' : 'text-slate-600'} hover:border-emerald-500 hover:text-emerald-400 transition-colors`}
                    >
                      {language === 'ru' ? primitive.nameRu : primitive.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Community */}
            {importState.stage === 'idle' && (
              <div>
                <h2 className={`text-sm font-bold ${textMuted} uppercase tracking-wider mb-4`}>
                  {T.community}
                </h2>
                <div className="grid grid-cols-4 gap-3">
                  {visibleCommunity.map((entry) => {
                    const isModular = isModularProject(entry);
                    const isAnatomy = entry.category === 'anatomy';
                    const IconComponent = isAnatomy ? Bone : Box;
                    const iconColor = isAnatomy
                      ? (isDark ? 'text-rose-400' : 'text-rose-500')
                      : (isDark ? 'text-green-400' : 'text-green-500');
                    const hoverBorder = isAnatomy ? 'hover:border-rose-500' : 'hover:border-green-500';

                    return (
                      <button
                        key={entry.id}
                        onClick={() => handleCatalogEntryClick(entry)}
                        className={`${bgCard} rounded-xl p-3 text-center transition-colors border ${borderCard} ${hoverBorder} ${bgCardHover} relative`}
                      >
                        {isModular && (
                          <span className="absolute -top-1 -right-1 px-1.5 py-0.5 bg-rose-500 text-white text-[8px] font-bold rounded-full uppercase">
                            {entry.nodeCount}
                          </span>
                        )}
                        <IconComponent className={`w-6 h-6 mx-auto mb-1 ${iconColor}`} />
                        <span className={`text-xs font-medium ${textMuted}`}>
                          {language === 'ru' ? entry.name.ru : entry.name.en}
                        </span>
                      </button>
                    );
                  })}
                  {remainingCount > 0 && (
                    <div className={`${bgCard} rounded-xl p-3 text-center border ${borderCard}`}>
                      <span className={`text-lg ${textMuted} mb-1 block`}>+{remainingCount}</span>
                      <span className={`text-xs font-medium ${textMuted}`}>{T.more}</span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Panel - Your Projects */}
        <div className={`w-1/2 ${bgPanelSecondary} p-8 overflow-auto`}>
          <div className="max-w-lg mx-auto">
            <div className="flex items-center justify-between mb-8">
              <div>
                <h2 className={`text-2xl font-bold ${textPrimary} mb-1`}>{T.yourProjects}</h2>
                <p className={`${textMuted} text-sm`}>{T.continueWork}</p>
              </div>
              {projects.length > 5 && (
                <button className="text-sm font-medium text-blue-400 hover:text-blue-300">
                  {T.viewAll}
                </button>
              )}
            </div>

            {/* Project List */}
            <div className="space-y-4">
              {projects.slice(0, 5).map((project) => (
                <div
                  key={project.id}
                  onClick={() => handleOpenProject(project.id)}
                  className={`${bgCard} rounded-2xl p-4 border ${borderCard} hover:border-slate-600 transition-all cursor-pointer group relative`}
                >
                  <div className="flex gap-4">
                    {/* Thumbnail */}
                    <div className={`w-24 h-24 ${isDark ? 'bg-slate-700' : 'bg-slate-200'} rounded-xl flex items-center justify-center flex-shrink-0 overflow-hidden`}>
                      {project.thumbnailDataUrl ? (
                        <img
                          src={project.thumbnailDataUrl}
                          alt={project.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Box className={`w-10 h-10 ${isDark ? 'text-slate-600' : 'text-slate-400'}`} />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className={`font-bold ${textPrimary} mb-1 truncate`}>{project.name}</h3>
                      <p className={`${textMuted} text-sm mb-2`}>
                        {T.modified} {formatTime(project.modifiedAt)}
                      </p>
                      <div className={`flex items-center gap-4 text-xs ${textMuted}`}>
                        <span>{project.nodeCount} {T.nodes}</span>
                        <span>{project.edgeCount} {T.edges}</span>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2 self-center">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setProjectMenuId(projectMenuId === project.id ? null : project.id);
                        }}
                        className={`p-2 rounded-lg ${bgCardHover} opacity-0 group-hover:opacity-100 transition-all`}
                      >
                        <MoreVertical size={16} className={textMuted} />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenProject(project.id);
                        }}
                        className="opacity-0 group-hover:opacity-100 transition-opacity px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-bold"
                      >
                        {T.open}
                      </button>
                    </div>
                  </div>

                  {/* Context menu */}
                  {projectMenuId === project.id && (
                    <div
                      className={`absolute right-4 top-16 ${bgCard} border ${borderCard} rounded-xl shadow-xl z-10 overflow-hidden`}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        onClick={() => handleDuplicateProject(project.id)}
                        className={`flex items-center gap-2 w-full px-4 py-2 text-sm ${textSecondary} ${bgCardHover} transition-colors`}
                      >
                        <Copy size={14} />
                        {language === 'ru' ? 'Дублировать' : 'Duplicate'}
                      </button>
                      <button
                        onClick={() => handleDeleteProject(project.id)}
                        className="flex items-center gap-2 w-full px-4 py-2 text-sm text-red-500 hover:bg-red-500/10 transition-colors"
                      >
                        <Trash2 size={14} />
                        {language === 'ru' ? 'Удалить' : 'Delete'}
                      </button>
                    </div>
                  )}
                </div>
              ))}

              {/* Empty state */}
              {projects.length === 0 && (
                <div className={`${isDark ? 'bg-slate-900/50' : 'bg-white/50'} rounded-2xl p-8 border border-dashed ${borderCard} text-center`}>
                  <Box className={`w-12 h-12 ${isDark ? 'text-slate-700' : 'text-slate-300'} mx-auto mb-4`} />
                  <p className={`${textMuted} text-sm`}>{T.noProjects}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Drag overlay */}
      {isDragging && (
        <div className="absolute inset-0 bg-blue-500/10 backdrop-blur-sm flex items-center justify-center pointer-events-none z-50">
          <div className={`${isDark ? 'bg-slate-800/90' : 'bg-white/90'} rounded-3xl p-8 shadow-2xl`}>
            <Upload size={48} className="mx-auto mb-4 text-blue-500" />
            <p className={`text-lg font-bold ${textPrimary}`}>{T.importSTL}</p>
          </div>
        </div>
      )}
    </div>
  );
}
