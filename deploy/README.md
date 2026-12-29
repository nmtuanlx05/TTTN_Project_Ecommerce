# Triển khai tự động (CD)

Merge vào `main` thì GitHub Actions chạy CI, build 3 ảnh, đẩy lên GHCR, rồi SSH vào server để deploy.

Mỗi khối lệnh có ghi nơi chạy:

- **[LAPTOP]**: máy của bạn.
- **[SERVER]**: sau khi đã SSH vào EC2.
- **[GITHUB]**: bấm trên trang web GitHub.
- **[AWS]**: bấm trên AWS Console.

## Mục lục

1. [Cài đặt một lần](#1-cài-đặt-một-lần)
2. [Dùng hằng ngày](#2-dùng-hằng-ngày)
3. [Khi deploy báo lỗi](#3-khi-deploy-báo-lỗi)
4. [Quay lại bản cũ](#4-quay-lại-bản-cũ)
5. [Migration và phục hồi database](#5-migration-và-phục-hồi-database)

---

## 1. Cài đặt một lần

Làm xong cả mục này **trước khi** merge nhánh có workflow vào `main`.

### 1.1. Kiểm server

**[SERVER]**

```bash
docker ps                       # phải chạy được, không cần sudo
docker compose ls               # phải thấy project mono-prod
cd ~/TTTN_Project_Ecommerce
git status                      # không được có file bị sửa (deploy/.env không tính)
ls -l deploy/.env               # phải tồn tại
df -h /                         # còn trống ít nhất 3GB
git remote set-url origin https://github.com/nmtuanlx05/TTTN_Project_Ecommerce.git
git fetch origin                # repo công khai nên không cần khóa
```

Nếu bạn đã seed xong, xóa giá trị `ADMIN_PASSWORD` trong `deploy/.env`. Ba dòng `API_IMAGE`, `MIGRATE_IMAGE`,
`WEB_IMAGE` để nguyên, script sẽ tự đổi.

### 1.2. DuckDNS tự cập nhật IP

Không dùng Elastic IP nên mỗi lần Stop rồi Start, server có IP mới. Server phải tự báo IP mới cho DuckDNS, nếu không
deploy (và cả web) không tới được.

**[SERVER]** Kiểm xem đã có chưa:

```bash
crontab -l | grep -i duck
systemctl list-timers --all | grep -i duck
```

Nếu chưa có, tạo như sau. Thay `TOKEN_DUCKDNS` bằng token trên trang duckdns.org. Token là bí mật, chỉ nằm trên server.

```bash
mkdir -p ~/duckdns && chmod 700 ~/duckdns
echo 'url = "https://www.duckdns.org/update?domains=monostudio&token=TOKEN_DUCKDNS&ip="' > ~/duckdns/curl.conf
chmod 600 ~/duckdns/curl.conf
curl -sS -K ~/duckdns/curl.conf; echo      # phải in ra OK
(crontab -l 2>/dev/null; \
 echo '@reboot sleep 30 && curl -sS -K /home/ubuntu/duckdns/curl.conf >/dev/null 2>&1'; \
 echo '*/5 * * * * curl -sS -K /home/ubuntu/duckdns/curl.conf >/dev/null 2>&1') | crontab -
```

### 1.3. Tạo khóa SSH riêng cho GitHub

**[LAPTOP]** Trong các lệnh dưới, `KHOA_CU.pem` là khóa bạn đang dùng để SSH vào server.

```bash
ssh-keygen -t ed25519 -f ~/.ssh/mono_deploy -N "" -C github-deploy
cd ~/Desktop/TTTN_Project       # thư mục gốc repo, đang ở nhánh có file deploy/ssh-gate.sh
ssh -i KHOA_CU.pem ubuntu@api.monostudio.duckdns.org 'mkdir -p ~/bin'
scp -i KHOA_CU.pem deploy/ssh-gate.sh ubuntu@api.monostudio.duckdns.org:bin/ssh-gate.sh
scp -i KHOA_CU.pem ~/.ssh/mono_deploy.pub ubuntu@api.monostudio.duckdns.org:mono_deploy.pub
```

**[SERVER]** Cài khóa, ép nó chỉ chạy được "người gác cổng". Dùng `>>` (thêm vào cuối), **không** dùng `>`.

```bash
chmod 700 ~/bin/ssh-gate.sh
echo "restrict,command=\"/home/ubuntu/bin/ssh-gate.sh\" $(cat ~/mono_deploy.pub)" >> ~/.ssh/authorized_keys
rm ~/mono_deploy.pub
```

**[LAPTOP]** Thử khóa mới:

```bash
ssh -i ~/.ssh/mono_deploy -o IdentitiesOnly=yes ubuntu@api.monostudio.duckdns.org whoami
```

Kết quả đúng là `Từ chối: chỉ chấp nhận "deploy <mã commit>"`. Nếu in ra `ubuntu` thì dòng trong `authorized_keys`
bị thiếu phần `command=`, phải sửa lại.

`ssh-gate.sh` trên server **không tự cập nhật**. Khi file này đổi trong repo, chép lại bằng lệnh `scp` ở trên.

### 1.4. Siết SSH (vì cổng 22 mở cho Internet)

**[SERVER]** Giữ nguyên cửa sổ SSH đang mở cho đến khi đã thử đăng nhập được bằng một cửa sổ thứ hai.

```bash
printf 'PasswordAuthentication no\nKbdInteractiveAuthentication no\nPermitRootLogin no\n' \
  | sudo tee /etc/ssh/sshd_config.d/00-hardening.conf
sudo sshd -t && sudo systemctl reload ssh
sudo sshd -T | grep -E '^(passwordauthentication|kbdinteractiveauthentication|permitrootlogin)'   # cả ba phải là no

sudo apt update && sudo apt install -y fail2ban unattended-upgrades
sudo systemctl enable --now fail2ban
sudo fail2ban-client status sshd
sudo dpkg-reconfigure -plow unattended-upgrades       # chọn Yes
```

### 1.5. Security group

**[AWS]** EC2 → Security Groups → Inbound rules:

| Cổng | Nguồn | Để làm gì |
|---|---|---|
| 22 | 0.0.0.0/0 | SSH (máy GitHub đổi IP liên tục) |
| 80, 443 | 0.0.0.0/0 | Web |

Không mở 3000, 3306, 6379.

### 1.6. Lấy dấu vân tay của server

**[SERVER]**

```bash
echo "api.monostudio.duckdns.org $(cut -d' ' -f1,2 /etc/ssh/ssh_host_ed25519_key.pub)"
```

Chép nguyên dòng in ra, đó là giá trị của `SSH_KNOWN_HOSTS`. Khóa này không đổi khi Stop/Start máy.

### 1.7. Cấu hình GitHub

**[GITHUB]** Vào repo → **Settings**.

1. **Environments → New environment**, tên đúng là `production`:
   - *Required reviewers*: thêm tài khoản của bạn. **Không** tick *Prevent self-review*, nếu không bạn không tự duyệt được.
   - *Deployment branches and tags*: chọn *Selected branches*, thêm `main`.
   - *Environment secrets*, thêm 4 cái:

     | Tên | Giá trị |
     |---|---|
     | `SSH_HOST` | `api.monostudio.duckdns.org` |
     | `SSH_USER` | `ubuntu` |
     | `SSH_PRIVATE_KEY` | toàn bộ nội dung file `~/.ssh/mono_deploy` trên laptop, gồm cả dòng BEGIN và END |
     | `SSH_KNOWN_HOSTS` | dòng ở mục 1.6 |

2. **Secrets and variables → Actions → tab Variables**: thêm `VITE_API_URL` = `https://api.monostudio.duckdns.org`.
3. **Branches** (hoặc Rules): bảo vệ `main`, bật *Require a pull request before merging*.
4. **Actions → General**: chọn *Require approval for all external contributors*.
5. Bật xác thực 2 lớp cho tài khoản GitHub. Ai merge được vào `main` thì điều khiển được server.

### 1.8. Lần deploy đầu tiên

**[GITHUB]** Merge Pull Request → tab **Actions** → *Deploy* → bấm **Review deployments → Approve**.

Lần đầu nhiều khả năng lỗi ở bước *Tải ảnh mới*, vì ảnh mới tạo thường là riêng tư. Web không bị ảnh hưởng. Sửa:

1. Trang cá nhân → **Packages** → `mono-api` → *Package settings* → *Change visibility* → **Public**.
2. Làm tương tự với `mono-migrate` và `mono-web`.
3. Quay lại lần chạy đó, bấm **Re-run failed jobs**.

Ảnh đã công khai thì không đổi lại riêng tư được. Ảnh không chứa file `.env`.

Vài ngày sau, khi web đã ổn, xóa ảnh build tay cũ cho đỡ tốn ổ:

**[SERVER]**

```bash
docker rmi mono-api:local mono-migrate:local mono-web:local
docker builder prune -f
```

---

## 2. Dùng hằng ngày

**[GITHUB]** Merge vào `main` → chờ CI và build → **Approve** → xong.

Chạy lại bằng tay: tab **Actions** → *Deploy* → **Run workflow** → nhánh `main`.

Trên server:

| Thứ | Ở đâu |
|---|---|
| Log từng lần deploy (20 bản) | `~/deploy-state/logs/` |
| Bản sao lưu DB (7 bản) | `~/db-backups/` |
| Commit đang chạy | `~/deploy-state/current_sha` |
| Ảnh của bản trước | `~/deploy-state/previous_images` |

Bản sao lưu nằm cùng ổ đĩa với database, ổ hỏng là mất cả hai. Thỉnh thoảng tải về máy:

**[LAPTOP]**

```bash
scp -i KHOA_CU.pem 'ubuntu@api.monostudio.duckdns.org:db-backups/*.sql.gz' ~/mono-backups/
```

File này chứa dữ liệu khách hàng, không commit và không gửi cho người khác.

---

## 3. Khi deploy báo lỗi

| Thông báo | Nguyên nhân | Cách xử lý |
|---|---|---|
| Không kết nối được server | Máy đang tắt, DuckDNS chưa cập nhật, security group chặn 22 | Bật máy, đợi 1-2 phút, **Re-run failed jobs** |
| Lỗi kết nối SSH (`Host key verification failed`) | DuckDNS còn trỏ IP cũ, hoặc đã tạo lại máy | Kiểm IP; nếu tạo máy mới thì làm lại 1.6 |
| Lỗi kết nối SSH (`Permission denied`) | Sai `SSH_PRIVATE_KEY` hoặc `SSH_USER` | Làm lại 1.3 |
| Repo trên server có file bị sửa tay | Ai đó sửa file trên server | **[SERVER]** `git status`, rồi `git checkout -- <file>` |
| Không tải được ảnh | Ảnh còn riêng tư | Xem 1.8 |
| Ổ đĩa chỉ còn ... | Đầy ổ | **[SERVER]** `docker system df`, `docker image prune -a`, `docker builder prune` |
| Commit này CŨ HƠN bản đang chạy | Re-run một lần chạy cũ | Bỏ qua lần chạy đó |
| Migration LỖI | Xem mục 5 | App cũ vẫn chạy |
| Container mới không healthy / Health check thất bại | Code mới lỗi | Script đã tự quay lại; xem log, sửa code, merge lại |

**Không dùng `docker system prune --volumes`**: lệnh đó có thể xóa database.

Xem log **[SERVER]**:

```bash
ls -t ~/deploy-state/logs | head -3
less ~/deploy-state/logs/TEN_FILE.log
```

---

## 4. Quay lại bản cũ

Script tự quay lại khi bản mới không healthy. Nếu bản mới chạy được nhưng **sai nghiệp vụ**, có hai cách.

**Cách 1 (nên dùng). [GITHUB]** Mở PR đã gây lỗi → **Revert** → merge. Hệ thống deploy như bình thường.

**Cách 2 (cần gấp). [SERVER]**

```bash
cat ~/deploy-state/previous_images          # theo thứ tự: api, migrate, web
cd ~/TTTN_Project_Ecommerce/deploy
nano .env                                   # sửa 3 dòng API_IMAGE, MIGRATE_IMAGE, WEB_IMAGE
docker compose -f docker-compose.prod.yml up -d --no-deps --wait api web
```

`--no-deps` để không chạy lại migrate. Cả hai cách đều **không** đưa database về như cũ.

---

## 5. Migration và phục hồi database

### Đổi ảnh không đổi database

Prisma không có lệnh hoàn tác migration.

| Loại thay đổi | Code cũ còn chạy được? |
|---|---|
| Thêm bảng, thêm cột cho phép trống | Được |
| Thêm cột bắt buộc không có giá trị mặc định | Không, ghi dữ liệu sẽ lỗi |
| Thêm giá trị enum | Có thể lỗi khi đọc dòng mang giá trị mới |
| Xóa hoặc đổi tên cột/bảng, bỏ giá trị enum, thu nhỏ cột | Không, dữ liệu đã xóa là mất |

Muốn xóa cột thì phát hành hai lần: lần 1 code ngừng dùng, lần 2 mới xóa.

### Khi migration lỗi giữa chừng

App cũ vẫn chạy. Database có thể đã đổi một nửa, và các lần deploy sau sẽ lỗi (`P3009`) cho đến khi gỡ.

1. **[SERVER]** Cất riêng bản sao lưu ghi trong log **ngay**, vì chạy lại nhiều lần sẽ đẩy nó ra khỏi 7 bản giữ lại:

   ```bash
   mkdir -p ~/db-keep && cp ~/db-backups/TEN_FILE.sql.gz ~/db-keep/
   ```

2. **[SERVER]** Mở log, tìm tên migration và câu SQL lỗi. Tự tay hoàn tác phần đã chạy được (ví dụ xóa bảng vừa tạo).
3. **[SERVER]** Báo cho Prisma là đã hoàn tác. Phải dùng ảnh migrate **của commit bị lỗi** (mã 40 ký tự, xem trên Actions):

   ```bash
   cd ~/TTTN_Project_Ecommerce/deploy
   MIGRATE_IMAGE=ghcr.io/nmtuanlx05/mono-migrate:sha-MA_COMMIT_LOI \
     docker compose -f docker-compose.prod.yml run --rm migrate \
     npx prisma migrate resolve --rolled-back TEN_MIGRATION
   ```

4. **[LAPTOP]** Sửa migration, mở PR, merge.

### Phục hồi từ bản sao lưu

**Mất mọi đơn hàng và thanh toán phát sinh sau lúc sao lưu.** Chỉ làm khi không còn cách nào khác.

**[SERVER]**

```bash
cd ~/TTTN_Project_Ecommerce/deploy
dc() { docker compose -f docker-compose.prod.yml "$@"; }

# 1. Ngừng API để không còn ai ghi, rồi sao lưu cả trạng thái hiện tại
dc stop api
dc exec -T mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysqldump -uroot --single-transaction "$MYSQL_DATABASE"' </dev/null \
  | gzip > ~/db-keep-truoc-khi-phuc-hoi.sql.gz

# 2. Tạo lại database trống (bắt buộc: nếu không, bảng do migration mới tạo vẫn còn sót)
dc exec -T mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot -e "DROP DATABASE \`$MYSQL_DATABASE\`; CREATE DATABASE \`$MYSQL_DATABASE\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"' </dev/null

# 3. Nạp bản sao lưu
gunzip -c ~/db-keep/TEN_FILE.sql.gz \
  | dc exec -T mysql sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot "$MYSQL_DATABASE"'

# 4. Đặt 3 dòng *_IMAGE trong .env về bản khớp với bản sao lưu (mục 4, cách 2), rồi chạy
dc up -d --no-deps --wait api web
```
