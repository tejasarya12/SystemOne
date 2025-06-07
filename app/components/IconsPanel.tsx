'use client'

import React, { useState, useEffect } from 'react';
import { Search, X } from 'lucide-react';

interface IconsPanelProps {
  onIconSelect: (iconPath: string) => void;
  onClose: () => void;
}

// Popular icons that are commonly available
const POPULAR_ICONS = [
  'apple.svg',
  'android.svg',
  'azure-functions.svg',
  'zapier.svg',
  'zendesk.svg',
  'youtube.svg',
  'windows.svg',
  'wordpress.svg',
  'vue.svg',
  'vs-code.svg',
  'vercel.svg',
  'typescript.svg',
  'twitter.svg',
  'twilio.svg',
  'unity.svg',
  'ubuntu.svg',
  'trello.svg',
  'tensorflow.svg',
  'terraform.svg',
  'tailwind-css.svg',
  'telegram.svg',
  'react.svg',
  'python.svg',
  'docker.svg',
  'kubernetes.svg',
  'aws.svg',
  'google.svg',
  'microsoft.svg',
  'github.svg',
  'gitlab.svg',
  'figma.svg',
  'slack.svg',
  'discord.svg',
  'netflix.svg',
  'amazon.svg',
  'facebook.svg',
  'instagram.svg',
  'linkedin.svg',
  'tiktok.svg',
  'whatsapp.svg',
  'wechat.svg',
  'zoom.svg',
  'paypal.svg',
  'stripe.svg',
  'visa.svg',
  'bitcoin.svg',
  'ethereum.svg'
];

