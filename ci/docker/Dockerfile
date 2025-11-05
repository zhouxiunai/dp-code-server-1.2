# 基于 Debian bookworm 的 code-server 编译环境
FROM node:22-bookworm

# 设置工作目录
WORKDIR /app

# 设置环境变量
ENV DEBIAN_FRONTEND=noninteractive
ENV NODE_OPTIONS="--max_old_space_size=32384"

# 更新包管理器并安装基础依赖
RUN apt-get update && apt-get install -y \
    # 基础构建工具
    build-essential \
    g++ \
    make \
    python3 \
    python-is-python3 \
    # Git 相关
    git \
    git-lfs \
    # VS Code 依赖
    libx11-dev \
    libxkbfile-dev \
    libsecret-1-dev \
    libkrb5-dev \
    # 系统工具
    curl \
    wget \
    sudo \
    bash \
    pkg-config \
    # 构建和打包工具
    jq \
    gnupg \
    rsync \
    unzip \
    tar \
    # 补丁管理与脚本测试
    quilt \
    bats \
    # 清理缓存
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*

# 移除 Yarn 安装（项目使用 npm）
# RUN curl -sS https://dl.yarnpkg.com/debian/pubkey.gpg | apt-key add - \
#     && echo "deb https://dl.yarnpkg.com/debian/ stable main" | tee /etc/apt/sources.list.d/yarn.list \
#     && apt-get update \
#     && apt-get install -y yarn \
#     && apt-get clean \
#     && rm -rf /var/lib/apt/lists/*

# 安装 nfpm（用于构建 .deb 和 .rpm 包）
# 简化方案: 直接下载最新预编译二进制
RUN NFPM_VERSION="2.35.3" \
    && ARCH=$(dpkg --print-architecture) \
    && wget -q "https://github.com/goreleaser/nfpm/releases/download/v${NFPM_VERSION}/nfpm_${NFPM_VERSION}_Linux_${ARCH}.tar.gz" -O /tmp/nfpm.tar.gz \
    && tar -xzf /tmp/nfpm.tar.gz -C /tmp \
    && mv /tmp/nfpm /usr/local/bin/ \
    && chmod +x /usr/local/bin/nfpm \
    && rm -f /tmp/nfpm.tar.gz

# 安装 bats（用于脚本单元测试）
# 简化方案: 使用 npm 安装
RUN npm install -g bats

# 验证安装的工具版本
RUN echo "=== 验证安装的工具版本 ===" \
    && node --version \
    && npm --version \
    && git --version \
    && git lfs version \
    && jq --version \
    && gnupg --version | head -1 \
    && quilt --version \
    && nfpm --version \
    && bats --version \
    && echo "=== 所有工具安装完成 ==="

# 设置 Git LFS
RUN git lfs install

# 创建非 root 用户（可选，用于安全考虑）
RUN useradd -m -s /bin/bash coder \
    && echo "coder ALL=(ALL) NOPASSWD:ALL" >> /etc/sudoers

# # 切换到工作用户
# USER coder
# WORKDIR /home/coder

# 设置默认命令
CMD ["/bin/bash"]