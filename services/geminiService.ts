
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export async function getDepartmentHint(departmentName: string, capitalName: string): Promise<string> {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `Donne un indice court (une phrase) pour deviner le département français de ${departmentName} sans citer son nom ni celui de sa préfecture (${capitalName}). L'indice doit être lié à la géographie, l'histoire ou la culture locale.`,
    });
    return response.text || "Pas d'indice disponible.";
  } catch (error) {
    console.error("Gemini hint error:", error);
    return "Désolé, je ne peux pas donner d'indice pour le moment.";
  }
}

export async function getDepartmentFunFact(departmentName: string): Promise<string> {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `Donne une anecdote amusante ou un fait insolite sur le département de ${departmentName}. Maximum 2 phrases.`,
    });
    return response.text || "";
  } catch (error) {
    return "";
  }
}
