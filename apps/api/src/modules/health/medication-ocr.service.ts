import { Injectable, InternalServerErrorException } from '@nestjs/common';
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

const EXTRACTION_PROMPT = `You are reading a medication prescription image. Extract every medication listed and return ONLY valid JSON, no preamble, no markdown code fences, matching exactly this shape:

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
- Only include fields you can actually read from the image. Omit fields you're unsure about rather than guessing.
- "times" should be actual clock times only if the frequency implies specific times.
- If the image contains no readable medication information, return { "medications": [] }.
- Return raw JSON only.`;

@Injectable()
export class MedicationOcrService {
  private readonly ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY ?? '',
  });

  async processPrescription(
    file: Express.Multer.File,
  ): Promise<OcrMedicationResult> {
    if (!file) {
      throw new Error('Prescription file is required');
    }

    if (!SUPPORTED_MIME_TYPES.includes(file.mimetype)) {
      throw new InternalServerErrorException(
        'Unsupported file type — please upload a JPG, PNG, WEBP or HEIC image',
      );
    }

    let rawText: string;

    try {
      const response = await this.ai.models.generateContent({
        model: 'gemini-3.6-flash',
        contents: [
          {
            role: 'user',
            parts: [
              {
                inlineData: {
                  mimeType: file.mimetype,
                  data: file.buffer.toString('base64'),
                },
              },
              { text: EXTRACTION_PROMPT },
            ],
          },
        ],
      });

      rawText = response.text ?? '';
    } catch (error) {
      console.error('Gemini OCR request failed:', error);
      throw new InternalServerErrorException(
        'Could not process the prescription image',
      );
    }

    return this.parseResult(rawText);
  }

  private parseResult(rawText: string): OcrMedicationResult {
    const cleaned = rawText
      .replace(/```json|```/gi, '')
      .trim();
    const jsonStart = cleaned.indexOf('{');
    const jsonEnd = cleaned.lastIndexOf('}');
    const jsonText =
      jsonStart >= 0 && jsonEnd > jsonStart
        ? cleaned.slice(jsonStart, jsonEnd + 1)
        : cleaned;

    try {
      const parsed = JSON.parse(jsonText) as OcrMedicationResult;

      if (!Array.isArray(parsed.medications)) {
        return { medications: [] };
      }

      return parsed;
    } catch (error) {
      console.error('Failed to parse Gemini OCR result:', rawText);
      throw new InternalServerErrorException(
        'Could not read the prescription — please try a clearer photo',
      );
    }
  }
}
