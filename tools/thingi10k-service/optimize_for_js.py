"""
Optimize Thingi10K data for JS consumption.

Creates:
- thingi10k-embeddings.bin (Float32 binary, ~20MB)
- thingi10k-metadata.json (lightweight index, ~0.5MB)
"""

import json
import struct
from pathlib import Path

import numpy as np

DATA_DIR = Path(__file__).parent.parent.parent / "src" / "data"


def main():
    print("=" * 60)
    print("Optimizing Thingi10K data for JS")
    print("=" * 60)

    # Load the full index
    index_file = DATA_DIR / "thingi10k-index.json"
    print(f"Loading {index_file}...")
    with open(index_file, 'r') as f:
        data = json.load(f)

    models = data['models']
    embedding_dim = data['embedding_dim']
    print(f"  {len(models)} models, {embedding_dim} dimensions")

    # 1. Save embeddings as binary Float32
    embeddings_bin = DATA_DIR / "thingi10k-embeddings.bin"
    print(f"\nSaving embeddings to {embeddings_bin}...")

    with open(embeddings_bin, 'wb') as f:
        # Write header: num_models (uint32), embedding_dim (uint32)
        f.write(struct.pack('<II', len(models), embedding_dim))

        # Write embeddings as float32
        for model in models:
            embedding = model['embedding']
            f.write(struct.pack(f'<{embedding_dim}f', *embedding))

    bin_size = embeddings_bin.stat().st_size / 1024 / 1024
    print(f"  Size: {bin_size:.2f} MB")

    # 2. Save metadata without embeddings
    metadata_file = DATA_DIR / "thingi10k-metadata.json"
    print(f"\nSaving metadata to {metadata_file}...")

    metadata = {
        "version": 1,
        "embedding_model": data['embedding_model'],
        "embedding_dim": embedding_dim,
        "total_models": len(models),
        "models": []
    }

    for model in models:
        meta = {
            "id": model['file_id'],
            "local": model['has_local_file'],
        }
        # Add optional fields if present
        if model.get('name'):
            meta['name'] = model['name']
        if model.get('category'):
            meta['cat'] = model['category']
        if model.get('subcategory'):
            meta['sub'] = model['subcategory']

        metadata['models'].append(meta)

    with open(metadata_file, 'w') as f:
        json.dump(metadata, f, separators=(',', ':'))  # Compact JSON

    meta_size = metadata_file.stat().st_size / 1024
    print(f"  Size: {meta_size:.2f} KB")

    # 3. Delete the large JSON index (optional)
    # print(f"\nRemoving large index file...")
    # index_file.unlink()

    print("\n" + "=" * 60)
    print("Done!")
    print(f"Files for JS:")
    print(f"  - {embeddings_bin} ({bin_size:.2f} MB)")
    print(f"  - {metadata_file} ({meta_size:.2f} KB)")
    print("=" * 60)


if __name__ == "__main__":
    main()
