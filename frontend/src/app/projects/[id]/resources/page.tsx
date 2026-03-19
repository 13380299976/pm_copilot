'use client';

import { Users } from 'lucide-react';

export default function ResourcesPage() {
  return (
    <div className="flex flex-col items-center justify-center h-full text-center">
      <div className="p-4 bg-gray-100 rounded-full mb-4">
        <Users className="text-gray-400" size={48} />
      </div>
      <h2 className="text-xl font-semibold text-gray-900 mb-2">Resources Management</h2>
      <p className="text-gray-500 max-w-md">
        Manage team resources, view allocations, and estimate requirements.
      </p>
    </div>
  );
}
