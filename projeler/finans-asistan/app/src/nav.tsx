import { createContext, useContext } from 'react';
import type { ChatContext } from './api/types';

export interface AskRequest {
  prompt: string;
  context: ChatContext;
  id: number;
}

export interface Nav {
  openAsset: (symbol: string) => void;
  back: () => void;
  ask: (prompt: string, context: ChatContext) => void;
  openTrade: (symbol: string, side: 'buy' | 'sell') => void;
  openAlerts: () => void;
}

export const NavCtx = createContext<Nav | null>(null);
export function useNav(): Nav {
  const n = useContext(NavCtx);
  if (!n) throw new Error('Nav missing');
  return n;
}
