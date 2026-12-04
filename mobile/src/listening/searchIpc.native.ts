import { fetchVideoMetadata as metadataDirect, type VideoMetadata } from './metadata';
import { searchYoutubeVideos as searchDirect, type YoutubeSearchResult } from './search';

export type { YoutubeSearchResult, VideoMetadata };

/** Version iPhone de `searchIpc.ts` : appels directs, pas de CORS sur natif. */
export function searchYoutubeVideos(query: string): Promise<YoutubeSearchResult[]> {
  return searchDirect(query);
}

export function fetchVideoMetadata(videoId: string): Promise<VideoMetadata | null> {
  return metadataDirect(videoId);
}
