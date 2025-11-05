# 构建编译环境
###
 # @Author: zxnai zxnai@grgbanking.com
 # @Date: 2025-10-30 18:26:23
 # @LastEditors: zxnai zxnai@grgbanking.com
 # @LastEditTime: 2025-11-05 10:38:42
 # @FilePath: /dp-code-server/ci/docker/build.sh
 # @Description: 
 # 
 # Copyright (c) 2025 by ${git_name_email}, All Rights Reserved. 
### 
docker build -t code-server-build:node22-bookworm .

# 启动镜像并把当前目录挂载到容器中，执行编译脚本
docker run --rm \
  -e CI=1 \
  -v "$(pwd)":/workspace \
  code-server-build:node22-bookworm \
  /bin/bash -lc "cd /workspace && bash ./compile.sh"
