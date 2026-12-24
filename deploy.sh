#!/usr/bin/env bash
# آخرین کد را می‌گیرد، نسخه جدید را می‌سازد و جایگزین نسخه قبلی می‌کند.
# اگر ساخت شکست بخورد نسخه فعلی روشن می‌ماند؛ اگر نسخه جدید سالم بالا نیاید، نسخه قبلی برمی‌گردد.
#
#   ./deploy.sh             گیت پول، ساخت، اجرا
#   ./deploy.sh --no-pull   بدون گیت پول
set -Eeuo pipefail

IMAGE=soodshomar
WAIT_SECONDS=60

say() { printf '\n==> %s\n' "$*"; }
die() { printf '\nخطا: %s\n' "$*" >&2; exit 1; }

start() { docker compose up -d --no-build --wait --wait-timeout "$WAIT_SECONDS"; }

rollback() {
  docker compose logs --tail 30 web >&2 || true
  if ! docker image inspect "$IMAGE:previous" >/dev/null 2>&1; then
    die "نسخه جدید سالم بالا نیامد و نسخه قبلی هم برای برگشت وجود ندارد."
  fi
  say "نسخه جدید سالم بالا نیامد؛ برگشت به نسخه قبلی"
  docker tag "$IMAGE:previous" "$IMAGE:latest"
  start || die "نسخه قبلی هم بالا نیامد؛ خروجی «docker compose logs web» را ببینید."
  die "انتشار انجام نشد؛ نسخه قبلی دوباره روشن است."
}

# همه کار داخل تابع است تا اگر گیت پول خود این فایل را عوض کرد، اجرای فعلی خراب نشود
main() {
  local pull=1
  case "${1:-}" in
    '') ;;
    --no-pull) pull=0 ;;
    *) die "گزینه ناشناخته: $1 (فقط ‎--no-pull)" ;;
  esac

  cd "$(dirname "$(readlink -f "$0")")"
  command -v docker >/dev/null || die "داکر نصب نیست."
  docker compose version >/dev/null 2>&1 || die "افزونه docker compose (نسخه ۲) نصب نیست."
  docker info >/dev/null 2>&1 || die "به داکر دسترسی نیست؛ سرویس داکر و دسترسی کاربر را بررسی کنید."

  if command -v flock >/dev/null; then
    exec 9>.deploy.lock
    flock -n 9 || die "یک انتشار دیگر در حال اجراست."
  fi

  if ((pull)); then
    command -v git >/dev/null || die "گیت نصب نیست."
    say "گرفتن آخرین کد"
    git pull --ff-only || die "گیت پول انجام نشد؛ چیزی روی سایت عوض نشد."
  fi

  if docker image inspect "$IMAGE:latest" >/dev/null 2>&1; then
    docker tag "$IMAGE:latest" "$IMAGE:previous"
  fi

  say "ساخت نسخه جدید"
  docker compose build --pull || die "ساخت انجام نشد؛ نسخه فعلی همچنان روشن است."

  say "اجرای نسخه جدید"
  start || rollback

  say "انجام شد"
  if ((pull)); then git log -1 --format='نسخه: %h  %s'; fi
  docker compose ps
}

main "$@"
exit
