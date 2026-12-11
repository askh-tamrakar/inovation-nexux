FROM node:24-bookworm-slim
WORKDIR /workspace
RUN npm install --global pnpm@11.25.0
COPY . .
RUN pnpm install --frozen-lockfile && pnpm build
CMD ["pnpm","test"]
