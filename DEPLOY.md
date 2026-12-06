# Deploying Accora Academy on Oracle Cloud (Always Free)

Target: Oracle Cloud **Always Free** ARM VM running the app via Docker
(`Dockerfile` for Coolify/manually, or `docker-compose.yml` + `Caddyfile`).
Database stays on Neon (free tier). Course files (`private-resources/`) are
copied to the server directly — they are **never committed to the public repo**.

## 1. Create the VM (Oracle console)

1. Sign up at <https://www.oracle.com/cloud/free/> (card required for identity
   verification only — Always Free resources are not charged).
2. **Compute → Instances → Create instance**
   - Name: `accora`
   - Image: **Ubuntu 24.04** (Canonical)
   - Shape: **VM.Standard.A1.Flex** — 4 OCPUs, 24 GB RAM (Always Free eligible;
     if "Out of host capacity", try another availability domain or 2 OCPU / 12 GB)
   - Networking: assign a **public IPv4**, create/select a VCN
   - SSH key: let Oracle generate the pair and **download the private key** (.key)
   - Boot volume: 47 GB is fine (Always Free includes 200 GB total)
3. In the VCN **Security List** (or Network Security Group), add ingress rules:
   - TCP 22 (SSH — restrict to your IP if you like)
   - TCP 80, TCP 443 (web)
   - TCP 8000 only if using Coolify (see below)

## 2. Put the files on the server (from this PC, PowerShell)

```powershell
cd "F:\New folder (3)\my-app"
ssh -i <PATH_TO_KEY> ubuntu@<VM_PUBLIC_IP> "sudo mkdir -p /opt/accora && sudo chown -R ubuntu:ubuntu /opt/accora"
scp -i <PATH_TO_KEY> .env.production ubuntu@<VM_PUBLIC_IP>:/opt/accora/.env.production
scp -i <PATH_TO_KEY> -r private-resources ubuntu@<VM_PUBLIC_IP>:/opt/accora/private-resources
```

(On Windows, if SSH complains about key permissions: right-click the .key →
Properties → Security → remove inherited permissions, keep only your user.)

## 3a. Option A — Coolify (friendly UI, auto deploys)

```bash
# on the server (ssh ubuntu@<VM_PUBLIC_IP>)
curl -fsSL https://cdn.coolify.io/coolify/install.sh | bash
```

1. Open `http://<VM_PUBLIC_IP>:8000`, create the admin account.
2. **New Resource → Application → Public Repository** (or GitHub App for webhooks):
   - URL: `https://github.com/farisramoun-rgb/New-folder--3-`
   - Branch: `web-guidelines-a11y`
   - Build pack: **Dockerfile** (auto-detected)
3. **Persistent Storage:** host path `/opt/accora/private-resources` → mount path `/app/private-resources`
4. **Environment variables:** paste the contents of `.env.production` (all 18 keys).
5. Add domains: `https://accoraacademy.com` and `https://www.accoraacademy.com`.
6. Deploy. Coolify + Caddy handle HTTPS automatically.

## 3b. Option B — plain Docker Compose (no UI)

```bash
# on the server
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker ubuntu && newgrp docker
cd /opt/accora
git clone https://github.com/farisramoun-rgb/New-folder--3- app && cd app
cp /opt/accora/.env.production ./.env.production
cp -r /opt/accora/private-resources ./private-resources
docker compose up -d --build
docker compose logs -f app
```

Updates later: `git pull && docker compose up -d --build` in the app directory.

## 4. DNS at Cloudflare

Replace the Spaceship parking records:

| Type | Name | Value | Proxy |
|---|---|---|---|
| A | `@` | `<VM_PUBLIC_IP>` | **DNS only (grey)** |
| CNAME | `www` | `accoraacademy.com` | **DNS only (grey)** |

Grey-cloud is required so Caddy/Let's Encrypt can prove domain control for the
certificates. (SSL/TLS mode in Cloudflare is then irrelevant for the origin.)

## 5. Post-deploy checks & accounts

- [ ] `https://accoraacademy.com` loads the Accora landing page (padlock valid)
- [ ] Log in with `admin@example.com` / your admin password
- [ ] Open any entitled topic → Resources → download a notes file (validates `private-resources/`)
- [ ] Google sign-in: add redirect URI `https://accoraacademy.com/api/auth/callback/google`
      in Google Cloud Console (only matters once real Google OAuth credentials are used)
- [ ] Stripe (once real keys are set): webhook endpoint
      `https://accoraacademy.com/api/webhooks/stripe` for `checkout.session.completed`
      and `customer.subscription.*` events

## Notes

- Neon Postgres is external — never put `DATABASE_URL` anywhere but the server's env.
- The app must be **pushed to GitHub** before Coolify/compose can clone it
  (branch `web-guidelines-a11y`, excluding `private-resources/` and `.env*`).
- VM backups: snapshot the boot volume in Oracle console occasionally; Neon has its own backups.
