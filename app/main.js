import OpenAI from "openai";
import "dotenv/config";
import { readFileSync } from "fs";

async function main() {
  const [, , flag, prompt] = process.argv;
  const apiKey = process.env.OPENROUTER_API_KEY;
  const baseURL =
    process.env.OPENROUTER_BASE_URL ?? "https://openrouter.ai/api/v1";

  if (!apiKey) {
    throw new Error("OPENROUTER_API_KEY is not set");
  }

  if (flag !== "-p" || !prompt) {
    throw new Error("error: -p flag is required");
  }

  const client = new OpenAI({
    apiKey: apiKey,
    baseURL: baseURL,
  });

  const tools = [
    {
      type: "function",
      function: {
        name: "Read",
        description: "Read and return the contents of  file",
        parameters: {
          type: "object",
          properties: {
            file_path: {
              type: "string",
              description: "The path to the file to read",
            },
          },
          required: ["file_path"],
        },
      },
    },
  ];

  const messages = [{ role: "user", content: prompt }];

  let response = await client.chat.completions.create({
    model: "anthropic/claude-haiku-4.5",
    messages,
    max_tokens: 1000,
    tools,
  });

  let message = response.choices[0].message;

  while (message.tool_calls && message.tool_calls.length > 0) {
    messages.push(message);

    for (const toolCall of message.tool_calls) {
      if (toolCall.function.name === "Read") {
        const args = JSON.parse(toolCall.function.arguments);
        const content = readFileSync(args.file_path, "utf-8");

        messages.push({
          role: "tool",
          tool_call_id: toolCall.id,
          content,
        });
      } else {
        messages.push({
          role: "tool",
          tool_call_id: toolCall.id,
          content: "Unknown tool",
        });
      }
    }

    response = await client.chat.completions.create({
      model: "anthropic/claude-haiku-4.5",
      messages,
      max_tokens: 1000,
      tools,
    });

    message = response.choices[0].message;
  }

  // You can use print statements as follows for debugging, they'll be visible when running tests.
  console.log(message.content ?? "");
}

main().catch((err) => {
  console.error(err);
  process.exit(0);
});
