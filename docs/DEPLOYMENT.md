# 🚀 Guide Complet de Déploiement en Production (VPS Linux Ubuntu)

Ce guide décrit la mise en production de la plateforme **Jordan Store** sur un serveur dédié ou virtuel (VPS Ubuntu 22.04 LTS ou 24.04 LTS) avec **Docker Compose**, **Nginx Reverse-Proxy**, **SSL Let's Encrypt (Certbot)** et **Sauvegardes Automatiques PostgreSQL**.

---

## 1. Prérequis Matériels & Système

- **Ressources recommandées** :
  - 2 vCPU
  - 4 Go de mémoire RAM (minimum 2 Go avec swap)
  - 40 Go d'espace disque SSD
- **Système d'exploitation** : Ubuntu 22.04 LTS ou 24.04 LTS
- **Nom de domaine** : Un nom de domaine configuré avec deux enregistrements DNS de type `A` pointant vers l'adresse IP de votre VPS :
  - `votredomaine.com` ➔ `IP_DU_VPS`
  - `www.votredomaine.com` ➔ `IP_DU_VPS`

---

## 2. Durcissement & Sécurisation du Serveur VPS

Connectez-vous en tant que `root` via SSH :
```bash
ssh root@IP_DU_VPS
```

### 2.1. Mettre à jour le système
```bash
apt update && apt upgrade -y
apt install -y curl git ufw fail2ban ca-certificates apt-transport-https
```

### 2.2. Créer un utilisateur d'administration dédié
```bash
adduser deployer
usermod -aG sudo deployer

# Copier les clés SSH autorisées
mkdir -p /home/deployer/.ssh
cp /root/.ssh/authorized_keys /home/deployer/.ssh/
chown -R deployer:deployer /home/deployer/.ssh
chmod 700 /home/deployer/.ssh
chmod 600 /home/deployer/.ssh/authorized_keys
```

### 2.3. Configurer le pare-feu UFW
```bash
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp    # SSH
ufw allow 80/tcp    # HTTP (Let's Encrypt / Redirection)
ufw allow 443/tcp   # HTTPS
ufw --force enable
```

---

## 3. Installation de Docker & Docker Compose

Connectez-vous avec l'utilisateur `deployer` :
```bash
su - deployer
```

Installez le dépôt officiel Docker :
```bash
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc

echo \
  "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu \
  $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | \
  sudo tee /etc/apt/sources.list.d/docker.list > /dev/null

sudo apt update
sudo apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

# Autoriser l'utilisateur deployer à exécuter docker sans sudo
sudo usermod -aG docker deployer
newgrp docker
```

---

## 4. Clonage du Projet & Configuration

```bash
cd /home/deployer
git clone <URL_DU_DEPOT_GIT> ecommerce-jordan
cd ecommerce-jordan
```

### 4.1. Créer le fichier `.env` de production
```bash
cp .env.example .env
nano .env
```

Renseignez vos clés de production sécurisées :
```env
# URL publique de production
APP_URL="https://votredomaine.com"

# PostgreSQL (Mot de passe fort)
POSTGRES_DB="ecommerce_jordan"
POSTGRES_USER="jordan_prod_user"
POSTGRES_PASSWORD="MotDePasseTresComplexe_ChangezMoi_2026!"
DATABASE_URL="postgresql://jordan_prod_user:MotDePasseTresComplexe_ChangezMoi_2026!@postgres:5432/ecommerce_jordan?schema=public"

# Clé secrète de session (Générer avec: openssl rand -base64 48)
SESSION_SECRET="votre_cle_secrete_longue_et_aleatoire"

# Passerelles de paiement (Mode Live)
STRIPE_SECRET_KEY="sk_live_..."
STRIPE_WEBHOOK_SECRET="whsec_..."

ORANGE_MONEY_CLIENT_ID="live_client_id"
ORANGE_MONEY_CLIENT_SECRET="live_client_secret"
ORANGE_MONEY_MERCHANT_KEY="live_merchant_key"
ORANGE_MONEY_API_URL="https://api.orange.cm/orange-money-webpay/v1"

MTN_MOMO_PRIMARY_KEY="live_primary_key"
MTN_MOMO_USER_ID="live_user_id"
MTN_MOMO_API_KEY="live_api_key"
MTN_MOMO_ENVIRONMENT="live"

DEFAULT_CURRENCY="XAF"
NODE_ENV="production"
```

