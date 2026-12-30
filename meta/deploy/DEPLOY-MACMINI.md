# Mac mini 셀프 호스팅 (개발 서버, `local.voyagerss.com` + 443 포트포워딩)

대상: 집에 상시 켜 둔 Mac mini (Apple Silicon M4, macOS, Tailscale 이름 `macmini-min`).
기본 호스트명은 **`local.voyagerss.com`** (`.env`의 `SITE_DOMAIN`으로 변경 가능), DNS는 **DigitalOcean DNS**(zone `voyagerss.com`, `ns1-3.digitalocean.com`)입니다.
DigitalOcean 배포([DEPLOY-DIGITALOCEAN.md](DEPLOY-DIGITALOCEAN.md), `docker-compose.prod.yml`, GitHub 배포 워크플로)는 **그대로** 두고 추가로 구성합니다.

```
휴대폰 ─ https://local.voyagerss.com ─▶ 공유기 공인 IP :443 ─(포트포워딩)─▶ Mac mini :443 Caddy
                                                         ├─ /api/*, /socket.io/*, /health ─▶ backend:9002
                                                         └─ 그 외 ───────────────────────────▶ frontend (SPA)
```

| 파일 (`meta/deploy/macmini/`) | 역할 |
|---|---|
| `docker-compose.yml` | redis + backend + frontend + Caddy. **443만 외부 공개**, 나머지는 compose 내부 네트워크 |
| `Caddyfile` | 리버스 프록시, Let's Encrypt 자동 발급(TLS-ALPN-01 기본 / DNS-01 선택), 보안 헤더, 선택적 Basic Auth |
| `caddy/Dockerfile` | `caddy-dns/digitalocean` + `caddy-dns/route53` 모듈 포함 Caddy (DNS-01용) |
| `iam-route53-ddns-policy.json`, `iam-route53-acme-policy.json` | Route 53 최소 권한 IAM 정책 예시 (hosted zone + 레코드 이름/타입/동작 제한) |
| `.env.example` | 호스트명(기본 `local.voyagerss.com`)·이메일·TLS 모드·DDNS·Basic Auth 설정 |
| `scripts/start-stack.sh` + `com.voyagerss.stack.plist` | 로그인/부팅 시 Docker 기동 후 `compose up -d` |
| `scripts/ddns-update.sh` + `com.voyagerss.ddns.plist` | 5분마다 공인 IP 확인 → A 레코드 갱신 (DigitalOcean DNS API / Route 53 `aws` CLI UPSERT / URL 방식 DDNS) |
| `scripts/ddns-update.test.sh` | DDNS 스크립트 자체 점검 (mock API, python3 필요) |
| `scripts/renew-tailscale-cert.sh` + `com.voyagerss.tailscale-cert.plist` | (보조) Tailscale 인증서 |

## 0. 준비물

- Docker Desktop (Settings → General → *Start Docker Desktop when you sign in*) 또는 OrbStack
- DNS 제공자 자격 증명 (DDNS·DNS-01용): DigitalOcean 토큰(`domain:read` + `domain:update`) **또는** AWS IAM 사용자 + `aws` CLI(`brew install awscli`)
- 공유기 관리자 접속 권한

## 1. Mac mini 고정 LAN IP

포트포워딩 대상 IP가 바뀌면 안 되므로 고정합니다. **공유기 DHCP 예약(권장)** 또는 macOS 수동 설정 중 하나.

**공유기 DHCP 예약**: 공유기 관리 화면 → DHCP 서버 → 고정 할당/예약 → Mac mini의 MAC 주소에 예: `192.168.0.50` 지정.

```bash
networksetup -listallhardwareports          # 유선(Ethernet) 포트 이름·MAC 확인
ipconfig getifaddr en0                      # 현재 IP
```

**macOS 수동 설정** (시스템 설정 → 네트워크 → Ethernet → 세부사항 → TCP/IP → *IPv4 구성: 수동*), 또는:

```bash
sudo networksetup -setmanual "Ethernet" 192.168.0.50 255.255.255.0 192.168.0.1
sudo networksetup -setdnsservers "Ethernet" 192.168.0.1 1.1.1.1
```

