import { Body, Controller, Post } from "@nestjs/common";
import { AiService } from "./ai.service.js";
import { AskAiDto } from "./dto/ask-ai.dto.js";

@Controller("ai")
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Post("ask")
  async ask(@Body() dto: AskAiDto): Promise<{ answer: string }> {
    const answer = await this.aiService.askQuestion(dto.question);
    return { answer };
  }
}