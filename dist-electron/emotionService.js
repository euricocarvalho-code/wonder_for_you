import path from 'node:path';
import { env, pipeline } from '@xenova/transformers';
import { app } from 'electron';
const MODEL_ID = 'affectively-ai/emotion-english-distilroberta-base-onnx';
const LABELS = ['anger', 'disgust', 'fear', 'joy', 'neutral', 'sadness', 'surprise'];
let classifierPromise = null;
function ensureEnvConfigured(userDataDir) {
    const hfCacheDir = path.join(userDataDir, 'hf-cache');
    // Offline-first: use local models if present, otherwise fail.
    env.cacheDir = hfCacheDir;
    env.localModelPath = hfCacheDir;
    env.allowLocalModels = true;
    env.allowRemoteModels = process.env.ALLOW_MODEL_DOWNLOAD === 'true';
}
async function getClassifier() {
    if (!classifierPromise) {
        const userDataDir = app.getPath('userData');
        ensureEnvConfigured(userDataDir);
        classifierPromise = pipeline('text-classification', MODEL_ID);
    }
    return classifierPromise;
}
export async function analyzeEmotion(text) {
    const trimmed = text.trim();
    if (!trimmed) {
        const zeroScores = Object.fromEntries(LABELS.map((l) => [l, 0]));
        return { dominantEmotion: 'neutral', scores: zeroScores };
    }
    const classifier = await getClassifier();
    try {
        const results = await classifier(trimmed, { topk: null });
        const scores = {};
        for (const r of results) {
            // The model labels are expected to be one of our known EmotionLabel strings.
            if (LABELS.includes(r.label)) {
                scores[r.label] = r.score;
            }
        }
        // Fill missing labels with 0.
        for (const l of LABELS) {
            scores[l] ??= 0;
        }
        const typedScores = scores;
        let dominantEmotion = 'neutral';
        let best = -Infinity;
        for (const l of LABELS) {
            if (typedScores[l] > best) {
                best = typedScores[l];
                dominantEmotion = l;
            }
        }
        return { dominantEmotion, scores: typedScores };
    }
    catch (e) {
        const allowRemote = process.env.ALLOW_MODEL_DOWNLOAD === 'true';
        if (!allowRemote) {
            throw new Error('Emotion model not available offline. Run once with ALLOW_MODEL_DOWNLOAD=true to download the Hugging Face model, then restart for offline use.');
        }
        throw e;
    }
}
//# sourceMappingURL=emotionService.js.map