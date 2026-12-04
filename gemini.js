
const { GoogleGenAI } = require("@google/genai");

function createGeminiClient() {
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
        throw new Error("GEMINI_API_KEY is not configured in .env");
    }
 return new GoogleGenAI({ apiKey });
}
module.exports = { createGeminiClient };

