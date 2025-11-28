import { pipeline } from '@xenova/transformers';

// Singleton to hold the pipeline
let extractor: any = null;

export async function generateEmbedding(text: string): Promise<number[]> {
    if (!extractor) {
        console.log('🔧 Loading embedding model (all-mpnet-base-v2)...');
        // Use the same model as the Python script for compatibility
        extractor = await pipeline('feature-extraction', 'Xenova/all-mpnet-base-v2');
        console.log('✅ Embedding model loaded');
    }

    // Generate embedding
    const output = await extractor(text, { pooling: 'mean', normalize: true });

    // Convert Tensor to standard array
    return Array.from(output.data);
}
