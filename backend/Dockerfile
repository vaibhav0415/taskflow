FROM node:24-alpine
WORKDIR /app
# Dependencies first: this layer is reused until package files change.
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .
USER node
EXPOSE 4001
CMD ["node", "index.js"]
