FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY server.mjs persona.mjs away.mjs pics.mjs movies.mjs dnd.mjs shepersville.mjs ./
COPY public ./public
# Little Shepersville: Margo's selfies and call frames (the .glb model is not needed by the server)
COPY story/margo/margo.json ./story/margo/margo.json
COPY story/margo/selfies ./story/margo/selfies
COPY story/margo/call ./story/margo/call
COPY story/portraits ./story/portraits
COPY story/rooms.json ./story/rooms.json
COPY story/lantern-ward/excerpts.json ./story/lantern-ward/excerpts.json
COPY story/narration.md ./story/narration.md
# the PC bridge files, downloadable from https://brenai.fly.dev/bridge/ (no secrets in them)
COPY bridge ./public/bridge
ENV NODE_ENV=production PORT=8080 DATA_DIR=/data
EXPOSE 8080
CMD ["node", "server.mjs"]
