'use client';

import { AlertTriangle } from 'lucide-react';

export default function RisksPage() {
  return (
    <div className="flex flex-col items-center justify-center h-full text-center">
      <div className="p-4 bg-red-100 rounded-full mb-4">
        <AlertTriangle className="text-red-400" size={48} />
      </div>
      <h2 className="text-xl font-semibold text-gray-900 mb-2">Risk Management</h2>
      <p className="text-gray-500 max-w-md">
        Identify, assess, and track project risks with AI-powered analysis.
      </p>
    </div>
  );
}
