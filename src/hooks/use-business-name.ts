'use client';

import { useEffect, useState } from 'react';

export const BUSINESS_NAME_UPDATED_EVENT = 'inpay:business-name-updated';

type BusinessNameResponse = {
  businessName: string;
};

function isBusinessNameResponse(value: unknown): value is BusinessNameResponse {
  if (typeof value !== 'object' || value === null || !('businessName' in value)) return false;
  return typeof value.businessName === 'string';
}

export function useBusinessName() {
  const [businessName, setBusinessName] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const loadBusinessName = async () => {
      try {
        const response = await fetch('/api/attendance/config', { cache: 'no-store' });
        const result: unknown = await response.json().catch(() => null);
        if (!response.ok) {
          const message =
            typeof result === 'object' && result !== null && 'error' in result && typeof result.error === 'string'
              ? result.error
              : 'Could not load the company name.';
          throw new Error(message);
        }
        if (!isBusinessNameResponse(result)) {
          throw new Error('Company name settings returned an unexpected response.');
        }

        const name = result.businessName.trim();
        if (active) {
          setBusinessName(name && name.toLowerCase() !== 'na' ? name : 'Inpay');
          setError('');
        }
      } catch (loadError) {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : 'Could not load the company name.');
        }
      }
    };

    void loadBusinessName();
    window.addEventListener(BUSINESS_NAME_UPDATED_EVENT, loadBusinessName);
    return () => {
      active = false;
      window.removeEventListener(BUSINESS_NAME_UPDATED_EVENT, loadBusinessName);
    };
  }, []);

  return { businessName, error };
}
