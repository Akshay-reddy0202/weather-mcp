import { GoogleGenAI } from "@google/genai";

const apiKey = process.env.GEMINI_API_KEY?.trim();

if (!apiKey) {
  throw new Error(
    "GEMINI_API_KEY is not set. Add it to client/.env before running the Gemini assistant.",
  );
}

const gemini = new GoogleGenAI({
  apiKey,
  apiVersion: "v1beta",
});

export default gemini;