
import React, { useState, useEffect, useRef } from 'react';
import { GoogleGenAI, Type } from "@google/genai";

// --- Types & Constants ---
type Language = 'en' | 'hi';
type AspectRatio = '1:1' | '9:16' | '16:9';
type MemeTone = 'Funny' | 'Sarcastic' | 'Savage' | 'Friend' | 'Love' | 'Relation' | 'Family' | 'Wife' | 'Film' | 'Student' | 'Exam';

const ALL_CATEGORIES = [
  'EDUCATION', 'LOVE', 'RELATION', 'SAD', 'FUNNY', 'POLITICS', 
  'BOLLYWOOD', 'HOLLYWOOD', 'CELEBRITIES', 'TECH', 
  'SOCIAL MEDIA', 'FAMILY', 'DAY LIFE', 'WORK', 'JOB'
] as const;

const MEME_TONES: { tone: MemeTone; emoji: string }[] = [
  { tone: 'Funny', emoji: '😂' },
  { tone: 'Sarcastic', emoji: '🙄' },
  { tone: 'Savage', emoji: '💀' },
  { tone: 'Friend', emoji: '🤝' },
  { tone: 'Love', emoji: '❤️' },
  { tone: 'Relation', emoji: '👩‍❤️‍👨' },
  { tone: 'Family', emoji: '🏠' },
  { tone: 'Wife', emoji: '👰' },
  { tone: 'Film', emoji: '🎬' },
  { tone: 'Student', emoji: '🎒' },
  { tone: 'Exam', emoji: '✍️' },
];

type Category = typeof ALL_CATEGORIES[number];

interface TrendingTopic {
  id: string;
  en: string;
  hi: string;
  category: Category;
  intensity: string;
}

interface SavedMeme {
  id: string;
  url: string;
  caption: string;
  hashtags: string[];
  timestamp: number;
  ratio: AspectRatio;
}

