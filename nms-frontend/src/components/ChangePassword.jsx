import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { API_BASE_URL } from '../config';

const ChangePassword = ({ userName, setIsLoggedIn }) => {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleChangePassword = async () => {
    if (!currentPassword || !newPassword || !confirmNewPassword) {
      setError("All fields are required");
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setError("New passwords do not match");
      return;
    }

    try {
      const response = await fetch(`${API_BASE_URL}/api/update-password`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword, confirmNewPassword }),
      });

      if (response.ok) {
        setIsLoggedIn(false);
        localStorage.removeItem('username');
        localStorage.removeItem('isAdmin');
        navigate('/login?credentialChange=true', { replace: true });
      } else {
        const data = await response.json();
        setError(data.message);
      }
    } catch (error) {
      console.error("Error changing password:", error);
      setError("An unexpected error occurred.");
    }
  };

  return (
    <div className="p-6 max-w-md mx-auto">
      <h2 className="text-2xl font-bold mb-4">Change Password</h2>
      <p className="mb-4">You must change your password to continue, {userName}.</p>
      {error && <p className="mb-4 p-2 bg-red-100 text-red-700 rounded">{error}</p>}
      <div className="space-y-4">
        <input
          type="password"
          placeholder="Current Password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          className="w-full p-2 border rounded"
        />
        <input
          type="password"
          placeholder="New Password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          className="w-full p-2 border rounded"
        />
        <input
          type="password"
          placeholder="Confirm New Password"
          value={confirmNewPassword}
          onChange={(e) => setConfirmNewPassword(e.target.value)}
          className="w-full p-2 border rounded"
        />
        <button
          onClick={handleChangePassword}
          className="w-full p-2 bg-blue-500 text-white rounded hover:bg-blue-600"
        >
          Change Password
        </button>
      </div>
    </div>
  );
};

export default ChangePassword;