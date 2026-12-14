# Deploying STAFORRA SPATIAL to Oracle Cloud Always Free (OCI)

This guide deploys the full **STAFORRA SPATIAL** stack (PostgreSQL 17 + Prisma migrations + seeded 6-role RBAC demo data + Express API + Socket.IO + Nginx + React 19 / Three.js 3-Floor Digital Twin) onto an **Oracle Cloud Always Free Compute VM** at \$0/month.

## Recommended OCI Always Free Shape
- **Best (Recommended):** `VM.Standard.A1.Flex` (Ampere ARM64 — up to 4 OCPU & 24 GB RAM Always Free; 2 OCPU / 8 GB RAM builds Docker images rapidly).
- **Alternative (if A1 out of host capacity):** `VM.Standard.E2.1.Micro` (AMD64, 1 OCPU / 1 GB RAM — add a 2 GB swap file before building).
- **OS Image:** Ubuntu 22.04 Minimal/Standard or Ubuntu 24.04.

---

## Step 1 — Open HTTP/HTTPS Ingress in OCI VCN Security List
In OCI Console → **Networking → Virtual Cloud Networks → `<your VCN>` → Public Subnet → Default Security List → Add Ingress Rules**:
- Source CIDR: `0.0.0.0/0`, Protocol: `TCP`, Destination Port Range: `80` (HTTP)
- Source CIDR: `0.0.0.0/0`, Protocol: `TCP`, Destination Port Range: `443` (HTTPS, optional)

---

## Step 2 — Zero-Touch Provisioning (Choose A or B)

### Option A: Paste Cloud-Init During VM Creation (Zero SSH Needed)
When creating the Compute Instance in OCI Console:
1. Scroll to **Show advanced options → Management → Initialization script**.
2. Paste the contents of [`deploy/oci/cloud-init.sh`](../deploy/oci/cloud-init.sh).
3. Click **Create**. In ~3–5 minutes, open `http://<PUBLIC_IP>` in your browser!

### Option B: Run One Command Over SSH on an Existing OCI Ubuntu VM
```bash
ssh -i <your-oci-key.key> ubuntu@<OCI_PUBLIC_IP>
curl -fsSL https://raw.githubusercontent.com/nabilrobbani84-debug/staforra-spatial/main/deploy/oci/deploy.sh | sudo bash
```

---

## Step 3 — Verify Live Deployment
- Web App & 3D Digital Twin: `http://<OCI_PUBLIC_IP>`
- API Health & Database Check: `http://<OCI_PUBLIC_IP>/api/health/ready`
- Swagger OpenAPI Docs: `http://<OCI_PUBLIC_IP>/api/docs`
- Demo Login Accounts (Password: `Staffora2026!`):
  - Super Admin: `admin@staffora.io`
  - HR Admin: `hr@staffora.io`
  - Resource Manager: `resource@staffora.io`
  - Project Manager: `pm@staffora.io`
  - Department Manager: `dept@staffora.io`
  - Employee: `employee@staffora.io`
