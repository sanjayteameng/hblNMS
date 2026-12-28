import React from 'react';

const NavigationTabs = ({ activeTab, setActiveTab, userName }) => {
  const tabs = [
    { id: 'admin', label: 'User Management' },
    { id: 'activity', label: 'User Activity Log' },
    { id: 'alarms', label: 'Archived Alarms' },
  ];

  return (
    <div className="bg-white/80 backdrop-blur-lg rounded-2xl shadow-xl border border-white/20 p-4 mb-6">
      <div className="flex flex-wrap gap-2">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 rounded-xl font-medium transition-all duration-200 ${
              activeTab === tab.id
                ? 'bg-cyan-600 text-white shadow-lg'
                : 'bg-white text-cyan-600 border border-cyan-200 hover:bg-cyan-50'
            } cursor-pointer`}
            aria-label={`Switch to ${tab.label}`}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {/* <div className="mt-2 text-sm text-gray-600">
        Logged in as: <span className="font-medium">{userName}</span>
      </div> */}
    </div>
  );
};

export default NavigationTabs;