const IconsPanel: React.FC<IconsPanelProps> = ({ onIconSelect, onClose }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [availableIcons, setAvailableIcons] = useState<string[]>([]);
  const [filteredIcons, setFilteredIcons] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [iconsPerPage] = useState(120); // Show 120 icons per page (20 rows × 6 columns)

  // Fetch available icons on component mount
  useEffect(() => {
    const fetchAllIcons = async () => {
      try {
        // Fetch the list of all icons from the API
        const response = await fetch('/api/icons');
        if (response.ok) {
          const iconsList = await response.json();
          setAvailableIcons(iconsList);
          setFilteredIcons(iconsList);
        } else {
          // Fallback: try to get icons by checking common patterns
          console.log('API not available, using popular icons');
          const validIcons: string[] = [];
          
          for (const icon of POPULAR_ICONS) {
            try {
              const iconResponse = await fetch(`/icons/${icon}`, { method: 'HEAD' });
              if (iconResponse.ok) {
                validIcons.push(icon);
              }
            } catch (error) {
              // Icon doesn't exist, skip it
            }
          }
          
          setAvailableIcons(validIcons);
          setFilteredIcons(validIcons);
        }
      } catch (error) {
        console.error('Error fetching icons:', error);
        // Final fallback
        const fallbackIcons = [
          'apple.svg',
          'android.svg',
          'windows.svg',
          'vue.svg',
          'react.svg',
          'github.svg',
          'google.svg',
          'microsoft.svg'
        ];
        
        setAvailableIcons(fallbackIcons);
        setFilteredIcons(fallbackIcons);
      } finally {
        setIsLoading(false);
      }
    };

    fetchAllIcons();
  }, []);

  useEffect(() => {
    const filtered = availableIcons.filter(icon =>
      icon.toLowerCase().includes(searchTerm.toLowerCase())
    );
    setFilteredIcons(filtered);
    setCurrentPage(1); // Reset to first page when search changes
  }, [searchTerm, availableIcons]);

  // Calculate pagination
  const totalPages = Math.ceil(filteredIcons.length / iconsPerPage);
  const startIndex = (currentPage - 1) * iconsPerPage;
  const endIndex = startIndex + iconsPerPage;
  const currentIcons = filteredIcons.slice(startIndex, endIndex);

  const handleIconClick = (iconName: string) => {
    onIconSelect(`/icons/${iconName}`);
  };

  return (
    <div className="!h-full !flex !flex-col !bg-white">
      {/* Header */}
      <div className="!flex !items-center !justify-between !p-4 !border-b !border-gray-200">
        <div className="!flex !items-center !gap-3">
          <div className="!w-8 !h-8 !bg-gradient-to-br !from-primary-600 !to-primary-700 !rounded-lg !flex !items-center !justify-center">
            <Search size={16} className="!text-white" />
          </div>
          <div>
            <h2 className="!font-medium !text-gray-900">Icons Library</h2>
            <p className="!text-xs !text-gray-500">Click to insert</p>
          </div>
        </div>
        <button 
          onClick={onClose} 
          className="!w-8 !h-8 !flex !items-center !justify-center !rounded-lg hover:!bg-gray-100 !transition-colors !text-gray-400 hover:!text-gray-600"
        >
          <X size={18} />
        </button>
      </div>

      {/* Search */}
      <div className="!p-4 !border-b !border-gray-100">
        <div className="!relative">
          <Search size={16} className="!absolute !left-3 !top-1/2 !transform !-translate-y-1/2 !text-gray-400" />
          <input
            type="text"
            placeholder="Search icons..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="!w-full !pl-10 !pr-4 !py-2 !border !border-gray-200 !rounded-lg !text-sm !outline-none focus:!border-primary focus:!ring-1 focus:!ring-primary"
          />
        </div>
        {!isLoading && (
          <div className="!mt-2 !text-xs !text-gray-500 !text-center">
            {filteredIcons.length} of {availableIcons.length} icons
            {totalPages > 1 && (
              <span className="!block !mt-1">
                Page {currentPage} of {totalPages}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Icons Grid */}
      <div className="!flex-1 !overflow-y-auto !p-4">
        {isLoading ? (
          <div className="!text-center !py-8 !text-gray-500">
            <div className="!w-8 !h-8 !border-2 !border-primary !border-t-transparent !rounded-full !animate-spin !mx-auto !mb-2"></div>
            <p>Loading icons...</p>
          </div>
        ) : (
          <>
            <div className="!grid !grid-cols-6 !gap-2 !min-h-[400px]">
              {currentIcons.map((iconName) => {
                const iconDisplayName = iconName.replace('.svg', '').replace(/-/g, ' ');
                return (
                  <div key={iconName} className="!relative !group">
                    <button
                      onClick={() => handleIconClick(iconName)}
                      className="!aspect-square !p-2 !border !border-gray-200 !rounded-md hover:!border-blue-300 hover:!bg-blue-50 !transition-colors !w-12 !h-12"
                    >
                      <img
                        src={`/icons/${iconName}`}
                        alt={iconDisplayName}
                        className="!w-full !h-full !object-contain group-hover:!scale-110 !transition-transform"
                        onError={(e) => {
                          // Hide broken images
                          e.currentTarget.style.display = 'none';
                        }}
                      />
                    </button>
                    {/* Tooltip */}
                    <div className="!absolute !bottom-[-24px] !left-1/2 !transform !-translate-x-1/2 !bg-gray-800 !text-white !text-xs !px-2 !py-1 !rounded !whitespace-nowrap !opacity-0 group-hover:!opacity-100 !transition-opacity !z-10 !pointer-events-none">
                      {iconDisplayName}
                    </div>
                  </div>
                );
              })}
            </div>
            
            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="!flex !justify-center !items-center !gap-2 !mt-4 !pb-4">
                <button
                  onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                  disabled={currentPage === 1}
                  className="!px-3 !py-1 !text-xs !border !border-gray-300 !rounded !bg-white hover:!bg-gray-50 disabled:!opacity-50 disabled:!cursor-not-allowed"
                >
                  Previous
                </button>
                
                <div className="!flex !gap-1">
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    let pageNum;
                    if (totalPages <= 5) {
                      pageNum = i + 1;
                    } else if (currentPage <= 3) {
                      pageNum = i + 1;
                    } else if (currentPage >= totalPages - 2) {
                      pageNum = totalPages - 4 + i;
                    } else {
                      pageNum = currentPage - 2 + i;
                    }
                    
                    return (
                      <button
                        key={pageNum}
                        onClick={() => setCurrentPage(pageNum)}
                        className={`!px-2 !py-1 !text-xs !border !rounded ${
                          currentPage === pageNum
                            ? '!bg-blue-500 !text-white !border-blue-500'
                            : '!bg-white !border-gray-300 hover:!bg-gray-50'
                        }`}
                      >
                        {pageNum}
                      </button>
                    );
                  })}
                </div>
                
                <button
                  onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                  disabled={currentPage === totalPages}
                  className="!px-3 !py-1 !text-xs !border !border-gray-300 !rounded !bg-white hover:!bg-gray-50 disabled:!opacity-50 disabled:!cursor-not-allowed"
                >
                  Next
                </button>
              </div>
            )}
            
            {!isLoading && filteredIcons.length === 0 && (
              <div className="!text-center !py-8 !text-gray-500">
                <Search size={32} className="!mx-auto !mb-2 !opacity-50" />
                <p>No icons found for "{searchTerm}"</p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default IconsPanel; 