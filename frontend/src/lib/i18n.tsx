'use client';

import { createContext, useContext, useState, useEffect, ReactNode } from 'react';

type Language = 'zh' | 'en';

interface I18nContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string) => string;
}

const translations: Record<Language, Record<string, string>> = {
  zh: {
    'nav.overview': '概览',
    'nav.plans': '计划',
    'nav.gantt': '甘特图',
    'nav.tasks': '任务',
    'nav.resources': '资源',
    'nav.risks': '风险',
    'nav.progress': '进度',
    'nav.documents': '文档',
    'nav.copilot': 'AI 助手',
    'header.completed': '已完成',
    'header.inProgress': '进行中',
    'header.blocked': '已阻塞',
    'copilot.placeholder': '问我任何关于项目的问题...',
    'copilot.howCanHelp': '有什么可以帮您的？',
    'copilot.desc': '我可以协助项目规划、资源估算、风险分析和进度追踪。',
    'copilot.generatePlan': '生成项目计划',
    'copilot.estimateResource': '估算资源',
    'copilot.analyzeRisk': '分析风险',
    'copilot.updateProgress': '更新进度',
    'copilot.clear': '清除',
    'copilot.send': '发送',
    'copilot.savePlan': '保存计划',
    'copilot.cancel': '取消',
    'copilot.addTask': '添加任务',
    'copilot.planPreview': '计划预览',
    'copilot.tasks': '个任务',
    'copilot.days': '天',
    'copilot.saved': '计划保存成功！已创建',
    'copilot.viewPlans': '您可以在计划页或甘特图页查看。',
    'overview.title': '项目概览',
    'overview.noDesc': '暂无描述',
    'overview.progress': '整体进度',
    'overview.totalTasks': '总任务数',
    'overview.inProgress': '进行中',
    'overview.blocked': '已阻塞',
    'overview.completed': '已完成',
    'overview.toDo': '待办',
    'overview.planVersions': '当前计划',
    'overview.currentPlan': '当前计划',
    'overview.lastUpdated': '最近更新',
    'overview.noPlans': '暂无计划。使用 AI 助手生成一个。',
    'overview.quickActions': '快捷操作',
    'overview.viewGantt': '查看甘特图',
    'overview.viewTasks': '查看任务',
    'overview.aiCopilot': 'AI 助手',
    'overview.viewPlans': '查看计划',
    'gantt.title': '甘特图',
    'plans.title': '项目计划',
    'plans.noVersions': '暂无项目计划',
    'plans.version': '计划',
    'plans.generate': '生成新计划',
    'status.draft': '草稿',
    'status.active': '进行中',
    'status.paused': '已暂停',
    'status.completed': '已完成',
    'status.archived': '已归档',
    'status.published': '已发布',
    'status.superseded': '已替代',
    'status.todo': '待办',
    'status.in_progress': '进行中',
    'status.blocked': '已阻塞',
    'status.done': '已完成',
  },
  en: {
    'nav.overview': 'Overview',
    'nav.plans': 'Plans',
    'nav.gantt': 'Gantt',
    'nav.tasks': 'Tasks',
    'nav.resources': 'Resources',
    'nav.risks': 'Risks',
    'nav.progress': 'Progress',
    'nav.documents': 'Documents',
    'nav.copilot': 'AI Copilot',
    'header.completed': 'completed',
    'header.inProgress': 'in progress',
    'header.blocked': 'blocked',
    'copilot.placeholder': 'Ask me anything about your project...',
    'copilot.howCanHelp': 'How can I help you?',
    'copilot.desc': 'I can assist with project planning, resource estimation, risk analysis, and progress tracking.',
    'copilot.generatePlan': 'Generate project plan',
    'copilot.estimateResource': 'Estimate resources',
    'copilot.analyzeRisk': 'Analyze risks',
    'copilot.updateProgress': 'Update progress',
    'copilot.clear': 'Clear',
    'copilot.send': 'Send',
    'copilot.savePlan': 'Save Plan',
    'copilot.cancel': 'Cancel',
    'copilot.addTask': 'Add Task',
    'copilot.planPreview': 'Plan Preview',
    'copilot.tasks': 'tasks',
    'copilot.days': 'days',
    'copilot.saved': 'Plan saved successfully! Created',
    'copilot.viewPlans': 'You can view them in Plans or Gantt.',
    'overview.title': 'Project Overview',
    'overview.noDesc': 'No description',
    'overview.progress': 'Overall Progress',
    'overview.totalTasks': 'Total Tasks',
    'overview.inProgress': 'In Progress',
    'overview.blocked': 'Blocked',
    'overview.completed': 'Completed',
    'overview.toDo': 'To Do',
    'overview.planVersions': 'Current Plan',
    'overview.currentPlan': 'Current Plan',
    'overview.lastUpdated': 'Last Updated',
    'overview.noPlans': 'No plans yet. Use AI Copilot to generate one.',
    'overview.quickActions': 'Quick Actions',
    'overview.viewGantt': 'View Gantt',
    'overview.viewTasks': 'View Tasks',
    'overview.aiCopilot': 'AI Copilot',
    'overview.viewPlans': 'View Plans',
    'gantt.title': 'Gantt Chart',
    'plans.title': 'Project Plan',
    'plans.noVersions': 'No project plan yet',
    'plans.version': 'Plan',
    'plans.generate': 'Generate New Plan',
    'status.draft': 'Draft',
    'status.active': 'Active',
    'status.paused': 'Paused',
    'status.completed': 'Completed',
    'status.archived': 'Archived',
    'status.published': 'Published',
    'status.superseded': 'Superseded',
    'status.todo': 'To Do',
    'status.in_progress': 'In Progress',
    'status.blocked': 'Blocked',
    'status.done': 'Done',
  },
};

const I18nContext = createContext<I18nContextType | undefined>(undefined);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>('zh');

  useEffect(() => {
    const saved = localStorage.getItem('language') as Language;
    if (saved && (saved === 'zh' || saved === 'en')) {
      setLanguageState(saved);
    }
  }, []);

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    localStorage.setItem('language', lang);
  };

  const t = (key: string): string => {
    return translations[language][key] || key;
  };

  return (
    <I18nContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  const context = useContext(I18nContext);
  if (!context) {
    throw new Error('useI18n must be used within I18nProvider');
  }
  return context;
}
