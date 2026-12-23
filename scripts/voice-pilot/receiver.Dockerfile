FROM mcr.microsoft.com/playwright:v1.60.0-noble@sha256:9bd26ad900bb5e0f4dee75839e957a89ae89c2b7ab1e76050e559790e946b948
WORKDIR /receiver
RUN npm install --no-audit --no-fund --ignore-scripts --omit=dev playwright-core@1.60.0
COPY app.cjs worker.js engine.gz ./
USER pwuser
CMD ["node","app.cjs"]
