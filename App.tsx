
import React, { useState, useEffect, useRef } from 'react';
import { GoogleGenAI, Type } from "@google/genai";

// --- Types & Constants ---
type Language = 'en' | 'hi';
type AspectRatio = '1:1' | '9:16' | '16:9';
type MemeTone = 'Funny' | 'Sarcastic' | 'Savage';

const ALL_CATEGORIES = [
  'EDUCATION', 'LOVE', 'RELATION', 'SAD', 'FUNNY', 'POLITICS', 
  'BOLLYWOOD', 'HOLLYWOOD', 'CELEBRITIES', 'TECH', 
  'SOCIAL MEDIA', 'FAMILY', 'DAY LIFE', 'WORK', 'JOB'
] as const;

type Category = typeof ALL_CATEGORIES[number];

interface TrendingTopic {
  id: string;
  en: string;
  hi: string;
  category: Category;
  intensity: string;
}

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });

const discoverDailyTrends = async (lang: Language): Promise<TrendingTopic[]> => {
  const model = 'gemini-3-flash-preview';
  const prompt = `Search for the most viral Gen Z and Millennial trends right now across: ${ALL_CATEGORIES.join(', ')}.
    Focus on "Internet Culture", "Viral Slang", and "Relatable Struggles".
    For each, provide:
    1. en: English title
    2. hi: Hindi translation in Devanagari script
    3. category: Pick from the list
    4. intensity: 'Viral' or 'Exploding'
    Output JSON.`;

  const response = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      tools: [{ googleSearch: {} }],
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            en: { type: Type.STRING },
            hi: { type: Type.STRING },
            category: { type: Type.STRING },
            intensity: { type: Type.STRING }
          },
          required: ["en", "hi", "category", "intensity"]
        }
      }
    }
  });

  try {
    return JSON.parse(response.text);
  } catch (e) {
    return [];
  }
};

const generateMemeContent = async (topic: string, lang: Language, ratio: AspectRatio, tone: MemeTone) => {
  const model = 'gemini-3-flash-preview';
  
  const langRequirement = lang === 'en' 
    ? "STRICTLY USE ENGLISH ONLY." 
    : "STRICTLY USE HINDI (DEVANAGARI SCRIPT).";

  const prompt = `Create a viral social media meme for: "${topic}".
    Target Language: ${lang === 'en' ? 'English' : 'Hindi'}. 
    Meme Tone: ${tone}.
    Requirement: ${langRequirement}
    
    STYLE: Classic "Desi" Meme. The caption should be descriptive (like a scenario or dialogue). 
    Example: "Mummy: [dialogue]... Me: [reaction]". 
    - caption: A multi-sentence relatable scenario in ${lang === 'en' ? 'English' : 'Hindi'}. Use newlines if it's a dialogue. Max 30 words.
    - imagePrompt: Describe a high-quality, cinematic, realistic scene (in English) that visually represents the irony or emotion of the caption. For Hindi memes, make the setting Indian/Desi for maximum relatability. NO TEXT IN IMAGE.
    - socialDescription: 1-sentence wit.
    - hashtags: 5 viral tags.
    
    Return JSON. Ensure NO English script if language is Hindi.`;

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
          hashtags: { type: Type.ARRAY, items: { type: Type.STRING } },
          socialDescription: { type: Type.STRING }
        },
        required: ["imagePrompt", "caption", "hashtags", "socialDescription"]
      }
    }
  });
  return JSON.parse(response.text);
};

const generateMemeImage = async (prompt: string, ratio: AspectRatio) => {
  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash-image',
    contents: { parts: [{ text: `High-quality cinematic photography, hyper-realistic, detailed lighting, emotional facial expressions, viral aesthetics: ${prompt}` }] },
    config: { imageConfig: { aspectRatio: ratio } }
  });
  const part = response.candidates?.[0]?.content?.parts.find(p => p.inlineData);
  return part ? `data:image/png;base64,${part.inlineData.data}` : null;
};

