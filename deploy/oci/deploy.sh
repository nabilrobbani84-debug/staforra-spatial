#!/usr/bin/env bash
# =============================================================================
# STAFORRA SPATIAL — One-Command Deploy / Update on an Existing Oracle Cloud VM
# Usage on OCI Ubuntu VM:
#   curl -fsSL https://raw.githubusercontent.com/nabilrobbani84-debug/staforra-spatial/main/deploy/oci/deploy.sh | sudo bash
# =============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if [ -f "${SCRIPT_DIR}/cloud-init.sh" ]; then
  exec bash "${SCRIPT_DIR}/cloud-init.sh"
fi

TMP_SCRIPT="$(mktemp)"
trap 'rm -f "${TMP_SCRIPT}"' EXIT
curl -fsSL https://raw.githubusercontent.com/nabilrobbani84-debug/staforra-spatial/main/deploy/oci/cloud-init.sh -o "${TMP_SCRIPT}"
exec bash "${TMP_SCRIPT}"
