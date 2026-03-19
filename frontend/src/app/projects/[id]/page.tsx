'use client';

import { useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';

export default function ProjectPage() {
  const router = useRouter();
  const params = useParams();
  const projectId = params.id as string;
  
  useEffect(() => {
    if (projectId) {
      router.replace(`/projects/${projectId}/overview`);
    }
  }, [projectId, router]);

  return null;
}
