# Makes the AES-128 HLS sample (ffmpeg, as in the M3 worker) and serves it on port 8080.
FROM node:24-trixie-slim
RUN apt-get update \
 && apt-get install -y --no-install-recommends ffmpeg \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /spike
COPY make-asset.mjs serve.mjs ./
EXPOSE 8080
ENTRYPOINT ["node"]
