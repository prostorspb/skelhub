/**
 * Dev-only widget for quick task input
 * Tasks are saved to DEVELOPMENT_PLAN.md
 */
import { useState, useRef, useEffect } from 'react';

export function TaskWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [task, setTask] = useState('');
  const [status, setStatus] = useState<'idle' | 'saving' | 'success' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  const handleSubmit = async () => {
    if (!task.trim() || status === 'saving') return;

    setStatus('saving');
    try {
      const res = await fetch('/__dev/add-task', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ task: task.trim() }),
      });

      if (res.ok) {
        setStatus('success');
        setTask('');
        setTimeout(() => {
          setStatus('idle');
          setIsOpen(false);
        }, 1200);
      } else {
        const data = await res.json();
        setErrorMsg(data.error || 'Failed to save');
        setStatus('error');
      }
    } catch {
      setErrorMsg('Server error');
      setStatus('error');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && e.ctrlKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div className="fixed top-3 right-3 z-[99999] font-sans">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-9 h-9 rounded-lg border-none bg-blue-500/90 text-white cursor-pointer text-lg backdrop-blur-sm shadow-md transition-all hover:bg-blue-600 hover:scale-105"
        title="Quick Task (Ctrl+Enter to submit)"
      >
        +
      </button>

      {isOpen && (
        <div className="w-72 p-3 mt-2 bg-white/95 backdrop-blur-xl rounded-xl border border-slate-200 shadow-xl">
          <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
            Add to DEVELOPMENT_PLAN.md
          </label>
          <textarea
            ref={inputRef}
            value={task}
            onChange={(e) => setTask(e.target.value)}
            onKeyDown={handleKeyDown}
            rows={2}
            placeholder="Task description..."
            className="w-full p-2 mt-1.5 border border-slate-200 rounded-lg text-[13px] text-black resize-none box-border transition-colors focus:outline-none focus:border-blue-500"
          />
          <button
            onClick={handleSubmit}
            disabled={status === 'saving' || !task.trim()}
            className="w-full mt-2 py-2 bg-blue-500 text-white border-none rounded-lg text-[13px] font-medium cursor-pointer transition-colors hover:bg-blue-600 disabled:bg-slate-400 disabled:cursor-not-allowed"
          >
            {status === 'saving' ? 'Saving...' : 'Add Task'}
          </button>
          <div className="text-[11px] mt-1.5 text-center min-h-4">
            {status === 'success' && <span className="text-green-600">Added!</span>}
            {status === 'error' && <span className="text-red-600">{errorMsg}</span>}
          </div>
        </div>
      )}
    </div>
  );
}