---

## 5. Configuration SSL & Certbot Let's Encrypt

### 5.1. Obtenir les certificats SSL avec Certbot
Installez Certbot en mode standalone pour générer vos certificats avant de démarrer Nginx :
```bash
sudo apt install -y certbot
sudo certbot certonly --standalone -d votredomaine.com -d www.votredomaine.com
```
Les certificats seront enregistrés dans `/etc/letsencrypt/live/votredomaine.com/`.

### 5.2. Mettre à jour la configuration Nginx
Éditez le fichier `nginx/production.conf` pour activer les chemins SSL :

```nginx
server {
    listen 80;
    server_name votredomaine.com www.votredomaine.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name votredomaine.com www.votredomaine.com;

    ssl_certificate /etc/letsencrypt/live/votredomaine.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/votredomaine.com/privkey.pem;

    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;
    ssl_prefer_server_ciphers on;

    client_max_body_size 20M;

    location / {
        proxy_pass http://web:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

---

## 6. Lancement de la Pile Docker en Production

### 6.1. Démarrer les conteneurs
```bash
docker compose -f docker-compose.prod.yml up -d --build
```

### 6.2. Appliquer les migrations de production Prisma
```bash
docker compose -f docker-compose.prod.yml exec web npx prisma migrate deploy
```

### 6.3. Initialiser les données initiales (Seed)
```bash
docker compose -f docker-compose.prod.yml exec web npm run prisma:seed
```

### 6.4. Vérifier la santé des services
```bash
docker compose -f docker-compose.prod.yml ps
```
Tous les conteneurs (`ecommerce-web-prod`, `ecommerce-postgres-prod`, `ecommerce-nginx-prod`) doivent afficher le statut `Up (healthy)`.

---

## 7. Automatisation des Sauvegardes PostgreSQL

Créons un script de sauvegarde automatique quotidien avec rotation des archives sur 7 jours.

### 7.1. Script de sauvegarde (`/home/deployer/backup-db.sh`)
```bash
cat << 'EOF' > /home/deployer/backup-db.sh
#!/bin/bash
BACKUP_DIR="/home/deployer/backups/postgresql"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
CONTAINER_NAME="ecommerce-postgres-prod"
DB_NAME="ecommerce_jordan"
DB_USER="jordan_prod_user"

mkdir -p "$BACKUP_DIR"

# Exécution du dump compressé
docker exec -t "$CONTAINER_NAME" pg_dump -U "$DB_USER" -d "$DB_NAME" | gzip > "$BACKUP_DIR/db_backup_$TIMESTAMP.sql.gz"

# Suppression des archives de plus de 7 jours
find "$BACKUP_DIR" -type f -name "*.sql.gz" -mtime +7 -delete

echo "Sauvegarde terminée : $BACKUP_DIR/db_backup_$TIMESTAMP.sql.gz"
EOF

chmod +x /home/deployer/backup-db.sh
```

### 7.2. Tâche Cron quotidienne (3h00 du matin)
```bash
crontab -e
```
Ajoutez la ligne suivante :
```cron
0 3 * * * /home/deployer/backup-db.sh >> /home/deployer/backup.log 2>&1
0 2 1 * * sudo certbot renew --quiet && docker compose -f /home/deployer/ecommerce-jordan/docker-compose.prod.yml restart nginx
```

---

## 8. Procédure de Mise à Jour Continue (CI/CD)

Pour déployer une nouvelle version sans interruption de service :
```bash
cd /home/deployer/ecommerce-jordan
git pull origin main

# Rebuild de l'image Next.js en arrière-plan
docker compose -f docker-compose.prod.yml build web

# Migration DB
docker compose -f docker-compose.prod.yml exec web npx prisma migrate deploy

# Redémarrage propre du service web
docker compose -f docker-compose.prod.yml up -d --no-deps web
```
