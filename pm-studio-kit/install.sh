#!/usr/bin/env bash
set -euo pipefail

KIT_DIR="$(cd "$(dirname "$0")" && pwd)"

usage() {
  echo "用法：./install.sh <目标项目根目录> [目标 dev server 地址]"
  echo "例：  ./install.sh ~/code/my-app http://127.0.0.1:5173"
  echo ""
  echo "也可以用环境变量：PM_PROJECT_ROOT、PM_TARGET、PM_PORT、PM_FEATURE。"
}

PROJECT="${1:-${PM_PROJECT_ROOT:-}}"
if [ -z "$PROJECT" ]; then
  usage
  exit 1
fi
if [ ! -d "$PROJECT" ]; then
  echo "目标目录不存在：$PROJECT"
  exit 1
fi
PROJECT="$(cd "$PROJECT" && pwd)"
TARGET_URL="${2:-${PM_TARGET:-http://127.0.0.1:5173}}"
REVIEW_PORT="${PM_PORT:-5174}"
if [ -z "${PM_PORT:-}" ]; then
  case "$TARGET_URL" in
    *:5174|*:5174/*) REVIEW_PORT=5175 ;;
  esac
fi

port_in_use() {
  if command -v lsof >/dev/null 2>&1; then
    lsof -nP -iTCP:"$1" -sTCP:LISTEN >/dev/null 2>&1
  elif command -v nc >/dev/null 2>&1; then
    nc -z 127.0.0.1 "$1" >/dev/null 2>&1
  else
    return 1
  fi
}

echo "安装 PM Studio 到：$PROJECT"
echo "目标 dev server：$TARGET_URL"
echo ""

# 1. 目标项目的 .pm 数据目录，只在缺失时补齐，不覆盖已有内容。
mkdir -p "$PROJECT/.pm/features"
CATALOG_CREATED=0
if [ ! -f "$PROJECT/.pm/catalog.json" ]; then
  cp "$KIT_DIR/seed/.pm/catalog.json" "$PROJECT/.pm/catalog.json"
  CATALOG_CREATED=1
  echo "已创建 .pm/catalog.json"
fi

FEATURE_COUNT="$(find "$PROJECT/.pm/features" -mindepth 1 -maxdepth 1 -type d -print -quit 2>/dev/null || true)"
if { [ "$CATALOG_CREATED" = "1" ] && [ ! -d "$PROJECT/.pm/features/F-initial" ]; } || [ -z "$FEATURE_COUNT" ]; then
  cp -R "$KIT_DIR/seed/.pm/features/." "$PROJECT/.pm/features/"
  echo "已创建示例 PRD：.pm/features/F-initial"
fi

# 2. 评审壳复制到 <project>/.pm-studio/app，配置放在 <project>/.pm-studio/config.json。
mkdir -p "$PROJECT/.pm-studio"
mkdir -p "$PROJECT/.pm-studio/app"
if command -v rsync >/dev/null 2>&1; then
  rsync -a \
    --exclude node_modules \
    --exclude dist \
    --exclude '.tmp*' \
    "$KIT_DIR/app/" "$PROJECT/.pm-studio/app/"
else
  (
    cd "$KIT_DIR/app"
    tar --exclude node_modules --exclude dist --exclude '.tmp*' -cf - .
  ) | (
    cd "$PROJECT/.pm-studio/app"
    tar -xf -
  )
fi
echo "已复制评审壳到 .pm-studio/app"

KIT_VERSION_FILE="$KIT_DIR/VERSION"
if [ -f "$KIT_VERSION_FILE" ]; then
  KIT_VERSION="$(tr -d '[:space:]' < "$KIT_VERSION_FILE")"
  printf '%s\n' "$KIT_VERSION" > "$PROJECT/.pm-studio/VERSION"
  echo "已标记评审界面版本：$KIT_VERSION"
fi

INITIAL_FEATURE="${PM_FEATURE:-}"
if [ -z "$INITIAL_FEATURE" ] && command -v node >/dev/null 2>&1; then
  INITIAL_FEATURE="$(
    node -e '
      const fs = require("fs");
      try {
        const data = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
        const prd = (data.categories || [])
          .flatMap((category) => category.prds || [])
          .find((item) => item && item.feature);
        if (prd) process.stdout.write(String(prd.feature));
      } catch (err) {}
    ' "$PROJECT/.pm/catalog.json" 2>/dev/null || true
  )"
fi
if [ -z "$INITIAL_FEATURE" ]; then
  INITIAL_FEATURE="F-initial"
fi

CONFIG_FILE="$PROJECT/.pm-studio/config.json"
if [ ! -f "$CONFIG_FILE" ]; then
  if [ -z "${PM_PORT:-}" ]; then
    while port_in_use "$REVIEW_PORT"; do
      NEXT_PORT=$((REVIEW_PORT + 1))
      if [ "$NEXT_PORT" -gt 5274 ]; then
        break
      fi
      echo "评审端口 $REVIEW_PORT 已被占用，改用 $NEXT_PORT"
      REVIEW_PORT="$NEXT_PORT"
    done
  fi
  cat > "$CONFIG_FILE" <<EOF
{
  "projectRoot": "..",
  "target": "$TARGET_URL",
  "port": $REVIEW_PORT,
  "feature": "$INITIAL_FEATURE"
}
EOF
  echo "已写入 .pm-studio/config.json"
else
  echo "保留已有 .pm-studio/config.json（不覆盖）"
fi

# 3. 双击启动脚本放到项目根目录。
cp "$KIT_DIR/启动评审.command" "$PROJECT/启动评审.command"
chmod +x "$PROJECT/启动评审.command"
echo "已放置启动脚本：启动评审.command"

# 4. 首次安装依赖。
if [ ! -d "$PROJECT/.pm-studio/app/node_modules" ]; then
  if command -v npm >/dev/null 2>&1; then
    echo ""
    echo "首次安装评审壳依赖（只装这一次）..."
    (cd "$PROJECT/.pm-studio/app" && npm install --no-audit --no-fund)
  else
    echo ""
    echo "没有找到 npm。先安装 Node 18+，再到 .pm-studio/app 执行 npm install。"
  fi
fi

echo ""
EFFECTIVE_TARGET="$TARGET_URL"
EFFECTIVE_PORT="$REVIEW_PORT"
if command -v node >/dev/null 2>&1; then
  EFFECTIVE_TARGET="$(
    node -e 'const fs=require("fs");try{const c=JSON.parse(fs.readFileSync(process.argv[1],"utf8"));process.stdout.write(c.target||"")}catch(e){}' "$CONFIG_FILE" 2>/dev/null || true
  )"
  EFFECTIVE_PORT="$(
    node -e 'const fs=require("fs");try{const c=JSON.parse(fs.readFileSync(process.argv[1],"utf8"));process.stdout.write(String(c.port||""))}catch(e){}' "$CONFIG_FILE" 2>/dev/null || true
  )"
  [ -n "$EFFECTIVE_TARGET" ] || EFFECTIVE_TARGET="$TARGET_URL"
  [ -n "$EFFECTIVE_PORT" ] || EFFECTIVE_PORT="$REVIEW_PORT"
fi

echo "安装完成。"
echo "  后台评审服务（不要给用户）：http://127.0.0.1:$EFFECTIVE_PORT/"
echo "  唯一交付地址（项目 dev 地址）：$EFFECTIVE_TARGET"
echo ""
echo "接下来："
echo "  1. 双击项目根目录的「启动评审.command」，让后台服务保持运行"
echo "  2. 在项目里注入 pm-launcher.js（仅开发环境，见 skill 的 references/embed.md）"
echo "  3. 打开 ${EFFECTIVE_TARGET}，右下角出现「评」才算接好"
echo ""
echo "端口不同改 .pm-studio/config.json 的 target / port 两行。"

if port_in_use "$EFFECTIVE_PORT"; then
  echo ""
  echo "注意：评审服务正在运行（端口 $EFFECTIVE_PORT），它加载的还是旧代码。"
  echo "      关掉评审窗口，再双击项目根目录的「启动评审.command」。"
fi
