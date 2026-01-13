
import React from 'react';

interface BottomNavProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

const BottomNav: React.FC<BottomNavProps> = ({ activeTab, setActiveTab }) => {
  const tabs = [
    { id: 'home', icon: 'fa-house', label: 'Trending' },
    { id: 'create', icon: 'fa-plus-circle', label: 'Create' },
    { id: 'feed', icon: 'fa-fire', label: 'Feed' },
    { id: 'profile', icon: 'fa-user', label: 'Profile' }
  ];

  return (
    <div className="fixed bottom-0 left-0 right-0 h-16 bg-[#111114] border-t border-white/10 flex justify-around items-center px-4 bottom-nav z-50">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          onClick={() => setActiveTab(tab.id)}
          className={`flex flex-col items-center justify-center transition-all ${
            activeTab === tab.id ? 'text-blue-400 scale-110' : 'text-gray-500'
          }`}
        >
          <i className={`fa-solid ${tab.icon} text-xl mb-1`}></i>
          <span className="text-[10px] uppercase font-bold tracking-wider">{tab.label}</span>
        </button>
      ))}
    </div>
  );
};

export default BottomNav;
