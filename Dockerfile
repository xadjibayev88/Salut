# Salut! — Railway / istalgan Docker hosting uchun.
FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# O'zbekcha ovoz (server/uz-voice.ts): model va uni ishga tushiradigan kutubxona. Alohida bosqich — kod o'zgarsa qayta yuklanmaydi.
FROM node:22-slim AS ovoz
WORKDIR /v
COPY server/uz-voice/package.json server/uz-voice/package-lock.json server/uz-voice/fetch.mjs ./
RUN npm ci --ignore-scripts && find node_modules/onnxruntime-node/bin -mindepth 2 -maxdepth 3 -type d ! -name linux ! -path '*linux/x64*' -prune -exec rm -rf {} +
RUN node fetch.mjs /v/model

FROM node:22-slim
ENV NODE_ENV=production NODE_NO_WARNINGS=1 PORT=8787 SALUT_DATA_DIR=/data
WORKDIR /app
COPY --from=build /app/package.json ./
COPY --from=build /app/dist ./dist
COPY --from=build /app/server ./server
# Bot kartalarini chizadigan yagona kutubxona (server/wordcard.ts)
COPY --from=build /app/node_modules/@resvg ./node_modules/@resvg
COPY --from=build /app/src/engine/voice/stt-result.ts ./src/engine/voice/stt-result.ts
COPY --from=build /app/src/shared ./src/shared
COPY --from=ovoz /v/node_modules ./server/uz-voice/node_modules
COPY --from=ovoz /v/model ./server/uz-voice/model
RUN mkdir -p /data
EXPOSE 8787
CMD ["node", "server/main.ts"]