상시 운영 설정: 시스템 설정 → 에너지 → *자동 잠자기 방지*, *정전 후 자동 시동* 켜기, `sudo pmset -a sleep 0 disksleep 0`.
Docker Desktop은 로그인 세션에서만 동작하므로 **사용자 및 그룹 → 자동 로그인**을 켭니다.

## 2. 공유기 443 포트포워딩

공유기 관리 화면 → 포트포워딩(NAT/가상 서버):

| 외부 포트 | 프로토콜 | 내부 IP | 내부 포트 |
|---|---|---|---|
| 443 | TCP | 192.168.0.50 | 443 |

- 80 포트는 열지 않아도 됩니다 (TLS-ALPN-01은 443만 사용).
- 공유기 WAN IP와 `curl -4 https://api.ipify.org` 결과(현재 `124.49.208.132`)가 **같아야** 합니다. 다르면 이중 NAT(ISP 모뎀+공유기) 또는 CGNAT입니다 → [문제 해결](#6-문제-해결).
- macOS 방화벽을 켰다면 Docker(또는 OrbStack)의 수신 연결을 허용합니다.

## 3. DNS A 레코드 + DDNS

도메인은 저장소에서 이미 쓰는 **`voyagerss.com`** (`meta/deploy/nginx/*.conf`의 `server_name voyagerss.com` / `api.voyagerss.com`)입니다. 프로덕션 레코드는 그대로 두고 개발용 서브도메인만 씁니다. 기본값 **`local.voyagerss.com`** (`SITE_DOMAIN`으로 변경, 예: `dev.voyagerss.com`).

DNS 제공자는 `.env`의 `DDNS_PROVIDER` / `TLS_MODE`로 고릅니다. **zone의 NS가 가리키는 곳과 같아야** 합니다. 확인: `dig +short NS voyagerss.com` (2026-12-07 기준 `ns1-3.digitalocean.com` → DigitalOcean. Route 53으로 옮긴 뒤에만 `route53` 사용).

### 3-a. DigitalOcean DNS (`DDNS_PROVIDER=digitalocean`, 현재 기본)

현재 zone `voyagerss.com` 레코드:

| 이름 | 값 | 비고 |
|---|---|---|
| `@`, `www`, `api` | `159.223.35.219` | DO 프로덕션 — **건드리지 않음** (DDNS 스크립트가 수정 거부) |
| `local` | `124.49.208.132` | Mac mini 집 공인 IP (이미 존재) |

1. A 레코드는 이미 있으므로 새로 만들 필요 없습니다. 다른 호스트명을 쓰려면 DO 콘솔 → Networking → Domains → `voyagerss.com`에서 A 레코드를 추가하고 `.env`의 `SITE_DOMAIN`을 바꿉니다 (DDNS가 없으면 생성도 함).
2. 집 공인 IP는 바뀌므로 DDNS를 설정합니다. DO 콘솔 → API → **Generate New Token** → Custom scopes `domain:read`, `domain:update` (레코드 생성까지 허용하려면 `domain:create`).
   - 토큰 보관: **macOS 키체인(권장)**
     ```bash
     security add-generic-password -a "$USER" -s voyagerss-do-dns -w '<DO 토큰>'
     ```
     또는 `meta/deploy/macmini/.env`의 `DO_API_TOKEN` (DNS-01 모드는 Docker 안에서 동작하므로 `.env` 필요).
   - 스크립트 동작: 공인 IP 조회 → 마지막 값과 같으면 아무것도 안 함 → 다르면 `GET /v2/domains/voyagerss.com/records?type=A&name=local.voyagerss.com`으로 현재 값 확인 → 다를 때만 `PUT /v2/domains/voyagerss.com/records/<id>` (TTL 60).
   - DigitalOcean 외 DDNS 서비스: `DDNS_PROVIDER=url`, `DDNS_UPDATE_URL=...{ip}...`.
3. 확인:
   ```bash
   meta/deploy/macmini/scripts/ddns-update.sh          # "local.voyagerss.com already 124.49.208.132" 등
   dig +short local.voyagerss.com @ns1.digitalocean.com
   doctl compute domain records list voyagerss.com      # (선택) doctl 설치 시
   ```

### 3-b. AWS Route 53 (`DDNS_PROVIDER=route53`)

1. Route 53 → Hosted zones → `voyagerss.com` → **Hosted zone ID** 를 `.env`의 `R53_HOSTED_ZONE_ID`에. 프로덕션 레코드(`voyagerss.com`, `www`, `api` → `159.223.35.219`)는 수정하지 않습니다 (스크립트도 거부).
2. IAM 사용자(예: `voyagerss-macmini-ddns`)에 [`iam-route53-ddns-policy.json`](macmini/iam-route53-ddns-policy.json) 연결 — `HOSTED_ZONE_ID`를 실제 값으로, 서브도메인을 바꿨다면 `local.voyagerss.com`도 수정. 이 정책은 **해당 zone의 `local.voyagerss.com` A 레코드 UPSERT만** 허용합니다.
   ```bash
   aws iam create-policy --policy-name voyagerss-macmini-ddns --policy-document file://meta/deploy/macmini/iam-route53-ddns-policy.json
   aws configure --profile voyagerss-ddns        # 액세스 키 입력 → .env 에 DDNS_AWS_PROFILE=voyagerss-ddns
   ```
3. 스크립트 동작: 공인 IP가 마지막 값과 같으면 종료 → `aws route53 list-resource-record-sets`로 현재 A 값 확인 → 다를 때만 `change-resource-record-sets` **UPSERT** (TTL 60).
4. 확인:
   ```bash
   meta/deploy/macmini/scripts/ddns-update.sh
   aws route53 list-resource-record-sets --hosted-zone-id <ID> --query "ResourceRecordSets[?Name=='local.voyagerss.com.']" --profile voyagerss-ddns
   ```

### 공통

- 다른 DDNS 서비스: `DDNS_PROVIDER=url`, `DDNS_UPDATE_URL=...{ip}...`.
- 사설/CGNAT 주소(10.x, 192.168.x, 100.64–127.x 등)가 감지되면 스크립트가 **갱신을 거부**합니다 (`DDNS_FORCE=1`로 캐시 무시하고 재확인).
- 자체 점검: `meta/deploy/macmini/scripts/ddns-update.test.sh` (mock API / 가짜 `aws`로 두 제공자 모두 검사).

## 4. 설치 및 실행

```bash
git clone https://github.com/minssan9/voyagerss.git ~/voyagerss && cd ~/voyagerss

# 백엔드 비밀값: 드롭릿 /data/voyagerss/.env 와 같은 키 (DATABASE_URL은 이 Mac에서 접속 가능해야 함)
cp .env.example .env            # 값 채우기

cp meta/deploy/macmini/.env.example meta/deploy/macmini/.env
# ACME_EMAIL 입력 (SITE_DOMAIN 기본값 local.voyagerss.com). 첫 시험은 ACME_CA 줄(staging) 주석 해제 권장

mkdir -p /Users/Shared/voyagerss-charts && touch /Users/Shared/voyagerss-charts/.voyagerss-chart-storage

docker compose -f meta/deploy/macmini/docker-compose.yml --env-file meta/deploy/macmini/.env up -d --build
```

### 프로덕션 DB 직접 연결 (읽기·쓰기 UI만)

Mac mini 스택이 DigitalOcean MySQL 프로덕션을 **직접** 쓸 때는 루트 `.env`의 `DATABASE_URL`을 프로덕션 호스트로 맞추고, **로컬 DB 데이터는 프로덕션으로 복사하지 않습니다.** `docker-compose.yml`은 기본으로 아래를 꺼 둡니다.

| 변수 | Mac mini 기본 | 의미 |
|---|---|---|
| `DB_BOOTSTRAP_ENABLED` | `false` | 시작 시 SQL 마이그레이션·config/AIPR 시드·로컬 시드 안 함 |
| `BACKGROUND_JOBS_ENABLED` | `false` | 스크래퍼, 1차 데이터 수집, DART 알림, Telegram 폴러, AIPR Bull worker, RBAC sync 미실행 |
| `CONFIG_CATALOG_ENSURE_ENABLED` | `false` | 관리 화면의 `ensure-catalog`가 빈 `system_config` 행을 만들지 않음 |
| `CONFIG_RELOAD_INTERVAL_MS` | `60000` | 다른 백엔드가 저장한 `system_config`를 주기적으로 캐시에 반영 |

추가로 부모가 적용할 **루트 `.env` 변경** (실제 파일은 사용자가 백업 후 수정):

- `DATABASE_URL` → 프로덕션 Managed MySQL (호스트·포트·DB명은 `/Users/min/repository/voyagerss/.env.local` 참고)
- **`CONFIG_ENCRYPTION_KEY` 제거** — 프로덕션은 기본 키로 암호화된 값을 씁니다. 로컬 전용 키가 있으면 DB 비밀값 복호화가 깨집니다.
- CORS·OAuth: compose가 `ALLOWED_ORIGINS`·`FRONTEND_URL`을 `https://local.voyagerss.com`으로 덮어씁니다 (`process.env` 우선). Google/Kakao 콜백 URL이 DB의 프로덕션 도메인만 허용이면 로그인이 실패할 수 있으므로, 필요 시 루트 `.env`에 `GOOGLE_REDIRECT_URI`·`KAKAO_REDIRECT_URI`를 로컬 콜백 URL로 명시합니다.

프로덕션에 **아직 적용되지 않은** 브랜치 마이그레이션(`V13__updated_at_default_now`, `V14__notify_channel_dart_officer` 등)은 이 스택에서 **실행하지 마세요.** 스키마 충돌(`V13` 번호)은 main/프로덕션 이력과 브랜치 파일을 맞출 때 별도로 정리합니다.

launchd 등록 (부팅/로그인 시 스택 기동 + DDNS 5분 주기):

```bash
for job in stack ddns; do
  sed "s#REPO_DIR#$HOME/voyagerss#" meta/deploy/macmini/scripts/com.voyagerss.$job.plist > ~/Library/LaunchAgents/com.voyagerss.$job.plist
  launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.voyagerss.$job.plist
done
tail /tmp/voyagerss-stack.log /tmp/voyagerss-ddns.log
```

컨테이너는 `restart: unless-stopped` 이므로 Docker가 살아 있는 동안 자동 재시작됩니다.
업데이트: `git pull` 후 위 `up -d --build` 재실행.

## 5. 인증서 발급 확인

```bash
docker compose -f meta/deploy/macmini/docker-compose.yml logs caddy | grep -E "certificate obtained|tls-alpn-01|error"
# 기대: "challenge_type":"tls-alpn-01" ... "certificate obtained successfully"

# 외부(휴대폰 LTE, Wi‑Fi 끄고)에서 https://local.voyagerss.com/aviation/charts 접속
openssl s_client -connect local.voyagerss.com:443 -servername local.voyagerss.com </dev/null 2>/dev/null | openssl x509 -noout -issuer -dates
curl -sI https://local.voyagerss.com/api/aviation/charts/cycle | grep -iE "HTTP/|strict-transport"
```

- staging(`ACME_CA` 주석 해제)으로 성공을 확인한 뒤 그 줄을 다시 주석 처리하고 `docker compose ... up -d caddy` → 실제 인증서 발급. issuer에 `(STAGING)`이 없어야 정상.
- 인증서·ACME 계정은 `caddy-data` 볼륨에 저장되어 재빌드해도 유지되고, 만료 전 자동 갱신됩니다.

### 선택: DNS-01 (TLS-ALPN-01 대신)

443이 외부에서 막혀 있거나(ISP 차단) 포트를 열기 전에 인증서를 받고 싶을 때. zone NS가 있는 제공자를 고릅니다.

DigitalOcean (`caddy-dns/digitalocean`):
```
TLS_MODE=digitalocean
DO_API_TOKEN=<domain:read + domain:update(+create) 토큰>
```

Route 53 (`caddy-dns/route53`) — [`iam-route53-acme-policy.json`](macmini/iam-route53-acme-policy.json) (`_acme-challenge.local.voyagerss.com` TXT의 CREATE/UPSERT/DELETE + `GetChange`만 허용)을 연결한 별도 IAM 사용자:
```
TLS_MODE=route53
R53_HOSTED_ZONE_ID=Z...
AWS_ACCESS_KEY_ID=AKIA...
AWS_SECRET_ACCESS_KEY=...
```

`docker compose ... up -d --build caddy`. Caddy가 `_acme-challenge.local.voyagerss.com` TXT 레코드를 만들었다 지웁니다. 발급에는 인바운드 포트가 필요 없지만, 사이트 접속 자체에는 여전히 443 경로가 필요합니다.

### 선택: Basic Auth (개발 사이트 비공개)

```bash
docker run --rm caddy:2-alpine caddy hash-password --plaintext '비밀번호'
```

`.env`에 `BASIC_AUTH=on`, `BASIC_AUTH_USER=mike`, `BASIC_AUTH_HASH='<출력값>'` (해시에 `$`가 있으므로 **작은따옴표 필수**) → `up -d caddy`.

### 보안 기본값

- 외부 공개 포트는 Caddy `443` 하나뿐 (backend 9002, frontend, redis는 호스트에 바인딩하지 않음).
- 응답 헤더: HSTS, `X-Content-Type-Options`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy`, `Permissions-Policy`, `X-Robots-Tag: noindex` (검색 노출 방지), `Server` 헤더 제거. 백엔드의 helmet 헤더도 그대로 전달.
- HTTP(80) 리스너 없음 → 평문 접속 불가.

## 6. 문제 해결

| 증상 | 원인/확인 | 조치 |
|---|---|---|
| 외부에서 접속 시간 초과, LAN에선 됨 | ISP 443 차단 / 포트포워딩 오류 | 휴대폰 LTE로 `https://local.voyagerss.com` 시도, 공유기 포워딩 대상 IP 재확인. 일부 ISP·게이트웨이(보안 기능)가 인바운드 443을 막음 → ISP 문의, 임시로 Tailscale(아래 7장) 사용 |
| 공유기 WAN IP ≠ `api.ipify.org` | 이중 NAT 또는 CGNAT(WAN이 100.64.x 등) | 이중 NAT: ISP 모뎀을 브리지 모드로 하거나 모뎀에도 443 포워딩. CGNAT: 포트포워딩 불가 → ISP에 공인 IP 요청, 또는 Tailscale |
| `tls-alpn-01 ... connection refused/timeout` | 443이 Caddy까지 도달하지 않음 | 위 두 항목 확인. 임시로 `TLS_MODE=digitalocean`/`route53`로 인증서부터 발급 |
| `rateLimited` / too many certificates | Let's Encrypt 발급 한도 | `ACME_CA` staging으로 시험, `caddy-data` 볼륨 삭제 금지 |
| 집 안 Wi‑Fi에서만 도메인 접속 불가 | 공유기 NAT loopback(헤어핀) 미지원 | Mac/휴대폰 `/etc/hosts` 또는 공유기 내부 DNS에 `local.voyagerss.com → 192.168.0.50` |
| DNS가 엉뚱한 IP | DDNS가 VPN 출구 IP를 기록(아래 AXGATE) | `/tmp/voyagerss-ddns.log` 확인, `DDNS_INTERFACE=en0` |
| DDNS `401 Unauthorized` / `403` (DigitalOcean) | 토큰 만료·scope 부족 | `domain:read`/`domain:update` scope 토큰 재발급, 키체인 항목 갱신 |
| `AccessDenied` (Route 53) | IAM 정책의 zone ID·레코드 이름 불일치 | 정책의 `HOSTED_ZONE_ID`, `local.voyagerss.com`(소문자, 끝 점 없음) 확인 |
| DDNS는 성공했는데 DNS가 안 바뀜 | NS가 다른 제공자를 가리킴 | `dig +short NS voyagerss.com` 결과와 `DDNS_PROVIDER` 일치시키기 |
| 재부팅 후 사이트 안 뜸 | 자동 로그인 꺼짐 / Docker 미기동 | 자동 로그인 확인, `/tmp/voyagerss-stack.log` |

### 회사 VPN (AXGATE)

이 Mac mini에는 회사 VPN 클라이언트 **AXGATE**가 설치되어 있습니다. 연결되어 있으면:

- **전체 터널(default route가 VPN utun)**일 경우, 공유기로 들어온 443 연결의 **응답 패킷이 VPN으로 나가서**(비대칭 라우팅) 외부 접속과 TLS-ALPN-01 검증이 모두 시간 초과될 수 있습니다.
- DDNS가 조회하는 공인 IP가 **회사 VPN 출구 IP**가 되어 A 레코드가 잘못 갱신될 수 있습니다 → `DDNS_INTERFACE=en0`(실제 NIC로 조회)로 지정하고 결과가 공유기 WAN IP와 같은지 확인. 그래도 다르면 VPN 연결 중에는 DDNS를 멈추세요 (`launchctl bootout gui/$(id -u)/com.voyagerss.ddns`).
- DNS 서버가 회사 DNS로 바뀌어 도메인/Let's Encrypt/FAA/MySQL 조회·접속이 실패할 수 있습니다.

확인 명령 (VPN 연결 상태에서):

```bash
route -n get default | grep interface        # en0 이면 정상, utunN 이면 VPN 전체 터널
route -n get 8.8.8.8 | grep interface
netstat -rn -f inet | head -20
scutil --dns | grep nameserver
curl -4 https://api.ipify.org; echo; curl -4 --interface en0 https://api.ipify.org
```

조치: IT 부서에 split tunnel(회사 대역만 VPN) 요청, 서비스 시간에는 VPN 해제, 또는 Tailscale로만 접속(7장).

## 7. (보조) Tailscale 인증서

Tailscale 망 안에서만 쓸 경우: 관리 콘솔 → DNS에서 MagicDNS·HTTPS Certificates 활성화 → `.env`에 `TS_HOSTNAME=macmini-min.<tailnet>.ts.net` 추가 → `scripts/renew-tailscale-cert.sh` 실행(launchd: `com.voyagerss.tailscale-cert.plist`, 매일) → `docker-compose.yml`의 caddy에 `- ./certs:/certs:ro` 마운트 추가 → `Caddyfile` 하단 주석 블록 해제. 공인 도메인 설정과 함께 써도 됩니다. AXGATE가 `100.64.0.0/10` 경로나 MagicDNS(`100.100.100.100`)를 가로채면 동작하지 않을 수 있습니다.

## 3D 스캔 작업기

`/vision/scan`에서 올린 HEIC 사진은 backend 컨테이너가 `SCAN_STORAGE_HOST_DIR`(기본 `/Users/Shared/voyagerss-scans`)에 저장하고, 호스트에서 도는 `scan_worker`가 Object Capture로 복원합니다. Docker 안에서는 Metal을 쓸 수 없어 작업기는 컨테이너 밖에서 실행합니다. 설치·launchd 등록은 [scan_worker/README.md](../../scan_worker/README.md), 드롭릿에서 NFS로 같은 폴더를 쓰는 방법은 [CHART-STORAGE-NFS.md](CHART-STORAGE-NFS.md#3d-scan-storage-scan_storage_dir-compose-nfs-volume) 참고.

## AI 토큰 사용량 (iPhone 위젯)

`ai-usage` 컨테이너가 Claude Code / Grok Build / Gemini CLI 로그를 5분마다 집계해 `https://local.voyagerss.com/ai-usage.json`으로 제공합니다. 설치·업데이트는 `meta/deploy/macmini/scripts/install-ai-usage.sh` 한 번 실행. 자세한 내용은 [ai_usage/README.md](../../ai_usage/README.md) 참고.

## 차트 저장소

compose가 `CHART_STORAGE_DIR=/charts`로 `CHART_STORAGE_HOST_DIR`를 마운트합니다. sentinel 파일, 장애 시 FAA 직접 스트리밍, NFS 공유(드롭릿 등 다른 호스트에서 이 Mac의 폴더 사용)는 [CHART-STORAGE-NFS.md](CHART-STORAGE-NFS.md) 참고.
