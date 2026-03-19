'use client';

import { useParams } from 'next/navigation';
import { CopilotV2 } from '@/components/project/CopilotV2';

export default function CopilotPage() {
  const params = useParams();
  const projectId = params.id as string;

  return (
    <div className="h-full">
      <CopilotV2 projectId={projectId} initialContext="plan" />
    </div>
  );
}