const discoverDailyTrends = async (lang: Language): Promise<TrendingTopic[]> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const model = 'gemini-3-flash-preview'; // Using flash for speed to avoid Vercel timeouts
  const prompt = `Search for the most viral Gen Z and Millennial trends right now across: ${ALL_CATEGORIES.join(', ')}.
    Focus on "Internet Culture", "Viral Slang", and "Relatable Struggles".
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
    return JSON.parse(response.text || '[]');
  } catch (e) {
    return [];
  }
};

const generateMemeContent = async (topic: string, lang: Language, ratio: AspectRatio, tone: MemeTone) => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const model = 'gemini-3-flash-preview';
  
  const prompt = `Create a viral social media meme for: "${topic}".
    Language: ${lang === 'en' ? 'English' : 'Hindi'}. 
    Tone: ${tone}.
    Requirement: ${lang === 'hi' ? 'Devanagari script only' : 'English text only'}.
    
    STYLE: Classic "Desi" Meme white box style.
    Return JSON with fields: imagePrompt (English description for AI), caption (The meme text), socialDescription (A wit post caption), hashtags (5 tags).`;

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
  return JSON.parse(response.text || '{}');
};

const generateMemeImage = async (prompt: string, ratio: AspectRatio) => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash-image', // Native image generation is faster than multimodal models
    contents: { parts: [{ text: `Photography, realistic, high quality, cinematic lighting: ${prompt}` }] },
    config: { 
      imageConfig: { 
        aspectRatio: ratio
      } 
    }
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
  const [savedMemes, setSavedMemes] = useState<SavedMeme[]>([]);
  
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const history = localStorage.getItem('aura_history');
    if (history) setSavedMemes(JSON.parse(history));
  }, []);

  useEffect(() => {
    if (language) {
      handleRefreshTrends().catch(console.error);
    }
  }, [language]);

  useEffect(() => {
    if (activeTab === 'preview' && textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = textareaRef.current.scrollHeight + 'px';
    }
  }, [editText, activeTab]);

  const handleRefreshTrends = async () => {
    if (!language) return;
    setTrendLoading(true);
    try {
      const newTrends = await discoverDailyTrends(language);
      if (newTrends && newTrends.length > 0) setTrending(newTrends);
    } catch (e) {
      console.error("Trend Refresh Error:", e);
    } finally {
      setTrendLoading(false);
    }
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
        
        const newMeme: SavedMeme = {
          id: Date.now().toString(),
          url: imageUrl,
          caption: content.caption,
          hashtags: content.hashtags || [],
          timestamp: Date.now(),
          ratio: selectedRatio
        };
        const updated = [newMeme, ...savedMemes].slice(0, 20);
        setSavedMemes(updated);
        localStorage.setItem('aura_history', JSON.stringify(updated));
      }
    } catch (err: any) {
      console.error("Generation Error:", err);
      alert(`AI is currently under heavy load or restricted. Please wait 10 seconds and try again.`);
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
      handleGenerate(`${selectedTone} vibes in Daily Life`);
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
      
      await new Promise((resolve, reject) => { 
        img.onload = resolve; 
        img.onerror = reject;
      });

      const imgW = 2048; 
      const aspect = generatedMeme.ratio === '9:16' ? 16/9 : (generatedMeme.ratio === '16:9' ? 9/16 : 1);
      const imgH = imgW * aspect;
      
      const fontSize = 80; 
      const padding = 100;
      const lineHeight = fontSize * 1.5;
      
      const testCtx = canvas.getContext('2d')!;
      testCtx.font = `700 ${fontSize}px "Noto Sans Devanagari", "Inter", sans-serif`;

      const paragraphs = editText.split('\n');
      const lines: string[] = [];

      paragraphs.forEach(paragraph => {
        const words = paragraph.split(/\s+/);
        let currentLine = '';

        words.forEach(word => {
          const testLine = currentLine + (currentLine ? ' ' : '') + word;
          const metrics = testCtx.measureText(testLine);
          if (metrics.width > (imgW - padding * 2)) {
            lines.push(currentLine);
            currentLine = word;
          } else {
            currentLine = testLine;
          }
        });
        if (currentLine) lines.push(currentLine);
      });

      const textBlockHeight = lines.length * lineHeight;
      const headerH = textBlockHeight + (padding * 2);
      
      canvas.width = imgW;
      canvas.height = imgH + headerH;

      if (!ctx) return;
      
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, headerH);
      
      ctx.fillStyle = '#000000';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top'; 
      ctx.font = `700 ${fontSize}px "Noto Sans Devanagari", "Inter", sans-serif`;
      
      let currentY = padding;
      lines.forEach((line) => {
        ctx.fillText(line, canvas.width / 2, currentY);
        currentY += lineHeight;
      });

      ctx.drawImage(img, 0, headerH, imgW, imgH);

      const link = document.createElement('a');
      link.download = `aura-meme-${Date.now()}.png`;
      link.href = canvas.toDataURL('image/png', 1.0);
      link.click();
    } catch (e) {
      console.error(e);
      alert("Download failed.");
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
          <h2 className="text-4xl font-black italic tracking-tighter text-center mb-8 uppercase">Aura Meme Generator</h2>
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
                  {language === 'en' ? `GENERATE ${selectedTone} MEME` : `${selectedTone} मीम बनाएँ`}
                </p>
                <div className="w-14 h-14 bg-white text-purple-600 rounded-full flex items-center justify-center shadow-2xl group-hover:scale-110 transition-transform"><i className="fa-solid fa-bolt text-xl"></i></div>
              </div>

              <div className="space-y-3">
                <h4 className="text-[10px] font-black opacity-40 uppercase tracking-[0.2em] px-1">Choose Meme Mood</h4>
                <div className="flex overflow-x-auto gap-3 pb-4 no-scrollbar">
                  {MEME_TONES.map(({ tone, emoji }) => (
                    <button 
                      key={tone} 
                      onClick={() => setSelectedTone(tone)} 
                      className={`flex-shrink-0 px-6 py-4 rounded-2xl text-[10px] font-black transition-all flex flex-col items-center gap-2 border ${selectedTone === tone ? 'bg-purple-600 border-purple-400 text-white shadow-lg scale-105' : 'bg-white/5 border-white/5 opacity-50'}`}
                    >
                      <span className="text-xl">{emoji}</span>
                      {tone.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="text-[10px] font-black opacity-40 uppercase tracking-[0.2em] px-1">Select Size</h4>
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
                   <h4 className="text-[10px] font-black opacity-40 uppercase tracking-[0.2em]">Live Viral Trends</h4>
                   <button onClick={handleRefreshTrends} className={`text-blue-500 text-[10px] font-bold ${trendLoading ? 'animate-spin' : ''}`}><i className="fa-solid fa-sync"></i></button>
                </div>
                {trending.length > 0 ? trending.map(t => (
                  <div key={t.id} onClick={() => handleGenerate(language === 'en' ? t.en : t.hi)} className="glass-card p-5 rounded-[2rem] flex justify-between items-center hover:bg-white/5 group cursor-pointer transition-all border border-white/5">
                    <div className="flex flex-col">
                      <span className="text-[8px] font-black text-blue-400 uppercase tracking-widest mb-1">{t.category}</span>
                      <span className={`font-bold text-lg leading-tight ${language === 'hi' ? 'font-hi' : ''}`}>
                        {language === 'en' ? t.en : t.hi}
                      </span>
                    </div>
                    <span className="text-[8px] font-black bg-white/5 px-3 py-1.5 rounded-full uppercase border border-white/10">{t.intensity}</span>
                  </div>
                )) : (
                    <div className="text-center py-20 opacity-20 italic uppercase tracking-widest text-xs">Scanning internet vibes...</div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'preview' && generatedMeme && (
            <div className="animate-slideUp space-y-8 max-w-sm mx-auto">
              <div className="bg-white rounded-[1.5rem] overflow-hidden shadow-4xl border-[4px] border-white transition-all relative">
                <div className="absolute top-2 right-2 z-10">
                   <span className="bg-black/80 text-white text-[8px] font-black px-2 py-1 rounded-full border border-white/20 backdrop-blur-md">
                     SIZE: {generatedMeme.ratio}
                   </span>
                </div>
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
                <div className="glass-card p-5 rounded-3xl border border-white/5">
                  <div className="flex justify-between items-center mb-3">
                    <h4 className="text-[10px] font-black opacity-40 uppercase tracking-widest">Auto Post Caption</h4>
                    <span className="text-[8px] font-black opacity-40 px-2 py-0.5 border border-white/10 rounded uppercase tracking-widest">{generatedMeme.ratio} Layout</span>
                  </div>
                  <p className="text-sm font-medium leading-relaxed italic">{generatedMeme.socialDescription}</p>
                  <div className="flex flex-wrap gap-2 mt-4">
                    {generatedMeme.hashtags?.map((tag: string) => (
                      <span key={tag} className="text-blue-400 text-[10px] font-bold">{tag}</span>
                    ))}
                  </div>
                </div>
                
                <div className="flex gap-2">
                  <button onClick={handleDownload} className="flex-1 neo-gradient p-6 rounded-[2rem] font-black text-xl shadow-2xl active:scale-95 transition-all flex items-center justify-center gap-3">
                    <i className="fa-solid fa-cloud-arrow-down"></i> SAVE
                  </button>
                  <button onClick={() => setActiveTab('home')} className="p-6 bg-white/5 border border-white/10 rounded-[2rem] font-black text-xl active:scale-95 transition-all">
                    <i className="fa-solid fa-rotate-left"></i>
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'profile' && (
            <div className="space-y-8 animate-fadeIn">
              <div className="flex items-center gap-4">
                <div className="w-20 h-20 rounded-full neo-gradient p-1">
                  <div className="w-full h-full rounded-full bg-slate-900 flex items-center justify-center">
                    <i className="fa-solid fa-user-astronaut text-3xl text-blue-400"></i>
                  </div>
                </div>
                <div>
                  <h2 className="text-2xl font-black italic uppercase tracking-tighter">Meme Lord</h2>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="bg-blue-500 text-[8px] font-black px-2 py-0.5 rounded uppercase">PREMIUM</span>
                    <span className="text-[10px] opacity-40 font-bold uppercase tracking-widest">Aura: 100%</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="glass-card p-6 rounded-3xl border border-white/5">
                  <p className="text-[9px] font-black opacity-40 uppercase tracking-widest mb-1">Generated</p>
                  <h3 className="text-2xl font-black">{savedMemes.length}</h3>
                </div>
                <div className="glass-card p-6 rounded-3xl border border-white/5">
                  <p className="text-[9px] font-black opacity-40 uppercase tracking-widest mb-1">Status</p>
                  <h3 className="text-2xl font-black">Online</h3>
                </div>
              </div>

              <div className="space-y-4">
                <h3 className="text-[10px] font-black opacity-40 uppercase tracking-[0.2em] px-1">Recent Masterpieces</h3>
                {savedMemes.length > 0 ? (
                  <div className="grid grid-cols-2 gap-4">
                    {savedMemes.map(meme => (
                      <div key={meme.id} onClick={() => { setGeneratedMeme({...meme, memeLang: 'en'}); setActiveTab('preview'); }} className="aspect-square rounded-2xl overflow-hidden bg-white/5 border border-white/10 group cursor-pointer active:scale-95 transition-all relative">
                        <img src={meme.url} className="w-full h-full object-cover opacity-60 group-hover:opacity-100 transition-opacity" />
                        <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/80 to-transparent flex justify-between items-end">
                          <p className="text-[8px] font-bold truncate opacity-80 flex-1">{meme.caption}</p>
                          <span className="text-[6px] bg-white/20 px-1 rounded ml-1">{meme.ratio}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-12 glass-card rounded-3xl flex flex-col items-center justify-center text-center px-6">
                    <i className="fa-solid fa-box-open text-3xl opacity-20 mb-4"></i>
                    <p className="text-xs font-bold opacity-40 uppercase tracking-widest">Your vault is empty</p>
                    <button onClick={() => setActiveTab('home')} className="mt-4 text-blue-400 text-[10px] font-black uppercase underline tracking-widest">Generate Now</button>
                  </div>
                )}
              </div>
            </div>
          )}
        </main>
      )}

      {loading && (
        <div className="fixed inset-0 bg-black/95 backdrop-blur-xl z-[1000] flex flex-col items-center justify-center text-center p-10 animate-fadeIn">
          <div className="w-20 h-20 border-4 border-white/5 border-t-blue-500 rounded-full animate-spin"></div>
          <h3 className="text-2xl font-black italic mt-8 uppercase tracking-tighter text-white">IGNITING AURA...</h3>
          <p className="text-[10px] font-bold opacity-40 uppercase tracking-widest mt-2">Summoning ${selectedTone} vibes</p>
        </div>
      )}

      {language && (
        <nav className="fixed bottom-0 left-0 right-0 h-20 bg-inherit/90 backdrop-blur-3xl border-t border-white/5 flex justify-around items-center px-6 z-[500]">
          {[
            { id: 'home', icon: 'fa-fire', label: 'TRENDS' },
            { id: 'preview', icon: 'fa-sparkles', label: 'PREVIEW' },
            { id: 'profile', icon: 'fa-user-circle', label: 'VAULT' }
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
