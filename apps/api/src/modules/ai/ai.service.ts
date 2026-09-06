import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);

  private readonly apiUrl =
    "https://api.groq.com/openai/v1/chat/completions";

  private readonly model = "openai/gpt-oss-120b";

  constructor(private readonly configService: ConfigService) {}

  async askQuestion(question: string): Promise<string> {
    const apiKey = this.configService.get<string>("GROQ_API_KEY");

    if (!apiKey) {
      this.logger.error(
        "GROQ_API_KEY is not set in environment variables",
      );

      throw new InternalServerErrorException(
        "AI service is not configured.",
      );
    }

    try {
      const response = await fetch(this.apiUrl, {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },

        body: JSON.stringify({
          model: this.model,

          messages: [
            {
              role: "system",
              content:
                "You are Maya, a friendly assistant that explains general health information in simple, clear terms. You are not a doctor. Always encourage users to consult a healthcare professional for diagnosis, treatment, or medical decisions.",
            },
            {
              role: "user",
              content: question,
            },
          ],

          temperature: 0.7,

          max_tokens: 1500,
        }),
      });

      // Handle Groq HTTP errors
      if (!response.ok) {
        const errText = await response.text();

        this.logger.error(
          `Groq API error: ${response.status} ${errText}`,
        );

        throw new Error("Groq API request failed");
      }

      // Parse the COMPLETE Groq response
      const data = await response.json();

      // Log COMPLETE Groq response
      this.logger.debug(
        `Complete Groq response:\n${JSON.stringify(data, null, 2)}`,
      );

      // Get the first choice
      const choice = data?.choices?.[0];

      // Get the assistant message
      const message = choice?.message;

      // Get the actual answer
      const answer = message?.content;

      if (!answer) {
        this.logger.error(
          `Groq returned no answer:\n${JSON.stringify(data, null, 2)}`,
        );

        throw new Error("No answer returned from Groq API");
      }

      // Check why Groq stopped generating
      if (choice?.finish_reason === "length") {
        this.logger.warn(
          "Groq response was truncated because max_tokens was reached.",
        );
      }

      if (choice?.finish_reason === "stop") {
        this.logger.debug(
          "Groq completed the response normally.",
        );
      }

      // Log useful metadata
      this.logger.debug(
        `Groq model: ${data?.model}`,
      );

      this.logger.debug(
        `Groq finish reason: ${choice?.finish_reason}`,
      );

      this.logger.debug(
        `Groq usage: ${JSON.stringify(data?.usage, null, 2)}`,
      );

      // Return ONLY the assistant's answer to the frontend
      return answer;
    } catch (err) {
      this.logger.error(err);

      throw new InternalServerErrorException(
        "Maya could not answer right now. Please try again.",
      );
    }
  }
}

