import React, { useEffect, useRef, useState } from 'react';
import Draggable from 'react-draggable';
import { FaInfoCircle, FaEnvelope, FaTag, FaQuestionCircle, FaCog } from 'react-icons/fa';
import { X } from 'lucide-react';
import { APP_VERSION, RELEASE_DATE } from '../config';

const SupportModal = ({ onClose }) => {
  const modalRef = useRef(null);
  const [activeTab, setActiveTab] = useState('version'); // Default to 'Version'
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [selectedVersion, setSelectedVersion] = useState(APP_VERSION); // Default to current version

  // Version data for "What's New"
  const versionData = {
  
    '1.0': [
      'Introduced the new Tansy Lite application with a lightweight and user-friendly interface.',
      'Added support for managing and monitoring Tansy Lite network nodes.',
      'Added Ethernet alarm monitoring with real-time alarm status updates.',
      'Added Optical alarm monitoring for supported optical ports.',      
      'Added E1 alarm monitoring for supported E1 interfaces.',
      'Added real-time Node Health Status monitoring.',
      'Added support for viewing active alarms in the Real-Time Alarm Monitor.',
      'Added alarm filtering based on alarm category and node.',
      'Added support for viewing detailed node information.',
      'Added support for device configuration and status monitoring.',
      'Improved application performance and optimized alarm data handling.',
      'Added user-friendly status indicators for device and alarm conditions.',
      'Improved overall application stability and user experience.',
    ],

     '1.1': [
      
      'Slot Configuration: Fixed the Quad Mode Master/Slave slot configuration issue.',
      'Device Reset: Fixed the incorrect failure message displayed after a successful device reset.',
      'Load Default Configuration: Added a new feature to restore the devices default configuration.',      
      'Node Refresh: Functionality requires further clarification.',     
      'Navigation: Back navigation functionality requires further clarification.',
      'RTC Configuration: RTC configuration functionality has been removed.',
      'Admin Access: Added a default Administrator account for recovery when administrator credentials are lost.',      
    ],

     '1.2': [      
      '1. E1 Status: Corrected the E1 status display to show the accurate status.',
      '2. Slot GUI: Fixed the GUI display issue where the power supply was incorrectly displayed as 3 slots instead of 2.',
      '3. E&M Card Quad Mode: Modified the slot configuration GUI to display a single dropdown for Quad Mode instead of four separate dropdowns for each port.',      
    ],
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (modalRef.current && !modalRef.current.contains(event.target)) {
        onClose();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [onClose]);

  const handleDrag = (e, data) => {
    setPosition({ x: data.x, y: data.y });
  };

  const handleVersionChange = (e) => {
    setSelectedVersion(e.target.value);
  };

  return (
    <div className="fixed inset-0 flex items-center justify-center z-50">
      <Draggable
        handle=".modal-header"
        position={position}
        onDrag={handleDrag}
        bounds="parent"
        nodeRef={modalRef}
      >
        <div
          ref={modalRef}
          className="bg-white/97 text-black rounded-lg shadow-xl w-full max-w-5xl h-[50vh] overflow-hidden"
        >
          {/* Header */}
          <div className="modal-header cursor-move w-full bg-[#117F8D] p-2 flex items-center justify-between border-b border-gray-300">
            <h2 className="text-xl font-medium text-white">Support</h2>
            <button
              onClick={onClose}
              className="p-1.5 rounded-md bg-red-600 hover:bg-red-700 transition-colors cursor-pointer"
              aria-label="Close"
              title="Close"
            >
              <X size={18} className="text-white" />
            </button>
          </div>

          {/* Tabs and Content */}
          <div className="flex h-[calc(100%-2.5rem)]">
            {/* Tabs */}
            <div className="w-1/5 bg-white border-r border-gray-200 p-4 overflow-y-auto">
              <button
                onClick={() => setActiveTab('version')}
                className={`w-full flex items-center px-4 py-2 text-gray-700 hover:bg-gray-200 cursor-pointer rounded-md transition-colors ${
                  activeTab === 'version' ? 'bg-gray-200' : ''
                }`}
              >
                <FaTag className="mr-3 text-lg" />
                Version
              </button>
              <button
                onClick={() => setActiveTab('whatsNew')}
                className={`w-full flex items-center px-4 py-2 text-gray-700 hover:bg-gray-200 cursor-pointer rounded-md transition-colors ${
                  activeTab === 'whatsNew' ? 'bg-gray-200' : ''
                }`}
              >
                <FaInfoCircle className="mr-3 text-lg" />
                What's New
              </button>
              <button
                onClick={() => setActiveTab('contact')}
                className={`w-full flex items-center px-4 py-2 text-gray-700 hover:bg-gray-200 cursor-pointer rounded-md transition-colors ${
                  activeTab === 'contact' ? 'bg-gray-200' : ''
                }`}
              >
                <FaEnvelope className="mr-3 text-lg" />
                Contact
              </button>
              <button
                onClick={() => setActiveTab('genfaqs')}
                className={`w-full flex items-center px-4 py-2 text-gray-700 hover:bg-gray-200 cursor-pointer rounded-md transition-colors ${
                  activeTab === 'genfaqs' ? 'bg-gray-200' : ''
                }`}
              >
                <FaQuestionCircle className="mr-3 text-lg" />
                General FAQs
              </button>
              <button
                onClick={() => setActiveTab('technicalFaqs')}
                className={`w-full flex items-center px-4 py-2 text-gray-700 hover:bg-gray-200 cursor-pointer rounded-md transition-colors ${
                  activeTab === 'technicalFaqs' ? 'bg-gray-200' : ''
                }`}
              >
                <FaCog className="mr-3 text-lg" />
                Technical FAQs
              </button>
            </div>

            {/* Content Area */}
            <div className="w-4/5 p-6 overflow-y-auto">
              {activeTab === 'version' && (
                <div>
                  <h3 className="text-lg font-semibold mb-4">Version Details</h3>
                  <p className="mb-2 font-semibold">Current NMS Version</p>
                  <ul className="list-disc pl-5 mb-4">
                    <li>Version: {APP_VERSION}</li>
                    <li>Release Date: {RELEASE_DATE}</li>
                    <li>Supported Browsers: Google Chrome v137 and above</li>
                    <li>Supported OS: Windows 10 and above</li>
                  </ul>
                </div>
              )}
              {activeTab === 'whatsNew' && (
                <div>
                  <h3 className="text-lg font-semibold mb-4">What's New</h3>
                  <div className="mb-4">
                    <label htmlFor="version-select" className="text-sm font-medium text-gray-700 mr-2">
                      Select Version:
                    </label>
                    <select
                      id="version-select"
                      value={selectedVersion}
                      onChange={handleVersionChange}
                      className="px-2 py-1 border border-gray-300 rounded-md bg-white text-sm text-gray-700"
                      aria-label="Select version"
                    >
                      {Object.keys(versionData).sort((a, b) => parseFloat(b) - parseFloat(a)).map((version) => (
                        <option key={version} value={version}>
                          Version {version}
                        </option>
                      ))}
                    </select>
                  </div>
                  <h4 className="text-md font-semibold mb-2">What's New in Version {selectedVersion}</h4>
                  <ul className="list-disc pl-5 mb-4">
                    {versionData[selectedVersion].map((item, index) => (
                      <li key={index}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
              {activeTab === 'contact' && (
                <div>
                  <h3 className="text-lg font-semibold mb-4">Contact</h3>
                  <p className="mb-2">For assistance, please contact our support team:</p>
                  <ul className="list-disc pl-5 mb-4">
                    <li>
                      Website:{' '}
                      <a
                        href="https://www.teamengineers.in"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:underline"
                      >
                        www.teamengineers.in
                      </a>
                    </li>
                    <li>
                      Email:{' '}
                      <a href="mailto:info@teamengineers.in" className="text-blue-600 hover:underline">
                        info@teamengineers.in
                      </a>
                    </li>
                    <li>
                      Phone:{' '}
                      <a href="tel:+91-xxxxx-xxxxx" className="text-blue-600 hover:underline">
                        +91 - 11111 11111
                      </a>
                    </li>
                    <li>
                      Address:<br />
                      <span className="pl-15">Team Engineers Advance Technologies India Pvt. Ltd</span><br />
                      <span className="pl-15">Team Towers, Plot No: A-1/2/A, Industrial Park</span><br />
                      <span className="pl-15">IDA Uppal, Hyderabad 500039, TS, India</span>
                    </li>
                    <li>Hours: Monday - Friday, 10 AM - 6 PM (IST)</li>
                  </ul>
                </div>
              )}
              {activeTab === 'genfaqs' && (
                <div>
                  <h3 className="text-lg font-semibold mb-4">Frequently Asked Questions</h3>
                  <ul className="list-none pl-5 mb-4">
                    <li className="mb-4">
                      <strong>What happens to alarms when a node is deleted?</strong>
                      <br />
                      The node's alarms are archived. Only Admins can manage them in the Admin Panel.
                    </li>
                    <li className="mb-4">
                      <strong>What is the role of the Alarm Monitor Panel on the homepage?</strong>
                      <br />
                      It shows real-time alerts from devices, displaying only the current day's alarms.
                    </li>
                    <li className="mb-4">
                      <strong>How do I filter or manage alarms?</strong>
                      <br />
                      Use the Alarms page to filter alarms by node, type, or date/time. Deleted alarms within a date range are archived, and only Admins can manage them in the Admin Panel.
                    </li>
                    <li className="mb-4">
                      <strong>How do I manage users, change privileges, or delete users?</strong>
                      <br />
                      Go to the Admin Panel (visible only to Admins), then click User Management in the left sidebar.
                    </li>
                    <li className="mb-4">
                      <strong>How do I monitor user actions?</strong>
                      <br />
                      Go to the Admin Panel (visible only to Admins), then click User Activity in the left sidebar.
                    </li>
                    <li className="mb-4">
                      <strong>Why are alarms archived?</strong>
                      <br />
                      Alarms are archived instead of permanently deleted for safety when a node or alarms are removed via the Alarms page.
                    </li>
                    <li className="mb-4">
                      <strong>What happens to the alarms when admin deletes alarms from Archived alarms page?</strong>
                      <br />
                      When admin deletes alarms from archived alarms page they get deleted permanently. It is recommended to export alarms before performing such actions.
                    </li>
                    <li className="mb-4">
                      <strong>How do I change my credentials?</strong>
                      <br />
                      Click on the top-right user icon, click on profile, user can change userId/password. After changing any of the credentials, they get logged out for safety reasons.
                    </li>
                  </ul>
                </div>
              )}
              {activeTab === 'technicalFaqs' && (
                <div>
                  <h3 className="text-lg font-semibold mb-4">Technical FAQs</h3>
                  <ul className="list-none pl-5 mb-4">
                    <li className="mb-4">
                      <strong>Why do I have Low privileges?</strong>
                      <br />
                      While registering, by default, except admin, all other users are treated as normal users with LP (Low Privileges). They must contact admin for gaining HP (High Privileges).
                    </li>
                    <li className="mb-4">
                      <strong>How to create a node?</strong>
                      <br />
                      Right-click on the empty space of node area, select Create Node, select device type, fill the required fields, click create node.
                    </li>
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>
      </Draggable>
    </div>
  );
};

export default SupportModal;
