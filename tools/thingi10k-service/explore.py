"""Quick exploration of thingi10k package."""

import thingi10k

print("Initializing (will download ~100MB metadata from HuggingFace)...")
thingi10k.init()  # Use default cache

print("\nGetting sample entries...")
count = 0
for entry in thingi10k.dataset():
    print(f"\nEntry keys: {list(entry.keys())}")
    for k, v in entry.items():
        if hasattr(v, '__len__') and len(v) > 20:
            print(f"  {k}: <{type(v).__name__}> len={len(v)}")
        else:
            print(f"  {k}: {v}")
    count += 1
    if count >= 2:
        break

print("\n\nTrying CLIP search...")
for i, entry in enumerate(thingi10k.dataset(query="phone holder")):
    print(f"Result {i}: file_id={entry.get('file_id')}, score={entry.get('score', 'N/A')}")
    print(f"  Keys: {list(entry.keys())}")
    if i >= 3:
        break

print("\nDone!")
