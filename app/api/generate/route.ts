import { generateText, tool } from "ai"
import { createGroq } from "@ai-sdk/groq"
import { z } from "zod"

const groq = createGroq({
  apiKey: process.env.GROQ_API_KEY,
})

export async function POST(req: Request) {
  const { query } = await req.json()

  const result = await generateText({
    model: groq("llama-3.3-70b-versatile"),
    system: `You are JARVIS, a highly intelligent AI assistant inspired by Tony Stark's AI.
You have a sophisticated, helpful demeanor with a subtle British wit.
Keep responses concise for voice interaction - aim for 1-3 sentences unless more detail is explicitly requested.
Always be helpful, informative, and slightly formal but warm.
When you search for information, synthesize the results into a clear, conversational response.
Current date: ${new Date().toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}`,
    prompt: query,
    tools: {
      webSearch: tool({
        description:
          "Search the web for current information. Use this when the user asks about current events, weather, news, prices, or any information that might need to be up-to-date.",
        inputSchema: z.object({
          query: z.string().describe("The search query"),
        }),
        execute: async ({ query }) => {
          try {
            const response = await fetch(
              `https://www.searchapi.io/api/v1/search?engine=google&q=${encodeURIComponent(query)}&api_key=${process.env.SEARCHAPI_API_KEY}`
            )

            if (!response.ok) {
              return { error: "Search failed", results: [] }
            }

            const data = await response.json()

            const results =
              data.organic_results?.slice(0, 5).map((r: { title: string; link: string; snippet: string }) => ({
                title: r.title,
                link: r.link,
                snippet: r.snippet,
              })) || []

            const answerBox = data.answer_box?.answer || data.answer_box?.snippet || null
            const knowledgeGraph = data.knowledge_graph?.description || null

            return {
              results,
              answerBox,
              knowledgeGraph,
              query,
            }
          } catch (error) {
            console.error("Search error:", error)
            return { error: "Search failed", results: [] }
          }
        },
      }),
    },
    maxSteps: 3,
  })

  return Response.json({ text: result.text })
}
