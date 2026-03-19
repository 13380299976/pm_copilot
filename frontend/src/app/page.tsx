import Link from 'next/link';
import { Sparkles, GanttChart, Brain, AlertTriangle, BarChart3 } from 'lucide-react';

export default function HomePage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 to-primary-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="text-center mb-16">
          <div className="inline-flex items-center justify-center p-3 bg-primary-600 rounded-2xl mb-6">
            <Sparkles className="text-white" size={48} />
          </div>
          <h1 className="text-4xl font-bold text-gray-900 mb-4">
            项目管理 AI 助手
          </h1>
          <p className="text-xl text-gray-600 max-w-2xl mx-auto">
            AI 驱动的项目管理助手，帮助您从项目立项到完成，
            制定计划、估算资源、识别风险。
          </p>
          <div className="mt-8">
            <Link
              href="/projects"
              className="inline-flex items-center px-6 py-3 bg-primary-600 text-white font-semibold rounded-lg hover:bg-primary-700 transition-colors"
            >
              立即开始
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="bg-white p-6 rounded-xl shadow-sm hover:shadow-md transition-shadow">
            <div className="p-3 bg-blue-100 rounded-lg w-fit mb-4">
              <GanttChart className="text-blue-600" size={24} />
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">智能规划</h3>
            <p className="text-gray-600">
              通过自然语言描述，自动生成项目计划和甘特图
            </p>
          </div>

          <div className="bg-white p-6 rounded-xl shadow-sm hover:shadow-md transition-shadow">
            <div className="p-3 bg-purple-100 rounded-lg w-fit mb-4">
              <Brain className="text-purple-600" size={24} />
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">资源估算</h3>
            <p className="text-gray-600">
              基于历史项目数据，AI 智能估算所需资源
            </p>
          </div>

          <div className="bg-white p-6 rounded-xl shadow-sm hover:shadow-md transition-shadow">
            <div className="p-3 bg-red-100 rounded-lg w-fit mb-4">
              <AlertTriangle className="text-red-600" size={24} />
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">风险评估</h3>
            <p className="text-gray-600">
              通过历史模式识别和评估项目风险
            </p>
          </div>

          <div className="bg-white p-6 rounded-xl shadow-sm hover:shadow-md transition-shadow">
            <div className="p-3 bg-green-100 rounded-lg w-fit mb-4">
              <BarChart3 className="text-green-600" size={24} />
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">进度追踪</h3>
            <p className="text-gray-600">
              追踪项目进度，实时获取 AI 洞察
            </p>
          </div>
        </div>

        <div className="mt-20">
          <h2 className="text-2xl font-bold text-gray-900 text-center mb-10">
            工作流程
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="text-center">
              <div className="w-12 h-12 bg-primary-600 text-white rounded-full flex items-center justify-center text-xl font-bold mx-auto mb-4">
                1
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">创建项目</h3>
              <p className="text-gray-600">
                新建项目并描述您的目标
              </p>
            </div>
            <div className="text-center">
              <div className="w-12 h-12 bg-primary-600 text-white rounded-full flex items-center justify-center text-xl font-bold mx-auto mb-4">
                2
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">AI 规划</h3>
              <p className="text-gray-600">
                让助手为您生成完整的项目计划
              </p>
            </div>
            <div className="text-center">
              <div className="w-12 h-12 bg-primary-600 text-white rounded-full flex items-center justify-center text-xl font-bold mx-auto mb-4">
                3
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">执行与监控</h3>
              <p className="text-gray-600">
                追踪进度，整个项目周期获得 AI 辅助
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
