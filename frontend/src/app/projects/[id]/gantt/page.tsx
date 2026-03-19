'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { projectApi, planVersionApi, ganttApi, Project, PlanVersion, GanttTask } from '@/lib/api-client';
import { ArrowLeft, Download, RefreshCw } from 'lucide-react';

export default function GanttPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const projectId = params.id as string;
  const versionParam = searchParams.get('version');
  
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
  }, [projectId, versionParam]);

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
      
      if (versionParam) {
        setSelectedVersion(versionParam);
      } else {
        const defaultVersion = versionsRes.data.items.find(
          v => v.status === 'draft' || v.status === 'published'
        );
        if (defaultVersion) {
          setSelectedVersion(defaultVersion.id);
        }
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

  const { timelineStart, timelineEnd, dayWidth, months } = useMemo(() => {
    if (ganttData.length === 0) {
      const today = new Date();
      return {
        timelineStart: today,
        timelineEnd: new Date(today.getTime() + 30 * 24 * 60 * 60 * 1000),
        dayWidth: 40,
        months: []
      };
    }

    const dates = ganttData
      .filter(t => t.start && t.end)
      .flatMap(t => [new Date(t.start!), new Date(t.end!)]);
    
    if (dates.length === 0) {
      const today = new Date();
      return {
        timelineStart: today,
        timelineEnd: new Date(today.getTime() + 30 * 24 * 60 * 60 * 1000),
        dayWidth: 40,
        months: []
      };
    }

    const minDate = new Date(Math.min(...dates.map(d => d.getTime())));
    const maxDate = new Date(Math.max(...dates.map(d => d.getTime())));
    
    minDate.setDate(minDate.getDate() - 3);
    maxDate.setDate(maxDate.getDate() + 7);
    
    const monthsList: { label: string; start: number; width: number }[] = [];
    const current = new Date(minDate);
    current.setDate(1);
    
    while (current <= maxDate) {
      const monthStart = new Date(current);
      const daysInMonth = new Date(current.getFullYear(), current.getMonth() + 1, 0).getDate();
      const daysFromStart = Math.floor((monthStart.getTime() - minDate.getTime()) / (1000 * 60 * 60 * 24));
      
      monthsList.push({
        label: monthStart.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
        start: daysFromStart,
        width: daysInMonth * 40
      });
      
      current.setMonth(current.getMonth() + 1);
    }
    
    return {
      timelineStart: minDate,
      timelineEnd: maxDate,
      dayWidth: 40,
      months: monthsList
    };
  }, [ganttData]);

  const getTaskPosition = (task: GanttTask) => {
    const startDate = task.start ? new Date(task.start) : new Date();
    const endDate = task.end ? new Date(task.end) : new Date(startDate.getTime() + (task.duration_days || 5) * 24 * 60 * 60 * 1000);
    
    const totalDays = Math.ceil((timelineEnd.getTime() - timelineStart.getTime()) / (1000 * 60 * 60 * 24));
    const startOffset = Math.ceil((startDate.getTime() - timelineStart.getTime()) / (1000 * 60 * 60 * 24));
    const duration = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
    
    return {
      left: Math.max(0, startOffset) * dayWidth,
      width: Math.max(40, duration * dayWidth),
    };
  };

  const todayPosition = useMemo(() => {
    const today = new Date();
    const daysFromStart = Math.ceil((today.getTime() - timelineStart.getTime()) / (1000 * 60 * 60 * 24));
    return daysFromStart * dayWidth;
  }, [timelineStart, dayWidth]);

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

        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          {ganttData.length === 0 ? (
            <div className="p-8 text-center text-gray-500">
              No tasks to display. Use the AI Copilot to generate a project plan.
            </div>
          ) : (
            <div className="overflow-x-auto" ref={containerRef}>
              <div className="min-w-max">
                <div className="flex border-b bg-gray-50">
                  <div className="w-64 p-3 font-semibold text-gray-700 border-r">Task</div>
                  <div className="flex-1 relative">
                    <div className="flex border-b">
                      {months.map((month, i) => (
                        <div
                          key={i}
                          className="border-r last:border-r-0 text-center text-xs text-gray-600 py-1"
                          style={{ width: `${month.width}px` }}
                        >
                          {month.label}
                        </div>
                      ))}
                    </div>
                    <div className="flex">
                      {Array.from({ length: Math.ceil((timelineEnd.getTime() - timelineStart.getTime()) / (1000 * 60 * 60 * 24)) + 1 }).map((_, i) => (
                        <div
                          key={i}
                          className={`border-r last:border-r-0 h-6 ${
                            i % 7 === 0 ? 'border-gray-400' : 'border-gray-200'
                          }`}
                          style={{ width: `${dayWidth}px` }}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <div className="divide-y">
                  {ganttData.map((task, index) => {
                    const position = getTaskPosition(task);
                    
                    return (
                      <div key={task.id} className="flex items-center hover:bg-gray-50 min-h-[48px]">
                        <div className="w-64 p-3 border-r flex items-center gap-2">
                          <span className="text-sm text-gray-500">{index + 1}.</span>
                          <span className="text-sm font-medium text-gray-900 truncate">{task.name}</span>
                        </div>
                        <div className="flex-1 relative h-12 bg-white">
                          <div className="absolute inset-y-0 left-0 border-l border-gray-200" style={{ left: `${todayPosition}px` }}>
                            <div className="absolute -top-4 left-0 text-xs text-red-500 transform -translate-x-1/2">
                              Today
                            </div>
                          </div>
                          
                          {position.width > 0 && (
                            <div
                              className={`absolute top-3 h-6 rounded shadow-sm ${
                                task.progress === 100 
                                  ? 'bg-green-500' 
                                  : task.progress > 0 
                                  ? 'bg-primary-500' 
                                  : 'bg-blue-400'
                              }`}
                              style={{
                                left: `${position.left}px`,
                                width: `${position.width}px`,
                              }}
                            >
                              {position.width > 60 && (
                                <span className="text-xs text-white font-medium px-2 py-1">
                                  {task.duration_days || Math.ceil(position.width / dayWidth)} days
                                </span>
                              )}
                              {task.progress > 0 && task.progress < 100 && (
                                <div
                                  className="absolute top-0 left-0 h-full bg-primary-700 rounded"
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
            </div>
          )}
        </div>

        <div className="mt-4 flex items-center gap-6 text-sm text-gray-600">
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 bg-blue-400 rounded"></div>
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
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 bg-red-500 rounded-full"></div>
            <span>Today</span>
          </div>
        </div>
      </main>
    </div>
  );
}
