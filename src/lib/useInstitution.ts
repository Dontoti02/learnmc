'use client';

import { useState, useEffect } from 'react';
import {
  InstitutionConfig,
  DEFAULT_INSTITUTION_CONFIG,
  STORAGE_KEY,
  INSTITUTION_CONFIG_UPDATED_EVENT,
  getInstitutionConfig,
} from './institution';

export * from './institution';

/**
 * Hook de React para acceder a la configuración institucional reactiva
 */
export function useInstitutionConfig() {
  const [config, setConfig] = useState<InstitutionConfig>(DEFAULT_INSTITUTION_CONFIG);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    // 1. Cargar caché inmediata si existe
    try {
      const cached = localStorage.getItem(STORAGE_KEY);
      if (cached) {
        setConfig({ ...DEFAULT_INSTITUTION_CONFIG, ...JSON.parse(cached) });
      }
    } catch {}

    // 2. Cargar datos actualizados
    getInstitutionConfig().then(res => {
      setConfig(res.config);
      setLoaded(true);
    });

    // 3. Escuchar actualizaciones en vivo
    const handleUpdate = () => {
      try {
        const cached = localStorage.getItem(STORAGE_KEY);
        if (cached) {
          setConfig({ ...DEFAULT_INSTITUTION_CONFIG, ...JSON.parse(cached) });
        }
      } catch {}
    };

    window.addEventListener(INSTITUTION_CONFIG_UPDATED_EVENT, handleUpdate);
    return () => window.removeEventListener(INSTITUTION_CONFIG_UPDATED_EVENT, handleUpdate);
  }, []);

  return { config, loaded };
}
