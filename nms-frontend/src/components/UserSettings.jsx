import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom'; // Add this import
import { toast } from 'react-toastify';
import { API_BASE_URL } from '../config';
import { Eye, EyeOff } from 'lucide-react';

const UserSettings = ({ onLogout, onCloseSettings }) => {
    const [activeTab, setActiveTab] = useState('userID');
    const [currentUserID, setCurrentUserID] = useState('');
    const [newUserID, setNewUserID] = useState('');
    const [userIDErrorMessage, setUserIDErrorMessage] = useState('');
    const [userIDSuccessMessage, setUserIDSuccessMessage] = useState('');
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmNewPassword, setConfirmNewPassword] = useState('');
    const [passwordErrorMessage, setPasswordErrorMessage] = useState('');
    const [passwordSuccessMessage, setPasswordSuccessMessage] = useState('');
    const [confirmPasswordError, setConfirmPasswordError] = useState('');
    const [isCurrentPasswordVisible, setIsCurrentPasswordVisible] = useState(false);
    const [isNewPasswordVisible, setIsNewPasswordVisible] = useState(false);
    const [isConfirmNewPasswordVisible, setIsConfirmNewPasswordVisible] = useState(false);

    const navigate = useNavigate(); // Initialize navigate

    const validateUserId = (uid) => {
        if (!uid) return 'UserID is required.';
        if (uid.includes(' ')) return 'UserID should not contain spaces.';
        if (uid.length < 4) return 'UserID must be at least 4 characters long.';
        return '';
    };

    const validatePassword = (pw) => {
        if (!pw) return 'New password is required.';
        if (pw.includes(' ')) return 'New password should not contain spaces.';
        if (pw.length < 6) return 'New password must be at least 6 characters long.';
        return '';
    };

    const validateConfirmPassword = (pw, cpw) => {
        if (!cpw) return 'Confirm new password is required.';
        if (pw !== cpw) return 'Confirm new password does not match new password.';
        return '';
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setUserIDErrorMessage('');
        setUserIDSuccessMessage('');
        setPasswordErrorMessage('');
        setPasswordSuccessMessage('');
        setConfirmPasswordError('');
    
        let updateData = {};
        let apiUrl = '';
        let isValid = true;
    
        if (activeTab === 'userID') {
            apiUrl = `${API_BASE_URL}/api/update-userID`;
            updateData.currentUserID = currentUserID;
            updateData.newUserID = newUserID;
    
            const newUserIdErrorMessage = validateUserId(newUserID);
            setUserIDErrorMessage(newUserIdErrorMessage);
            if (newUserIdErrorMessage) {
                isValid = false;
            }
        } else if (activeTab === 'password') {
            apiUrl = `${API_BASE_URL}/api/update-password`;
            //console.log("Password Tab Active - updateData before population:", updateData);
    
            if (!currentPassword) {
                setPasswordErrorMessage("Current password is required to change password.");
                isValid = false;
            }
            if (newPassword !== confirmNewPassword) {
                setPasswordErrorMessage("New passwords do not match.");
                isValid = false;
            }
            if (newPassword.length < 6) {
                setPasswordErrorMessage("New password must be at least 6 characters long.");
                isValid = false;
            }
    
            const newPasswordErrorMessage = validatePassword(newPassword);
            const confirmNewPasswordErrorMessage = validateConfirmPassword(newPassword, confirmNewPassword);
    
            setPasswordErrorMessage(passwordErrorMessage || newPasswordErrorMessage);
            setConfirmPasswordError(confirmNewPasswordErrorMessage);
    
            if (newPasswordErrorMessage || confirmNewPasswordErrorMessage || !currentPassword) {
                isValid = false;
            }
    
            updateData.currentPassword = currentPassword;
            updateData.newPassword = newPassword;
            updateData.confirmNewPassword = confirmNewPassword;
        }
    
        if (!isValid) {
            return;
        }
    
        if (Object.keys(updateData).length === 0) {
            toast.warn("No changes to save.");
            return;
        }
    
        try {
            //console.log("Sending request to:", apiUrl, "with data:", updateData);
            const response = await fetch(apiUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(updateData),
                credentials: 'include',
            });
    
            const data = await response.json();
            //console.log("Response:", response.status, data);
    
            if (response.ok) {
                console.info(data.message);
    
                if (activeTab === 'userID') {
                    setUserIDSuccessMessage("UserID updated successfully. Relogin using changed credentials....");
                    setNewUserID('');
                    setCurrentUserID('');
                }
                if (activeTab === 'password') {
                    setPasswordSuccessMessage("Password updated successfully. Relogin using changed credentials...");
                    setCurrentPassword('');
                    setNewPassword('');
                    setConfirmNewPassword('');
                }
             // === Call logout with reason FIRST ===
                try {
                    await fetch(`${API_BASE_URL}/logout`, {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                        },
                        credentials: 'include',
                        body: JSON.stringify({ reason: 'credentialChange' })
                    });
                } catch (err) {
                    console.warn("Logout API call failed:", err);
                }
                // onLogout('credentialChange'); // This triggers 
                navigate('/login?credentialChange=true'); // Add the query parameter here
                
            } else {
                if (response.status === 400) {
                    // Handle the specific 400 error for same passwords
                    if (data.message === "New password must differ from current") {
                        setPasswordErrorMessage(data.message);
                    } else {
                        // Handle other 400 errors if needed
                        console.error("Bad Request:", data.message);
                        // toast.error(`Bad Request: ${data.message}`);
                    }
                } else if (response.status === 401) {
                    // Check the specific error message to determine the cause of the 401
                    if (data.message.includes("Incorrect current UserID")) {
                        setUserIDErrorMessage(data.message);
                    } else if (data.message.includes("Incorrect current password")) {
                        setPasswordErrorMessage(data.message);
                    } else {
                        // If it's a 401 but not due to incorrect current credentials,
                        // assume it's a session expiration
                        // console.log("Unauthorized - redirecting to login (likely session expired):", data.message);
                        setUserIDErrorMessage(data.message || "Session expired, please log in again.");
                        navigate('/login?sessionExpired=true'); // Redirect on 401
                    }
                } else if (data.message.includes("UserID already taken")) {
                    setUserIDErrorMessage(data.message);
                } else if (data.message) {
                    console.error("Failed to update profile:", data.message);
                    // toast.error(`Failed to update profile: ${data.message}`);
                } else {
                    console.error("Failed to update profile.");
                    // toast.error("Failed to update profile.");
                }
            }
        } catch (error) {
            console.error('Error updating profile:', error);
            // toast.error('Error updating profile');
        }
    };
    
    const togglePasswordVisibility = (passwordField) => {
        switch (passwordField) {
            case 'currentPassword':
                setIsCurrentPasswordVisible(!isCurrentPasswordVisible);
                break;
            case 'newPassword':
                setIsNewPasswordVisible(!isNewPasswordVisible);
                break;
            case 'confirmNewPassword':
                setIsConfirmNewPasswordVisible(!isConfirmNewPasswordVisible);
                break;
            default:
                break;
        }
    };

    const handleNewUserIDChange = (e) => {
        const value = e.target.value;
        setNewUserID(value);
        setUserIDErrorMessage(validateUserId(value));
    };

    const handleNewPasswordChange = (e) => {
        const value = e.target.value;
        setNewPassword(value);
        setPasswordErrorMessage(validatePassword(value));
        if (!validateConfirmPassword(value, confirmNewPassword)) {
            setConfirmPasswordError('');
        }
    };

    const handleConfirmNewPasswordChange = (e) => {
        const value = e.target.value;
        setConfirmNewPassword(value);
        setConfirmPasswordError(validateConfirmPassword(newPassword, value));
    };

    return (
        <div className="bg-white rounded-lg shadow-xl border border-gray-200 p-8 w-96 text-gray-800 ">
            <h2 className="text-2xl font-bold mb-6 text-center text-[#117F8D]">User Security</h2>

            <div className="mb-6 flex border-b border-gray-200" >
                <button
                    type="button"
                    className={`py-3 px-6 cursor-pointer font-semibold ${activeTab === 'userID' ? 'border-b-4 border-[#117F8D] text-[#117F8D]' : 'text-gray-600 hover:text-gray-800 hover:border-b-2 border-gray-300 transition-colors duration-200'}`}
                    onClick={() => setActiveTab('userID')}
                >
                    Change UserID
                </button>
                <button
                    type="button"
                    className={`py-3 px-6 cursor-pointer font-semibold ${activeTab === 'password' ? 'border-b-4 border-[#117F8D] text-[#117F8D]' : 'text-gray-600 hover:text-gray-800 hover:border-b-2 border-gray-300 transition-colors duration-200'}`}
                    onClick={() => setActiveTab('password')}
                >
                    Change Password
                </button>
            </div>
            
            <form onSubmit={handleSubmit} className="space-y-4">
                {activeTab === 'userID' && (
                    <section>
                        {userIDSuccessMessage && <div className="text-green-500 mb-2">{userIDSuccessMessage}</div>}
                        {userIDErrorMessage && <p className="text-red-500 text-sm mt-1 mb-2">{userIDErrorMessage}</p>}

                        <div className="flex items-center space-x-2 mb-2">
                            <label htmlFor="currentUserID" className="text-sm font-medium text-gray-800 w-32 text-right">Current UserID:</label>
                            <input
                                type="text"
                                autoComplete="off"
                                id="currentUserID"
                                value={currentUserID}
                                onChange={(e) => setCurrentUserID(e.target.value)}
                                required
                                className="mt-1 block rounded-md border-gray-300 shadow-sm focus:border-[#2596be] focus:ring-[#2596be] sm:text-sm flex-1 bg-gray-50 px-4 py-3"
                            />
                        </div>

                        <div className="flex items-center space-x-2 mb-2">
                            <label htmlFor="newUserID" className="text-sm font-medium text-gray-800 w-32 text-right">New UserID:</label>
                            <input
                                type="text"
                                autoComplete="off"
                                id="newUserID"
                                value={newUserID}
                                onChange={handleNewUserIDChange}
                                className="mt-1 block rounded-md border-gray-300 shadow-sm focus:border-[#2596be] focus:ring-[#2596be] sm:text-sm flex-1 bg-gray-50 px-4 py-3"
                            />
                        </div>
                    </section>
                )}

                {activeTab === 'password' && (
                    <section>
                        {passwordSuccessMessage && <div className="text-green-500 mb-2">{passwordSuccessMessage}</div>}
                        {passwordErrorMessage && <p className="text-red-500 text-sm mt-1 mb-2">{passwordErrorMessage}</p>}
                        {confirmPasswordError && <p className="text-red-500 text-sm mt-1 mb-2">{confirmPasswordError}</p>}

                        <div className="flex items-center space-x-2 mb-2">
                            <label htmlFor="currentPassword" className="text-sm font-medium text-gray-800 w-32 text-right">Current Password:</label>
                            <div className="relative flex-1">
                                <input
                                    type={isCurrentPasswordVisible ? 'text' : 'password'}
                                    autoComplete="off"
                                    id="currentPassword"
                                    value={currentPassword}
                                    onChange={(e) => setCurrentPassword(e.target.value)}
                                    required
                                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-[#2596be] focus:ring-[#2596be] sm:text-sm bg-gray-50 px-4 py-3 pr-10"
                                />
                                <button
                                    type="button"
                                    className="absolute inset-y-0 right-3 flex items-center focus:outline-none text-gray-600 hover:text-gray-800"
                                    onClick={() => togglePasswordVisibility('currentPassword')}
                                >
                                    {isCurrentPasswordVisible ? <EyeOff size={20} /> : <Eye size={20} />}
                                </button>
                            </div>
                        </div>

                        <div className="flex items-center space-x-2 mb-2">
                            <label htmlFor="newPassword" className="text-sm font-medium text-gray-800 w-32 text-right">New Password:</label>
                            <div className="relative flex-1">
                                <input
                                    type={isNewPasswordVisible ? 'text' : 'password'}
                                    autoComplete="off"
                                    id="newPassword"
                                    value={newPassword}
                                    onChange={handleNewPasswordChange}
                                    required
                                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-[#2596be] focus:ring-[#2596be] sm:text-sm bg-gray-50 px-4 py-3 pr-10"
                                />
                                <button
                                    type="button"
                                    className="absolute inset-y-0 right-3 flex items-center focus:outline-none text-gray-600 hover:text-gray-800"
                                    onClick={() => togglePasswordVisibility('newPassword')}
                                >
                                    {isNewPasswordVisible ? <EyeOff size={20} /> : <Eye size={20} />}
                                </button>
                            </div>
                        </div>

                        <div className="flex items-center space-x-2 mb-2">
                            <label htmlFor="confirmNewPassword" className="text-sm font-medium text-gray-800 w-32 text-right">Confirm Password:</label>
                            <div className="relative flex-1">
                                <input
                                    type={isConfirmNewPasswordVisible ? 'text' : 'password'}
                                    autoComplete="off"
                                    id="confirmNewPassword"
                                    value={confirmNewPassword}
                                    onChange={handleConfirmNewPasswordChange}
                                    required
                                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-[#2596be] focus:ring-[#2596be] sm:text-sm bg-gray-50 px-4 py-3 pr-10"
                                />
                                <button
                                    type="button"
                                    className="absolute inset-y-0 right-3 flex items-center focus:outline-none text-gray-600 hover:text-gray-800"
                                    onClick={() => togglePasswordVisibility('confirmNewPassword')}
                                >
                                    {isConfirmNewPasswordVisible ? <EyeOff size={20} /> : <Eye size={20} />}
                                </button>
                            </div>
                        </div>
                    </section>
                )}

                <button type="submit" className="w-full bg-[#117F8D]  cursor-pointer  hover:bg-[#005f6a] text-white font-bold py-3 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2596be] focus:ring-opacity-50 shadow-md hover:shadow-lg transition-shadow duration-200">
                    Save Changes
                </button>
            </form>
        </div>
    );
};

export default UserSettings;