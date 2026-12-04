import { fetchTranscriptViaHost } from './TranscriptFetcher';
import type { TranscriptFetchResult } from './types';

/** Version iPhone de `desktopTranscriptFetcher.ts` : la WebView cachée est
 * montée à la racine (`TranscriptFetcherHost`, voir `App.native.tsx`)
 * au lieu d'une fenêtre Electron — même signature pour `ListeningScreen`. */
export function fetchTranscriptViaDesktop(videoId: string): Promise<TranscriptFetchResult> {
  return fetchTranscriptViaHost(videoId);
}
