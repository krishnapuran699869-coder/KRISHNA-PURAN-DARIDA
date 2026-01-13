
export type Language = 'en' | 'hi';
export type AspectRatio = '1:1' | '9:16' | '16:9';

export interface TrendingTopic {
  id: string;
  en: string;
  hi: string;
  priority: number;
  date: string;
}

export interface MemeResult {
  imageUrl: string;
  caption: string;
  hashtags: string[];
  description: string;
  language: Language;
  ratio: AspectRatio;
}

export enum MemeStyle {
  FUNNY = 'Funny',
  CARTOON = 'Cartoon',
  REALISTIC = 'Realistic',
  SAVAGE = 'Savage Meme'
}

export enum MemeTone {
  FUNNY = 'Funny',
  SARCASTIC = 'Sarcastic',
  SAVAGE = 'Savage'
}
