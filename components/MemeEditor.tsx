
import React, { useState, useRef } from 'react';

interface MemeEditorProps {
  imageUrl: string;
  initialText: string;
  language: 'en' | 'hi';
  onClose: () => void;
}

const MemeEditor: React.FC<MemeEditorProps> = ({ imageUrl, initialText, language, onClose }) => {
  const [text, setText] = useState(initialText);
  const [fontSize, setFontSize] = useState(24);
  const [textColor, setTextColor] = useState('#000000');
  const [bgColor, setBgColor] = useState('#ffffff');

  const downloadMeme = async () => {
    const canvas = document.createElement('canvas');
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = imageUrl;
    
    img.onload = () => {
      const headerHeight = 200;
      canvas.width = 1024;
      canvas.height = 1024 + headerHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Draw Top White Header
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, 1024, headerHeight);

      // Draw Header Text
      ctx.fillStyle = textColor;
      ctx.font = `bold ${fontSize * 3}px ${language === 'hi' ? 'Noto Sans Devanagari' : 'Inter'}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text.toUpperCase(), 512, headerHeight / 2);

      // Draw Image Below
      ctx.drawImage(img, 0, headerHeight, 1024, 1024);

      const link = document.createElement('a');
      link.download = 'meme-auto.png';
      link.href = canvas.toDataURL('image/png');
      link.click();
    };
  };

  return (
    <div className="fixed inset-0 z-[60] bg-[#0a0a0c] flex flex-col">
      <div className="p-4 flex justify-between items-center border-b border-white/10">
        <button onClick={onClose} className="text-white"><i className="fa-solid fa-chevron-left"></i></button>
        <h2 className="text-sm font-black uppercase tracking-widest">Edit Layout</h2>
        <button onClick={downloadMeme} className="neo-gradient px-4 py-2 rounded-full font-bold text-xs">Save</button>
      </div>

      <div className="flex-1 p-6 flex flex-col items-center justify-center bg-zinc-950">
        <div className="w-full max-w-sm bg-white rounded-xl overflow-hidden shadow-2xl flex flex-col border-4 border-white">
           <div className="bg-white p-4 min-h-[60px] flex items-center justify-center text-center">
              <span style={{ fontSize: `${fontSize}px`, color: textColor }} className={`font-black uppercase leading-tight ${language === 'hi' ? 'font-hi' : 'font-sans'}`}>
                {text}
              </span>
           </div>
           <img src={imageUrl} alt="Meme Base" className="w-full aspect-square object-cover" />
        </div>
      </div>

      <div className="bg-[#111114] p-6 space-y-6 rounded-t-3xl border-t border-white/10 shadow-[0_-10px_40px_rgba(0,0,0,0.5)]">
        <div className="space-y-2">
            <label className="text-[10px] text-gray-500 uppercase font-black tracking-widest">Meme Caption</label>
            <input 
                type="text" 
                value={text} 
                onChange={(e) => setText(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-xl p-4 text-white font-bold focus:outline-none focus:border-blue-500"
            />
        </div>

        <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
                <label className="text-[10px] text-gray-500 uppercase font-black tracking-widest">Text Size</label>
                <input type="range" min="14" max="40" value={fontSize} onChange={(e) => setFontSize(parseInt(e.target.value))} className="w-full accent-blue-500" />
            </div>
            <div className="space-y-2">
                <label className="text-[10px] text-gray-500 uppercase font-black tracking-widest">Theme</label>
                <div className="flex gap-2">
                   <button onClick={() => {setTextColor('#000000'); setBgColor('#ffffff')}} className="w-8 h-8 rounded bg-white border border-gray-300"></button>
                   <button onClick={() => {setTextColor('#ffffff'); setBgColor('#000000')}} className="w-8 h-8 rounded bg-black border border-white/20"></button>
                </div>
            </div>
        </div>
      </div>
    </div>
  );
};

export default MemeEditor;
