#!/bin/bash
set -e
cd "$(dirname "$0")"

echo "PM Studio 安装"
echo "----------------------------------------"

TARGET="${1:-${PM_PROJECT_ROOT:-}}"
if [ -z "$TARGET" ]; then
  read -r -p "目标项目根目录（直接回车 = 当前目录）：" TARGET
  TARGET="${TARGET:-$PWD}"
fi

if [ ! -d "$TARGET" ]; then
  echo "目录不存在：$TARGET"
  read -n 1 -s -r -p "按任意键关闭窗口"
  exit 1
fi

TARGET_URL="${PM_TARGET:-}"
if [ -z "$TARGET_URL" ]; then
  read -r -p "目标 dev server 地址（回车 = http://127.0.0.1:5173）：" TARGET_URL
  TARGET_URL="${TARGET_URL:-http://127.0.0.1:5173}"
fi

echo ""
"$PWD/install.sh" "$TARGET" "$TARGET_URL"
echo ""
read -n 1 -s -r -p "按任意键关闭窗口"
