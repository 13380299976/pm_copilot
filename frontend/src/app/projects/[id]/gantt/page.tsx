'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { projectApi, planVersionApi, ganttApi, Project, PlanVersion, GanttTask } from '@/lib/api-client';
import { ArrowLeft, Download, RefreshCw } from 'lucide-react';

export default function GanttPage() {
  const params = useParams();
  const projectId = params.id as string;
  
  const [project, setProject] = useState<Project | null>(null);
  const [planVersions, setPlanVersions] = useState<PlanVersion[]>([]);
  const [selectedVersion, setSelectedVersion] = useState<string | null>(null);
  const [ganttData, setGanttData] = useState<GanttTask[]>([]);
  const [loading, setLoading] = useState(true);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (projectId) {
      loadProject();
    }
  }, [projectId]);

  useEffect(() => {
    if (selectedVersion) {
      loadGanttData();
    }
  }, [selectedVersion]);

  const loadProject = async () => {
    try {
      const [projectRes, versionsRes] = await Promise.all([
        projectApi.get(projectId),
        planVersionApi.list(projectId),
      ]);
      setProject(projectRes.data);
      setPlanVersions(versionsRes.data.items);
      // Select first draft or published version
      const defaultVersion = versionsRes.data.items.find(
        v => v.status === 'draft' || v.status === 'published'
      );
      if (defaultVersion) {
        setSelectedVersion(defaultVersion.id);
      }
    } catch (error) {
      console.error('Failed to load project:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadGanttData = async () => {
    if (!selectedVersion) return;
    
    try {
      const response = await ganttApi.getData(selectedVersion);
      setGanttData(response.data.tasks);
    } catch (error) {
      console.error('Failed to load Gantt data:', error);
    }
  };

  const handleExport = async () => {
    if (!selectedVersion) return;
    
    try {
      await ganttApi.export(selectedVersion, 'png');
      alert('Export started! In production, this would generate a PDF/PNG file.');
    } catch (error) {
      console.error('Failed to export:', error);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  // Simple Gantt chart rendering
  const getTaskPosition = (task: GanttTask) => {
    if (!task.start || !task.end) return null;
    
    const start = new Date(task.start);
    const end = new Date(task.end);
    const duration = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
    
    const today = new Date();
    const projectStart = new Date(project?.baseline_start || today);
    const dayWidth = 40;
    
    const offsetDays = Math.ceil((start.getTime() - projectStart.getTime()) / (1000 * 60 * 60 * 24));
    
    return {
      left: offsetDays * dayWidth,
      width: duration * dayWidth,
    };
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Link href={`/projects/${projectId}`} className="text-gray-500 hover:text-gray-700">
                <ArrowLeft size={20} />
              </Link>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Gantt Chart</h1>
                <p className="text-sm text-gray-500">{project?.name}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={loadGanttData}
                className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg"
                title="Refresh"
              >
                <RefreshCw size={20} />
              </button>
              <button
                onClick={handleExport}
                className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
              >
                <Download size={18} />
                Export
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Version Selector */}
        <div className="mb-6">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Select Plan Version
          </label>
          <select
            value={selectedVersion || ''}
            onChange={(e) => setSelectedVersion(e.target.value)}
            className="w-full max-w-xs px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
          >
            {planVersions.map((version) => (
              <option key={version.id} value={version.id}>
                {version.title} (v{version.version_no}) - {version.status}
              </option>
            ))}
          </select>
        </div>

        {/* Gantt Chart */}
        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          {ganttData.length === 0 ? (
            <div className="p-8 text-center text-gray-500">
              No tasks to display. Use the AI Copilot to generate a project plan.
            </div>
          ) : (
            <div className="overflow-x-auto" ref={containerRef}>
              <div className="min-w-max p-4">
                {/* Task List Header */}
                <div className="flex border-b pb-2 mb-2">
                  <div className="w-64 font-semibold text-gray-700">Task</div>
                  <div className="flex-1">
                    <div className="text-sm text-gray-500">Timeline</div>
                  </div>
                </div>

                {/* Task Rows */}
                {ganttData.map((task, index) => {
                  const position = getTaskPosition(task);
                  
                  return (
                    <div key={task.id} className="flex items-center py-2 border-b last:border-b-0 hover:bg-gray-50">
                      <div className="w-64 flex items-center gap-2">
                        <span className="text-sm text-gray-500">{index + 1}.</span>
                        <span className="text-sm font-medium text-gray-900">{task.name}</span>
                      </div>
                      <div className="flex-1 relative h-8">
                        {position && (
                          <div
                            className={`absolute h-6 rounded ${
                              task.progress === 100 
                                ? 'bg-green-500' 
                                : task.progress > 0 
                                ? 'bg-primary-500' 
                                : 'bg-gray-300'
                            }`}
                            style={{
                              left: `${position.left}px`,
                              width: `${position.width}px`,
                              top: '4px',
                            }}
                          >
                            {task.progress > 0 && (
                              <div
                                className="h-full bg-primary-700 rounded"
                                style={{ width: `${task.progress}%` }}
                              />
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Legend */}
        <div className="mt-4 flex items-center gap-6 text-sm text-gray-600">
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 bg-gray-300 rounded"></div>
            <span>Not Started</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 bg-primary-500 rounded"></div>
            <span>In Progress</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 bg-green-500 rounded"></div>
            <span>Completed</span>
          </div>
        </div>
      </main>
    </div>
  );
}
