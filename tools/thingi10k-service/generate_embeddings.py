"""
Generate CLIP embeddings for Thingi10K dataset.

This script extracts embeddings from the thingi10k package
and saves them to a JSON file for use in JS search.

Usage:
    pip install thingi10k[clip] numpy
    python generate_embeddings.py
"""

import json
import os
import sys
from pathlib import Path

# Path to local raw_meshes folder
THINGI10K_PATH = os.environ.get(
    'THINGI10K_PATH',
    'C:/Users/prost/Works/nodeprint/Thingi10K'
)
OUTPUT_FILE = Path(__file__).parent.parent.parent / 'src' / 'data' / 'thingi10k-embeddings.json'


def explore_thingi10k():
    """Explore what's available in the thingi10k package."""
    try:
        import thingi10k
        print("thingi10k imported successfully")

        # List available attributes
        print("\nAvailable attributes:")
        for attr in dir(thingi10k):
            if not attr.startswith('_'):
                print(f"  - {attr}")

        # Try to initialize
        print("\nInitializing dataset...")
        thingi10k.init(cache_dir=THINGI10K_PATH)

        # Get a few entries to see structure
        print("\nSample entries:")
        for i, entry in enumerate(thingi10k.dataset()):
            print(f"\nEntry {i}:")
            for key, value in entry.items():
                if isinstance(value, (list, tuple)) and len(value) > 10:
                    print(f"  {key}: [{type(value[0]).__name__}...] (len={len(value)})")
                else:
                    print(f"  {key}: {value}")
            if i >= 2:
                break

        # Try CLIP search to see if embeddings exist
        print("\nTrying CLIP search...")
        for i, entry in enumerate(thingi10k.dataset(query="cube")):
            print(f"  Result {i}: file_id={entry.get('file_id')}, score={entry.get('score', 'N/A')}")
            if i >= 4:
                break

    except ImportError as e:
        print(f"Import error: {e}")
        print("Run: pip install thingi10k[clip]")
    except Exception as e:
        print(f"Error: {e}")
        import traceback
        traceback.print_exc()


def extract_embeddings():
    """
    Extract CLIP embeddings from thingi10k package.

    The thingi10k[clip] package has pre-computed embeddings.
    We need to find where they're stored and export them.
    """
    import thingi10k

    print("Initializing thingi10k...")
    thingi10k.init(cache_dir=THINGI10K_PATH)

    # Try to access internal CLIP data
    # This might require looking at package internals
    try:
        # Check if there's an embeddings attribute
        if hasattr(thingi10k, '_clip_embeddings'):
            embeddings = thingi10k._clip_embeddings
            print(f"Found embeddings: {type(embeddings)}")
        elif hasattr(thingi10k, 'clip'):
            clip_module = thingi10k.clip
            print(f"Found clip module: {dir(clip_module)}")
        else:
            print("No direct embedding access found")
            print("Will need to extract via search scoring...")

    except Exception as e:
        print(f"Error accessing embeddings: {e}")

    # Alternative: Use the search function to rank all models
    # and extract relative scores
    print("\nExtracting model metadata...")
    models = []
    for i, entry in enumerate(thingi10k.dataset()):
        models.append({
            'file_id': entry.get('file_id'),
            'file_path': str(entry.get('file_path', '')),
        })
        if (i + 1) % 1000 == 0:
            print(f"  Processed {i + 1} models...")

    print(f"\nTotal models: {len(models)}")
    return models


def main():
    print("=" * 60)
    print("Thingi10K Embedding Generator")
    print("=" * 60)

    if len(sys.argv) > 1 and sys.argv[1] == '--explore':
        explore_thingi10k()
        return

    # First explore to understand the structure
    explore_thingi10k()

    print("\n" + "=" * 60)
    print("Next steps will depend on what we find above...")
    print("=" * 60)


if __name__ == '__main__':
    main()
