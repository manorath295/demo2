"""
Generate embeddings for laptop products using Transformers.js
This script creates embeddings for each laptop that will be used for vector search in Neo4j
"""

import json
import sys
from pathlib import Path

# Add parent directory to path to import from lib
sys.path.append(str(Path(__file__).parent.parent))

try:
    from transformers import AutoTokenizer, AutoModel
    import torch
    import numpy as np
except ImportError:
    print("ERROR: Required packages not installed!")
    print("Please install: pip install transformers torch numpy")
    sys.exit(1)

# Load the embedding model (same as used in the app)
MODEL_NAME = "sentence-transformers/all-mpnet-base-v2"
print(f"Loading model: {MODEL_NAME}...")
tokenizer = AutoTokenizer.from_pretrained(MODEL_NAME)
model = AutoModel.from_pretrained(MODEL_NAME)
print("✅ Model loaded successfully!")

def generate_embedding(text: str) -> list:
    """Generate embedding for given text"""
    # Tokenize
    inputs = tokenizer(text, return_tensors="pt", truncation=True, max_length=512, padding=True)
    
    # Generate embeddings
    with torch.no_grad():
        outputs = model(**inputs)
    
    # Mean pooling
    embeddings = outputs.last_hidden_state.mean(dim=1)
    
    # Convert to list
    return embeddings[0].numpy().tolist()

def create_embedding_text(laptop: dict) -> str:
    """Create text for embedding from laptop data"""
    # Combine relevant fields for semantic search
    parts = [
        laptop.get('name', ''),
        laptop.get('brand', ''),
        laptop.get('processor_brand', ''),
        laptop.get('processor_model', ''),
        f"{laptop.get('ram_gb', '')}GB RAM" if laptop.get('ram_gb') else '',
        f"{laptop.get('storage_gb', '')}GB {laptop.get('storage_type', '')}" if laptop.get('storage_gb') else '',
        laptop.get('laptop_type', ''),
        laptop.get('description', ''),
    ]
    
    # Filter out empty parts and join
    text = ' '.join(filter(None, parts))
    return text

def main():
    # Load laptop data
    print("\n📂 Loading laptop data...")
    with open('database/laptops.json', 'r', encoding='utf-8') as f:
        laptops = json.load(f)
    
    print(f"✅ Loaded {len(laptops)} laptops")
    
    # Generate embeddings
    print("\n🔄 Generating embeddings...")
    laptops_with_embeddings = []
    
    for idx, laptop in enumerate(laptops, start=1):
        # Add incremental ID
        laptop['id'] = idx
        
        # Create embedding text
        embedding_text = create_embedding_text(laptop)
        
        # Generate embedding
        embedding = generate_embedding(embedding_text)
        
        # Add embedding to laptop data
        laptop['embedding'] = embedding
        laptop['embedding_text'] = embedding_text  # Store for debugging
        
        laptops_with_embeddings.append(laptop)
        
        # Progress indicator
        if idx % 50 == 0:
            print(f"  Processed {idx}/{len(laptops)} laptops...")
    
    print(f"✅ Generated embeddings for all {len(laptops)} laptops")
    
    # Save to file
    output_file = 'database/laptops_with_embeddings.json'
    print(f"\n💾 Saving to {output_file}...")
    
    with open(output_file, 'w', encoding='utf-8') as f:
        json.dump(laptops_with_embeddings, f, indent=2)
    
    print(f"✅ Saved successfully!")
    print(f"\n📊 Summary:")
    print(f"  - Total laptops: {len(laptops_with_embeddings)}")
    print(f"  - Embedding dimension: {len(laptops_with_embeddings[0]['embedding'])}")
    print(f"  - Output file: {output_file}")
    print(f"\n✅ Done! Ready to upload to Neo4j.")

if __name__ == "__main__":
    main()
