"""
Enrich Thingi10K metadata with names, tags, and categories.

Downloads additional metadata files from HuggingFace and merges them
with the existing index to provide better search capabilities.

Sources:
- contextual_data.csv: Name, Author, Category, Sub-category
- tag_data.csv: Thing ID -> Tags mapping
- input_summary.csv: STL file names

Usage:
    python enrich_metadata.py
"""

import csv
import json
import re
import tempfile
from pathlib import Path

import requests

HF_BASE = "https://huggingface.co/datasets/Thingi10K/Thingi10K/resolve/main/metadata"

DATA_DIR = Path(__file__).parent.parent.parent / "public" / "data"


def download_csv(filename: str, tmpdir: Path) -> Path:
    """Download a CSV file from HuggingFace."""
    url = f"{HF_BASE}/{filename}"
    dest = tmpdir / filename
    print(f"Downloading {filename}...")
    response = requests.get(url)
    response.raise_for_status()
    dest.write_bytes(response.content)
    print(f"  Downloaded {len(response.content) / 1024:.1f} KB")
    return dest


def clean_filename(filename: str) -> str:
    """Extract clean name from STL filename."""
    # Remove extension
    name = re.sub(r'\.(stl|obj|ply)$', '', filename, flags=re.IGNORECASE)
    # Replace underscores and hyphens with spaces
    name = re.sub(r'[-_]+', ' ', name)
    # Remove version suffixes like v1, v2
    name = re.sub(r'\s*v\d+\s*$', '', name, flags=re.IGNORECASE)
    # Remove trailing numbers
    name = re.sub(r'\s+\d+\s*$', '', name)
    # Capitalize words
    name = ' '.join(word.capitalize() for word in name.split())
    return name.strip()


def main():
    print("=" * 60)
    print("Enriching Thingi10K Metadata")
    print("=" * 60)

    # Load existing metadata
    metadata_file = DATA_DIR / "thingi10k-metadata.json"
    print(f"\nLoading {metadata_file}...")
    with open(metadata_file, 'r') as f:
        metadata = json.load(f)

    models = {m['id']: m for m in metadata['models']}
    print(f"  Loaded {len(models)} models")

    with tempfile.TemporaryDirectory() as tmpdir:
        tmpdir = Path(tmpdir)

        # 1. Download metadata files
        contextual_csv = download_csv("contextual_data.csv", tmpdir)
        tag_csv = download_csv("tag_data.csv", tmpdir)
        summary_csv = download_csv("input_summary.csv", tmpdir)

        # 2. Parse contextual data (names, categories)
        print("\nParsing contextual_data.csv...")
        contextual = {}
        with open(contextual_csv, 'r', encoding='utf-8') as f:
            reader = csv.DictReader(f)
            for row in reader:
                thing_id = row.get('Thing ID', '')
                if thing_id:
                    contextual[thing_id] = {
                        'name': row.get('Name', '').strip(),
                        'category': row.get('Category', '').strip(),
                        'subcategory': row.get('Sub-category', '').strip(),
                    }
        print(f"  Found {len(contextual)} entries")

        # 3. Parse tag data
        print("\nParsing tag_data.csv...")
        tags = {}  # thing_id -> list of tags
        with open(tag_csv, 'r', encoding='utf-8') as f:
            reader = csv.DictReader(f)
            for row in reader:
                thing_id = row.get('Thing ID', '')
                tag = row.get('Tag', '').strip()
                if thing_id and tag:
                    if thing_id not in tags:
                        tags[thing_id] = []
                    tags[thing_id].append(tag)
        print(f"  Found tags for {len(tags)} things")

        # 4. Parse input_summary for file names
        print("\nParsing input_summary.csv...")
        filenames = {}  # thing_id -> best filename
        with open(summary_csv, 'r', encoding='utf-8') as f:
            reader = csv.DictReader(f)
            for row in reader:
                thing_id = row.get('Thing ID', '')
                link = row.get('Link', '')
                if thing_id and link:
                    # Extract filename from S3 URL
                    # e.g. https://s3.amazonaws.com/.../Octocat-v1.stl -> Octocat-v1.stl
                    filename = link.split('/')[-1] if '/' in link else link
                    if filename.endswith('.stl'):
                        clean = clean_filename(filename)
                        # Keep the longest/best name
                        if thing_id not in filenames or len(clean) > len(filenames[thing_id]):
                            filenames[thing_id] = clean
        print(f"  Found filenames for {len(filenames)} things")

        # 5. Enrich models
        print("\nEnriching models...")
        enriched = 0
        for model_id, model in models.items():
            updated = False

            # Add contextual data (name, category)
            if model_id in contextual:
                ctx = contextual[model_id]
                if ctx['name'] and not model.get('name'):
                    model['name'] = ctx['name']
                    updated = True
                if ctx['category'] and not model.get('cat'):
                    model['cat'] = ctx['category']
                    updated = True
                if ctx['subcategory'] and not model.get('sub'):
                    model['sub'] = ctx['subcategory']
                    updated = True

            # Add filename as fallback name
            if not model.get('name') and model_id in filenames:
                model['name'] = filenames[model_id]
                updated = True

            # Add tags
            if model_id in tags:
                model['tags'] = tags[model_id][:10]  # Limit to 10 tags
                updated = True

            if updated:
                enriched += 1

        print(f"  Enriched {enriched} models")

        # 6. Count stats
        with_name = len([m for m in models.values() if m.get('name')])
        with_tags = len([m for m in models.values() if m.get('tags')])
        with_cat = len([m for m in models.values() if m.get('cat')])

        print(f"\nStats after enrichment:")
        print(f"  Models with name: {with_name} ({100*with_name/len(models):.1f}%)")
        print(f"  Models with tags: {with_tags} ({100*with_tags/len(models):.1f}%)")
        print(f"  Models with category: {with_cat} ({100*with_cat/len(models):.1f}%)")

        # 7. Save enriched metadata
        metadata['models'] = list(models.values())

        output_file = DATA_DIR / "thingi10k-metadata.json"
        print(f"\nSaving to {output_file}...")
        with open(output_file, 'w') as f:
            json.dump(metadata, f, separators=(',', ':'))

        file_size = output_file.stat().st_size / 1024
        print(f"  Size: {file_size:.1f} KB")

    print("\n" + "=" * 60)
    print("Done!")
    print("=" * 60)


if __name__ == "__main__":
    main()
