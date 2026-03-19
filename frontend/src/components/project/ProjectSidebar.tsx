'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  MessageSquare,
  ClipboardList,
  GanttChart,
  Users,
  AlertTriangle,
  TrendingUp,
  FileText,
  ChevronLeft,
  ChevronRight,
  Sparkles,
} from 'lucide-react';

interface NavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  href: string;
}

const navItems: NavItem[] = [
  { id: 'overview', label: '概览', icon: <LayoutDashboard size={20} />, href: '' },
  { id: 'copilot', label: 'AI 助手', icon: <MessageSquare size={20} />, href: '/copilot' },
  { id: 'plans', label: '计划', icon: <ClipboardList size={20} />, href: '/plans' },
  { id: 'gantt', label: '甘特图', icon: <GanttChart size={20} />, href: '/gantt' },
  { id: 'tasks', label: '任务', icon: <ClipboardList size={20} />, href: '/tasks' },
  { id: 'resources', label: '资源', icon: <Users size={20} />, href: '/resources' },
  { id: 'risks', label: '风险', icon: <AlertTriangle size={20} />, href: '/risks' },
  { id: 'progress', label: '进度', icon: <TrendingUp size={20} />, href: '/progress' },
  { id: 'documents', label: '文档', icon: <FileText size={20} />, href: '/documents' },
];

interface ProjectSidebarProps {
  projectId: string;
}

export function ProjectSidebar({ projectId }: ProjectSidebarProps) {
  const [collapsed, setCollapsed] = useState(false);
  const pathname = usePathname();
  
  const currentModule = pathname.split('/').pop() || 'overview';

  return (
    <aside
      className={`bg-slate-900 text-white transition-all duration-300 flex flex-col ${
        collapsed ? 'w-16' : 'w-64'
      }`}
    >
      <div className="p-4 border-b border-slate-700">
        {!collapsed && (
          <div className="flex items-center gap-2 text-sm text-slate-400">
            <Sparkles size={16} className="text-primary-400" />
            <span>项目管理助手</span>
          </div>
        )}
      </div>

      <nav className="flex-1 py-4">
        <ul className="space-y-1 px-2">
          {navItems.map((item) => {
            const isActive = currentModule === item.id || 
              (item.id === 'overview' && pathname === `/projects/${projectId}`);
            
            return (
              <li key={item.id}>
                <Link
                  href={`/projects/${projectId}${item.href}`}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors ${
                    isActive
                      ? 'bg-primary-600 text-white'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                  title={collapsed ? item.label : undefined}
                >
                  <span className={isActive ? 'text-white' : 'text-slate-400'}>
                    {item.icon}
                  </span>
                  {!collapsed && (
                    <span className="font-medium">{item.label}</span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="p-2 border-t border-slate-700">
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
        >
          {collapsed ? <ChevronRight size={20} /> : <ChevronLeft size={20} />}
          {!collapsed && <span className="text-sm">收起</span>}
        </button>
      </div>
    </aside>
  );
}
