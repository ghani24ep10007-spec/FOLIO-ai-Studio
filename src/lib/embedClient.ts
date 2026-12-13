export interface EmbedRequestPayload {
  id?: string;
  text?: string;
  imageBase64?: string;
  mimeType?: string;
  imageAssetPath?: string;
}

export interface EmbedBatchResult {
  id: string;
  embedding?: number[];
  error?: string;
}

async function parseErrorResponse(res: Response): Promise<string> {
  try {
    const data = (await res.json()) as { error?: string };
    if (data?.error) {
      return data.error;
    }
  } catch {
    // Fallback to HTTP status text
  }
  return `Embedding request failed (${res.status}).`;
}

export async function requestEmbedding(
  payload: EmbedRequestPayload
): Promise<number[]> {
  const res = await fetch('/api/embed', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    throw new Error(await parseErrorResponse(res));
  }

  const data = (await res.json()) as { embedding?: number[] };
  if (!Array.isArray(data.embedding) || data.embedding.length === 0) {
    throw new Error('Server returned an empty embedding.');
  }

  return data.embedding;
}

export async function requestEmbeddingBatch(
  items: EmbedRequestPayload[]
): Promise<EmbedBatchResult[]> {
  const res = await fetch('/api/embed-batch', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items }),
  });

  if (!res.ok) {
    throw new Error(await parseErrorResponse(res));
  }

  const data = (await res.json()) as { results?: EmbedBatchResult[] };
  return Array.isArray(data.results) ? data.results : [];
}