const App: React.FC = () => {
  const [language, setLanguage] = useState<Language | null>(null);
  const [activeTab, setActiveTab] = useState('home');
  const [loading, setLoading] = useState(false);
  const [trendLoading, setTrendLoading] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<Category | 'ALL'>('ALL');
  const [selectedRatio, setSelectedRatio] = useState<AspectRatio>('1:1');
  const [selectedTone, setSelectedTone] = useState<MemeTone>('Funny');
  const [generatedMeme, setGeneratedMeme] = useState<any>(null);
  const [trending, setTrending] = useState<TrendingTopic[]>([]);
  const [editText, setEditText] = useState('');
  const [darkTheme, setDarkTheme] = useState(true);
  
  // Ref for auto-resizing textarea
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (language) handleRefreshTrends();
  }, [language]);

  // Effect to auto-resize textarea
  useEffect(() => {
    if (activeTab === 'preview' && textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = textareaRef.current.scrollHeight + 'px';
    }
  }, [editText, activeTab]);

  const handleRefreshTrends = async () => {
    setTrendLoading(true);
    const newTrends = await discoverDailyTrends(language!);
    if (newTrends.length > 0) setTrending(newTrends);
    setTrendLoading(false);
  };

  const handleGenerate = async (topic: string) => {
    setLoading(true);
    try {
      const content = await generateMemeContent(topic, language!, selectedRatio, selectedTone);
      const imageUrl = await generateMemeImage(content.imagePrompt, selectedRatio);
      if (imageUrl) {
        setGeneratedMeme({ 
          ...content, 
          url: imageUrl, 
          ratio: selectedRatio, 
          memeLang: language,
          tone: selectedTone 
        });
        setEditText(content.caption);
        setActiveTab('preview');
      }
    } catch (err) {
      alert("AI is busy. Try again!");
    } finally {
      setLoading(false);
    }
  };

  const handleMagicGenerate = () => {
    let list = trending;
    if (selectedCategory !== 'ALL') {
      list = trending.filter(t => t.category === selectedCategory);
    }
    if (list.length > 0) {
      const random = list[Math.floor(Math.random() * list.length)];
      handleGenerate(language === 'en' ? random.en : random.hi);
    } else {
      handleGenerate(`${selectedCategory === 'ALL' ? 'Main Character' : selectedCategory} vibes`);
    }
  };

  const handleDownload = async () => {
    if (!generatedMeme) return;
    setLoading(true);
    try {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      const img = new Image();
      img.src = generatedMeme.url;
      img.crossOrigin = "anonymous";
      
      await new Promise((resolve) => { img.onload = resolve; });

      const imgW = 1080;
      const imgH = generatedMeme.ratio === '9:16' ? 1920 : (generatedMeme.ratio === '16:9' ? 608 : 1080);
      
      const fontSize = 52;
      const padding = 60;
      const lineHeight = fontSize * 1.4;
      
      // Advanced Text Wrapping handling newlines
      const testCtx = canvas.getContext('2d')!;
      // Ensure font is loaded, use standard fallback
      testCtx.font = `700 ${fontSize}px "Noto Sans Devanagari", "Inter", sans-serif`;

      const paragraphs = editText.split('\n');
      const lines: string[] = [];

      paragraphs.forEach(paragraph => {
        const words = paragraph.split(' ');
        let currentLine = '';

        words.forEach(word => {
          const testLine = currentLine + word + ' ';
          const metrics = testCtx.measureText(testLine);
          if (metrics.width > (imgW - padding * 2)) {
            lines.push(currentLine.trim());
            currentLine = word + ' ';
          } else {
            currentLine = testLine;
          }
        });
        lines.push(currentLine.trim());
      });

      // Calculate header height based on total lines
      // Add extra padding for aesthetics
      const textBlockHeight = lines.length * lineHeight;
      const headerH = textBlockHeight + (padding * 2);
      
      canvas.width = imgW;
      canvas.height = imgH + headerH;

      if (!ctx) return;
      
      // Draw white background for text
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, headerH);
      
      // Draw Text
      ctx.fillStyle = '#000000';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top'; // Easier positioning
      ctx.font = `700 ${fontSize}px "Noto Sans Devanagari", "Inter", sans-serif`;
      
      let currentY = padding;
      lines.forEach((line) => {
        ctx.fillText(line, canvas.width / 2, currentY);
        currentY += lineHeight;
      });

      // Draw Image
      ctx.drawImage(img, 0, headerH, imgW, imgH);

      const link = document.createElement('a');
      link.download = `desi-meme-${generatedMeme.tone}-${Date.now()}.png`;
      link.href = canvas.toDataURL('image/png', 1.0);
      link.click();
    } catch (e) {
      console.error(e);
      alert("Download failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={`flex flex-col h-screen ${darkTheme ? 'bg-[#0a0a0c] text-white' : 'bg-[#f8f9fa] text-black'} overflow-hidden transition-colors duration-500`}>
      <header className="px-6 py-5 flex justify-between items-center border-b border-white/5 backdrop-blur-xl z-[100]">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 neo-gradient rounded-full flex items-center justify-center shadow-lg"><i className="fa-solid fa-wand-sparkles text-white text-[10px]"></i></div>
          <span className="font-black italic tracking-tighter text-lg uppercase">AuraGen</span>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setDarkTheme(!darkTheme)} className="w-9 h-9 rounded-full glass-card flex items-center justify-center">
            <i className={`fa-solid ${darkTheme ? 'fa-sun text-yellow-400' : 'fa-moon text-blue-400'}`}></i>
          </button>
          {language && (
            <button onClick={() => { setLanguage(language === 'en' ? 'hi' : 'en'); setActiveTab('home'); }} className="px-4 py-1 rounded-full border border-current text-[10px] font-black uppercase transition-all hover:bg-white hover:text-black">
              {language === 'en' ? 'ENGLISH' : 'हिन्दी'}
            </button>
          )}
        </div>
      </header>

      {!language ? (
        <div className="flex-1 flex flex-col items-center justify-center p-10 space-y-4 animate-fadeIn">
          <h2 className="text-4xl font-black italic tracking-tighter text-center mb-8">SELECT LANGUAGE</h2>
          <button onClick={() => setLanguage('en')} className="w-full max-w-xs p-6 glass-card rounded-3xl font-black flex justify-between items-center hover:scale-105 transition-all">
            ENGLISH ⚡
          </button>
          <button onClick={() => setLanguage('hi')} className="w-full max-w-xs p-6 glass-card rounded-3xl font-black flex justify-between items-center hover:scale-105 transition-all font-hi">
            हिन्दी 💖
          </button>
        </div>
      ) : (
        <main className="flex-1 overflow-y-auto px-5 py-6 pb-28">
          {activeTab === 'home' && (
            <div className="space-y-8 animate-fadeIn">
              <div onClick={handleMagicGenerate} className="p-10 rounded-[3rem] neo-gradient shadow-2xl flex flex-col items-center text-center gap-4 cursor-pointer active:scale-95 transition-all relative overflow-hidden group">
                <div className="absolute top-0 left-0 w-full h-full bg-white/5 group-hover:bg-white/10 transition-colors"></div>
                <h3 className="text-3xl font-black italic tracking-tighter text-white uppercase leading-none">Magic Auto-Gen</h3>
                <p className="text-white/80 text-[10px] font-bold tracking-[0.3em] uppercase">
                  {language === 'en' ? 'GENERATE DESI VIBES' : 'देसी वाइब्स जनरेट करें'}
                </p>
                <div className="w-14 h-14 bg-white text-purple-600 rounded-full flex items-center justify-center shadow-2xl group-hover:scale-110 transition-transform"><i className="fa-solid fa-bolt text-xl"></i></div>
              </div>

              <div className="space-y-3">
                <h4 className="text-[10px] font-black opacity-40 uppercase tracking-[0.2em] px-1">Meme Tone</h4>
                <div className="grid grid-cols-3 gap-2 bg-white/5 p-1.5 rounded-2xl border border-white/5">
                  {(['Funny', 'Sarcastic', 'Savage'] as MemeTone[]).map(tone => (
                    <button key={tone} onClick={() => setSelectedTone(tone)} className={`py-3 rounded-xl text-[10px] font-black transition-all flex flex-col items-center gap-1 ${selectedTone === tone ? 'bg-purple-600 text-white shadow-lg scale-[1.05]' : 'opacity-40'}`}>
                      {tone === 'Funny' ? '😂' : tone === 'Sarcastic' ? '🙄' : '💀'}
                      {tone.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="text-[10px] font-black opacity-40 uppercase tracking-[0.2em] px-1">Choose Format</h4>
                <div className="grid grid-cols-3 gap-2 bg-white/5 p-1.5 rounded-2xl border border-white/5">
                  {(['1:1', '9:16', '16:9'] as AspectRatio[]).map(r => (
                    <button key={r} onClick={() => setSelectedRatio(r)} className={`py-3 rounded-xl text-[10px] font-black transition-all ${selectedRatio === r ? 'bg-white text-black shadow-lg scale-[1.02]' : 'opacity-40'}`}>
                      {r === '1:1' ? 'SQUARE' : r === '9:16' ? 'PORTRAIT' : 'LANDSCAPE'}
                      <div className="text-[8px] opacity-40">{r}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex justify-between items-center px-1">
                   <h4 className="text-[10px] font-black opacity-40 uppercase tracking-[0.2em]">Live Trends</h4>
                   <button onClick={handleRefreshTrends} className={`text-blue-500 text-[10px] font-bold ${trendLoading ? 'animate-spin' : ''}`}><i className="fa-solid fa-sync"></i></button>
                </div>
                {trending.length > 0 ? (selectedCategory === 'ALL' ? trending : trending.filter(t => t.category === selectedCategory)).map(t => (
                  <div key={t.id} onClick={() => handleGenerate(language === 'en' ? t.en : t.hi)} className="glass-card p-5 rounded-[2rem] flex justify-between items-center hover:bg-white/5 group cursor-pointer transition-all">
                    <div className="flex flex-col">
                      <span className="text-[8px] font-black text-blue-400 uppercase tracking-widest mb-1">{t.category}</span>
                      <span className={`font-bold text-lg leading-tight ${language === 'hi' ? 'font-hi' : ''}`}>
                        {language === 'en' ? t.en : t.hi}
                      </span>
                    </div>
                    <span className="text-[8px] font-black bg-white/5 px-3 py-1.5 rounded-full uppercase border border-white/5">{t.intensity}</span>
                  </div>
                )) : (
                    <div className="text-center py-20 opacity-20 italic">Scanning vibes...</div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'preview' && generatedMeme && (
            <div className="animate-slideUp space-y-8 max-w-sm mx-auto">
              <div className="flex justify-center gap-3">
                 <div className="bg-blue-500/10 border border-blue-500/20 px-3 py-1 rounded-full text-[9px] font-black text-blue-400 uppercase tracking-widest">
                   FORMAT: {generatedMeme.ratio}
                 </div>
                 <div className="bg-purple-500/10 border border-purple-500/20 px-3 py-1 rounded-full text-[9px] font-black text-purple-400 uppercase tracking-widest">
                   STYLE: DESI CLASSIC
                 </div>
              </div>

              {/* Meme Preview Card */}
              <div className="bg-white rounded-[1.5rem] overflow-hidden shadow-4xl border-[4px] border-white transition-all hover:scale-[1.01]">
                <div className="bg-white p-6 w-full flex items-center justify-center text-center">
                   <textarea 
                    ref={textareaRef}
                    value={editText} 
                    onChange={(e) => setEditText(e.target.value)}
                    className={`w-full text-black font-bold text-xl md:text-2xl leading-tight text-center border-none bg-transparent resize-none focus:outline-none overflow-hidden ${language === 'hi' ? 'font-hi' : ''}`}
                    placeholder="Enter meme text..."
                    rows={1}
                   />
                </div>
                <div className={`relative bg-zinc-100 flex items-center justify-center overflow-hidden ${generatedMeme.ratio === '9:16' ? 'aspect-[9/16]' : generatedMeme.ratio === '16:9' ? 'aspect-[16/9]' : 'aspect-square'}`}>
                  <img src={generatedMeme.url} className="w-full h-full object-cover" alt="Meme" />
                </div>
              </div>

              <div className="space-y-4">
                <button onClick={handleDownload} className="w-full neo-gradient p-6 rounded-[2rem] font-black text-xl shadow-2xl active:scale-95 transition-all flex items-center justify-center gap-3">
                  <i className="fa-solid fa-cloud-arrow-down"></i> SAVE DESI MEME
                </button>
                <div className="glass-card p-6 rounded-3xl space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-[9px] font-black opacity-40 uppercase">Caption Copy</span>
                    <button onClick={() => {
                        navigator.clipboard.writeText(`${generatedMeme.socialDescription} ${generatedMeme.hashtags.join(' ')}`);
                        alert("Copied!");
                    }} className="text-blue-500 text-xs"><i className="fa-solid fa-copy"></i></button>
                  </div>
                  <p className={`text-sm italic font-medium opacity-80 ${generatedMeme.memeLang === 'hi' ? 'font-hi' : ''}`}>
                    "{generatedMeme.socialDescription}"
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {generatedMeme.hashtags.map((h: string) => <span key={h} className="text-[9px] font-black text-blue-400 bg-blue-500/10 px-2 py-1 rounded-md">#{h.replace('#','')}</span>)}
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      )}

      {loading && (
        <div className="fixed inset-0 bg-black/95 backdrop-blur-xl z-[1000] flex flex-col items-center justify-center text-center p-10 animate-fadeIn">
          <div className="w-20 h-20 border-4 border-white/5 border-t-blue-500 rounded-full animate-spin"></div>
          <h3 className="text-2xl font-black italic mt-8 uppercase tracking-tighter text-white">
            {language === 'hi' ? 'देसी वाइब्स लोड हो रही हैं...' : 'BOOSTING AURA...'}
          </h3>
          <p className="text-[10px] font-bold opacity-40 uppercase tracking-[0.5em] mt-2">
             Style: White Header • Format: {selectedRatio}
          </p>
        </div>
      )}

      {language && (
        <nav className="fixed bottom-0 left-0 right-0 h-20 bg-inherit/90 backdrop-blur-3xl border-t border-white/5 flex justify-around items-center px-6 z-[500]">
          {[
            { id: 'home', icon: 'fa-fire', label: 'TRENDS' },
            { id: 'preview', icon: 'fa-sparkles', label: 'AURA' },
            { id: 'profile', icon: 'fa-id-card', label: 'PROFILE' }
          ].map(t => (
            <button key={t.id} onClick={() => setActiveTab(t.id)} className={`flex flex-col items-center gap-1 transition-all ${activeTab === t.id ? 'text-blue-500 -translate-y-1' : 'opacity-30'}`}>
              <i className={`fa-solid ${t.icon} text-lg`}></i>
              <span className="text-[8px] font-black uppercase tracking-widest">{t.label}</span>
            </button>
          ))}
        </nav>
      )}
    </div>
  );
};

export default App;
