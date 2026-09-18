import {
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { GoogleGenAI } from '@google/genai';

export type OcrMedicationResult = {
  medications: Array<{
    name: string;
    dosage?: string;
    form?: string;
    frequency?: string;
    times?: string[];
    instructions?: string;
    quantity?: number;
    refillsRemaining?: number;
    refillDate?: string;
    prescriber?: string;
    pharmacy?: string;
    notes?: string;
  }>;
};

const SUPPORTED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
];

const EXTRACTION_PROMPT = `You are reading a medication prescription image. Extract every medication listed and return ONLY valid JSON.

Do not return:
- markdown
- code fences
- explanations
- comments
- preamble

Return exactly this structure:
{
  "medications": [
    {
      "name": "string",
      "dosage": "string or omit",
      "form": "string or omit",
      "frequency": "string or omit",
      "times": ["HH:mm", "..."] or omit,
      "instructions": "string or omit",
      "quantity": number or omit,
      "refillsRemaining": number or omit,
      "refillDate": "YYYY-MM-DD or omit",
      "prescriber": "string or omit",
      "pharmacy": "string or omit",
      "notes": "string or omit"
    }
  ]
}

Rules:
- Extract every medication that can actually be read.
- Do not invent medication names.
- Do not guess dosage.
- Do not guess frequency.
- Do not guess quantity.
- Do not guess prescriber.
- Only include information supported by the image/text.
- Omit fields that cannot be confidently read.
- Preserve each medication as a separate medication entry.
- "times" must contain actual clock times only when the prescription explicitly provides them.
- If frequency says something like "3 times daily" but does not provide exact times, use "frequency" and omit "times".
- If no medication information can be read, return:
  { "medications": [] }

Return raw JSON only.`;

type GeminiContent = Array<{
  role: 'user';
  parts: Array<{
    text?: string;
    inlineData?: {
      mimeType: string;
      data: string;
    };
  }>;
}>;

/**
 * User-facing retry copy. Kept in one place so image OCR
 * and text parsing stay consistent.
 */
const RETRY_MESSAGE =
  'We could not read the prescription right now. Please wait a moment and try again.';

const RETRY_MESSAGE_TEXT =
  'We could not parse the recent prescription right now. Please wait a moment and try again.';

/**
 * Timeouts.
 *
 *   MODEL_TIMEOUT_MS  - how long a single Gemini call may take
 *   TOTAL_BUDGET_MS   - how long the whole fallback chain may take
 *
 * Once the total budget is exceeded, we stop iterating and
 * throw the friendly retry message so the client can show it.
 */
const MODEL_TIMEOUT_MS = 20_000;
const TOTAL_BUDGET_MS = 60_000;

