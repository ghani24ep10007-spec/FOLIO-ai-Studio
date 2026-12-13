import "dotenv/config";
import express from "express";
import type { Request, Response } from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ASSETS_IMAGES_DIR = path.resolve(__dirname, "src", "assets", "images");

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

interface EmbedInput {
  id?: string;
  text?: string;
  imageBase64?: string;
  mimeType?: string;
  imageAssetPath?: string;
}

function createAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    throw new Error(
      "GEMINI_API_KEY is missing or unset. Add your key in Settings > Secrets."
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function resolveStarterAsset(assetPath: string): { data: string; mimeType: string } {
  const normalized = assetPath.replace(/^\/+/, "");
  const prefix = "src/assets/images/";
  if (!normalized.startsWith(prefix)) {
    throw new Error("Invalid starter image path.");
  }
  const fileName = normalized.slice(prefix.length);
  const resolved = path.resolve(ASSETS_IMAGES_DIR, fileName);
  if (!resolved.startsWith(ASSETS_IMAGES_DIR + path.sep)) {
    throw new Error("Invalid starter image path.");
  }
  if (!fs.existsSync(resolved)) {
    throw new Error("Starter image asset not found.");
  }
  const buffer = fs.readFileSync(resolved);
  const ext = path.extname(resolved).toLowerCase();
  const mimeType =
    ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : "image/jpeg";
  return {
    data: buffer.toString("base64"),
    mimeType,
  };
}

function buildContentParts(input: EmbedInput) {
  const parts: Array<
    { text: string } | { inlineData: { data: string; mimeType: string } }
  > = [];

  if (typeof input.text === "string" && input.text.trim().length > 0) {
    parts.push({ text: input.text.trim().slice(0, 8000) });
  }

  if (typeof input.imageAssetPath === "string" && input.imageAssetPath.trim()) {
    const asset = resolveStarterAsset(input.imageAssetPath.trim());
    parts.push({
      inlineData: {
        data: asset.data,
        mimeType: asset.mimeType,
      },
    });
  } else if (typeof input.imageBase64 === "string" && input.imageBase64.trim()) {
    const mimeType =
      typeof input.mimeType === "string" && ALLOWED_MIME_TYPES.has(input.mimeType)
        ? input.mimeType
        : "image/jpeg";
    const cleanBase64 = input.imageBase64.replace(/^data:[^;]+;base64,/, "");
    parts.push({
      inlineData: {
        data: cleanBase64,
        mimeType,
      },
    });
  }

  if (parts.length === 0) {
    throw new Error("Provide text or an image to compute an embedding.");
  }

  return parts;
}

function extractStatusAndMessage(err: unknown): { status: number; message: string } {
  if (err && typeof err === "object") {
    const anyErr = err as { status?: number; code?: number; message?: string };
    const status =
      typeof anyErr.status === "number"
        ? anyErr.status
        : typeof anyErr.code === "number"
          ? anyErr.code
          : 500;
    const message =
      typeof anyErr.message === "string" && anyErr.message.length > 0
        ? anyErr.message
        : "Embedding request failed.";
    return { status: status >= 400 && status < 600 ? status : 500, message };
  }
  return { status: 500, message: "Embedding request failed." };
}

async function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function embedWithRetry(ai: GoogleGenAI, input: EmbedInput): Promise<number[]> {
  const parts = buildContentParts(input);
  const maxAttempts = 3;
  let lastError: unknown;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      const result = await ai.models.embedContent({
        model: "gemini-embedding-2",
        contents: { parts },
      });
      const vector = result.embeddings?.[0]?.values;
      if (!vector || vector.length === 0) {
        throw new Error("Gemini returned an empty embedding vector.");
      }
      return vector;
    } catch (err) {
      lastError = err;
      const { status } = extractStatusAndMessage(err);
      const retryable = status === 429 || status === 503 || status === 500;
      if (!retryable || attempt === maxAttempts - 1) {
        throw err;
      }
      await sleep(350 * Math.pow(2, attempt));
    }
  }

  throw lastError;
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: "25mb" }));

  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post("/api/embed", async (req: Request, res: Response) => {
    try {
      const ai = createAiClient();
      const body = (req.body ?? {}) as EmbedInput;
      const embedding = await embedWithRetry(ai, body);
      res.json({ embedding });
    } catch (err) {
      const { status, message } = extractStatusAndMessage(err);
      res.status(status).json({ error: message });
    }
  });

  app.post("/api/embed-batch", async (req: Request, res: Response) => {
    try {
      const ai = createAiClient();
      const items = Array.isArray(req.body?.items)
        ? (req.body.items as EmbedInput[]).slice(0, 30)
        : [];
      if (items.length === 0) {
        res.status(400).json({ error: "No items provided for embedding." });
        return;
      }

      const results: Array<{ id: string; embedding?: number[]; error?: string }> = [];
      const concurrency = 3;

      for (let i = 0; i < items.length; i += concurrency) {
        const chunk = items.slice(i, i + concurrency);
        const chunkResults = await Promise.all(
          chunk.map(async (item, idx) => {
            const id = item.id ?? String(i + idx);
            try {
              const embedding = await embedWithRetry(ai, item);
              return { id, embedding };
            } catch (err) {
              const { message } = extractStatusAndMessage(err);
              return { id, error: message };
            }
          })
        );
        results.push(...chunkResults);
      }

      const hasAnySuccess = results.some((r) => Array.isArray(r.embedding));
      if (!hasAnySuccess && results[0]?.error) {
        res.status(502).json({ error: results[0].error, results });
        return;
      }

      res.json({ results });
    } catch (err) {
      const { status, message } = extractStatusAndMessage(err);
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Folio server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
