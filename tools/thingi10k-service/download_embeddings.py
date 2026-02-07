"""
Download CLIP embeddings and metadata from Thingi10K HuggingFace.

Downloads only what we need (~20MB total):
- clip_features/ViT-B-32-quickgelu.tar.gz (19.1 MB)
- metadata/file_ids.txt
- metadata/contextual_data.csv (model names, tags)

Usage:
    python download_embeddings.py
"""

import os
import json
import tarfile
import tempfile
from pathlib import Path

import requests
import torch
import numpy as np

HF_BASE = "https://huggingface.co/datasets/Thingi10K/Thingi10K/resolve/main"

OUTPUT_DIR = Path(__file__).parent.parent.parent / "src" / "data"
RAW_MESHES_DIR = Path("C:/Users/prost/Works/nodeprint/Thingi10K/raw_meshes")


def download_file(url: str, dest: Path) -> None:
    """Download a file from URL."""
    print(f"Downloading {url}...")
    response = requests.get(url)
    response.raise_for_status()
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_bytes(response.content)
    print(f"  Saved to {dest} ({len(response.content) / 1024 / 1024:.2f} MB)")


def main():
    print("=" * 60)
    print("Thingi10K Embeddings Downloader")
    print("=" * 60)

    # Create output directory
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    # Download files
    with tempfile.TemporaryDirectory() as tmpdir:
        tmpdir = Path(tmpdir)

        # 1. Download CLIP embeddings
        clip_tar = tmpdir / "clip_features.tar.gz"
        download_file(f"{HF_BASE}/clip_features/ViT-B-32-quickgelu.tar.gz", clip_tar)

        # Extract embeddings
        print("Extracting CLIP embeddings...")
        with tarfile.open(clip_tar, "r:gz") as tar:
            tar.extractall(tmpdir / "clip")

        clip_dir = tmpdir / "clip"

        # 2. Download metadata
        file_ids_txt = tmpdir / "file_ids.txt"
        download_file(f"{HF_BASE}/metadata/file_ids.txt", file_ids_txt)

        contextual_path = tmpdir / "contextual_data.csv"
        download_file(f"{HF_BASE}/metadata/contextual_data.csv", contextual_path)

        # 3. Parse data
        print("\nParsing data...")

        # Load file IDs from PT file (more reliable)
        file_ids_pt = clip_dir / "file_ids.pt"
        file_ids_tensor = torch.load(file_ids_pt, map_location='cpu', weights_only=True)
        file_ids = [str(int(fid)) for fid in file_ids_tensor.numpy()]
        print(f"  Found {len(file_ids)} file IDs from PT")

        # Read contextual data (CSV with model info)
        import csv
        contextual = {}
        with open(contextual_path, 'r', encoding='utf-8') as f:
            reader = csv.DictReader(f)
            headers = reader.fieldnames
            print(f"  CSV headers: {headers}")
            for row in reader:
                # CSV uses 'Thing ID' as column name
                fid = row.get('Thing ID') or row.get('file_id') or row.get('id')
                if fid:
                    contextual[str(fid)] = {
                        'name': row.get('Name', ''),
                        'author': row.get('Author', ''),
                        'license': row.get('License', ''),
                        'category': row.get('Category', ''),
                        'subcategory': row.get('Sub-category', ''),
                    }

        print(f"  Found {len(contextual)} contextual entries")

        # 4. Load embeddings from PT files
        print("\nLoading embeddings...")
        all_embeddings = []
        for i in range(1, 10):
            pt_file = clip_dir / f"image_features_{i}.pt"
            if pt_file.exists():
                tensor = torch.load(pt_file, map_location='cpu', weights_only=True)
                print(f"  Loaded {pt_file.name}: shape {tensor.shape}")
                all_embeddings.append(tensor)

        # Concatenate all embeddings
        embeddings_tensor = torch.cat(all_embeddings, dim=0)
        print(f"  Total embeddings: {embeddings_tensor.shape}")

        # Normalize embeddings (CLIP uses L2 normalized embeddings)
        embeddings_tensor = embeddings_tensor / embeddings_tensor.norm(dim=1, keepdim=True)

        # Convert to numpy for JSON serialization
        embeddings_np = embeddings_tensor.detach().numpy()
        embedding_dim = embeddings_np.shape[1]

        # 5. Check which files exist in raw_meshes
        existing_files = set()
        if RAW_MESHES_DIR.exists():
            for f in RAW_MESHES_DIR.iterdir():
                existing_files.add(f.stem)
            print(f"  Found {len(existing_files)} files in raw_meshes")

        # 6. Build combined index
        print("\nBuilding combined index...")

        models = []
        for i, fid in enumerate(file_ids):
            has_file = fid in existing_files

            entry = {
                "file_id": fid,
                "has_local_file": has_file,
                "embedding": embeddings_np[i].tolist()
            }

            # Add contextual data
            if fid in contextual:
                ctx = contextual[fid]
                entry["name"] = ctx.get("name", "")
                entry["author"] = ctx.get("author", "")
                entry["license"] = ctx.get("license", "")
                entry["category"] = ctx.get("category", "")
                entry["subcategory"] = ctx.get("subcategory", "")

            models.append(entry)

        # Count stats
        with_local = len([m for m in models if m["has_local_file"]])
        with_ctx = len([m for m in models if m.get("author")])

        print(f"  Models with local files: {with_local}")
        print(f"  Models with metadata: {with_ctx}")

        # 7. Save index
        output_file = OUTPUT_DIR / "thingi10k-index.json"
        print(f"\nSaving index to {output_file}...")

        with open(output_file, 'w') as f:
            json.dump({
                "version": 1,
                "embedding_model": "ViT-B-32-quickgelu",
                "embedding_dim": embedding_dim,
                "total_models": len(models),
                "models": models
            }, f)

        file_size = output_file.stat().st_size / 1024 / 1024
        print(f"  Index size: {file_size:.2f} MB")

        # 8. Also save embeddings separately (binary for faster loading)
        embeddings_file = OUTPUT_DIR / "thingi10k-embeddings.npy"
        np.save(embeddings_file, embeddings_np)
        print(f"  Embeddings saved to {embeddings_file}")

        # 9. Save file_ids mapping separately
        ids_file = OUTPUT_DIR / "thingi10k-ids.json"
        with open(ids_file, 'w') as f:
            json.dump(file_ids, f)
        print(f"  File IDs saved to {ids_file}")

        print("\n" + "=" * 60)
        print("Done!")
        print(f"Files created:")
        print(f"  - {output_file} (full index with embeddings)")
        print(f"  - {embeddings_file} (binary embeddings)")
        print(f"  - {ids_file} (file ID list)")
        print("=" * 60)


if __name__ == "__main__":
    main()
