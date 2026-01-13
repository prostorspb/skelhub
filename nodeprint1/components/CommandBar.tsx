import React, { useState, useRef, useCallback, useEffect } from 'react';
import { useStore } from '../store';
import {
  Paperclip,
  Send,
  Loader2,
  X,
  FileBox,
  Sparkles
} from 'lucide-react';
import ClarificationForm from './ClarificationForm';

const CommandBar: React.FC = () => {
  const {
    aiFlowState,
    analyzePrompt,
    resetAIFlow,
    pendingSTLFile,
    setPendingSTLFile,
    reimportSTL,
    importThreshold,
    setImportThreshold,
    isImporting,
    nodes,
    t,
    language
  } = useStore();

  const T = t();
  const [prompt, setPrompt] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 120)}px`;
    }
  }, [prompt]);

  const handleSubmit = async () => {
    if (!prompt.trim() || aiFlowState.stage !== 'idle') return;
    await analyzePrompt(prompt);
    setPrompt('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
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

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const file = e.dataTransfer.files?.[0];
    if (file && file.name.toLowerCase().endsWith('.stl')) {
      setPendingSTLFile(file);
    }
  }, [setPendingSTLFile]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.name.toLowerCase().endsWith('.stl')) {
        setPendingSTLFile(file);
      }
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSTLImport = async () => {
    if (!pendingSTLFile) return;
    await reimportSTL(importThreshold);
    setPendingSTLFile(null);
  };

  const handleCancelSTL = () => {
    setPendingSTLFile(null);
  };

  const isProcessing = aiFlowState.stage === 'analyzing' || aiFlowState.stage === 'generating' || isImporting;
  const showClarification = aiFlowState.stage === 'clarifying';
  const nodeCount = Object.keys(nodes).length;

  return (
    <div className="absolute bottom-6 left-1/2 -translate-x-1/2 w-full max-w-2xl px-4 z-30 pointer-events-none">
      {/* Clarification Form */}
      {showClarification && (
        <div className="pointer-events-auto mb-3">
          <ClarificationForm />
        </div>
      )}

      {/* STL Import Panel */}
      {pendingSTLFile && (
        <div className="pointer-events-auto mb-3 bg-white/95 backdrop-blur-xl rounded-2xl shadow-2xl border border-slate-200 p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-blue-100 rounded-xl flex items-center justify-center">
                <FileBox className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <div className="text-sm font-bold text-slate-800">{pendingSTLFile.name}</div>
                <div className="text-[10px] font-medium text-slate-400">
                  {(pendingSTLFile.size / 1024).toFixed(1)} KB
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

          <div className="space-y-3">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-black text-slate-500 uppercase">
                  {language === 'ru' ? 'Упрощение' : 'Simplification'}
                </span>
                <span className="text-xs font-mono font-bold text-blue-600">{importThreshold}</span>
              </div>
              <input
                type="range"
                min="0"
                max="45"
                step="1"
                value={importThreshold}
                onChange={(e) => setImportThreshold(Number(e.target.value))}
                className="w-full h-2 bg-slate-200 rounded-full appearance-none cursor-pointer accent-blue-600"
              />
              <div className="flex justify-between mt-1 text-[9px] font-bold text-slate-300 uppercase">
                <span>{language === 'ru' ? 'Детально' : 'Detailed'}</span>
                <span>{language === 'ru' ? 'Упрощённо' : 'Simplified'}</span>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <div className="text-xs font-medium text-slate-500">
                {isImporting ? (
                  <span className="flex items-center gap-2">
                    <Loader2 size={14} className="animate-spin" />
                    {language === 'ru' ? 'Обработка...' : 'Processing...'}
                  </span>
                ) : (
                  <span>
                    {language === 'ru' ? `${nodeCount} узлов` : `${nodeCount} nodes`}
                  </span>
                )}
              </div>
              <button
                onClick={handleSTLImport}
                disabled={isImporting}
                className="px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-black uppercase hover:bg-blue-700 disabled:opacity-50 transition-all"
              >
                {language === 'ru' ? 'Импортировать' : 'Import'}
              </button>
            </div>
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
              placeholder={isDragging
                ? (language === 'ru' ? 'Отпустите файл здесь...' : 'Drop file here...')
                : T.ai_panel.placeholder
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
            {isProcessing ? (
              <Loader2 size={18} className="animate-spin" />
            ) : (
              <Send size={18} />
            )}
          </button>
        </div>

        {/* Status Bar */}
        {isProcessing && (
          <div className="px-4 pb-3">
            <div className="flex items-center gap-2 text-[10px] font-bold text-slate-500 uppercase">
              <Sparkles size={12} className="text-blue-500" />
              {aiFlowState.stage === 'analyzing' && (language === 'ru' ? 'Анализ запроса...' : 'Analyzing...')}
              {aiFlowState.stage === 'generating' && (language === 'ru' ? 'Генерация...' : 'Generating...')}
            </div>
            <div className="mt-2 w-full bg-slate-100 h-1 rounded-full overflow-hidden">
              <div className="bg-blue-500 h-full w-1/3 animate-pulse rounded-full" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default CommandBar;
