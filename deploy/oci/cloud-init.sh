#!/usr/bin/env bash
# =============================================================================
# STAFORRA SPATIAL — Oracle Cloud Always Free (OCI) Zero-Touch Cloud-Init Script
# Tested for Ubuntu 22.04 / 24.04 (ARM64 Ampere A1.Flex & AMD64 E2.1.Micro)
# =============================================================================
set -euo pipefail

export DEBIAN_FRONTEND=noninteractive
APP_DIR="/opt/staforra-spatial"
REPO_URL="https://github.com/nabilrobbani84-debug/staforra-spatial.git"

# Add 2 GB swap automatically on 1 GB Micro shapes so Docker Vite build never hits OOM
TOTAL_MEM_MB="$(awk '/MemTotal/ {print int($2/1024)}' /proc/meminfo)"
if [ "${TOTAL_MEM_MB}" -lt 2500 ] && [ ! -f /swapfile ]; then
  echo "[0/5] Low-RAM VM detected (${TOTAL_MEM_MB}MB) — enabling 2GB swapfile for build stability..."
  fallocate -l 2G /swapfile || dd if=/dev/zero of=/swapfile bs=1M count=2048
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  grep -q '/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

echo "[1/5] Installing Docker Engine, Compose plugin, Git & Curl..."
apt-get update -y
apt-get install -y ca-certificates curl gnupg git openssl

install -m 0755 -d /etc/apt/keyrings
if [ ! -f /etc/apt/keyrings/docker.asc ]; then
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
fi

ARCH="$(dpkg --print-architecture)"
CODENAME="$(. /etc/os-release && echo "${VERSION_CODENAME}")"
echo "deb [arch=${ARCH} signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu ${CODENAME} stable" > /etc/apt/sources.list.d/docker.list
apt-get update -y
apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
systemctl enable --now docker

echo "[2/5] Opening HTTP/HTTPS ports in OCI Ubuntu iptables/ufw..."
iptables -C INPUT -p tcp --dport 80 -j ACCEPT 2>/dev/null || iptables -I INPUT 6 -m state --state NEW -p tcp --dport 80 -j ACCEPT
iptables -C INPUT -p tcp --dport 443 -j ACCEPT 2>/dev/null || iptables -I INPUT 6 -m state --state NEW -p tcp --dport 443 -j ACCEPT
if command -v netfilter-persistent >/dev/null 2>&1; then
  netfilter-persistent save || true
fi
if command -v ufw >/dev/null 2>&1 && ufw status | grep -q "Status: active"; then
  ufw allow 80/tcp || true
  ufw allow 443/tcp || true
fi

echo "[3/5] Cloning STAFORRA SPATIAL repository..."
if [ -d "${APP_DIR}/.git" ]; then
  git -C "${APP_DIR}" fetch origin
  git -C "${APP_DIR}" reset --hard origin/main
else
  git clone --depth 1 "${REPO_URL}" "${APP_DIR}"
fi

echo "[4/5] Generating cryptographic .env.oci secrets (first boot only)..."
cd "${APP_DIR}"
if [ ! -f .env.oci ]; then
  PG_PASS="$(openssl rand -hex 20)"
  JWT_ACC="$(openssl rand -hex 32)"
  JWT_REF="$(openssl rand -hex 32)"
  cat > .env.oci <<EOF
POSTGRES_USER=staforra
POSTGRES_PASSWORD=${PG_PASS}
POSTGRES_DB=staffora_spatial
JWT_ACCESS_SECRET=${JWT_ACC}
JWT_REFRESH_SECRET=${JWT_REF}
COOKIE_SECURE=auto
CORS_ORIGINS=*
SEED_ON_BOOT=true
PUBLIC_HTTP_PORT=80
GEMINI_API_KEY=
OPENAI_API_KEY=
EOF
  chmod 600 .env.oci
fi

echo "[5/5] Building & starting STAFORRA SPATIAL stack (PostgreSQL 17 + API + 3D Web)..."
docker compose -f docker-compose.oci.yml --env-file .env.oci up -d --build

echo "Waiting for API readiness..."
for i in $(seq 1 40); do
  if curl -fsS http://127.0.0.1/api/health/ready >/dev/null 2>&1; then
    PUBLIC_IP="$(curl -fsS http://169.254.169.254/opc/v2/vnics/ -H 'Authorization: Bearer Oracle' 2>/dev/null || true)"
    echo "STAFORRA SPATIAL is LIVE! Healthcheck OK."
    exit 0
  fi
  sleep 3
done

echo "Stack started; check logs with: docker compose -f ${APP_DIR}/docker-compose.oci.yml logs -f"
