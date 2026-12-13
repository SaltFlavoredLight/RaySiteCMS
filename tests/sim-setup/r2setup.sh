#!/usr/bin/env bash
set -euo pipefail

BUCKET_NAME="raysite-cms-r2" # it is not BINDING!
SOURCE_DIR="./tests/sim-setup/testing-data" #./testing-data
DEST_PREFIX="" # Optional: e.g., "assets/" (include trailing slash) or leave empty ""

/usr/bin/find "$SOURCE_DIR" -type f | while IFS= read -r file; do
    # Strip the source directory path to preserve the folder structure
    rel_path="${file#"$SOURCE_DIR"/}"
    object_key="${DEST_PREFIX}${rel_path}"

    echo "Uploading: $file -> $BUCKET_NAME/$object_key"
    wrangler r2 object put "$BUCKET_NAME/$object_key" --file="$file" --local
done

# run: bash tests/sim-setup/r2setup.sh