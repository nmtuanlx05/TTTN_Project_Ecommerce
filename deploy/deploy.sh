#!/usr/bin/env bash
# Triển khai một commit lên server. Chạy TRÊN SERVER, do ssh-gate.sh gọi: bash deploy.sh <mã commit 40 ký tự>
# Thứ tự: kiểm tra -> sao lưu DB -> lấy code -> pull ảnh -> migrate -> up -> kiểm health -> dọn dẹp.
#
# Log của GitHub Actions trong repo công khai thì AI CŨNG ĐỌC ĐƯỢC: màn hình chỉ in tên bước; output của docker,
# log container và migration ghi vào file trên server. KHÔNG thêm `set -x`, không in nội dung .env.
set -Eeuo pipefail
umask 077
# Mất kết nối SSH giữa chừng không được làm script chết dở (đang đổi container)
trap '' HUP PIPE

SHA="${1:-}"
REPO_DIR="${REPO_DIR:-$HOME/TTTN_Project_Ecommerce}"
STATE_DIR="${STATE_DIR:-$HOME/deploy-state}"
BACKUP_DIR="${BACKUP_DIR:-$HOME/db-backups}"
IMAGE_PREFIX="${IMAGE_PREFIX:-ghcr.io/nmtuanlx05}"
KEEP_BACKUPS="${KEEP_BACKUPS:-7}"
KEEP_LOGS=20
MIN_FREE_MB="${MIN_FREE_MB:-3072}"
WAIT_TIMEOUT="${WAIT_TIMEOUT:-240}"
HEALTH_TRIES="${HEALTH_TRIES:-12}"
HEALTH_INSECURE="${HEALTH_INSECURE:-0}" # chỉ đặt 1 khi thử ở máy cá nhân (chứng chỉ tự ký)

DEPLOY_DIR="$REPO_DIR/deploy"
ENV_FILE="$DEPLOY_DIR/.env"
LOG_FILE=/dev/null

# Giai đoạn hiện tại, để bẫy EXIT biết phải hoàn tác những gì
PHASE=check
PREV_HEAD=''
OLD_API='' OLD_MIGRATE='' OLD_WEB=''
BACKUP_FILE=''
MIGRATED=0

say() {
  printf '%s\n' "$*" >>"$LOG_FILE"
  printf '%s\n' "$*" 2>/dev/null || true
}
die() {
  say "LỖI: $*"
  exit 1
}

dc() { docker compose -f "$DEPLOY_DIR/docker-compose.prod.yml" "$@" </dev/null; }
# Chạy lệnh, toàn bộ output vào file log
quiet() { "$@" >>"$LOG_FILE" 2>&1; }

env_get() {
  sed -n "s/^$1=//p" "$ENV_FILE" | tail -n 1 | sed -e 's/[[:space:]]\{1,\}#.*$//' -e 's/[[:space:]]*$//'
}
# Đổi đúng một dòng KEY=... trong .env, giữ nguyên các dòng khác; ghi ra file tạm rồi đổi tên để không bao giờ còn file dở
env_set() {
  local tmp="$ENV_FILE.tmp"
  KEY="$1" VALUE="$2" awk '
    index($0, ENVIRON["KEY"] "=") == 1 { print ENVIRON["KEY"] "=" ENVIRON["VALUE"]; found = 1; next }
    { print }
    END { if (!found) print ENVIRON["KEY"] "=" ENVIRON["VALUE"] }
  ' "$ENV_FILE" >"$tmp"
  chmod 600 "$tmp"
  mv "$tmp" "$ENV_FILE"
}
set_images() {
  env_set API_IMAGE "$1"
  env_set MIGRATE_IMAGE "$2"
  env_set WEB_IMAGE "$3"
}

check_url() {
  local host="$1" path="$2" i
  local opts=(-fsS -o /dev/null --max-time 10 --resolve "$host:443:127.0.0.1")
  [[ "$HEALTH_INSECURE" == 1 ]] && opts+=(-k)
  for ((i = 1; i <= HEALTH_TRIES; i++)); do
    # --resolve: gọi thẳng Caddy trên chính server, không phụ thuộc DuckDNS đã cập nhật IP hay chưa
    if quiet curl "${opts[@]}" "https://$host$path"; then
      say "  OK   https://$host$path"
      return 0
    fi
    sleep 5
  done
  say "  HỎNG https://$host$path"
  return 1
}
check_health() {
  local api web
  api="$(env_get API_DOMAIN)"
  web="$(env_get WEB_DOMAIN)"
  check_url "$api" /health && check_url "$api" /health/ready && check_url "$web" /
}

# Caddyfile được gắn vào container theo TỪNG FILE: git ghi file mới thì container vẫn thấy bản cũ, phải tạo lại
recreate_caddy_if_changed() {
  if ! git -C "$REPO_DIR" diff --quiet "$PREV_HEAD" "$SHA" -- deploy/Caddyfile; then
    say '  Caddyfile thay đổi: tạo lại container caddy'
    quiet dc up -d --no-deps --force-recreate --wait --wait-timeout "$WAIT_TIMEOUT" caddy
  fi
}

