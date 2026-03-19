'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { projectApi, planVersionApi, taskApi, Project, PlanVersion, Task } from '@/lib/api-client';
import { ArrowLeft, Plus, CheckCircle, Clock, AlertCircle, Circle, Edit2, Save, X, GanttChart } from 'lucide-react';

export default function TasksPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const projectId = params.id as string;
  const versionParam = searchParams.get('version');
  
  const [project, setProject] = useState<Project | null>(null);
  const [planVersions, setPlanVersions] = useState<PlanVersion[]>([]);
  const [selectedVersionId, setSelectedVersionId] = useState<string | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');

  useEffect(() => {
    if (projectId) {
      loadProject();
    }
  }, [projectId, versionParam]);

  useEffect(() => {
    if (selectedVersionId) {
      loadTasks();
    }
  }, [selectedVersionId]);

  const loadProject = async () => {
    try {
      const [projectRes, versionsRes] = await Promise.all([
        projectApi.get(projectId),
        planVersionApi.list(projectId),
      ]);
      setProject(projectRes.data);
      setPlanVersions(versionsRes.data.items);
      
      if (versionParam) {
        setSelectedVersionId(versionParam);
      } else {
        const defaultVersion = versionsRes.data.items.find(
          v => v.status === 'draft' || v.status === 'published'
        );
        if (defaultVersion) {
          setSelectedVersionId(defaultVersion.id);
        }
      }
    } catch (error) {
      console.error('Failed to load project:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadTasks = async () => {
    if (!selectedVersionId) return;
    
    try {
      const response = await taskApi.list(selectedVersionId);
      setTasks(response.data.items);
    } catch (error) {
      console.error('Failed to load tasks:', error);
    }
  };

  const handleStatusChange = async (taskId: string, newStatus: string) => {
    if (!selectedVersionId) return;
    
    try {
      await taskApi.update(selectedVersionId, taskId, { status: newStatus as any });
      loadTasks();
    } catch (error) {
      console.error('Failed to update task:', error);
    }
  };

  const handleEditStart = (task: Task) => {
    setEditingTaskId(task.id);
    setEditName(task.name);
  };

  const handleEditSave = async (taskId: string) => {
    if (!selectedVersionId || !editName.trim()) return;
    
    try {
      await taskApi.update(selectedVersionId, taskId, { name: editName.trim() });
      setEditingTaskId(null);
      loadTasks();
    } catch (error) {
      console.error('Failed to update task:', error);
    }
  };

  const handleEditCancel = () => {
    setEditingTaskId(null);
    setEditName('');
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'done':
        return <CheckCircle className="text-green-500" size={20} />;
      case 'in_progress':
        return <Clock className="text-blue-500" size={20} />;
      case 'blocked':
        return <AlertCircle className="text-red-500" size={20} />;
      default:
        return <Circle className="text-gray-400" size={20} />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'done':
        return 'bg-green-100 text-green-800';
      case 'in_progress':
        return 'bg-blue-100 text-blue-800';
      case 'blocked':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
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
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Link href={`/projects/${projectId}`} className="text-gray-500 hover:text-gray-700">
                <ArrowLeft size={20} />
              </Link>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Tasks</h1>
                <p className="text-sm text-gray-500">{project?.name}</p>
              </div>
            </div>
            <Link
              href={`/projects/${projectId}/gantt`}
              className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
            >
              View Gantt Chart
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-6">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Select Plan Version
          </label>
          <select
            value={selectedVersionId || ''}
            onChange={(e) => setSelectedVersionId(e.target.value)}
            className="w-full max-w-md px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
          >
            {planVersions.map((version) => (
              <option key={version.id} value={version.id}>
                {version.title} (v{version.version_no}) - {version.status} - by {version.generated_by}
              </option>
            ))}
          </select>
        </div>

        {tasks.length === 0 ? (
          <div className="bg-white rounded-lg shadow-sm p-8 text-center">
            <p className="text-gray-500 mb-4">No tasks found in this plan version.</p>
            <p className="text-sm text-gray-400">
              Use the AI Copilot to generate a project plan with tasks.
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-lg shadow-sm overflow-hidden">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-12">
                    #
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Task
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-32">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-32">
                    Duration
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-32">
                    Progress
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider w-24">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {tasks.map((task, index) => (
                  <tr key={task.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {index + 1}
                    </td>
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
                          <button
                            onClick={() => handleEditSave(task.id)}
                            className="p-1 text-green-600 hover:text-green-700"
                          >
                            <Save size={18} />
                          </button>
                          <button
                            onClick={handleEditCancel}
                            className="p-1 text-gray-400 hover:text-gray-600"
                          >
                            <X size={18} />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-gray-900">{task.name}</span>
                          {task.is_milestone && (
                            <span className="px-2 py-0.5 text-xs bg-purple-100 text-purple-800 rounded-full">
                              Milestone
                            </span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <select
                        value={task.status}
                        onChange={(e) => handleStatusChange(task.id, e.target.value)}
                        className={`px-2 py-1 text-xs font-medium rounded-full border-0 cursor-pointer ${getStatusColor(task.status)}`}
                      >
                        <option value="todo">Todo</option>
                        <option value="in_progress">In Progress</option>
                        <option value="blocked">Blocked</option>
                        <option value="done">Done</option>
                      </select>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {task.duration_days ? `${task.duration_days} days` : '-'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 bg-gray-200 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-primary-600"
                            style={{ width: `${task.percent_complete}%` }}
                          />
                        </div>
                        <span className="text-xs text-gray-500">{task.percent_complete}%</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right">
                      <button
                        onClick={() => handleEditStart(task)}
                        className="p-1 text-gray-400 hover:text-gray-600"
                        title="Edit"
                      >
                        <Edit2 size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="mt-6 flex items-center gap-6 text-sm">
          <div className="flex items-center gap-2">
            {getStatusIcon('todo')}
            <span className="text-gray-600">Todo</span>
          </div>
          <div className="flex items-center gap-2">
            {getStatusIcon('in_progress')}
            <span className="text-gray-600">In Progress</span>
          </div>
          <div className="flex items-center gap-2">
            {getStatusIcon('blocked')}
            <span className="text-gray-600">Blocked</span>
          </div>
          <div className="flex items-center gap-2">
            {getStatusIcon('done')}
            <span className="text-gray-600">Done</span>
          </div>
        </div>
      </main>
    </div>
  );
}
