# ai_usage

Mac mini에 쌓인 AI CLI 로그에서 날짜별 토큰 합계를 뽑아 iPhone 위젯용 JSON으로 제공하는 컨테이너입니다. 의존성 없는 Node 22.

```
~/.claude/projects, ~/.grok/**/sessions, ~/.gemini/tmp ─(읽기 전용)─▶ ai-usage:8090 ─▶ Caddy ─▶ https://local.voyagerss.com/ai-usage.json
grok usage --json ─(호스트 launchd, 10분)─▶ /Users/Shared/voyagerss-ai-usage/grok-quota.json ─┘
```

## 설치 / 업데이트

```bash
git pull
meta/deploy/macmini/scripts/install-ai-usage.sh
```

`restart: unless-stopped`이고 로그인 시 `com.voyagerss.stack`이 스택을 올리므로 재부팅 후에도 다시 실행됩니다.

```bash
docker compose -f meta/deploy/macmini/docker-compose.yml --env-file meta/deploy/macmini/.env ps ai-usage
docker compose -f meta/deploy/macmini/docker-compose.yml --env-file meta/deploy/macmini/.env logs -f ai-usage
tail /tmp/voyagerss-grok-quota.log
```

## 집계 기준

| 키 | 출처 | 값 |
|---|---|---|
| `grok` | `grok usage --json` | 주간 한도 사용률. 2시간 넘게 갱신되지 않으면 `null` |
| `services.claude` | `*.jsonl`의 `message.usage` | 캐시 생성·읽기 포함 토큰 |
| `services.build` | 세션별 `usage.json` | turn별 총 토큰 |
| `services.gemini` | `chats/*.json`, `*.jsonl` | 메시지별 총 토큰 |
| `services.bot` | 없음 | 항상 `null` |

- 이 Mac의 CLI 기록만 셉니다. 웹/앱과 다른 컴퓨터는 빠집니다.
- 로그가 없는 서비스는 `null`입니다.

## 보안

- 주소를 아는 사람은 누구나 토큰 합계와 Grok 사용률을 볼 수 있습니다. 대화 내용, 파일 경로, 키는 응답에 넣지 않습니다.
- 로그는 읽기 전용으로 마운트하고, `~/.grok/auth.json` 등 인증 파일은 마운트하지 않습니다.
- `BASIC_AUTH=on`이면 이 주소도 401이 되어 위젯이 동작하지 않습니다.

## 테스트

```bash
node --test ai_usage/test/collect.test.mjs
```
