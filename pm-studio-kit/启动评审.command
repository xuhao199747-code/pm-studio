#!/bin/bash
set -e

BASE="$(cd "$(dirname "$0")" && pwd)"
if [ -d "$BASE/.pm-studio/app" ]; then
  APP_DIR="$BASE/.pm-studio/app"
  CONFIG_FILE="$BASE/.pm-studio/config.json"
elif [ -d "$BASE/app" ]; then
  APP_DIR="$BASE/app"
  CONFIG_FILE="$BASE/config.json"
else
  echo "没找到评审壳。先运行 install.sh 或 install.command。"
  read -n 1 -s -r -p "按任意键关闭窗口"
  exit 1
fi

echo "PM Studio 评审"
echo "----------------------------------------"

find_node_dir() {
  for dir in "${PM_NODE_DIR:-}" /opt/homebrew/opt/node@24/bin /opt/homebrew/opt/node@22/bin /opt/homebrew/bin /usr/local/bin; do
    [ -n "$dir" ] || continue
    if [ -x "$dir/node" ]; then
      major="$("$dir/node" -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)"
      if [ "$major" -ge 18 ]; then
        echo "$dir"
        return 0
      fi
    fi
  done
  if command -v node >/dev/null 2>&1; then
    major="$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)"
    if [ "$major" -ge 18 ]; then
      dirname "$(command -v node)"
      return 0
    fi
  fi
  return 1
}

NODE_DIR="$(find_node_dir || true)"
if [ -z "$NODE_DIR" ]; then
  echo "没找到 Node 18 或更高版本。先装 Node：https://nodejs.org"
  read -n 1 -s -r -p "按任意键关闭窗口"
  exit 1
fi
export PATH="$NODE_DIR:$PATH"

if [ ! -d "$APP_DIR/node_modules" ]; then
  echo "第一次启动，先装依赖（只装这一次）..."
  (cd "$APP_DIR" && npm install --no-audit --no-fund)
fi

PORT="$(
  node -e '
    const fs = require("fs");
    try {
      const cfg = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
      process.stdout.write(String(cfg.port || 5174));
    } catch (err) {
      process.stdout.write("5174");
    }
  ' "$CONFIG_FILE" 2>/dev/null || echo 5174
)"

(
  sleep 3
  if command -v open >/dev/null 2>&1; then
    open "http://127.0.0.1:$PORT/"
  elif command -v xdg-open >/dev/null 2>&1; then
    xdg-open "http://127.0.0.1:$PORT/"
  fi
) &

echo "后台评审服务：http://127.0.0.1:$PORT/（自检页，不要给用户）"
echo "先确认目标项目的 dev server 已经启动。关掉这个窗口或按 Ctrl+C 停止。"
echo ""
cd "$APP_DIR"
npm run dev
