'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { projectApi, planVersionApi, copilotApi, Project, PlanVersion } from '@/lib/api-client';
import { ArrowLeft, Calendar, Users, BarChart3, Sparkles, GanttChart, MessageSquare } from 'lucide-react';

export default function ProjectDetailPage() {
  const params = useParams();
  const projectId = params.id as string;
  
  const [project, setProject] = useState<Project | null>(null);
  const [planVersions, setPlanVersions] = useState<PlanVersion[]>([]);
  const [loading, setLoading] = useState(true);
  const [copilotPrompt, setCopilotPrompt] = useState('');
  const [copilotLoading, setCopilotLoading] = useState(false);
  const [copilotResponse, setCopilotResponse] = useState('');

  useEffect(() => {
    if (projectId) {
      loadProject();
    }
  }, [projectId]);

  const loadProject = async () => {
    try {
      const [projectRes, versionsRes] = await Promise.all([
        projectApi.get(projectId),
        planVersionApi.list(projectId),
      ]);
      setProject(projectRes.data);
      setPlanVersions(versionsRes.data.items);
    } catch (error) {
      console.error('Failed to load project:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCopilotChat = async () => {
    if (!copilotPrompt.trim()) return;
    
    setCopilotLoading(true);
    try {
      const response = await copilotApi.chat(copilotPrompt);
      setCopilotResponse(response.data.message.content);
    } catch (error) {
      console.error('Failed to chat with copilot:', error);
      setCopilotResponse('Sorry, I encountered an error. Please try again.');
    } finally {
      setCopilotLoading(false);
    }
  };

  const handleGeneratePlan = async () => {
    setCopilotLoading(true);
    try {
      const response = await copilotApi.generatePlan(copilotPrompt);
      setCopilotResponse(`Plan generated successfully! Created ${response.data.tasks_created} tasks.`);
      loadProject();
    } catch (error) {
      console.error('Failed to generate plan:', error);
    } finally {
      setCopilotLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p>Project not found</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center gap-4">
            <Link href="/projects" className="text-gray-500 hover:text-gray-700">
              <ArrowLeft size={20} />
            </Link>
            <div className="flex-1">
              <h1 className="text-2xl font-bold text-gray-900">{project.name}</h1>
              <p className="text-sm text-gray-500 mt-1">{project.description || 'No description'}</p>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Quick Actions */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <Link
            href={`/projects/${projectId}/gantt`}
            className="bg-white p-6 rounded-lg shadow-sm hover:shadow-md transition-shadow flex items-center gap-4"
          >
            <div className="p-3 bg-blue-100 rounded-lg">
              <GanttChart className="text-blue-600" size={24} />
            </div>
            <div>
              <h3 className="font-semibold text-gray-900">Gantt Chart</h3>
              <p className="text-sm text-gray-500">View timeline</p>
            </div>
          </Link>

          <Link
            href={`/projects/${projectId}/tasks`}
            className="bg-white p-6 rounded-lg shadow-sm hover:shadow-md transition-shadow flex items-center gap-4"
          >
            <div className="p-3 bg-green-100 rounded-lg">
              <BarChart3 className="text-green-600" size={24} />
            </div>
            <div>
              <h3 className="font-semibold text-gray-900">Tasks</h3>
              <p className="text-sm text-gray-500">Manage tasks</p>
            </div>
          </Link>

          <Link
            href={`/projects/${projectId}/resources`}
            className="bg-white p-6 rounded-lg shadow-sm hover:shadow-md transition-shadow flex items-center gap-4"
          >
            <div className="p-3 bg-purple-100 rounded-lg">
              <Users className="text-purple-600" size={24} />
            </div>
            <div>
              <h3 className="font-semibold text-gray-900">Resources</h3>
              <p className="text-sm text-gray-500">Estimate resources</p>
            </div>
          </Link>

          <Link
            href={`/projects/${projectId}/risks`}
            className="bg-white p-6 rounded-lg shadow-sm hover:shadow-md transition-shadow flex items-center gap-4"
          >
            <div className="p-3 bg-red-100 rounded-lg">
              <Calendar className="text-red-600" size={24} />
            </div>
            <div>
              <h3 className="font-semibold text-gray-900">Risks</h3>
              <p className="text-sm text-gray-500">Assess risks</p>
            </div>
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Project Info */}
          <div className="bg-white rounded-lg shadow-sm p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Project Details</h2>
            <div className="space-y-4">
              <div className="flex justify-between">
                <span className="text-gray-500">Status</span>
                <span className="font-medium capitalize">{project.status}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Start Date</span>
                <span className="font-medium">{project.baseline_start || 'Not set'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">End Date</span>
                <span className="font-medium">{project.baseline_end || 'Not set'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Budget</span>
                <span className="font-medium">{project.budget ? `$${project.budget.toLocaleString()}` : 'Not set'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Plan Versions</span>
                <span className="font-medium">{planVersions.length}</span>
              </div>
            </div>
          </div>

          {/* Copilot Chat */}
          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center gap-2 mb-4">
              <Sparkles className="text-primary-600" size={20} />
              <h2 className="text-lg font-semibold text-gray-900">AI Copilot</h2>
            </div>
            
            <div className="space-y-4">
              <textarea
                value={copilotPrompt}
                onChange={(e) => setCopilotPrompt(e.target.value)}
                placeholder="Ask the copilot to help with your project planning...&#10;&#10;Examples:&#10;- Create a project plan for a web application&#10;- Estimate resources needed for this project&#10;- Identify potential risks"
                className="w-full h-32 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 resize-none"
              />
              
              <div className="flex gap-2">
                <button
                  onClick={handleCopilotChat}
                  disabled={copilotLoading || !copilotPrompt.trim()}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50"
                >
                  <MessageSquare size={18} />
                  Ask Copilot
                </button>
                <button
                  onClick={handleGeneratePlan}
                  disabled={copilotLoading || !copilotPrompt.trim()}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50"
                >
                  <Sparkles size={18} />
                  Generate Plan
                </button>
              </div>

              {copilotLoading && (
                <div className="flex items-center justify-center py-4">
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary-600"></div>
                </div>
              )}

              {copilotResponse && (
                <div className="mt-4 p-4 bg-gray-50 rounded-lg">
                  <h4 className="font-medium text-gray-900 mb-2">Response:</h4>
                  <p className="text-gray-700 whitespace-pre-wrap">{copilotResponse}</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Plan Versions */}
        <div className="mt-8 bg-white rounded-lg shadow-sm p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Plan Versions</h2>
          {planVersions.length === 0 ? (
            <p className="text-gray-500">No plan versions yet</p>
          ) : (
            <div className="space-y-3">
              {planVersions.map((version) => (
                <div
                  key={version.id}
                  className="flex items-center justify-between p-4 bg-gray-50 rounded-lg"
                >
                  <div>
                    <h4 className="font-medium text-gray-900">{version.title}</h4>
                    <p className="text-sm text-gray-500">
                      Version {version.version_no} • Generated by {version.generated_by}
                    </p>
                  </div>
                  <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                    version.status === 'published' 
                      ? 'bg-green-100 text-green-800' 
                      : version.status === 'draft'
                      ? 'bg-gray-100 text-gray-800'
                      : 'bg-yellow-100 text-yellow-800'
                  }`}>
                    {version.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
