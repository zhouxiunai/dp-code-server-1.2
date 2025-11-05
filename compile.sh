set -xeuo pipefail
###
 # @Author: zxnai zxnai@grgbanking.com
 # @Date: 2025-11-05 08:25:40
 # @LastEditors: zxnai zxnai@grgbanking.com
 # @LastEditTime: 2025-11-05 13:35:43
 # @FilePath: /dp-code-server/compile.sh
 # @Description: 
 # 
 # Copyright (c) 2025 by ${git_name_email}, All Rights Reserved. 
### 

main() {
  cd "$(dirname "$0")"

  # 显示当前目录及内容
  echo "===> 当前目录：$(pwd)"
  ls -al

  # 打包前清理旧的 release 目录
  rm -rf release release-standalone release-packages

  # 清理node_modules目录
  rm -rf node_modules/
  # 显示删除node_modules后的目录内容
  echo "===> 删除node_modules后的目录内容："
  ls -al

  # 删除lib/vscode/node_modules目录
  rm -rf lib/vscode/node_modules/
  # 删除lib/vscode/build/node_modules
  rm -rf lib/vscode/build/node_modules/

  # 删除lock文件
  rm -rf package-lock.json

  # echo "===> 初始化 git 子模块"
  # git submodule update --init

  # 打印typescript版本信息
  echo "===> typescript 版本信息：$(npm show typescript version)"

  echo "===> 应用补丁（quilt）"
  if command -v quilt >/dev/null 2>&1; then
    quilt push -a || {
      status=$?
      if [ "$status" -ne 2 ]; then
        echo "quilt push -a 失败，状态码：$status" >&2
        exit "$status"
      fi
      echo "补丁已全部应用（退出码 2），继续..."
    }
  else
    echo "未安装 quilt，跳过补丁应用"
  fi

  echo "===> 安装依赖（npm install）"
  # 使用国内淘宝镜像源加速安装
  npm install --registry=https://registry.npmmirror.com

  echo "===> 编译 code-server（tsc）"
  npm run build

  echo "===> 构建 VS Code（lib/vscode）"
  MINIFY=false VERSION=0.0.0 npm run build:vscode

  echo "===> 生成 release（npm 包）"
  npm run release

  echo "===> 生成 standalone（可打包发行）"
  npm run release:standalone

  echo "===> 打包 release-standalone（.tar.gz / deb / rpm）"
  npm run package

  echo "===> 完成。输出目录：./release、./release-standalone、./release-packages"
}

main "$@"