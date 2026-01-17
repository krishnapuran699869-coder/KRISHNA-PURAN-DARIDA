
import { GoogleGenAI, Type } from "@google/genai";
import { Language, MemeStyle, MemeTone, AspectRatio } from "../types";

export const generateMemeContent = async (
  topic: string, 
  lang: Language, 
  style: MemeStyle, 
  tone: MemeTone,
  ratio: AspectRatio
) => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const model = 'gemini-3-flash-preview';
  
  const prompt = `
    Generate viral social media meme metadata for the topic: "${topic}".
    Output Format: ${ratio} aspect ratio.
    Output Language: ${lang === 'en' ? 'STRICTLY English' : 'STRICTLY Hindi (Devanagari script)'}.
    Meme Style: ${style}.
    Tone: ${tone}.
    
    Tasks:
    1. imagePrompt: A detailed visual prompt (in English) for an AI image generator to create a background image optimized for a ${ratio} orientation. Avoid text in the image.
    2. caption: One punchy, viral meme caption in ${lang === 'en' ? 'English' : 'Hindi'}. This will be placed in a white box above the image.
    3. hashtags: 5 trending viral hashtags.
    4. socialDescription: A short, engaging social media description (max 15 words) in ${lang === 'en' ? 'English' : 'Hindi'}.
    
    Return ONLY JSON.
  `;

  const response = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          imagePrompt: { type: Type.STRING },
          caption: { type: Type.STRING },
          hashtags: { 
            type: Type.ARRAY,
            items: { type: Type.STRING }
          },
          socialDescription: { type: Type.STRING }
        },
        required: ["imagePrompt", "caption", "hashtags", "socialDescription"]
      }
    }
  });

  return JSON.parse(response.text);
};

export const generateMemeImage = async (prompt: string, ratio: AspectRatio) => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash-image',
    contents: {
      parts: [{ text: `A high-quality, meme-style viral background image with NO TEXT: ${prompt}` }]
    },
    config: {
        imageConfig: {
            aspectRatio: ratio
        }
    }
  });

  for (const part of response.candidates?.[0]?.content?.parts || []) {
    if (part.inlineData) {
      return `data:image/png;base64,${part.inlineData.data}`;
    }
  }
  return null;
};
