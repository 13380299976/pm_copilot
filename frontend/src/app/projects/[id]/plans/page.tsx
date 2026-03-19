'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { planVersionApi, taskApi, PlanVersion } from '@/lib/api-client';
import {
  Calendar,
  CheckCircle,
  Clock,
  AlertTriangle,
  ArrowRight,
  Plus,
} from 'lucide-react';

export default function PlansPage() {
  const params = useParams();
  const projectId = params.id as string;
  
  const [planVersions, setPlanVersions] = useState<PlanVersion[]>([]);
  const [latestPlanTasks, setLatestPlanTasks] = useState<any>({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadPlans();
  }, [projectId]);

  const loadPlans = async () => {
    try {
      const versionsRes = await planVersionApi.list(projectId);
      setPlanVersions(versionsRes.data.items);
      
      if (versionsRes.data.items.length > 0) {
        const latestVersion = versionsRes.data.items[versionsRes.data.items.length - 1];
        try {
          const tasksRes = await taskApi.list(latestVersion.id);
          setLatestPlanTasks(tasksRes.data);
        } catch (e) {
          setLatestPlanTasks({ items: [], total: 0 });
        }
      }
    } catch (error) {
      console.error('Failed to load plans:', error);
    } finally {
      setLoading(false);
    }
  };

  const getTasksSummary = () => {
    const tasks = latestPlanTasks.items || [];
    const completed = tasks.filter((t: any) => t.status === 'done').length;
    const inProgress = tasks.filter((t: any) => t.status === 'in_progress').length;
    const blocked = tasks.filter((t: any) => t.status === 'blocked').length;
    return { total: tasks.length, completed, inProgress, blocked };
  };

  if (loading) {
    return (
      <div className="animate-pulse space-y-4">
        {[1, 2, 3].map(i => (
          <div key={i} className="h-48 bg-gray-200 rounded-lg" />
        ))}
      </div>
    );
  }

  const summary = getTasksSummary();
  const progress = summary.total > 0 
    ? Math.round((summary.completed / summary.total) * 100) 
    : 0;

  if (planVersions.length === 0) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900">项目计划</h2>
        </div>
        <div className="bg-white p-12 rounded-lg shadow-sm border text-center">
          <Calendar className="mx-auto text-gray-400 mb-4" size={48} />
          <h3 className="text-lg font-medium text-gray-900 mb-2">暂无计划</h3>
          <p className="text-gray-500 mb-4">
            使用 AI 助手生成您的第一个项目计划。
          </p>
          <Link
            href={`/projects/${projectId}/copilot`}
            className="inline-flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
          >
            AI 生成计划
            <ArrowRight size={18} />
          </Link>
        </div>
      </div>
    );
  }

  const latestPlan = planVersions[planVersions.length - 1];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-gray-900">项目计划</h2>
        <Link
          href={`/projects/${projectId}/copilot`}
          className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
        >
          <Plus size={18} />
          生成新计划
        </Link>
      </div>

      <div className="bg-white p-6 rounded-lg shadow-sm border">
        <div className="flex items-start justify-between mb-4">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-semibold text-gray-900">{latestPlan.title || '项目计划'}</h3>
            </div>
            <p className="text-sm text-gray-500 mt-1">
              最近更新：{new Date(latestPlan.created_at).toLocaleDateString('zh-CN')}
            </p>
          </div>
          <div className="flex gap-2">
            <Link
              href={`/projects/${projectId}/tasks`}
              className="px-3 py-1.5 text-sm bg-blue-100 text-blue-700 rounded-lg hover:bg-blue-200"
            >
              任务
            </Link>
            <Link
              href={`/projects/${projectId}/gantt`}
              className="px-3 py-1.5 text-sm bg-purple-100 text-purple-700 rounded-lg hover:bg-purple-200"
            >
              甘特图
            </Link>
          </div>
        </div>
        
        <div className="flex items-center gap-6 mb-4">
          <div className="flex items-center gap-2">
            <CheckCircle size={16} className="text-green-500" />
            <span className="text-sm text-gray-600">{summary.completed} 已完成</span>
          </div>
          <div className="flex items-center gap-2">
            <Clock size={16} className="text-blue-500" />
            <span className="text-sm text-gray-600">{summary.inProgress} 进行中</span>
          </div>
          {summary.blocked > 0 && (
            <div className="flex items-center gap-2">
              <AlertTriangle size={16} className="text-red-500" />
              <span className="text-sm text-gray-600">{summary.blocked} 已阻塞</span>
            </div>
          )}
        </div>
        
        <div>
          <div className="flex items-center justify-between text-sm mb-1">
            <span className="text-gray-500">进度</span>
            <span className="font-medium">{progress}%</span>
          </div>
          <div className="h-2 bg-gray-200 rounded-full">
            <div 
              className="h-full bg-primary-600 rounded-full transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      </div>


    </div>
  );
}
