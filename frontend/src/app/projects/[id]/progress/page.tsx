'use client';

import { TrendingUp } from 'lucide-react';

export default function ProgressPage() {
  return (
    <div className="flex flex-col items-center justify-center h-full text-center">
      <div className="p-4 bg-blue-100 rounded-full mb-4">
        <TrendingUp className="text-blue-400" size={48} />
      </div>
      <h2 className="text-xl font-semibold text-gray-900 mb-2">Progress Tracking</h2>
      <p className="text-gray-500 max-w-md">
        Monitor project progress, update task status, and track milestones.
      </p>
    </div>
  );
}
