/**
 * Projects List
 *
 * List of user's projects with cloud sync support.
 * Shows both local and cloud projects with sync status.
 */

import { useState, useEffect } from 'react';
import {
  Cloud,
  CloudOff,
  HardDrive,
  RefreshCw,
  Upload,
  Download,
  Trash2,
  Loader2,
  FolderOpen,
  Check,
  AlertCircle,
} from 'lucide-react';
import { useProjects, useAuth } from '../../stores/authStore';
import { useUIStore } from '../../stores/uiStore';
import { useProjectStore } from '../../stores/projectStore';
import type { ProjectMetadata } from '../../types/project';

type SyncStatus = 'synced' | 'local_newer' | 'cloud_newer' | 'local_only' | 'cloud_only' | 'loading';

interface ProjectItemProps {
  project: ProjectMetadata;
  status: SyncStatus;
  onSync: () => void;
  onUpload: () => void;
  onDownload: () => void;
  onDelete: () => void;
  onLoad: () => void;
  isActive: boolean;
  isSyncing: boolean;
}

function ProjectItem({
  project,
  status,
  onSync,
  onUpload,
  onDownload,
  onDelete,
  onLoad,
  isActive,
  isSyncing,
}: ProjectItemProps) {
  const language = useUIStore((s) => s.language);
  const isRu = language === 'ru';

  const getStatusIcon = () => {
    if (isSyncing) {
      return <Loader2 size={14} className="animate-spin text-blue-500" />;
    }

    switch (status) {
      case 'synced':
        return <Check size={14} className="text-green-500" />;
      case 'local_newer':
        return <Upload size={14} className="text-orange-500" />;
      case 'cloud_newer':
        return <Download size={14} className="text-blue-500" />;
      case 'local_only':
        return <HardDrive size={14} className="text-slate-400" />;
      case 'cloud_only':
        return <Cloud size={14} className="text-blue-400" />;
      default:
        return <CloudOff size={14} className="text-slate-300" />;
    }
  };

  const getStatusText = () => {
    switch (status) {
      case 'synced':
        return isRu ? 'Синхронизирован' : 'Synced';
      case 'local_newer':
        return isRu ? 'Локальные изменения' : 'Local changes';
      case 'cloud_newer':
        return isRu ? 'Обновление в облаке' : 'Cloud update';
      case 'local_only':
        return isRu ? 'Только локально' : 'Local only';
      case 'cloud_only':
        return isRu ? 'Только в облаке' : 'Cloud only';
      default:
        return '';
    }
  };

  return (
    <div
      className={`group flex items-center justify-between p-4 rounded-xl transition-all border ${
        isActive
          ? 'bg-blue-50 border-blue-200'
          : 'hover:bg-slate-50 border-transparent hover:border-slate-200'
      }`}
    >
      <div className="flex items-center gap-4 flex-1 min-w-0">
        {/* Thumbnail */}
        <div className="w-12 h-12 bg-slate-100 rounded-lg flex items-center justify-center overflow-hidden flex-shrink-0">
          {project.thumbnailDataUrl ? (
            <img
              src={project.thumbnailDataUrl}
              alt={project.name}
              className="w-full h-full object-cover"
            />
          ) : (
            <FolderOpen size={20} className="text-slate-400" />
          )}
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <h3 className="font-medium text-slate-900 truncate">{project.name}</h3>
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span>{new Date(project.modifiedAt).toLocaleDateString()}</span>
            <span>•</span>
            <span>
              {project.nodeCount} {isRu ? 'узлов' : 'nodes'}
            </span>
            {project.edgeCount > 0 && (
              <>
                <span>•</span>
                <span>
                  {project.edgeCount} {isRu ? 'рёбер' : 'edges'}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Sync Status */}
        <div className="flex items-center gap-1.5 text-xs text-slate-500 flex-shrink-0">
          {getStatusIcon()}
          <span className="hidden sm:inline">{getStatusText()}</span>
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-1 ml-2 opacity-0 group-hover:opacity-100 transition-opacity">
        {/* Sync button */}
        {(status === 'local_newer' || status === 'cloud_newer') && (
          <button
            onClick={onSync}
            disabled={isSyncing}
            className="p-2 rounded-lg hover:bg-blue-50 text-blue-500 transition-all"
            title={isRu ? 'Синхронизировать' : 'Sync'}
          >
            <RefreshCw size={16} className={isSyncing ? 'animate-spin' : ''} />
          </button>
        )}

        {/* Upload button (local only) */}
        {status === 'local_only' && (
          <button
            onClick={onUpload}
            disabled={isSyncing}
            className="p-2 rounded-lg hover:bg-blue-50 text-blue-500 transition-all"
            title={isRu ? 'Загрузить в облако' : 'Upload to cloud'}
          >
            <Upload size={16} />
          </button>
        )}

        {/* Download button (cloud only) */}
        {status === 'cloud_only' && (
          <button
            onClick={onDownload}
            disabled={isSyncing}
            className="p-2 rounded-lg hover:bg-blue-50 text-blue-500 transition-all"
            title={isRu ? 'Скачать из облака' : 'Download from cloud'}
          >
            <Download size={16} />
          </button>
        )}

        {/* Load button */}
        <button
          onClick={onLoad}
          className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition-all"
        >
          {isRu ? 'Открыть' : 'Open'}
        </button>

        {/* Delete button */}
        <button
          onClick={onDelete}
          className="p-2 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-500 transition-all"
          title={isRu ? 'Удалить' : 'Delete'}
        >
          <Trash2 size={16} />
        </button>
      </div>
    </div>
  );
}

export function ProjectsList() {
  const { user } = useAuth();
  const {
    projects,
    isLoading,
    syncStatus,
    syncError,
    loadProjects,
    syncProjects,
    syncSingleProject,
    uploadProject,
    downloadProject,
    deleteCloudProject,
    getProjectStatus,
  } = useProjects();

  const language = useUIStore((s) => s.language);
  const isRu = language === 'ru';

  const setCurrentProjectId = useProjectStore((s) => s.setCurrentProjectId);
  const activeProjectId = useProjectStore((s) => s.currentProjectId);

  const [projectStatuses, setProjectStatuses] = useState<Record<string, SyncStatus>>({});
  const [syncingProjects, setSyncingProjects] = useState<Set<string>>(new Set());

  // Load projects on mount
  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  // Load sync statuses for all projects
  useEffect(() => {
    if (!user || projects.length === 0) return;

    const loadStatuses = async () => {
      const statuses: Record<string, SyncStatus> = {};

      for (const project of projects) {
        setProjectStatuses((prev) => ({ ...prev, [project.id]: 'loading' }));
        const status = await getProjectStatus(project.id);
        statuses[project.id] = status;
      }

      setProjectStatuses(statuses);
    };

    loadStatuses();
  }, [user, projects, getProjectStatus]);

  const handleSyncAll = async () => {
    if (!user) return;
    await syncProjects();
    // Reload statuses
    const statuses: Record<string, SyncStatus> = {};
    for (const project of projects) {
      statuses[project.id] = await getProjectStatus(project.id);
    }
    setProjectStatuses(statuses);
  };

  const handleSync = async (projectId: string) => {
    setSyncingProjects((prev) => new Set(prev).add(projectId));
    await syncSingleProject(projectId);
    const status = await getProjectStatus(projectId);
    setProjectStatuses((prev) => ({ ...prev, [projectId]: status }));
    setSyncingProjects((prev) => {
      const next = new Set(prev);
      next.delete(projectId);
      return next;
    });
  };

  const handleUpload = async (projectId: string) => {
    setSyncingProjects((prev) => new Set(prev).add(projectId));
    await uploadProject(projectId);
    const status = await getProjectStatus(projectId);
    setProjectStatuses((prev) => ({ ...prev, [projectId]: status }));
    setSyncingProjects((prev) => {
      const next = new Set(prev);
      next.delete(projectId);
      return next;
    });
  };

  const handleDownload = async (projectId: string) => {
    setSyncingProjects((prev) => new Set(prev).add(projectId));
    await downloadProject(projectId);
    const status = await getProjectStatus(projectId);
    setProjectStatuses((prev) => ({ ...prev, [projectId]: status }));
    setSyncingProjects((prev) => {
      const next = new Set(prev);
      next.delete(projectId);
      return next;
    });
  };

  const handleDelete = async (projectId: string) => {
    const confirmed = window.confirm(
      isRu
        ? 'Удалить проект? Это действие нельзя отменить.'
        : 'Delete project? This action cannot be undone.'
    );
    if (!confirmed) return;

    await deleteCloudProject(projectId);
  };

  const handleLoad = (projectId: string) => {
    // Set current project ID - the actual loading happens via persist middleware
    setCurrentProjectId(projectId);
    // TODO: Implement proper project switching that loads data from projectStorage
    // For now, reload the page to trigger persist rehydration
    window.location.reload();
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 size={24} className="animate-spin text-slate-400" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Sync All Header */}
      {user && projects.length > 0 && (
        <div className="flex items-center justify-between pb-2 border-b border-slate-200">
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Cloud size={16} />
            <span>
              {isRu ? 'Облачная синхронизация' : 'Cloud sync'}
            </span>
            {syncStatus === 'syncing' && (
              <Loader2 size={14} className="animate-spin" />
            )}
            {syncStatus === 'synced' && (
              <Check size={14} className="text-green-500" />
            )}
            {syncStatus === 'error' && (
              <AlertCircle size={14} className="text-red-500" />
            )}
          </div>
          <button
            onClick={handleSyncAll}
            disabled={syncStatus === 'syncing'}
            className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-blue-600 hover:bg-blue-50 rounded-lg transition-all disabled:opacity-50"
          >
            <RefreshCw size={14} className={syncStatus === 'syncing' ? 'animate-spin' : ''} />
            {isRu ? 'Синхронизировать всё' : 'Sync all'}
          </button>
        </div>
      )}

      {/* Sync Error */}
      {syncError && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-600">
          {syncError}
        </div>
      )}

      {/* Not logged in message */}
      {!user && (
        <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-600 flex items-center gap-2">
          <CloudOff size={16} />
          {isRu
            ? 'Войдите, чтобы синхронизировать проекты между устройствами'
            : 'Sign in to sync projects across devices'}
        </div>
      )}

      {/* Empty state */}
      {projects.length === 0 && (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <FolderOpen size={48} className="text-slate-300 mb-4" />
          <p className="text-slate-500 mb-2">
            {isRu ? 'Проектов пока нет' : 'No projects yet'}
          </p>
          <p className="text-sm text-slate-400">
            {isRu
              ? 'Создайте первый каркас, чтобы увидеть его здесь'
              : 'Create your first frame to see it here'}
          </p>
        </div>
      )}

      {/* Projects List */}
      {projects.length > 0 && (
        <div className="space-y-2">
          {projects.map((project) => (
            <ProjectItem
              key={project.id}
              project={project}
              status={projectStatuses[project.id] || 'loading'}
              isActive={project.id === activeProjectId}
              isSyncing={syncingProjects.has(project.id)}
              onSync={() => handleSync(project.id)}
              onUpload={() => handleUpload(project.id)}
              onDownload={() => handleDownload(project.id)}
              onDelete={() => handleDelete(project.id)}
              onLoad={() => handleLoad(project.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
