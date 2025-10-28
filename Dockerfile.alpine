# 基础镜像，使用Node.js环境
FROM node:16.20.2-alpine

# 设置工作目录
WORKDIR /app

# 设置清华大学Alpine镜像源
RUN sed -i 's/dl-cdn.alpinelinux.org/mirrors.tuna.tsinghua.edu.cn/g' /etc/apk/repositories

# 安装基础依赖工具
RUN apk update && apk add --no-cache \
    build-base \
    git \
    git-lfs \
    python3 \
    curl \
    sudo \
    bash \
    pkgconfig \
    libx11-dev \
    libxkbfile-dev \
    libsecret-dev \
    jq \
    gnupg \
    rsync \
    unzip \
    wget \
    tar \
    perl \
    make

# 安装yarn
RUN apk add --no-cache yarn

# 尝试使用GitHub镜像安装quilt
RUN git clone https://github.com/savannah-gnu/quilt.git && \
    cd quilt && \
    ./configure --prefix=/usr/local --with-perl=/usr/bin/perl && \
    make && make install && \
    cd .. && rm -rf quilt || \
    echo "Warning: quilt installation failed, continuing without it"

# 手动安装bats（Alpine中没有此包）
RUN git clone https://github.com/bats-core/bats-core.git && \
    cd bats-core && \
    ./install.sh /usr/local && \
    cd .. && rm -rf bats-core || \
    echo "Warning: bats installation failed, continuing without it"

# 安装nfpm（用于构建.deb和.rpm包）
RUN curl -sfL https://install.goreleaser.com/github.com/goreleaser/nfpm.sh | sh -s -- -b /usr/local/bin || \
    echo "Warning: nfpm installation failed, continuing without it"