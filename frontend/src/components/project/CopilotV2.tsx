'use client';

import { useState, useEffect, useRef } from 'react';
import { copilotApi, projectApi, planVersionApi, Project, PlanVersion } from '@/lib/api-client';
import { useI18n } from '@/lib/i18n';
import {
  Send,
  Sparkles,
  Trash2,
  Check,
  Plus,
  Minus,
  Calendar,
  Users,
  AlertTriangle,
  TrendingUp,
  Loader2,
} from 'lucide-react';

type CopilotContext = 'overview' | 'plan' | 'gantt' | 'resource' | 'risk' | 'progress';
type ActionType = 'chat' | 'generate_plan' | 'estimate_resource' | 'analyze_risk' | 'update_progress';

const contextNavLabelKey: Record<CopilotContext, string> = {
  overview: 'nav.overview',
  plan: 'nav.plans',
  gantt: 'nav.gantt',
  resource: 'nav.resources',
  risk: 'nav.risks',
  progress: 'nav.progress',
};

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  isStreaming?: boolean;
  actions?: {
    type: string;
    label: string;
    params: Record<string, any>;
  }[];
}

interface TaskPreview {
  name: string;
  duration_days: number;
  sort_order: number;
}

interface CopilotV2Props {
  projectId: string;
  initialContext?: CopilotContext;
  onPlanGenerated?: () => void;
}

function parseMarkdownToElements(text: string): React.ReactNode[] {
  const lines = text.split('\n');
  const elements: React.ReactNode[] = [];
  let currentList: { type: 'ul' | 'ol'; items: string[] } | null = null;
  let key = 0;

  const flushList = () => {
    if (currentList) {
      elements.push(
        <ul key={`list-${key++}`} className={currentList.type === 'ul' ? 'list-disc pl-4' : 'list-decimal pl-4'}>
          {currentList.items.map((item, i) => (
            <li key={i} className="text-sm">{renderInline(item)}</li>
          ))}
        </ul>
      );
      currentList = null;
    }
  };

  const renderInline = (line: string): React.ReactNode => {
    const parts: React.ReactNode[] = [];
    let remaining = line;
    let partKey = 0;
    
    while (remaining.length > 0) {
      const boldMatch = remaining.match(/\*\*(.+?)\*\*/);
      const italicMatch = remaining.match(/\*(.+?)\*/);
      
      if (boldMatch && (!italicMatch || boldMatch.index! <= italicMatch.index!)) {
        if (boldMatch.index! > 0) {
          parts.push(<span key={partKey++}>{remaining.slice(0, boldMatch.index!)}</span>);
        }
        parts.push(<strong key={partKey++} className="font-semibold">{boldMatch[1]}</strong>);
        remaining = remaining.slice(boldMatch.index! + boldMatch[0].length);
      } else if (italicMatch) {
        if (italicMatch.index! > 0) {
          parts.push(<span key={partKey++}>{remaining.slice(0, italicMatch.index!)}</span>);
        }
        parts.push(<em key={partKey++} className="italic">{italicMatch[1]}</em>);
        remaining = remaining.slice(italicMatch.index! + italicMatch[0].length);
      } else {
        parts.push(<span key={partKey++}>{remaining}</span>);
        break;
      }
    }
    
    return parts;
  };

  for (const line of lines) {
    const trimmed = line.trim();
    
    if (trimmed === '') {
      flushList();
      elements.push(<div key={key++} className="h-1" />);
      continue;
    }

    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      flushList();
      if (!currentList || currentList.type !== 'ul') {
        flushList();
        currentList = { type: 'ul', items: [] };
      }
      currentList.items.push(trimmed.slice(2));
      continue;
    }

    if (/^\d+\.\s/.test(trimmed)) {
      flushList();
      if (!currentList || currentList.type !== 'ol') {
        flushList();
        currentList = { type: 'ol', items: [] };
      }
      currentList.items.push(trimmed.replace(/^\d+\.\s/, ''));
      continue;
    }

    flushList();

    if (trimmed.startsWith('# ')) {
      elements.push(<h2 key={key++} className="text-lg font-bold mt-2 mb-1">{trimmed.slice(2)}</h2>);
    } else if (trimmed.startsWith('## ')) {
      elements.push(<h3 key={key++} className="text-base font-semibold mt-2 mb-1">{trimmed.slice(3)}</h3>);
    } else if (trimmed.startsWith('### ')) {
      elements.push(<h4 key={key++} className="text-sm font-semibold mt-1 mb-1">{trimmed.slice(4)}</h4>);
    } else if (trimmed.startsWith('```')) {
      continue;
    } else {
      elements.push(<p key={key++} className="text-sm whitespace-pre-wrap">{renderInline(trimmed)}</p>);
    }
  }

  flushList();
  return elements;
}

