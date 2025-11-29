#!/bin/bash

echo "========================================"
echo "  Auto-Run: Load Fashion + Embeddings"
echo "========================================"
echo ""

echo "[1/2] Loading 20,000 fashion products to Neo4j..."
python load_fashion_dataset_csv_only.py

if [ $? -ne 0 ]; then
    echo ""
    echo "❌ ERROR: Fashion dataset loading failed!"
    echo "Check the error above and try again."
    exit 1
fi

echo ""
echo "✅ Fashion products loaded successfully!"
echo ""
echo "[2/2] Generating embeddings for all products..."
python generate_embeddings.py

if [ $? -ne 0 ]; then
    echo ""
    echo "❌ ERROR: Embedding generation failed!"
    echo "Check the error above and try again."
    exit 1
fi

echo ""
echo "========================================"
echo "  ✅ ALL DONE! "
echo "  - 20,000 fashion products loaded"
echo "  - Embeddings generated"
echo "  - Ready to use!"
echo "========================================"
echo ""
