import React, { useState, useMemo, useEffect, useRef } from 'react';
import { API_BASE_URL } from '../config';
import oids from './oid'; // Adjust path if needed
import { toast } from 'react-toastify';

const SnmpTestForm = ( privilegeLevel ) => {
  const [formData, setFormData] = useState({
    ip: '',
    community: 'public',
    oid: '',
    setValue: '',
    setType: 'string',
  });
  const [results, setResults] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('GET');
  const sidebarRef = useRef(null);
  const formContainerRef = useRef(null); // Ref for scroll management

  // Initialize collapsed state for categories and subcategories
  const initialCollapsedCategories = useMemo(() => {
    return Object.keys(oids).reduce((acc, topCategory) => {
      acc[topCategory] = true;
      return acc;
    }, {});
  }, []);

  const initialCollapsedSubCategories = useMemo(() => {
    return Object.entries(oids).reduce((acc, [topCategory, subCategories]) => {
      Object.keys(subCategories).forEach((subCategory) => {
        acc[`${topCategory}.${subCategory}`] = true;
      });
      return acc;
    }, {});
  }, []);

  const [collapsedCategories, setCollapsedCategories] = useState(initialCollapsedCategories);
  const [collapsedSubCategories, setCollapsedSubCategories] = useState(initialCollapsedSubCategories);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResults(null);

    try {
      
      const endpoint = activeTab === 'SET' ? '/api/snmp/set-snmp-test' : '/api/snmp/get-snmp-test';
      // console.log("PrivilegeLevel is : ",privilegeLevel );
    if (activeTab === 'SET' && privilegeLevel.privilegeLevel === 'LP') {
      toast.warn('Requires High privileges to perform this action. Contact Admin.');
      setLoading(false);
      return;
    }

      const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          ip: formData.ip,
          community: formData.community,
          oid: formData.oid,
          ...(activeTab === 'SET' && {
            value: formData.setValue,
            type: formData.setType,
          }),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to fetch data');
      }
      setResults(data.results);
      if (data.error) {
        setError(data.error);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const toggleSidebar = () => {
    setIsSidebarOpen((prev) => !prev);
  };

  const handleOidSelect = (oidValue) => {
    setFormData((prev) => ({ ...prev, oid: oidValue }));
    setIsSidebarOpen(false);
  };

  const toggleCategory = (category) => {
    setCollapsedCategories((prev) => ({
      ...prev,
      [category]: !prev[category],
    }));
  };

  const toggleSubCategory = (topCategory, subCategory) => {
    setCollapsedSubCategories((prev) => ({
      ...prev,
      [`${topCategory}.${subCategory}`]: !prev[`${topCategory}.${subCategory}`],
    }));
  };

  // Clear results and error, and maintain scroll position when switching tabs
  useEffect(() => {
    setResults(null); // Clear results on tab switch
    setError(null); // Clear error on tab switch
    if (formContainerRef.current) {
      const scrollTop = formContainerRef.current.scrollTop;
      formContainerRef.current.scrollTop = scrollTop; // Maintain scroll position
    }
  }, [activeTab]);

  // Handle sidebar click outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        isSidebarOpen &&
        sidebarRef.current &&
        !sidebarRef.current.contains(event.target) &&
        !event.target.closest('button[onClick*="toggleSidebar"]')
      ) {
        setIsSidebarOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isSidebarOpen]);

  return (
    <div className="bg-white rounded-lg shadow-xl border border-gray-300 p-8 w-96 text-gray-800 mx-auto my-8">
      {/* Header */}
      <div className="bg-gradient-to-r from-cyan-600 to-cyan-700 p-6 rounded-t-xl">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white text-center">
          OID Simulator
        </h1>
      </div>
      {/* Tabs */}
      <div className="mb-6 flex border-b border-gray-200">
        <button
          type="button"
          className={`py-3 px-6 font-semibold flex-1 cursor-pointer ${
            activeTab === 'GET'
              ? 'border-b-4 border-[#117F8D] text-[#117F8D]'
              : 'text-gray-600 hover:text-gray-800 hover:border-b-2 border-gray-300 transition-colors duration-200'
          }`}
          onClick={() => setActiveTab('GET')}
        >
          GET
        </button>
        <button
          type="button"
          className={`py-3 px-6 font-semibold flex-1 cursor-pointer ${
            activeTab === 'SET'
              ? 'border-b-4 border-[#117F8D] text-[#117F8D]'
              : 'text-gray-600 hover:text-gray-800 hover:border-b-2 border-gray-300 transition-colors duration-200'
          }`}
          onClick={() => setActiveTab('SET')}
        >
          SET
        </button>
      </div>

      {/* Form */}
      <div ref={formContainerRef}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="ip" className="text-sm font-medium text-gray-800 block">
              IP Address
            </label>
            <input
              type="text"
              name="ip"
              id="ip"
              value={formData.ip}
              onChange={handleInputChange}
              className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-[#2596be] focus:ring-[#2596be] sm:text-sm bg-gray-50 px-4 py-3"
              placeholder="e.g., 192.168.1.1"
              required
            />
          </div>
          <div>
            <label htmlFor="community" className="text-sm font-medium text-gray-800 block">
              Community String
            </label>
            <input
              type="text"
              name="community"
              id="community"
              value={formData.community}
              onChange={handleInputChange}
              className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-[#2596be] focus:ring-[#2596be] sm:text-sm bg-gray-50 px-4 py-3"
              placeholder="e.g., public"
            />
          </div>
          <div>
            <label htmlFor="oid" className="text-sm font-medium text-gray-800 block">
              OID
            </label>
            <div className="flex items-center space-x-2">
              <input
                type="text"
                name="oid"
                id="oid"
                value={formData.oid}
                onChange={handleInputChange}
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-[#2596be] focus:ring-[#2596be] sm:text-sm bg-gray-50 px-4 py-3"
                placeholder="e.g., 1.3.6.1.2.1.1.1.0"
                required
              />
              <button
                type="button"
                onClick={toggleSidebar}
                className="mt-1 px-4 py-3 bg-[#117F8D] text-white rounded-md cursor-pointer hover:bg-[#005f6a] focus:ring-2 focus:ring-[#2596be] focus:ring-opacity-50"
              >
                View OIDs
              </button>
            </div>
          </div>
          <div
            className={`transition-all duration-300 ease-in-out ${
              activeTab === 'SET' ? 'max-h-[20rem] opacity-100' : 'max-h-0 opacity-0 overflow-hidden'
            }`}
          >
            {activeTab === 'SET' && (
              <>
                <div>
                  <label htmlFor="setType" className="text-sm font-medium text-gray-800 block">
                    Data Type
                  </label>
                  <select
                    name="setType"
                    id="setType"
                    value={formData.setType}
                    onChange={handleInputChange}
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-[#2596be] focus:ring-[#2596be] sm:text-sm bg-gray-50 px-4 py-3"
                  >
                    <option value="string">String</option>
                    <option value="integer">Integer</option>
                    <option value="ipAddress">IP Address</option>
                  </select>
                </div>
                <div className="mt-4">
                  <label htmlFor="setValue" className="text-sm font-medium text-gray-800 block">
                    Value
                  </label>
                  <input
                    type="text"
                    name="setValue"
                    id="setValue"
                    value={formData.setValue}
                    onChange={handleInputChange}
                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-[#2596be] focus:ring-[#2596be] sm:text-sm bg-gray-50 px-4 py-3"
                    placeholder="Enter value to set"
                    required={activeTab === 'SET'}
                  />
                </div>
              </>
            )}
          </div>
          <button
            type="submit"
            disabled={loading}
            className={`w-full bg-[#117F8D] text-white  cursor-pointer font-bold py-3 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2596be] focus:ring-opacity-50 shadow-md hover:shadow-lg transition-shadow duration-200 ${
              loading ? 'cursor-not-allowed opacity-50' : 'hover:bg-[#005f6a]'
            }`}
          >
            {loading ? (
              <span className="flex items-center justify-center">
                <svg
                  className="animate-spin h-5 w-5 mr-2 text-white"
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  ></circle>
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8v8H4z"
                  ></path>
                </svg>
                {activeTab === 'SET' ? 'Setting...' : 'Fetching...'}
              </span>
            ) : (
              activeTab === 'SET' ? 'Set Data' : 'Get Data'
            )}
          </button>
        </form>

        {error && (
          <div className="mt-4 p-4 bg-red-50 text-red-800 rounded-md border border-red-200">
            <p className="text-sm font-medium">Error: {error}</p>
          </div>
        )}

        {results && (
          <div className="mt-4 p-4 bg-gray-50 rounded-md border border-gray-200">
            <h3 className="text-lg font-semibold text-gray-800 mb-2">
              {activeTab === 'SET' ? 'SET Result' : 'GET Result'}
            </h3>
            <p className="text-sm text-gray-700">
              <span className="font-medium">{activeTab === 'SET' ? 'Status' : 'Value'}: </span>{' '}
              {activeTab === 'SET'
                ? results.status || <span className="text-gray-500 italic">No status returned</span>
                : results.oid || <span className="text-gray-500 italic">No data returned</span>}
            </p>
          </div>
        )}
      </div>

      {/* Sidebar */}
<div
  ref={sidebarRef}
  className={`fixed inset-y-10 left-0 w-80 bg-white shadow-1xl transform ${
    isSidebarOpen ? 'translate-x-0' : '-translate-x-full'
  } transition-transform duration-200 ease-in-out z-50 overflow-y-auto max-h-screen`}
>
  <div className="sticky top-0 bg-white z-10 p-4 border-b border-gray-200">
    <h3 className="text-lg font-semibold text-gray-800">Available OIDs</h3>
    <button
      onClick={toggleSidebar}
      className="absolute top-4 right-4 text-gray-600 hover:text-[#117F8D]  transition-colors"
    >
      <svg
        className="h-6 w-6"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2"
          d="M6 18L18 6M6 6l12 12"
        />
      </svg>
    </button>
  </div>
  <div className="p-4">
    {Object.entries(oids).map(([topCategory, subCategories]) => (
      <div key={topCategory} className="mb-6">
        <h4
          className="text-base font-semibold text-gray-800 capitalize cursor-pointer flex justify-between items-center hover:text-[#117F8D] transition-colors"
          onClick={() => toggleCategory(topCategory)}
        >
          {topCategory.replace('_', ' ')}
          <svg
            className={`h-4 w-4 transform transition-transform duration-300 ${
              collapsedCategories[topCategory] ? 'rotate-0' : 'rotate-180'
            }`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
          </svg>
        </h4>
              <div
                className={`transition-all duration-300 ease-in-out ${
                  collapsedCategories[topCategory] ? 'max-h-0' : 'max-h-full'
                } overflow-hidden`}
              >
                <div className="ml-4">
                  {Object.entries(subCategories).map(([subCategory, items]) => (
                    <div key={subCategory} className="mt-2">
                      <h5
                        className="text-sm font-medium text-gray-700 capitalize cursor-pointer flex justify-between items-center"
                        onClick={() => toggleSubCategory(topCategory, subCategory)}
                      >
                        {subCategory.replace('_', ' ')}
                        <svg
                          className={`h-4 w-4 transform transition-transform duration-300 ${
                            collapsedSubCategories[`${topCategory}.${subCategory}`] ? 'rotate-0' : 'rotate-180'
                          }`}
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                        </svg>
                      </h5>
                      <div
                        className={`transition-all duration-300 ease-in-out ${
                          collapsedSubCategories[`${topCategory}.${subCategory}`] ? 'max-h-0' : 'max-h-full'
                        } overflow-y-auto`}
                      >
                        <ul className="mt-1 space-y-1">
                          {Object.entries(items).map(([key, value]) => (
                            <li
                              key={`${key}-${value}`}
                              className="text-sm text-black hover:bg-[#117F8D] hover:text-white p-2 rounded cursor-pointer"
                              onDoubleClick={() => handleOidSelect(value)}
                              title={value}
                            >
                              <span className="font-medium">{key}</span>: {value}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default SnmpTestForm;