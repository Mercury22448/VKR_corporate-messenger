FROM node:22-alpine

WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm install

# Copy source and prisma schemas
COPY . .

# Use PostgreSQL schema for Docker Compose
RUN cp prisma/schema.postgres.prisma prisma/schema.prisma

# Generate Prisma client and compile TypeScript
RUN npx prisma generate
RUN npm run build

EXPOSE 4000

CMD ["sh", "-c", "npx prisma db push && npm run prisma:seed && npm start"]
