'use client';

import { createContext, useContext } from 'react';

interface Brand {
  siteName: string;
  logoUrl: string | null;
}

const BrandContext = createContext<Brand>({ siteName: '', logoUrl: null });

/** Название и логотип сайта из настроек админки — для знака в шапке, подвале и админке. */
export function BrandProvider({ value, children }: { value: Brand; children: React.ReactNode }) {
  return <BrandContext.Provider value={value}>{children}</BrandContext.Provider>;
}

export const useBrand = () => useContext(BrandContext);
