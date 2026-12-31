FROM node:22-bookworm-slim
ENV PNPM_HOME=/pnpm
ENV COREPACK_HOME=/opt/corepack
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
ENV PATH=$PNPM_HOME:$PATH
RUN corepack enable && corepack prepare pnpm@10.33.0 --activate && chmod -R a+rX /opt/corepack
WORKDIR /app
COPY . .
RUN pnpm install --frozen-lockfile && pnpm --filter @fin/api build
ENV NODE_ENV=production
ENV COREPACK_ENABLE_NETWORK=0
USER node
EXPOSE 3000
CMD ["pnpm", "--filter", "@fin/api", "start"]
