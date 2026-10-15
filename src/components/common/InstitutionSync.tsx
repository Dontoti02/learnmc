'use client';

import { useEffect } from 'react';
import { useInstitutionConfig } from '@/lib/useInstitution';

export default function InstitutionSync() {
  const { config } = useInstitutionConfig();

  useEffect(() => {
    if (typeof document === 'undefined') return;

    // 1. Sync Favicon
    if (config.favicon_url) {
      let link: HTMLLinkElement | null = document.querySelector("link[rel*='icon']");
      if (!link) {
        link = document.createElement('link');
        link.rel = 'shortcut icon';
        document.head.appendChild(link);
      }
      link.href = config.favicon_url;
    }
  }, [config.favicon_url]);

  return null;
}
