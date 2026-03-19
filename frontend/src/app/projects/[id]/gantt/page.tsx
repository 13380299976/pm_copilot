'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { planVersionApi, ganttApi, GanttTask } from '@/lib/api-client';
import { ArrowLeft, Download, RefreshCw } from 'lucide-react';

export default function GanttPage() {
  const params = useParams();
  const projectId = params.id as string;
  
  const [selectedVersionId, setSelectedVersionId] = useState<string | null>(null);
  const [ganttData, setGanttData] = useState<GanttTask[]>([]);
  const [loading, setLoading] = useState(true);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (projectId) {
      loadProject();
    }
  }, [projectId]);

  useEffect(() => {
    if (selectedVersionId) {
      loadGanttData();
    }
  }, [selectedVersionId]);

  const loadProject = async () => {
    try {
      const versionsRes = await planVersionApi.list(projectId);
      
      if (versionsRes.data.items.length > 0) {
        const latestVersion = versionsRes.data.items[versionsRes.data.items.length - 1];
        setSelectedVersionId(latestVersion.id);
      }
    } catch (error) {
      console.error('加载项目失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadGanttData = async () => {
    if (!selectedVersionId) return;
    try {
      const response = await ganttApi.getData(selectedVersionId);
      setGanttData(response.data.tasks);
    } catch (error) {
      console.error('加载甘特图失败:', error);
    }
  };

  const handleExport = async () => {
    if (!selectedVersionId) return;
    try {
      await ganttApi.export(selectedVersionId, 'png');
      alert('导出已开始！');
    } catch (error) {
      console.error('导出失败:', error);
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
      .flatMap(t => [new Date(t.start!), new Date(t.end!)]).filter(d => !isNaN(d.getTime()));
    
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
        label: monthStart.toLocaleDateString('zh-CN', { month: 'short', year: 'numeric' }),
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
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href={`/projects/${projectId}`} className="text-gray-500 hover:text-gray-700">
            <ArrowLeft size={20} />
          </Link>
          <h2 className="text-lg font-semibold text-gray-900">甘特图</h2>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={loadGanttData}
            className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg"
            title="刷新"
          >
            <RefreshCw size={20} />
          </button>
          <button
            onClick={handleExport}
            className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
          >
            <Download size={18} />
            导出
          </button>
        </div>
      </div>

      {ganttData.length === 0 ? (
        <div className="bg-white rounded-lg shadow-sm p-8 text-center text-gray-500">
          暂无任务显示，请使用 AI 助手生成项目计划。
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          <div className="overflow-x-auto" ref={containerRef}>
            <div className="min-w-max">
              <div className="flex border-b bg-gray-50">
                <div className="w-64 p-3 font-semibold text-gray-700 border-r">任务</div>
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
                          <div className="absolute -top-4 left-0 text-xs text-red-500 transform -translate-x-1/2">今日</div>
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
                                {task.duration_days || Math.ceil(position.width / dayWidth)} 天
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
        </div>
      )}

      <div className="flex items-center gap-6 text-sm text-gray-600">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-blue-400 rounded"></div>
          <span>未开始</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-primary-500 rounded"></div>
          <span>进行中</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-green-500 rounded"></div>
          <span>已完成</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-red-500 rounded-full"></div>
          <span>今日</span>
        </div>
      </div>
    </div>
  );
}
