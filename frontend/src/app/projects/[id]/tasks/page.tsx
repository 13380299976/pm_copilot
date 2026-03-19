'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { planVersionApi, taskApi, Task } from '@/lib/api-client';
import { CheckCircle, Clock, AlertCircle, Circle, Edit2, Save, X } from 'lucide-react';

export default function TasksPage() {
  const params = useParams();
  const projectId = params.id as string;
  
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');

  useEffect(() => {
    loadTasks();
  }, [projectId]);

  const loadTasks = async () => {
    setLoading(true);
    try {
      const versionsRes = await planVersionApi.list(projectId);
      if (versionsRes.data.items.length > 0) {
        const latestVersion = versionsRes.data.items[versionsRes.data.items.length - 1];
        const tasksRes = await taskApi.list(latestVersion.id);
        setTasks(tasksRes.data.items);
      } else {
        setTasks([]);
      }
    } catch (error) {
      console.error('加载任务失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = async (planVersionId: string, taskId: string, newStatus: string) => {
    try {
      await taskApi.update(planVersionId, taskId, { status: newStatus as any });
      loadTasks();
    } catch (error) {
      console.error('更新任务失败:', error);
    }
  };

  const handleEditStart = (task: Task) => {
    setEditingTaskId(task.id);
    setEditName(task.name);
  };

  const handleEditSave = async (planVersionId: string, taskId: string) => {
    if (!editName.trim()) return;
    try {
      await taskApi.update(planVersionId, taskId, { name: editName.trim() });
      setEditingTaskId(null);
      loadTasks();
    } catch (error) {
      console.error('更新任务失败:', error);
    }
  };

  const handleEditCancel = () => {
    setEditingTaskId(null);
    setEditName('');
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'done': return <CheckCircle className="text-green-500" size={20} />;
      case 'in_progress': return <Clock className="text-blue-500" size={20} />;
      case 'blocked': return <AlertCircle className="text-red-500" size={20} />;
      default: return <Circle className="text-gray-400" size={20} />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'done': return 'bg-green-100 text-green-800';
      case 'in_progress': return 'bg-blue-100 text-blue-800';
      case 'blocked': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-gray-900">任务列表</h2>
        <Link
          href={`/projects/${projectId}/gantt`}
          className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
        >
          查看甘特图
        </Link>
      </div>

      {tasks.length === 0 ? (
        <div className="bg-white rounded-lg shadow-sm p-8 text-center">
          <p className="text-gray-500 mb-4">暂无任务。</p>
          <p className="text-sm text-gray-400">
            使用 AI 助手生成项目计划。
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-12">#</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">任务</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-32">状态</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-32">工期</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-40">进度</th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider w-24">操作</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {tasks.map((task, index) => (
                <tr key={task.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{index + 1}</td>
                  <td className="px-6 py-4">
                    {editingTaskId === task.id ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="flex-1 px-2 py-1 border border-gray-300 rounded focus:ring-2 focus:ring-primary-500"
                          autoFocus
                        />
                        <button onClick={() => handleEditSave(task.plan_version_id, task.id)} className="p-1 text-green-600 hover:text-green-700"><Save size={18} /></button>
                        <button onClick={handleEditCancel} className="p-1 text-gray-400 hover:text-gray-600"><X size={18} /></button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-gray-900">{task.name}</span>
                        {task.is_milestone && <span className="px-2 py-0.5 text-xs bg-purple-100 text-purple-800 rounded-full">里程碑</span>}
                      </div>
                    )}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <select
                      value={task.status}
                      onChange={(e) => handleStatusChange(task.plan_version_id, task.id, e.target.value)}
                      className={`px-2 py-1 text-xs font-medium rounded-full border-0 cursor-pointer ${getStatusColor(task.status)}`}
                    >
                      <option value="todo">待办</option>
                      <option value="in_progress">进行中</option>
                      <option value="blocked">已阻塞</option>
                      <option value="done">已完成</option>
                    </select>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {task.duration_days ? `${task.duration_days} 天` : '-'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-2 bg-gray-200 rounded-full overflow-hidden">
                        <div className="h-full bg-primary-600" style={{ width: `${task.percent_complete}%` }} />
                      </div>
                      <span className="text-xs text-gray-500">{task.percent_complete}%</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right">
                    <button onClick={() => handleEditStart(task)} className="p-1 text-gray-400 hover:text-gray-600" title="编辑"><Edit2 size={16} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex items-center gap-6 text-sm">
        <div className="flex items-center gap-2">{getStatusIcon('todo')}<span className="text-gray-600">待办</span></div>
        <div className="flex items-center gap-2">{getStatusIcon('in_progress')}<span className="text-gray-600">进行中</span></div>
        <div className="flex items-center gap-2">{getStatusIcon('blocked')}<span className="text-gray-600">已阻塞</span></div>
        <div className="flex items-center gap-2">{getStatusIcon('done')}<span className="text-gray-600">已完成</span></div>
      </div>
    </div>
  );
}
