// ZoomControls.jsx
import React from 'react';

const ZoomControls = ({ zoomLevel, setZoomLevel, minZoom, maxZoom }) => {
  const resetZoom = () => {
    setZoomLevel(1);
  };

  return (
    <div className="flex items-center">
      <span>Zoom:</span>
      <input
        type="range"
        min={minZoom}
        max={maxZoom}
        step={0.05}
        value={zoomLevel}
        onChange={(e) => setZoomLevel(parseFloat(e.target.value))}
        className="ml-2"
      />
      <button
        onClick={resetZoom}
        className="ml-2 bg-[#117F8D] hover:bg-[#FF6467] text-white px-3 py-1 rounded cursor-pointer"
      >
        Reset
      </button>
    </div>
  );
};

export default ZoomControls;