export function CopilotV2({ projectId, initialContext = 'overview', onPlanGenerated }: CopilotV2Props) {
  const { t } = useI18n();
  
  const [project, setProject] = useState<Project | null>(null);
  const [planVersions, setPlanVersions] = useState<PlanVersion[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [currentContext, setCurrentContext] = useState<CopilotContext>(initialContext);
  
  const [showPlanPreview, setShowPlanPreview] = useState(false);
  const [planPreview, setPlanPreview] = useState<TaskPreview[]>([]);
  const [isSavingPlan, setIsSavingPlan] = useState(false);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    loadProjectData();
  }, [projectId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const loadProjectData = async () => {
    try {
      const [projectRes, versionsRes] = await Promise.all([
        projectApi.get(projectId),
        planVersionApi.list(projectId),
      ]);
      setProject(projectRes.data);
      setPlanVersions(versionsRes.data.items);
    } catch (error) {
      console.error('Failed to load project:', error);
    }
  };

  const detectActionType = (message: string): ActionType => {
    const lower = message.toLowerCase();
    
    if (lower.includes('generate') || lower.includes('plan') || lower.includes('create') && (lower.includes('task') || lower.includes('plan'))) {
      return 'generate_plan';
    }
    if (lower.includes('estimate') || lower.includes('resource') || lower.includes('how many') || lower.includes('人力')) {
      return 'estimate_resource';
    }
    if (lower.includes('risk') || lower.includes('analyze') || lower.includes('danger') || lower.includes('风险')) {
      return 'analyze_risk';
    }
    if (lower.includes('progress') || lower.includes('update') || lower.includes('status') || lower.includes('进度')) {
      return 'update_progress';
    }
    
    return 'chat';
  };

  const handleSendMessage = async () => {
    if (!inputValue.trim() || isLoading) return;
    
    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: inputValue,
      timestamp: new Date(),
    };
    
    setMessages(prev => [...prev, userMessage]);
    const userInput = inputValue;
    setInputValue('');
    setIsLoading(true);
    
    const assistantMsgId = (Date.now() + 1).toString();
    const assistantMessage: ChatMessage = {
      id: assistantMsgId,
      role: 'assistant',
      content: '',
      timestamp: new Date(),
      isStreaming: true,
    };
    setMessages(prev => [...prev, assistantMessage]);
    
    try {
      const actionType = detectActionType(userInput);
      
      const response = await fetch('/api/v1/copilot/chat-v2', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userInput,
          project_id: projectId,
          context: currentContext,
          action_type: actionType,
          project_info: project ? {
            name: project.name,
            description: project.description,
            status: project.status,
            plan_versions_count: planVersions.length,
          } : undefined,
          plan_version_id: planVersions[0]?.id,
          stream: true,
        }),
      });

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      let fullContent = '';

      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          
          const chunk = decoder.decode(value);
          fullContent += chunk;
          
          setMessages(prev => prev.map(msg => 
            msg.id === assistantMsgId 
              ? { ...msg, content: fullContent }
              : msg
          ));
        }
      } else {
        const data = await response.json();
        fullContent = data.message?.content || data.content || '';
        setMessages(prev => prev.map(msg => 
          msg.id === assistantMsgId 
            ? { ...msg, content: fullContent }
            : msg
        ));
      }
      
      setMessages(prev => prev.map(msg => 
        msg.id === assistantMsgId 
          ? { ...msg, isStreaming: false }
          : msg
      ));
      
      if (actionType === 'generate_plan' || userInput.toLowerCase().includes('plan')) {
        setShowPlanPreview(true);
        generatePlanPreview(fullContent);
      }
    } catch (error) {
      console.error('Failed to chat:', error);
      setMessages(prev => prev.map(msg => 
        msg.id === assistantMsgId 
          ? { ...msg, content: '抱歉，发生错误，请重试。', isStreaming: false }
          : msg
      ));
    } finally {
      setIsLoading(false);
    }
  };

  const generatePlanPreview = async (aiContent: string) => {
    try {
      const response = await copilotApi.generateStructuredPlan(
        `Based on this conversation, generate tasks:\n\nProject: ${project?.name}\n${project?.description}\n\nConversation:\n${messages.map(m => `${m.role}: ${m.content}`).join('\n')}`
      );
      
      if (response.data.tasks && response.data.tasks.length > 0) {
        setPlanPreview(response.data.tasks.map((t: any, i: number) => ({
          name: t.name || t.title || `Task ${i + 1}`,
          duration_days: t.duration_days || t.duration || 3,
          sort_order: i,
        })));
      } else {
        setPlanPreview([
          { name: '项目启动', duration_days: 1, sort_order: 0 },
          { name: '需求分析', duration_days: 3, sort_order: 1 },
          { name: '设计阶段', duration_days: 5, sort_order: 2 },
          { name: '开发实施', duration_days: 10, sort_order: 3 },
          { name: '测试验证', duration_days: 3, sort_order: 4 },
          { name: '部署上线', duration_days: 1, sort_order: 5 },
        ]);
      }
    } catch (error) {
      console.error('Failed to generate plan preview:', error);
      setPlanPreview([
        { name: '项目启动', duration_days: 1, sort_order: 0 },
        { name: '需求分析', duration_days: 3, sort_order: 1 },
        { name: '设计阶段', duration_days: 5, sort_order: 2 },
        { name: '开发实施', duration_days: 10, sort_order: 3 },
        { name: '测试验证', duration_days: 3, sort_order: 4 },
        { name: '部署上线', duration_days: 1, sort_order: 5 },
      ]);
    }
  };

  const handleQuickAction = (context: CopilotContext) => {
    setCurrentContext(context);
    const prompts: Record<CopilotContext, string> = {
      overview: '给我一个项目状态概览。',
      plan: '为这个项目生成一个完整的项目计划。',
      gantt: '显示这个项目的时间线和进度安排。',
      resource: '帮我估算这个项目需要的资源。',
      risk: '分析这个项目的潜在风险。',
      progress: '当前项目的进度如何？',
    };
    setInputValue(prompts[context]);
  };

  const updateTask = (index: number, field: 'name' | 'duration_days', value: string | number) => {
    setPlanPreview(prev => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  const addTask = () => {
    setPlanPreview(prev => [
      ...prev,
      { name: '新任务', duration_days: 2, sort_order: prev.length },
    ]);
  };

  const removeTask = (index: number) => {
    setPlanPreview(prev => prev.filter((_, i) => i !== index));
  };

  const handleSavePlan = async () => {
    setIsSavingPlan(true);
    try {
      const brief = messages.map(m => `${m.role}: ${m.content}`).join('\n');
      const response = await copilotApi.generatePlan(brief);
      
      setShowPlanPreview(false);
      setPlanPreview([]);
      
      const successMsg: ChatMessage = {
        id: Date.now().toString(),
        role: 'assistant',
        content: `${t('copilot.saved')} ${response.data.tasks_created} ${t('copilot.tasks')}。\n\n${t('copilot.viewPlans')}`,
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, successMsg]);
      
      loadProjectData();
      onPlanGenerated?.();
    } catch (error) {
      console.error('Failed to save plan:', error);
    } finally {
      setIsSavingPlan(false);
    }
  };

  const clearChat = () => {
    setMessages([]);
    setShowPlanPreview(false);
    setPlanPreview([]);
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const quickActions = [
    { label: t('copilot.generatePlan'), context: 'plan' as CopilotContext, icon: <Calendar size={16} /> },
    { label: t('copilot.estimateResource'), context: 'resource' as CopilotContext, icon: <Users size={16} /> },
    { label: t('copilot.analyzeRisk'), context: 'risk' as CopilotContext, icon: <AlertTriangle size={16} /> },
    { label: t('copilot.updateProgress'), context: 'progress' as CopilotContext, icon: <TrendingUp size={16} /> },
  ];

  return (
    <div className="flex flex-col h-full bg-white rounded-lg shadow-sm">
      <div className="flex items-center justify-between p-4 border-b">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-primary-100 rounded-lg">
            <Sparkles className="text-primary-600" size={20} />
          </div>
          <div>
            <h2 className="font-semibold text-gray-900">{t('nav.copilot')}</h2>
            <p className="text-xs text-gray-500">{t(contextNavLabelKey[currentContext])}</p>
          </div>
        </div>
        <button
          onClick={clearChat}
          className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg"
          title={t('copilot.clear')}
        >
          <Trash2 size={18} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <div className="p-4 bg-gray-100 rounded-full mb-4">
              <Sparkles className="text-gray-400" size={32} />
            </div>
            <h3 className="font-medium text-gray-900 mb-2">{t('copilot.howCanHelp')}</h3>
            <p className="text-sm text-gray-500 mb-6">{t('copilot.desc')}</p>
            
            <div className="grid grid-cols-2 gap-2 w-full max-w-md">
              {quickActions.map((action) => (
                <button
                  key={action.context}
                  onClick={() => handleQuickAction(action.context)}
                  className="flex items-center gap-2 px-3 py-2 text-sm bg-gray-50 hover:bg-gray-100 rounded-lg text-left transition-colors"
                >
                  <span className="text-gray-400">{action.icon}</span>
                  <span className="text-gray-700">{action.label}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[90%] rounded-lg px-4 py-3 ${
                    msg.role === 'user'
                      ? 'bg-primary-600 text-white'
                      : 'bg-gray-100 text-gray-800'
                  }`}
                >
                  {msg.role === 'assistant' ? (
                    <div className="text-sm">
                      {parseMarkdownToElements(msg.content)}
                      {msg.isStreaming && (
                        <span className="inline-block w-2 h-4 ml-1 bg-gray-400 animate-pulse" />
                      )}
                    </div>
                  ) : (
                    <p className="whitespace-pre-wrap text-sm">{msg.content}</p>
                  )}
                  {msg.actions && msg.actions.length > 0 && (
                    <div className="mt-2 pt-2 border-t border-gray-200 flex gap-2 flex-wrap">
                      {msg.actions.map((action, i) => (
                        <button
                          key={i}
                          onClick={() => {
                            if (action.type === 'generate_plan') {
                              setShowPlanPreview(true);
                              generatePlanPreview(msg.content);
                            }
                          }}
                          className="px-3 py-1 text-xs bg-white text-primary-600 rounded-full hover:bg-gray-50 flex items-center gap-1"
                        >
                          <Sparkles size={12} />
                          {action.label}
                        </button>
                      ))}
                    </div>
                  )}
                  <p className={`text-xs mt-1 ${
                    msg.role === 'user' ? 'text-primary-200' : 'text-gray-400'
                  }`}>
                    {msg.timestamp.toLocaleTimeString()}
                  </p>
                </div>
              </div>
            ))}
            {isLoading && (
              <div className="flex justify-start">
                <div className="bg-gray-100 rounded-lg px-4 py-3">
                  <div className="flex gap-1">
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      {showPlanPreview && planPreview.length > 0 && (
        <div className="border-t p-4 bg-gray-50">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-medium text-gray-900 flex items-center gap-2">
              <Sparkles size={16} className="text-green-600" />
              {t('copilot.planPreview')} ({planPreview.length} {t('copilot.tasks')})
            </h3>
            <div className="flex gap-2">
              <button
                onClick={() => setShowPlanPreview(false)}
                className="px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-200 rounded-lg"
              >
                {t('copilot.cancel')}
              </button>
              <button
                onClick={handleSavePlan}
                disabled={isSavingPlan}
                className="px-3 py-1.5 text-sm bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 flex items-center gap-1"
              >
                {isSavingPlan ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                {t('copilot.savePlan')}
              </button>
            </div>
          </div>
          
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {planPreview.map((task, index) => (
              <div key={index} className="flex items-center gap-2 bg-white p-2 rounded">
                <span className="text-xs text-gray-400 w-6">{index + 1}</span>
                <input
                  type="text"
                  value={task.name}
                  onChange={(e) => updateTask(index, 'name', e.target.value)}
                  className="flex-1 text-sm px-2 py-1 border border-gray-200 rounded focus:ring-1 focus:ring-primary-500"
                />
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    value={task.duration_days}
                    onChange={(e) => updateTask(index, 'duration_days', parseInt(e.target.value) || 1)}
                    className="w-14 text-sm px-2 py-1 border border-gray-200 rounded"
                    min={1}
                  />
                  <span className="text-xs text-gray-500">{t('copilot.days')}</span>
                </div>
                <button
                  onClick={() => removeTask(index)}
                  className="p-1 text-gray-400 hover:text-red-500"
                >
                  <Minus size={14} />
                </button>
              </div>
            ))}
            <button
              onClick={addTask}
              className="w-full py-2 border-2 border-dashed border-gray-300 rounded-lg text-sm text-gray-500 hover:border-primary-500 hover:text-primary-600 flex items-center justify-center gap-1"
            >
              <Plus size={14} />
              {t('copilot.addTask')}
            </button>
          </div>
        </div>
      )}

      <div className="p-4 border-t">
        <div className="flex gap-2">
          <textarea
            ref={inputRef}
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyPress}
            placeholder={t('copilot.placeholder')}
            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 resize-none"
            rows={2}
          />
          <button
            onClick={handleSendMessage}
            disabled={isLoading || !inputValue.trim()}
            className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50 flex items-center gap-2"
          >
            <Send size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}
