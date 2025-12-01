let embeddingPipelinePromise: Promise<any> | null = null;

const MODEL_ID = 'Xenova/all-MiniLM-L6-v2';

const getPipeline = async () => {
  if (!embeddingPipelinePromise) {
    embeddingPipelinePromise = import('@xenova/transformers').then(({ pipeline }) =>
      pipeline('feature-extraction', MODEL_ID, { quantized: true }),
    );
  }
  return embeddingPipelinePromise;
};

export const buildEmbedding = async (text: string): Promise<number[]> => {
  const trimmed = text.trim();
  if (!trimmed) return [];

  const extractor = await getPipeline();
  const result = await extractor(trimmed, {
    pooling: 'mean',
    normalize: true,
  });

  // result can be a TypedArray or an object with .data
  const raw = (Array.isArray(result) ? result : (result as any)?.data) ?? [];
  return Array.from(raw as Iterable<number>);
};
