import { GoogleGenAI, Type } from "@google/genai";
import { addHours, addMinutes, addDays, parse } from "date-fns";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY as string });

export interface ParsedReminder {
  task: string;
  time: Date;
  priority: 'low' | 'medium' | 'high';
}

export async function parseReminderText(input: string): Promise<ParsedReminder | null> {
  const now = new Date();
  
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `Parse this reminder request: "${input}". 
               Current time: ${now.toISOString()}. 
               Respond with a JSON object containing 'task', 'time' (ISO string), and 'priority' ('low', 'medium', or 'high' based on context or explicit urgency).
               If the request is not a reminder, return null.`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          task: { type: Type.STRING, description: "The task to be reminded of" },
          time: { type: Type.STRING, description: "The ISO string of the scheduled time" },
          priority: { type: Type.STRING, enum: ["low", "medium", "high"], description: "The urgency of the task" }
        },
        required: ["task", "time", "priority"]
      }
    }
  });

  try {
    const data = JSON.parse(response.text);
    return {
      task: data.task,
      time: new Date(data.time),
      priority: data.priority as 'low' | 'medium' | 'high'
    };
  } catch (e) {
    console.error("Failed to parse Gemini response", e);
    return null;
  }
}

