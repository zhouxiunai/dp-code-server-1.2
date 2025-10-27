# 基础镜像，使用Node.js环境
FROM node:16.20.2-alpine

# 设置工作目录
WORKDIR /app

# 设置清华大学Alpine镜像源
RUN sed -i 's/dl-cdn.alpinelinux.org/mirrors.tuna.tsinghua.edu.cn/g' /etc/apk/repositories

# 安装依赖工具
RUN apk update && apk add --no-cache \
    build-base \
    git \
    python3 \
    curl \
    sudo \
    bash

# 安装yarn
RUN apk add --no-cache yarn

# 将本地代码复制到容器中
COPY . /app

# 初始化git子模块
RUN git submodule update --init --recursive

# 安装依赖
RUN yarn install

# 编译code-server
RUN yarn run build

# 打包编译后的文件
RUN tar -czvf /app/code-server-build.tar.gz dist/

# 设置默认命令，启动code-server
CMD ["yarn", "run", "start"]