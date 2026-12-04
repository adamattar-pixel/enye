import {
  downloadAndParseBook as downloadDirect,
  searchBooks as searchDirect,
  type BookSearchResult,
  type ParsedBook,
} from './bookImport';

export type { ParsedBook, BookSearchResult };

/** Version iPhone de `bookImportIpc.ts` : appels directs, pas de CORS sur natif. */
export function downloadAndParseBook(url: string): Promise<ParsedBook> {
  return downloadDirect(url);
}

export function searchBooks(query: string): Promise<BookSearchResult[]> {
  return searchDirect(query);
}
