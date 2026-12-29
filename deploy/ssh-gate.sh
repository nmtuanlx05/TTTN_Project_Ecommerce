#!/usr/bin/env bash
# "Người gác cổng" cho khóa SSH của GitHub Actions. Chép MỘT LẦN vào ~/bin/ssh-gate.sh trên server và gắn vào
# ~/.ssh/authorized_keys bằng: restrict,command="/home/ubuntu/bin/ssh-gate.sh" ssh-ed25519 AAAA...
# Khóa đó chỉ làm được đúng một việc: deploy một commit ĐÃ NẰM TRÊN main.
# Bản trên server không tự cập nhật theo git (cố ý); sửa file này thì phải chép lại bằng tay.
set -euo pipefail
umask 077

REPO_DIR="${REPO_DIR:-$HOME/TTTN_Project_Ecommerce}"
export REPO_DIR

reject() {
  echo "Từ chối: $*" >&2
  exit 1
}

[[ "${SSH_ORIGINAL_COMMAND:-}" =~ ^deploy\ ([0-9a-f]{40})$ ]] || reject 'chỉ chấp nhận "deploy <mã commit>"'
sha="${BASH_REMATCH[1]}"

git -C "$REPO_DIR" fetch --quiet origin '+refs/heads/main:refs/remotes/origin/main' || reject 'git fetch thất bại'
git -C "$REPO_DIR" merge-base --is-ancestor "$sha" origin/main 2>/dev/null || reject 'commit không nằm trên main'

# Chạy đúng deploy.sh của commit đang deploy, lấy thẳng từ git (chưa cần checkout)
script="$(mktemp)"
trap 'rm -f "$script"' EXIT
git -C "$REPO_DIR" show "$sha:deploy/deploy.sh" >"$script" || reject 'commit không có deploy/deploy.sh'
bash "$script" "$sha"
