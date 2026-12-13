export type BoardItemKind = 'photo' | 'note';

export interface BoardItem {
  id: string;
  kind: BoardItemKind;
  title: string;
  body: string;
  imageUrl?: string;
  mimeType?: string;
  aspectRatio?: number;
  collections: string[];
  embedding: number[] | null;
  isStarter?: boolean;
  createdAt: string;
}

export interface Collection {
  id: string;
  name: string;
  kind: 'smart' | 'custom';
  conceptPrompt?: string;
  embedding?: number[] | null;
  createdAt: string;
}

export type SearchMode = 'browse' | 'text' | 'image' | 'similar-item';

export interface SearchState {
  mode: SearchMode;
  queryText: string;
  queryImageUrl: string | null;
  anchorItemId: string | null;
  queryEmbedding: number[] | null;
}

export interface ScoredBoardItem {
  item: BoardItem;
  score: number | null;
}
