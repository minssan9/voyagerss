#!/bin/bash
# Self-check for ddns-update.sh against a local mock of the DigitalOcean DNS API + IP echo service.
# Usage: meta/deploy/macmini/scripts/ddns-update.test.sh   (needs python3)
set -euo pipefail
cd "$(dirname "$0")"
TMP="$(mktemp -d)"; trap 'kill $MOCK 2>/dev/null || true; rm -rf "$TMP"' EXIT
PORT=18765

cat > "$TMP/mock.py" <<'PY'
import json, socketserver, sys
from http.server import BaseHTTPRequestHandler, HTTPServer
class MockHTTPServer(HTTPServer):
    def server_bind(self):
        socketserver.TCPServer.server_bind(self)
        self.server_name, self.server_port = "127.0.0.1", self.server_address[1]
state = {"ip": "124.49.208.132", "calls": [],
         "records": [{"id": 3352896, "type": "A", "name": "local", "data": "124.49.208.132", "ttl": 3600}]}
class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def send(self, obj, raw=False):
        body = obj.encode() if raw else json.dumps(obj).encode()
        self.send_response(200); self.end_headers(); self.wfile.write(body)
    def body(self):
        return json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))) or b"{}")
    def do_GET(self):
        p = self.path
        if p == "/ip": return self.send(state["ip"], raw=True)
        if p.startswith("/setip/"): state["ip"] = p[7:]; return self.send("ok", raw=True)
        if p == "/drop": state["records"] = []; return self.send("ok", raw=True)
        if p == "/calls": return self.send(state["calls"])
        if p.startswith("/generic"): state["calls"].append("GET " + p); return self.send("OK", raw=True)
        assert self.headers["Authorization"] == "Bearer tok"
        assert p == "/domains/voyagerss.com/records?type=A&name=local.voyagerss.com", p
        state["calls"].append("LIST")
        self.send({"domain_records": state["records"], "links": {}, "meta": {"total": len(state["records"])}})
    def do_PUT(self):
        b = self.body(); rid = int(self.path.rsplit("/", 1)[1])
        state["records"] = [dict(b, id=rid)]
        state["calls"].append("PUT %d %s %s %d" % (rid, b["name"], b["data"], b["ttl"]))
        self.send({"domain_record": state["records"][0]})
    def do_POST(self):
        b = self.body(); state["records"] = [dict(b, id=1)]
        state["calls"].append("POST %s %s" % (b["name"], b["data"]))
        self.send({"domain_record": state["records"][0]})
MockHTTPServer(("127.0.0.1", int(sys.argv[1])), H).serve_forever()
PY
python3 "$TMP/mock.py" $PORT & MOCK=$!
sleep 1
M="http://127.0.0.1:$PORT"

printf 'SITE_DOMAIN=local.voyagerss.com\nDNS_ZONE=voyagerss.com\nDO_API_TOKEN=tok\n' > "$TMP/.env"
run() { DDNS_ENV_FILE="$TMP/.env" DDNS_STATE_FILE="$TMP/state" DO_API_BASE="$M" DDNS_IP_SOURCES="$M/ip" ./ddns-update.sh "$@"; }
calls() { curl -s "$M/calls"; }
expect() { [ "$(calls)" = "$1" ] || { echo "FAIL: expected $1, got $(calls)"; exit 1; }; }

run >/dev/null; expect '["LIST"]'                                          # record already matches: no PUT
run >/dev/null; expect '["LIST"]'                                          # cached IP unchanged: no API call
curl -s "$M/setip/124.49.208.200" >/dev/null
run >/dev/null; expect '["LIST", "LIST", "PUT 3352896 local 124.49.208.200 60"]'   # IP change: PUT by id
curl -s "$M/setip/192.168.0.10" >/dev/null
if run 2>/dev/null >&2; then echo "FAIL: accepted private IP"; exit 1; fi    # never publishes LAN IPs
curl -s "$M/setip/124.49.208.201" >/dev/null; curl -s "$M/drop" >/dev/null
run >/dev/null; expect '["LIST", "LIST", "PUT 3352896 local 124.49.208.200 60", "LIST", "POST local 124.49.208.201"]'

printf 'SITE_DOMAIN=www.voyagerss.com\nDNS_ZONE=voyagerss.com\nDO_API_TOKEN=tok\n' > "$TMP/.env"
curl -s "$M/setip/124.49.208.202" >/dev/null
if run >/dev/null 2>&1; then echo "FAIL: modified protected record"; exit 1; fi
expect '["LIST", "LIST", "PUT 3352896 local 124.49.208.200 60", "LIST", "POST local 124.49.208.201"]'

printf 'SITE_DOMAIN=local.voyagerss.com\nDDNS_PROVIDER=url\nDDNS_UPDATE_URL=%s/generic?ip={ip}\n' "$M" > "$TMP/.env"
run >/dev/null; expect '["LIST", "LIST", "PUT 3352896 local 124.49.208.200 60", "LIST", "POST local 124.49.208.201", "GET /generic?ip=124.49.208.202"]'
# Route 53 via a fake aws CLI that records its arguments
mkdir -p "$TMP/bin"
cat > "$TMP/bin/aws" <<'AWS'
#!/bin/bash
echo "$*" >> "$AWS_LOG"
case "$*" in *list-resource-record-sets*) cat "$AWS_CURRENT" ;; esac
AWS
chmod +x "$TMP/bin/aws"
export AWS_LOG="$TMP/aws.log" AWS_CURRENT="$TMP/aws.current"
printf 'SITE_DOMAIN=local.voyagerss.com\nDNS_ZONE=voyagerss.com\nDDNS_PROVIDER=route53\nR53_HOSTED_ZONE_ID=Z123\n' > "$TMP/.env"
r53() { PATH="$TMP/bin:$PATH" DDNS_FORCE=1 run >/dev/null; }
echo "124.49.208.202" > "$AWS_CURRENT"; : > "$AWS_LOG"
r53; grep -q change-resource "$AWS_LOG" && { echo "FAIL: UPSERT when record already matches"; exit 1; }
grep -q -- "--start-record-name local.voyagerss.com --start-record-type A" "$AWS_LOG" || { echo "FAIL: list args"; cat "$AWS_LOG"; exit 1; }
echo "None" > "$AWS_CURRENT"; : > "$AWS_LOG"
r53; grep -q 'change-resource-record-sets --hosted-zone-id Z123 --change-batch {"Comment":"voyagerss ddns","Changes":\[{"Action":"UPSERT","ResourceRecordSet":{"Name":"local.voyagerss.com.","Type":"A","TTL":60,"ResourceRecords":\[{"Value":"124.49.208.202"}\]}}\]}' "$AWS_LOG" \
  || { echo "FAIL: UPSERT batch"; cat "$AWS_LOG"; exit 1; }
printf 'SITE_DOMAIN=voyagerss.com\nDNS_ZONE=voyagerss.com\nDDNS_PROVIDER=route53\nR53_HOSTED_ZONE_ID=Z123\n' > "$TMP/.env"; : > "$AWS_LOG"
if PATH="$TMP/bin:$PATH" DDNS_FORCE=1 run >/dev/null 2>&1; then echo "FAIL: modified apex"; exit 1; fi
[ ! -s "$AWS_LOG" ] || { echo "FAIL: aws called for protected apex"; exit 1; }

echo "ddns-update.sh: all checks passed"
