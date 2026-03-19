'use client';

import { FileText } from 'lucide-react';

export default function DocumentsPage() {
  return (
    <div className="flex flex-col items-center justify-center h-full text-center">
      <div className="p-4 bg-purple-100 rounded-full mb-4">
        <FileText className="text-purple-400" size={48} />
      </div>
      <h2 className="text-xl font-semibold text-gray-900 mb-2">Documents</h2>
      <p className="text-gray-500 max-w-md">
        Store and manage project documents, reports, and attachments.
      </p>
    </div>
  );
}