@Injectable()
export class MedicationOcrService {
  private readonly ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY ?? '',
  });

  /**
   * Gemini fallback chain.
   *
   * 3.6 is the preferred model.
   * If it is temporarily unavailable, we move through
   * the other currently available Flash models.
   */
  private readonly fallbackModels = [
    'gemini-3.6-flash',
    'gemini-3.7-flash',
    'gemini-3.8-flash',
    'gemini-3.5-flash',
    'gemini-3.5-flash-lite',
  ];

  async processPrescription(
    file: Express.Multer.File,
  ): Promise<OcrMedicationResult> {
    if (!file) {
      throw new InternalServerErrorException(
        'Prescription file is required. Please try again.',
      );
    }

    if (!SUPPORTED_MIME_TYPES.includes(file.mimetype)) {
      throw new InternalServerErrorException(
        'Unsupported file type — please upload a JPG, PNG, WEBP or HEIC image.',
      );
    }

    const contents: GeminiContent = [
      {
        role: 'user',
        parts: [
          {
            inlineData: {
              mimeType: file.mimetype,
              data: file.buffer.toString('base64'),
            },
          },
          {
            text: EXTRACTION_PROMPT,
          },
        ],
      },
    ];

    try {
      const rawText = await this.generateWithFallback(contents);
      return this.parseResult(rawText);
    } catch (error) {
      console.error(
        'Gemini OCR failed after all fallback attempts:',
        error,
      );
      throw new InternalServerErrorException(RETRY_MESSAGE);
    }
  }

  async parsePrescriptionText(
    prescriptionNotes: string,
  ): Promise<OcrMedicationResult> {
    const text = prescriptionNotes.trim();

    if (!text) {
      return {
        medications: [],
      };
    }

    const contents: GeminiContent = [
      {
        role: 'user',
        parts: [
          {
            text: `${EXTRACTION_PROMPT}

You are processing prescription TEXT instead of an image. Extract the medications from the text below.

Important:
- Preserve separate medication entries.
- Do not combine different medications.
- Only use information explicitly supported by the text.
- Do not invent missing information.

Prescription text:
${text}`,
          },
        ],
      },
    ];

    try {
      const rawText = await this.generateWithFallback(contents);
      return this.parseResult(rawText);
    } catch (error) {
      console.error(
        'Gemini prescription text parsing failed after all fallback attempts:',
        error,
      );
      throw new InternalServerErrorException(RETRY_MESSAGE_TEXT);
    }
  }

  /**
   * Calls Gemini using the configured fallback model chain.
   *
   * Fallback happens for:
   *
   * 503 - temporary model overload/unavailable
   * 429 - rate limit/resource exhaustion
   * 404 - model unavailable for this API account
   * network errors - fetch failed / ETIMEDOUT / ECONNRESET
   * timeouts - per-model timeout or total budget exceeded
   *
   * Other errors are treated as real request/configuration
   * errors and are not retried against every model.
   */
  private async generateWithFallback(
    contents: GeminiContent,
  ): Promise<string> {
    let lastError: unknown;
    const startedAt = Date.now();

    for (const model of this.fallbackModels) {
      const elapsed = Date.now() - startedAt;

      if (elapsed >= TOTAL_BUDGET_MS) {
        console.warn(
          `Gemini OCR: total budget of ${TOTAL_BUDGET_MS}ms exceeded ` +
            `(elapsed ${elapsed}ms) before trying ${model}. Giving up.`,
        );
        break;
      }

      const remainingBudget = TOTAL_BUDGET_MS - elapsed;
      const callTimeout = Math.min(MODEL_TIMEOUT_MS, remainingBudget);

      try {
        console.log(`Gemini OCR: trying model ${model}`);

        const response = await this.withTimeout(
          this.ai.models.generateContent({
            model,
            contents,
          }),
          callTimeout,
          `Gemini ${model} timed out after ${callTimeout}ms`,
        );

        const rawText = response.text ?? '';

        if (!rawText.trim()) {
          throw new Error(
            `Gemini ${model} returned an empty response`,
          );
        }

        console.log(`Gemini OCR: model ${model} succeeded`);

        return rawText;
      } catch (error) {
        lastError = error;

        const status = this.getErrorStatus(error);
        const isNetworkError = this.isNetworkError(error);
        const isTimeout = this.isTimeoutError(error);

        console.error(`Gemini OCR: model ${model} failed`, {
          status,
          isNetworkError,
          isTimeout,
          error,
        });

        // Per-model timeout — move on.
        if (isTimeout) {
          console.warn(
            `Gemini OCR: ${model} timed out. Trying next fallback model...`,
          );
          continue;
        }

        // Temporary overload.
        if (status === 503) {
          console.warn(
            `Gemini OCR: ${model} returned 503. Trying next fallback model...`,
          );
          continue;
        }

        // Rate limit / resource exhaustion.
        if (status === 429) {
          console.warn(
            `Gemini OCR: ${model} returned 429. Trying next fallback model...`,
          );
          continue;
        }

        // Model doesn't exist / not available for this account.
        if (status === 404) {
          console.warn(
            `Gemini OCR: ${model} returned 404. Trying next fallback model...`,
          );
          continue;
        }

        // Transient network hiccups (fetch failed, ETIMEDOUT, ECONNRESET).
        if (isNetworkError) {
          console.warn(
            `Gemini OCR: ${model} hit a network error. Trying next fallback model...`,
          );
          continue;
        }

        // Any other error — don't keep trying.
        throw error;
      }
    }

    throw (
      lastError ??
      new Error('All Gemini OCR models failed')
    );
  }

  /**
   * Wraps a promise with a timeout. Rejects with an Error whose
   * message ends with "timed out" so `isTimeoutError` can detect it.
   */
  private withTimeout<T>(
    promise: Promise<T>,
    ms: number,
    timeoutMessage: string,
  ): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error(timeoutMessage));
      }, ms);

      promise
        .then((value) => {
          clearTimeout(timer);
          resolve(value);
        })
        .catch((error) => {
          clearTimeout(timer);
          reject(error);
        });
    });
  }

  /**
   * Extract HTTP status from Google GenAI errors.
   */
  private getErrorStatus(error: unknown): number | undefined {
    if (!error || typeof error !== 'object') {
      return undefined;
    }

    const candidate = error as {
      status?: number;
      error?: { code?: number };
    };

    if (typeof candidate.status === 'number') {
      return candidate.status;
    }

    if (typeof candidate.error?.code === 'number') {
      return candidate.error.code;
    }

    return undefined;
  }

  /**
   * Detects transient network failures like:
   *   TypeError: fetch failed
   *     [cause]: Error: read ETIMEDOUT  (code: ETIMEDOUT)
   *                ECONNRESET / ECONNREFUSED / ENOTFOUND
   */
  private isNetworkError(error: unknown): boolean {
    if (!error || typeof error !== 'object') {
      return false;
    }

    const err = error as {
      name?: string;
      message?: string;
      code?: string;
      cause?: { code?: string; message?: string };
    };

    if (err.name === 'TypeError' && /fetch failed/i.test(err.message ?? '')) {
      return true;
    }

    const codes = [
      err.code,
      err.cause?.code,
    ].filter(Boolean) as string[];

    const transientCodes = [
      'ETIMEDOUT',
      'ECONNRESET',
      'ECONNREFUSED',
      'ENOTFOUND',
      'EAI_AGAIN',
      'UND_ERR_CONNECT_TIMEOUT',
      'UND_ERR_SOCKET',
    ];

    if (codes.some((code) => transientCodes.includes(code))) {
      return true;
    }

    if (/ETIMEDOUT|ECONNRESET|socket hang up/i.test(err.cause?.message ?? '')) {
      return true;
    }

    return false;
  }

  /**
   * Detects our own `withTimeout` errors.
   */
  private isTimeoutError(error: unknown): boolean {
    if (!error || typeof error !== 'object') {
      return false;
    }

    const err = error as { message?: string };

    return /timed out/i.test(err.message ?? '');
  }

  /**
   * Convert Gemini's response into our application's
   * OcrMedicationResult structure.
   */
  private parseResult(rawText: string): OcrMedicationResult {
    const cleaned = rawText
      .replace(/```json/gi, '')
      .replace(/```/g, '')
      .trim();

    const jsonStart = cleaned.indexOf('{');
    const jsonEnd = cleaned.lastIndexOf('}');

    const jsonText =
      jsonStart >= 0 && jsonEnd > jsonStart
        ? cleaned.slice(jsonStart, jsonEnd + 1)
        : cleaned;

    try {
      const parsed = JSON.parse(jsonText) as OcrMedicationResult;

      if (!parsed || !Array.isArray(parsed.medications)) {
        return { medications: [] };
      }

      const medications = parsed.medications
        .filter(
          (medication) =>
            medication &&
            typeof medication === 'object' &&
            typeof medication.name === 'string' &&
            medication.name.trim().length > 0,
        )
        .map((medication) => ({
          ...medication,
          name: medication.name.trim(),
        }));

      return { medications };
    } catch (error) {
      console.error(
        'Failed to parse Gemini OCR result:',
        rawText,
        error,
      );

      throw new InternalServerErrorException(
        'Could not read the prescription — please try again with a clearer photo.',
      );
    }
  }
}