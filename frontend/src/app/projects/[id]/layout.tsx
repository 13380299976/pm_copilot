'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { useParams, usePathname } from 'next/navigation';
import { ProjectSidebar } from '@/components/project/ProjectSidebar';
import { CopilotV2 } from '@/components/project/CopilotV2';
import { projectApi, planVersionApi, taskApi, Project, PlanVersion } from '@/lib/api-client';
import { useI18n } from '@/lib/i18n';
import {
  ArrowLeft,
  CheckCircle,
  Play,
  AlertTriangle,
  Sparkles,
  GripVertical,
} from 'lucide-react';

interface OverviewStats {
  totalTasks: number;
  completedTasks: number;
  inProgressTasks: number;
  blockedTasks: number;
  progressPercent: number;
}

export default function ProjectLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const params = useParams();
  const pathname = usePathname();
  const projectId = params.id as string;
  const { language, setLanguage, t } = useI18n();
  
  const [project, setProject] = useState<Project | null>(null);
  const [planVersions, setPlanVersions] = useState<PlanVersion[]>([]);
  const [stats, setStats] = useState<OverviewStats>({
    totalTasks: 0,
    completedTasks: 0,
    inProgressTasks: 0,
    blockedTasks: 0,
    progressPercent: 0,
  });
  const [loading, setLoading] = useState(true);
  const [copilotWidth, setCopilotWidth] = useState(450);
  const [isResizing, setIsResizing] = useState(false);
  const resizeRef = useRef<HTMLDivElement>(null);
  
  const currentModule = pathname.split('/').pop() || 'overview';
  const showCopilot = currentModule === 'copilot';

  useEffect(() => {
    const savedWidth = localStorage.getItem('copilotWidth');
    if (savedWidth) {
      setCopilotWidth(parseInt(savedWidth, 10));
    }
  }, []);

  useEffect(() => {
    if (projectId) {
      loadProjectData();
    }
  }, [projectId]);

  const loadProjectData = async () => {
    if (!projectId) return;
    
    try {
      const [projectRes, versionsRes] = await Promise.all([
        projectApi.get(projectId),
        planVersionApi.list(projectId),
      ]);
      setProject(projectRes.data);
      setPlanVersions(versionsRes.data.items);
      
      let totalTasks = 0;
      let completedTasks = 0;
      let inProgressTasks = 0;
      let blockedTasks = 0;
      
      for (const version of versionsRes.data.items) {
        try {
          const tasksRes = await taskApi.list(version.id);
          const tasks = tasksRes.data.items || [];
          totalTasks += tasks.length;
          completedTasks += tasks.filter((t: any) => t.status === 'done').length;
          inProgressTasks += tasks.filter((t: any) => t.status === 'in_progress').length;
          blockedTasks += tasks.filter((t: any) => t.status === 'blocked').length;
        } catch (e) {}
      }
      
      setStats({
        totalTasks,
        completedTasks,
        inProgressTasks,
        blockedTasks,
        progressPercent: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
      });
    } catch (error) {
      console.error('Failed to load project:', error);
    } finally {
      setLoading(false);
    }
  };

  const handlePlanGenerated = () => {
    loadProjectData();
  };

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizing(true);
  }, []);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizing) return;
      const newWidth = window.innerWidth - e.clientX;
      const clampedWidth = Math.min(Math.max(newWidth, 320), 600);
      setCopilotWidth(clampedWidth);
    };

    const handleMouseUp = () => {
      if (isResizing) {
        setIsResizing(false);
        localStorage.setItem('copilotWidth', copilotWidth.toString());
      }
    };

    if (isResizing) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isResizing, copilotWidth]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
      case 'published':
        return 'bg-green-100 text-green-800';
      case 'draft':
        return 'bg-gray-100 text-gray-800';
      case 'paused':
        return 'bg-yellow-100 text-yellow-800';
      case 'completed':
        return 'bg-blue-100 text-blue-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex">
        <div className="w-64 bg-slate-900 animate-pulse" />
        <div className="flex-1 flex items-center justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600" />
        </div>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p>Project not found</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-gray-50">
      <ProjectSidebar projectId={projectId} />
      
      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="bg-white shadow-sm border-b px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Link href="/projects" className="text-gray-400 hover:text-gray-600">
                <ArrowLeft size={20} />
              </Link>
              <div>
                <h1 className="text-xl font-bold text-gray-900">{project.name}</h1>
                <div className="flex items-center gap-3 mt-1">
                  <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${getStatusColor(project.status)}`}>
                    {t(`status.${project.status}`)}
                  </span>
                  {project.baseline_start && (
                    <span className="text-sm text-gray-500">
                      {new Date(project.baseline_start).toLocaleDateString()}
                    </span>
                  )}
                </div>
              </div>
            </div>
            
            <div className="flex items-center gap-4">
              <button
                onClick={() => setLanguage(language === 'zh' ? 'en' : 'zh')}
                className="flex items-center gap-1 px-3 py-1.5 bg-gray-100 hover:bg-gray-200 rounded-lg text-sm font-medium transition-colors"
              >
                {language === 'zh' ? '🇺🇸 EN' : '🇨🇳 中文'}
              </button>
              
              <div className="flex items-center gap-6 text-sm">
                <div className="flex items-center gap-2">
                  <CheckCircle size={16} className="text-green-500" />
                  <span className="text-gray-600">{stats.completedTasks} {t('header.completed')}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Play size={16} className="text-blue-500" />
                  <span className="text-gray-600">{stats.inProgressTasks} {t('header.inProgress')}</span>
                </div>
                {stats.blockedTasks > 0 && (
                  <div className="flex items-center gap-2">
                    <AlertTriangle size={16} className="text-red-500" />
                    <span className="text-gray-600">{stats.blockedTasks} {t('header.blocked')}</span>
                  </div>
                )}
              </div>
              
              <div className="flex items-center gap-2">
                <div className="w-32 h-2 bg-gray-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary-600 transition-all"
                    style={{ width: `${stats.progressPercent}%` }}
                  />
                </div>
                <span className="text-sm font-medium text-gray-700">{stats.progressPercent}%</span>
              </div>
            </div>
          </div>
        </header>
        
        <main className="flex-1 overflow-hidden flex">
          {showCopilot ? (
            <div className="flex-1 p-6">
              <CopilotV2
                projectId={projectId}
                onPlanGenerated={handlePlanGenerated}
              />
            </div>
          ) : (
            <div className="flex-1 overflow-auto p-6">
              {children}
            </div>
          )}
          
          {currentModule !== 'copilot' && (
            <>
              <div
                ref={resizeRef}
                onMouseDown={handleMouseDown}
                className={`w-1 cursor-col-resize hover:bg-primary-300 transition-colors ${
                  isResizing ? 'bg-primary-400' : 'bg-transparent'
                }`}
              />
              <div
                className="bg-white border-l flex flex-col overflow-hidden"
                style={{ width: copilotWidth }}
              >
                <CopilotV2
                  projectId={projectId}
                  onPlanGenerated={handlePlanGenerated}
                />
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
