import OpenAI from "openai";
import dotenv from "dotenv";
dotenv.config();

const openai = new OpenAI({
  baseURL: "https://openrouter.ai/api/v1",
  apiKey: process.env.OPEN_ROUTE_API_KEY,
});

const tools: OpenAI.Chat.ChatCompletionTool[] = [
  {
    type: "function",
    function: {
      name: "getClientHistory",
      description: "Récupère l'historique des transactions d'un client",
      parameters: {
        type: "object",
        properties: {
          clientId: {
            type: "string",
            description: "L'identifiant d'un client",
          },
        },
        required: ["clientId"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "checkBlacklist",
      description: "Vérifie si un pays ou une IP est blacklisté",
      parameters: {
        type: "object",
        properties: {
          value: {
            type: "string",
            description: "Le pays ou l'IP à vérifier",
          },
        },
        required: ["value"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "calculateDistance",
      description: "Calcule la distance entre deux villes",
      parameters: {
        type: "object",
        properties: {
          city1: {
            type: "string",
            description: "Première ville",
          },
          city2: {
            type: "string",
            description: "Deuxième ville",
          },
        },
        required: ["city1", "city2"],
      },
    },
  },
];

function executeTool(name: string, args: Record<string, string>): string {
  switch (name) {
    case "getClientHistory":
      return JSON.stringify({
        clientId: args.clientId,
        transactions: [
          { montant: 45, pays: "France", ville: "Paris" },
          { montant: 80, pays: "France", ville: "Lyon" },
          { montant: 30, pays: "France", ville: "Paris" },
        ],
        moyenneMontant: 52,
        paysHabituels: ["France"],
      });

    case "checkBlacklist":
      const blacklist = ["Nigeria", "192.168.1.1", "North Korea"];
      const isBlacklisted = blacklist.includes(args.value);
      return JSON.stringify({
        value: args.value,
        blacklisted: isBlacklisted,
        reason: isBlacklisted ? "Pays à haut risque de fraude" : null,
      });

    case "calculateDistance":
      const distances: Record<string, number> = {
        "Paris-Nigeria": 4800,
        "Paris-Lagos": 4800,
        "Paris-Lyon": 465,
        "Paris-Madrid": 1270,
      };
      const key1 = `${args.city1}-${args.city2}`;
      const key2 = `${args.city2}-${args.city1}`;
      const distance = distances[key1] ?? distances[key2] ?? null;

      if (!distance) {
        return JSON.stringify({
          city1: args.city1,
          city2: args.city2,
          distanceKm: "inconnue — villes non répertoriées",
          note: "Distance non calculable avec les données disponibles",
        });
      }
      
      return JSON.stringify({
        city1: args.city1,
        city2: args.city2,
        distanceKm: distance,
        tempsMinimumAvion: Math.round(distance / 800) + "h",
      });
    default:
      return JSON.stringify({ error: "Tool inconnue" });
  }
}

export async function analyzeTransaction(transaction: string): Promise<string> {
  const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [
    {
      role: "system",
      content: `Tu es un agent de détection de fraude expert. Tu as accès à des outils pour vérifier les informations. Utilise-les pour analyser chaque transaction en pr
            profondeur. Réponds toujours avec :
            - VERDICT : SUSPECT ou NORMAL
            - RAISON : explication détaillé
            - CONFIANCE : pourcentage`,
    },
    {
      role: "user",
      content: transaction,
    },
  ];

  while (true) {
    const response = await openai.chat.completions.create({
      model: "nvidia/nemotron-3-super-120b-a12b:free",
      messages,
      tools,
      tool_choice: "auto",
    });

    const message = response.choices[0].message;
    messages.push(message);

    if (message.tool_calls && message.tool_calls.length > 0) {
      console.log(
        `\n🔧 L'agent appelle ${message.tool_calls.length} tool(s)...`,
      );

      for (const toolCall of message.tool_calls) {
        if (toolCall.type !== "function") continue;

        const args = JSON.parse(toolCall.function.arguments);
        console.log(`   → ${toolCall.function.name}(${JSON.stringify(args)})`);

        const result = executeTool(toolCall.function.name, args);

        messages.push({
          role: "tool",
          tool_call_id: toolCall.id,
          content: result,
        });
      }
    } else {
      return message.content ?? "Pas de réponse";
    }
  }
}