save_container_logs() {
  say "  Log container được lưu vào file log trên server"
  quiet dc logs --no-color --tail 200 api web caddy migrate || true
}

rollback() {
  say '== QUAY LẠI ẢNH CŨ =='
  save_container_logs
  set_images "$OLD_API" "$OLD_MIGRATE" "$OLD_WEB"
  quiet git -C "$REPO_DIR" checkout --detach "$PREV_HEAD" || say '  Cảnh báo: không trả được code về commit cũ'
  # --no-deps: KHÔNG chạy lại migrate; database giữ nguyên như sau migration mới
  if quiet dc up -d --no-deps --wait --wait-timeout "$WAIT_TIMEOUT" api web &&
    recreate_caddy_if_changed &&
    check_health; then
    say 'Đã quay lại ảnh cũ, web đang chạy bình thường.'
  else
    say 'QUAY LẠI THẤT BẠI. Web có thể đang hỏng, phải SSH vào server kiểm tra ngay.'
  fi
  if ((MIGRATED)); then
    say 'Lưu ý: database KHÔNG được quay lại. Xem deploy/README.md, mục "Migration và phục hồi database".'
    say "Bản sao lưu trước lần deploy này: $BACKUP_FILE"
  fi
}

on_exit() {
  local rc=$?
  trap - EXIT
  set +e
  if ((rc != 0)); then
    case "$PHASE" in
      prepare)
        say '== Dừng trước khi đổi container: web vẫn chạy bản cũ =='
        quiet git -C "$REPO_DIR" checkout --detach "$PREV_HEAD"
        ;;
      switch) rollback ;;
    esac
    say "Chi tiết trên server: $LOG_FILE"
  fi
  rm -f "$ENV_FILE.tmp"
  exit "$rc"
}
trap on_exit EXIT

