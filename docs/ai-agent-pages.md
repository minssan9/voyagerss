# AI 에이전트 페이지 / AI 검색 최적화

공개 페이지마다 마크다운 쌍(`frontend/public/**/*.md`)과 `/llms.txt`, `/llms-full.txt`, `/sitemap.xml`을 정적 파일로 제공합니다. 사람용 HTML과 같은 정보를 담고, canonical은 HTML입니다.

## 콘텐츠 협상 (배포 서버 설정)
봇 강제 리다이렉트는 클로킹 위험이 있어 적용하지 않습니다. 대신 `Accept: text/markdown` 요청에 마크다운을 주는 협상을 권장합니다.

nginx 예시 (http 컨텍스트에 map 필요):
```nginx
map $http_accept $voyagerss_md_suffix {
    default "";
    "~*text/markdown" ".md";
}
# server 블록: 확장자 없는 공개 경로에서만 적용하고, .md 파일이 있을 때만 내부 rewrite
location / {
    try_files $uri$voyagerss_md_suffix $uri $uri/ /index.html;
}
```
주의: 위 try_files는 `/` 요청 시 `/index.md`가 아닌 `/.md`를 찾으므로, 홈은 별도 규칙이 필요합니다. 적용 전 스테이징에서 사람 브라우저 응답이 HTML로 유지되는지 확인하세요.

Vercel에서는 정적 파일이 rewrite보다 우선하므로 `.md`/`.txt`/`.xml`은 그대로 응답됩니다. Accept 협상은 Edge Middleware가 필요하며, 도입 시 사람/AI 동일 정보 원칙을 유지하세요.

## 갱신 규칙
카피·가격이 바뀌면 HTML 로케일과 `frontend/public/*.md`, `llms.txt`를 함께 갱신하고 Last updated 날짜를 올립니다.
