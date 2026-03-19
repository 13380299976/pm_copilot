'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { projectApi, planVersionApi, taskApi, Project, PlanVersion } from '@/lib/api-client';
import { useI18n } from '@/lib/i18n';
import {
  Calendar,
  Users,
  AlertTriangle,
  TrendingUp,
  CheckCircle,
  Clock,
  Play,
  Target,
  GanttChart,
  BarChart3,
} from 'lucide-react';

interface TaskSummary {
  total: number;
  completed: number;
  inProgress: number;
  blocked: number;
  todo: number;
}

export default function OverviewPage() {
  const params = useParams();
  const projectId = params.id as string;
  const { t } = useI18n();
  
  const [project, setProject] = useState<Project | null>(null);
  const [latestPlan, setLatestPlan] = useState<PlanVersion | null>(null);
  const [taskSummary, setTaskSummary] = useState<TaskSummary>({
    total: 0,
    completed: 0,
    inProgress: 0,
    blocked: 0,
    todo: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, [projectId]);

  const loadData = async () => {
    try {
      const [projectRes, versionsRes] = await Promise.all([
        projectApi.get(projectId),
        planVersionApi.list(projectId),
      ]);
      
      setProject(projectRes.data);
      const versions = versionsRes.data.items;

      if (versions.length === 0) {
        setLatestPlan(null);
        setTaskSummary({ total: 0, completed: 0, inProgress: 0, blocked: 0, todo: 0 });
        return;
      }

      const latest = [...versions].sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      )[0];
      setLatestPlan(latest);
      
      let total = 0, completed = 0, inProgress = 0, blocked = 0, todo = 0;

      try {
        const tasksRes = await taskApi.list(latest.id);
        const tasks = tasksRes.data.items || [];
        total = tasks.length;
        completed = tasks.filter((t: any) => t.status === 'done').length;
        inProgress = tasks.filter((t: any) => t.status === 'in_progress').length;
        blocked = tasks.filter((t: any) => t.status === 'blocked').length;
        todo = tasks.filter((t: any) => t.status === 'todo').length;
      } catch (e) {}
      
      setTaskSummary({ total, completed, inProgress, blocked, todo });
    } catch (error) {
      console.error('Failed to load project:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="animate-pulse space-y-6">
        <div className="grid grid-cols-4 gap-4">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="h-32 bg-gray-200 rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  const progressPercent = taskSummary.total > 0 
    ? Math.round((taskSummary.completed / taskSummary.total) * 100) 
    : 0;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-gray-900 mb-4">{t('overview.title')}</h2>
        <p className="text-gray-600">{project?.description || t('overview.noDesc')}</p>
      </div>
      
      <div className="grid grid-cols-4 gap-4">
        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">{t('overview.progress')}</p>
              <p className="text-2xl font-bold text-gray-900">{progressPercent}%</p>
            </div>
            <div className="p-3 bg-green-100 rounded-lg">
              <TrendingUp className="text-green-600" size={24} />
            </div>
          </div>
          <div className="mt-4 h-2 bg-gray-200 rounded-full">
            <div 
              className="h-full bg-green-500 rounded-full transition-all"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
        
        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">{t('overview.totalTasks')}</p>
              <p className="text-2xl font-bold text-gray-900">{taskSummary.total}</p>
            </div>
            <div className="p-3 bg-blue-100 rounded-lg">
              <Target className="text-blue-600" size={24} />
            </div>
          </div>
        </div>
        
        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">{t('overview.inProgress')}</p>
              <p className="text-2xl font-bold text-blue-600">{taskSummary.inProgress}</p>
            </div>
            <div className="p-3 bg-blue-100 rounded-lg">
              <Play className="text-blue-600" size={24} />
            </div>
          </div>
        </div>
        
        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">{t('overview.blocked')}</p>
              <p className="text-2xl font-bold text-red-600">{taskSummary.blocked}</p>
            </div>
            <div className="p-3 bg-red-100 rounded-lg">
              <AlertTriangle className="text-red-600" size={24} />
            </div>
          </div>
        </div>
      </div>
      
      <div className="grid grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <h3 className="font-semibold text-gray-900 mb-4">{t('overview.completed')}</h3>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle size={16} className="text-green-500" />
                <span className="text-sm text-gray-600">{t('overview.completed')}</span>
              </div>
              <span className="font-medium">{taskSummary.completed}</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Play size={16} className="text-blue-500" />
                <span className="text-sm text-gray-600">{t('overview.inProgress')}</span>
              </div>
              <span className="font-medium">{taskSummary.inProgress}</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock size={16} className="text-gray-400" />
                <span className="text-sm text-gray-600">{t('overview.toDo')}</span>
              </div>
              <span className="font-medium">{taskSummary.todo}</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertTriangle size={16} className="text-red-500" />
                <span className="text-sm text-gray-600">{t('overview.blocked')}</span>
              </div>
              <span className="font-medium">{taskSummary.blocked}</span>
            </div>
          </div>
        </div>
        
        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <h3 className="font-semibold text-gray-900 mb-4">{t('overview.currentPlan')}</h3>
          {!latestPlan ? (
            <p className="text-gray-500 text-sm">{t('overview.noPlans')}</p>
          ) : (
            <div className="space-y-4">
              <div className="p-3 bg-gray-50 rounded-lg">
                <p className="font-medium text-gray-900">{latestPlan.title || t('plans.title')}</p>
                <p className="text-xs text-gray-500 mt-1">
                  {t('overview.lastUpdated')}: {new Date(latestPlan.created_at).toLocaleDateString('zh-CN')}
                </p>
              </div>
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="bg-green-50 rounded-lg py-2">
                  <p className="text-xs text-gray-500">{t('overview.completed')}</p>
                  <p className="text-sm font-semibold text-green-700">{taskSummary.completed}</p>
                </div>
                <div className="bg-blue-50 rounded-lg py-2">
                  <p className="text-xs text-gray-500">{t('overview.inProgress')}</p>
                  <p className="text-sm font-semibold text-blue-700">{taskSummary.inProgress}</p>
                </div>
                <div className="bg-gray-50 rounded-lg py-2">
                  <p className="text-xs text-gray-500">{t('overview.toDo')}</p>
                  <p className="text-sm font-semibold text-gray-700">{taskSummary.todo}</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
      
      <div className="bg-white p-6 rounded-lg shadow-sm border">
        <h3 className="font-semibold text-gray-900 mb-4">{t('overview.quickActions')}</h3>
        <div className="grid grid-cols-4 gap-4">
          <Link
            href={`/projects/${projectId}/gantt`}
            className="flex flex-col items-center gap-2 p-4 bg-purple-50 rounded-lg hover:bg-purple-100 transition-colors"
          >
            <GanttChart className="text-purple-600" size={24} />
            <span className="text-sm font-medium text-purple-900">{t('overview.viewGantt')}</span>
          </Link>
          <Link
            href={`/projects/${projectId}/tasks`}
            className="flex flex-col items-center gap-2 p-4 bg-green-50 rounded-lg hover:bg-green-100 transition-colors"
          >
            <BarChart3 className="text-green-600" size={24} />
            <span className="text-sm font-medium text-green-900">{t('overview.viewTasks')}</span>
          </Link>
          <Link
            href={`/projects/${projectId}/copilot`}
            className="flex flex-col items-center gap-2 p-4 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors"
          >
            <Users className="text-blue-600" size={24} />
            <span className="text-sm font-medium text-blue-900">{t('overview.aiCopilot')}</span>
          </Link>
          <Link
            href={`/projects/${projectId}/plans`}
            className="flex flex-col items-center gap-2 p-4 bg-orange-50 rounded-lg hover:bg-orange-100 transition-colors"
          >
            <Calendar className="text-orange-600" size={24} />
            <span className="text-sm font-medium text-orange-900">{t('overview.viewPlans')}</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
