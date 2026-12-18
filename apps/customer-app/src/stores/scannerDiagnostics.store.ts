import { create } from 'zustand';

export type CameraDiagStatus = 'idle' | 'starting' | 'scanning' | 'stopped' | 'error';
export type DecoderDiagStatus = 'idle' | 'active' | 'error';
export type WebSocketDiagStatus = 'idle' | 'connecting' | 'open' | 'closed' | 'error';
export type SessionModeDiag = 'live' | 'local' | 'none';

interface ScannerDiagnosticsState {
  camera: CameraDiagStatus;
  deviceLabel: string | null;
  resolution: string | null;
  decoder: DecoderDiagStatus;
  lastBarcode: string | null;
  lastFormat: string | null;
  lastApiStatus: string | null;
  lastApiError: string | null;
  lastScanError: string | null;
  sessionId: string | null;
  sessionMode: SessionModeDiag;
  sessionError: string | null;
  framesProcessed: number;
  lastFrameAt: number | null;
  lastDecodeError: string | null;
  wsStatus: WebSocketDiagStatus;
  set: (patch: Partial<Omit<ScannerDiagnosticsState, 'set' | 'reset'>>) => void;
  reset: () => void;
}

const initial = {
  camera: 'idle' as CameraDiagStatus,
  deviceLabel: null,
  resolution: null,
  decoder: 'idle' as DecoderDiagStatus,
  lastBarcode: null,
  lastFormat: null,
  lastApiStatus: null,
  lastApiError: null,
  lastScanError: null,
  sessionId: null,
  sessionMode: 'none' as SessionModeDiag,
  sessionError: null,
  framesProcessed: 0,
  lastFrameAt: null,
  lastDecodeError: null,
  wsStatus: 'idle' as WebSocketDiagStatus,
};

export const useScannerDiagnostics = create<ScannerDiagnosticsState>()((set) => ({
  ...initial,
  set: (patch) => set(patch),
  reset: () => set(initial),
}));
