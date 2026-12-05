#!/bin/bash
set -e
cd "$(dirname "$0")"

echo "PM 工作台"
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
  echo "没找到 Node 18 或更高版本。"
  echo "先装 Node 18 或更高版本：https://nodejs.org"
  echo ""
  read -n 1 -s -r -p "按任意键关闭窗口"
  exit 1
fi
export PATH="$NODE_DIR:$PATH"

if [ "${1:-}" = "--check" ]; then
  echo "Node: $(node -v) ($(command -v node))"
  exit 0
fi

if [ ! -d node_modules ]; then
  echo "第一次启动，先装依赖（只装这一次，之后不会重复）..."
  npm install
  echo ""
fi

(
  sleep 3
  open "http://127.0.0.1:5179/tickets"
) &

echo "启动后浏览器会自动打开。关掉这个窗口或按 Ctrl+C 就停止。"
echo "Node: $(node -v)"
echo ""
npm run dev
