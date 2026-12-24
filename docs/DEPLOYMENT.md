# Deploying to a Linux server

How to run Rosetta For All on an Ubuntu server with Docker, behind nginx with a free HTTPS certificate, and how GitHub Actions deploys each push to `main`.

You need:

- an Ubuntu 22.04 or 24.04 server (any VPS: 1 CPU and 1 GB RAM is enough) with a public IP;
- a domain name pointing at that IP (an `A` record, e.g. `chess.example.com`);
- SSH access as a user with `sudo`.

Replace `chess.example.com` and `deploy` below with your own domain and user name.

## 1. Prepare the server

```bash
ssh root@SERVER_IP

# A user for deploying, with sudo
adduser deploy
usermod -aG sudo deploy

# Updates and a firewall that only lets SSH, HTTP and HTTPS in
apt update && apt upgrade -y
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw enable
ufw status
```

Log in as the new user from your own computer with an SSH key, then turn off password logins:

```bash
# On your computer
ssh-keygen -t ed25519 -C "rosetta deploy"
ssh-copy-id deploy@SERVER_IP
ssh deploy@SERVER_IP

# On the server: in /etc/ssh/sshd_config set
#   PasswordAuthentication no
#   PermitRootLogin no
sudo nano /etc/ssh/sshd_config
sudo systemctl restart ssh
```

## 2. Install Docker, Git and nginx

```bash
# Docker Engine and the Compose plugin (official install script)
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker deploy     # log out and in again after this
docker --version
docker compose version

sudo apt install -y git nginx certbot python3-certbot-nginx
```

## 3. Get the code and settings

```bash
cd ~
git clone https://github.com/MDTHA-X/rosetta-for-all.git
cd rosetta-for-all
```

Make `~/rosetta-for-all/.env` (it is git-ignored). Generate the secrets with `openssl rand -hex 32`:

```ini
JWT_SECRET=paste-a-64-character-random-value
MYSQL_ROOT_PASSWORD=paste-another-random-value
ADMIN_USERNAME=admin
ADMIN_PASSWORD=a-long-password-you-will-change

# Only nginx talks to the containers
PUBLISH_IP=127.0.0.1
# Browsers reach the site and the API on your domain
CLIENT_URL=https://chess.example.com
API_URL=https://chess.example.com/api
# nginx is one proxy hop in front of the API; plain HTTP is redirected
TRUST_PROXY=1
FORCE_HTTPS=1
```

```bash
chmod 600 .env
docker compose up -d --build
docker compose ps
curl http://127.0.0.1:5001/api/health      # {"status":"ok","driver":"mysql",...}
docker compose logs server | grep InitDB   # the first super admin was created
```

## 4. nginx and HTTPS

`/etc/nginx/sites-available/rosetta`:

```nginx
server {
    listen 80;
    server_name chess.example.com;

    location /api/ {
        proxy_pass http://127.0.0.1:5001;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
    }
}
```

`X-Forwarded-For $remote_addr` sets the header to the real client address, which replaces anything the client sent, so the login rate limit sees the true IP.

```bash
sudo ln -s /etc/nginx/sites-available/rosetta /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx

# Free certificate from Let's Encrypt. Choose "redirect" so http:// goes to https://
sudo certbot --nginx -d chess.example.com --redirect
sudo certbot renew --dry-run      # renewal runs by itself twice a day
```

Check it:

```bash
curl -I http://chess.example.com/          # 301 to https://
curl https://chess.example.com/api/health  # {"status":"ok",...}
curl -sI https://chess.example.com/api/health | grep -i strict-transport-security
```

## 5. Automatic deploys from GitHub Actions (CD)

The `deploy` job in `.github/workflows/ci.yml` runs after the tests, the load test and the Docker checks pass on a push to `main`. It connects over SSH, pulls `main`, and restarts the containers. Until the secrets below exist, it prints that there is nothing to deploy and passes.

1. On the server, make a key just for GitHub and allow it:

   ```bash
   ssh-keygen -t ed25519 -f ~/.ssh/github_deploy -N ""
   cat ~/.ssh/github_deploy.pub >> ~/.ssh/authorized_keys
   cat ~/.ssh/github_deploy          # copy this private key into the secret below
   ```

2. In GitHub: **Settings → Secrets and variables → Actions → New repository secret**:

   | Secret | Value |
   |---|---|
   | `DEPLOY_HOST` | server IP or domain |
   | `DEPLOY_USER` | `deploy` |
   | `DEPLOY_SSH_KEY` | the private key from step 1 |
   | `DEPLOY_PORT` | optional, default 22 |
   | `DEPLOY_PATH` | optional, default `~/rosetta-for-all` |

3. Push to `main` and watch the **Actions** tab. The job ends with a health check on the server.

The deploy runs `git reset --hard origin/main` in `DEPLOY_PATH`, so don't edit files there by hand. Keep server settings in `.env`, which git doesn't touch.

## Everyday commands on the server

```bash
cd ~/rosetta-for-all
docker compose ps                       # what's running
docker compose logs -f server           # follow the API log
docker compose restart server           # restart the API
docker compose down                     # stop everything (data stays in the mysql_data volume)
docker compose exec mysql sh -c 'mysqldump -uroot -p"$MYSQL_ROOT_PASSWORD" rosetta_for_all' > backup.sql
df -h; free -h; uptime                  # disk, memory, load
sudo journalctl -u nginx --since today  # nginx service log
```
