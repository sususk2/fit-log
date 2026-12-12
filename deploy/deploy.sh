#!/usr/bin/env bash
# FitLog JCloud 배포 스크립트 (Git Bash에서 실행: bash deploy/deploy.sh)
# 7주차 INSTALLATION 절차를 새 JCloud(포트 포워딩) 환경에 맞춘 것
set -euo pipefail

LAB_SERVER="s.jedutools.io"
LAB_PORT="13032"          # SSH 공인 포트 (내부 7777)
WEB_PORT="23032"          # HTTP 공인 포트 (내부 80)
LAB_LOGIN="ubuntu"
LAB_KEY="${1:-$HOME/Desktop/cmj.pem}"

SSH=(ssh -i "$LAB_KEY" -p "$LAB_PORT" -o StrictHostKeyChecking=accept-new "$LAB_LOGIN@$LAB_SERVER")

[ -f "$LAB_KEY" ] || { echo "키 파일이 없습니다: $LAB_KEY"; exit 1; }
chmod 600 "$LAB_KEY" || true

echo "== 1/4 빌드 =="
npm run build  # base 기본값이 / (vite.config.js). Git Bash에서 VITE_BASE_PATH=/ 를 주면 C:/Program Files/Git/ 로 바뀌므로 지정하지 않음

echo "== 2/4 서버 준비 (nginx 설치, 폴더 생성) =="
# ufw는 켜지 않음: SSH가 내부 7777 포트라 OpenSSH(22)만 열면 접속이 끊길 수 있음
"${SSH[@]}" 'set -e
sudo apt-get update -y
sudo apt-get install -y nginx curl
sudo install -d -o "$(id -un)" -g www-data -m 755 /var/www/fit-log
rm -rf /var/www/fit-log/*'

echo "== 3/4 파일 업로드 =="
scp -i "$LAB_KEY" -P "$LAB_PORT" -r dist/. "$LAB_LOGIN@$LAB_SERVER:/var/www/fit-log/"
scp -i "$LAB_KEY" -P "$LAB_PORT" deploy/nginx-fitlog.conf "$LAB_LOGIN@$LAB_SERVER:/tmp/fit-log.conf"

echo "== 4/4 nginx 설정 적용 =="
"${SSH[@]}" 'set -e
chmod -R u=rwX,go=rX /var/www/fit-log
sudo mv /tmp/fit-log.conf /etc/nginx/sites-available/fit-log
sudo rm -f /etc/nginx/sites-enabled/default
sudo ln -sf /etc/nginx/sites-available/fit-log /etc/nginx/sites-enabled/fit-log
sudo nginx -t
sudo systemctl enable --now nginx
sudo systemctl reload nginx
curl -s -o /dev/null -w "서버 내부 확인: HTTP %{http_code}\n" http://localhost/'

echo
echo "배포 완료 → http://$LAB_SERVER:$WEB_PORT"