cleanup() {
  local repo ref keep
  # shellcheck disable=SC2012 # tên file do chính script đặt, không có khoảng trắng
  ls -1t "$BACKUP_DIR"/*.sql.gz 2>/dev/null | tail -n +"$((KEEP_BACKUPS + 1))" | xargs -r rm -f --
  # shellcheck disable=SC2012
  ls -1t "$STATE_DIR"/logs/*.log 2>/dev/null | tail -n +"$((KEEP_LOGS + 1))" | xargs -r rm -f --
  # Giữ 2 phiên bản ảnh: đang chạy và bản ngay trước đó
  keep="$(env_get API_IMAGE) $(env_get MIGRATE_IMAGE) $(env_get WEB_IMAGE) $(cat "$STATE_DIR/previous_images" 2>/dev/null)"
  for repo in mono-api mono-migrate mono-web; do
    while read -r ref; do
      [[ " $keep " == *" $ref "* ]] || quiet docker rmi "$ref" || true
    done < <(docker image ls --format '{{.Repository}}:{{.Tag}}' "$IMAGE_PREFIX/$repo")
  done
  quiet docker image prune -f || true
}

# ---------- 1. Kiểm tra ----------
[[ "$SHA" =~ ^[0-9a-f]{40}$ ]] || die 'Cần mã commit đầy đủ (40 ký tự)'
mkdir -p "$STATE_DIR/logs" "$BACKUP_DIR"
LOG_FILE="$STATE_DIR/logs/$(date +%Y%m%d-%H%M%S)-${SHA:0:7}.log"
: >"$LOG_FILE"

exec 9>"$STATE_DIR/lock"
flock -n 9 || die 'Đang có một lần deploy khác chạy trên server'

say "== 1/7 Kiểm tra (commit ${SHA:0:7}) =="
[[ -f "$ENV_FILE" ]] || die "Không thấy $ENV_FILE"
quiet docker info || die 'User này không chạy được docker (cần nằm trong nhóm docker)'
[[ -z "$(git -C "$REPO_DIR" status --porcelain --untracked-files=no)" ]] ||
  die 'Repo trên server có file bị sửa tay. Chạy "git status" trên server rồi bỏ thay đổi đó.'
quiet git -C "$REPO_DIR" cat-file -e "$SHA^{commit}" || die 'Server chưa có commit này (git fetch lỗi?)'

if [[ -f "$STATE_DIR/current_sha" ]]; then
  current="$(cat "$STATE_DIR/current_sha")"
  if [[ "$current" != "$SHA" ]] && git -C "$REPO_DIR" merge-base --is-ancestor "$SHA" "$current" 2>/dev/null; then
    die "Commit này CŨ HƠN bản đang chạy (${current:0:7}), không deploy lùi. Muốn quay lại bản cũ xem deploy/README.md."
  fi
fi

free_mb="$(df -Pm "$REPO_DIR" | awk 'NR == 2 { print $4 }')"
((free_mb >= MIN_FREE_MB)) || die "Ổ đĩa chỉ còn ${free_mb}MB, cần ít nhất ${MIN_FREE_MB}MB"

# ---------- 2. Sao lưu (bằng compose đang chạy, TRƯỚC khi đổi bất cứ thứ gì) ----------
say '== 2/7 Sao lưu database =='
running="$(dc ps --status running --services 2>>"$LOG_FILE")"
if ! grep -qx mysql <<<"$running"; then
  quiet dc up -d --wait --wait-timeout "$WAIT_TIMEOUT" mysql || die 'Không khởi động được MySQL'
fi
BACKUP_FILE="$BACKUP_DIR/db-$(date +%Y%m%d-%H%M%S)-truoc-${SHA:0:7}.sql.gz"
# Mật khẩu đọc bên trong container, không xuất hiện trên dòng lệnh của server
# shellcheck disable=SC2016
if ! dc exec -T mysql sh -c 'MYSQL_PWD="$MYSQL_PASSWORD" exec mysqldump --single-transaction --routines --triggers --no-tablespaces -u"$MYSQL_USER" "$MYSQL_DATABASE"' 2>>"$LOG_FILE" | gzip >"$BACKUP_FILE.partial"; then
  rm -f "$BACKUP_FILE.partial"
  die 'Sao lưu thất bại'
fi
# mysqldump ghi "Dump completed" ở cuối; thiếu nghĩa là file bị cụt
last_line="$(gzip -dc "$BACKUP_FILE.partial" | tail -n 1)"
[[ "$last_line" == *'Dump completed'* ]] || {
  rm -f "$BACKUP_FILE.partial"
  die 'File sao lưu không đầy đủ'
}
mv "$BACKUP_FILE.partial" "$BACKUP_FILE"
say "  Đã lưu $(du -h "$BACKUP_FILE" | cut -f1)"

# ---------- 3. Lấy code (compose, Caddyfile) ----------
say '== 3/7 Lấy code của commit =='
PREV_HEAD="$(git -C "$REPO_DIR" rev-parse HEAD)"
PHASE=prepare
quiet git -C "$REPO_DIR" checkout --detach "$SHA" || die 'git checkout thất bại'

NEW_API="$IMAGE_PREFIX/mono-api:sha-$SHA"
NEW_MIGRATE="$IMAGE_PREFIX/mono-migrate:sha-$SHA"
NEW_WEB="$IMAGE_PREFIX/mono-web:sha-$SHA"
OLD_API="$(env_get API_IMAGE)"
OLD_MIGRATE="$(env_get MIGRATE_IMAGE)"
OLD_WEB="$(env_get WEB_IMAGE)"

# ---------- 4. Pull (chưa sửa .env: biến môi trường được ưu tiên hơn .env) ----------
say '== 4/7 Tải ảnh mới =='
API_IMAGE="$NEW_API" MIGRATE_IMAGE="$NEW_MIGRATE" WEB_IMAGE="$NEW_WEB" quiet dc pull api migrate web ||
  die 'Không tải được ảnh. Kiểm tra 3 package trên GHCR đã đặt Public chưa.'

# ---------- 5. Migrate (app cũ vẫn đang chạy) ----------
say '== 5/7 Áp migration =='
API_IMAGE="$NEW_API" MIGRATE_IMAGE="$NEW_MIGRATE" WEB_IMAGE="$NEW_WEB" quiet dc run --rm -T migrate || {
  say 'Migration LỖI. Database có thể đã đổi một phần; script KHÔNG tự phục hồi.'
  say "Xem deploy/README.md, mục \"Migration và phục hồi database\". Bản sao lưu: $BACKUP_FILE"
  exit 1
}
MIGRATED=1

# ---------- 6. Đổi sang ảnh mới ----------
say '== 6/7 Khởi động bản mới =='
PHASE=switch
set_images "$NEW_API" "$NEW_MIGRATE" "$NEW_WEB"
quiet dc up -d --wait --wait-timeout "$WAIT_TIMEOUT" || die 'Container mới không healthy'
recreate_caddy_if_changed || die 'Caddy không khởi động được với Caddyfile mới'
check_health || die 'Health check thất bại'

# ---------- 7. Ghi nhận và dọn dẹp ----------
PHASE='done'
echo "$SHA" >"$STATE_DIR/current_sha"
# Deploy lại đúng bản đang chạy thì giữ nguyên "bản trước"
if [[ "$OLD_API" != "$NEW_API" ]]; then
  echo "$OLD_API $OLD_MIGRATE $OLD_WEB" >"$STATE_DIR/previous_images"
fi
say '== 7/7 Dọn bản sao lưu và ảnh cũ =='
cleanup || say '  Cảnh báo: dọn dẹp chưa xong, không ảnh hưởng web'
say "THÀNH CÔNG: server đang chạy commit ${SHA:0:7}"
