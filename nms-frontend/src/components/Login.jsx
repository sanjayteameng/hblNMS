// import React, { useState, useEffect, useRef } from 'react';
// import { useNavigate, useLocation } from 'react-router-dom';
// import {
//   Eye,
//   EyeOff,
//   Lock,
//   User,
//   AlertCircle,
//   Moon,
//   Sun,
//   X,
//   Mail,
// } from 'lucide-react';
// import { API_BASE_URL } from '../config';
// import Draggable from 'react-draggable';

// // Define logos for light and dark modes
// import lightModeLogo from '../assets/logo1.png';
// import darkModeLogo from '../assets/logo2.png';

// const Login = ({ onLogin, isLoggedIn }) => {
//   const [userName, setUserName] = useState('');
//   const [password, setPassword] = useState('');
//   const [showPassword, setShowPassword] = useState(false);
//   const [sessionExpiredMessage, setSessionExpiredMessage] = useState('');
//   const [requiredFieldsError, setRequiredFieldsError] = useState('');
//   const [loginFailedError, setLoginFailedError] = useState('');
//   const [anotherSessionError, setAnotherSessionError] = useState('');
//   const navigate = useNavigate();
//   const location = useLocation();
//   const [isLoading, setIsLoading] = useState(false);
//   const [isDarkMode, setIsDarkMode] = useState(false);
//   const [pageLoaded, setPageLoaded] = useState(false);
//   const topologyRef = useRef(null);
//   const [showForgotModal, setShowForgotModal] = useState(false);
//   const [recoveryEmail, setRecoveryEmail] = useState('');
//   const [forgotMessage, setForgotMessage] = useState('');
//   const [forgotError, setForgotError] = useState('');
//   const [sending, setSending] = useState(false);

//   // Session modal state + force login trigger (added)
//   const [showSessionModal, setShowSessionModal] = useState(false);
//   const [forceLoginTrigger, setForceLoginTrigger] = useState(false);

//   useEffect(() => {
//     if (isLoggedIn) {
//       navigate('/home', { replace: true });
//     }
//   }, [isLoggedIn, navigate]);

//   useEffect(() => {
//     setTimeout(() => {
//       setPageLoaded(true);
//     }, 0);
//   }, []);

//   useEffect(() => {
//     const searchParams = new URLSearchParams(location.search);
//     if (searchParams.get('sessionExpired') === 'true') {
//       setSessionExpiredMessage('Your session has expired. Please log in again.');
//     } else if (searchParams.get('credentialChange') === 'true') {
//       setSessionExpiredMessage('Your UserID or password has been successfully updated. Please log in with your new credentials.');
//     } else if (searchParams.get('credentialChange') === 'true') {
//       setSessionExpiredMessage('Your privilege level or credentials have been updated by an admin. Please log in again.');
//     }
//     else if (searchParams.get('normalUser') === 'true') {
//       setSessionExpiredMessage('Admin already exists..You have been registered as a normal user with Low Privilege. Please log in to continue.');
//     } else {
//       setSessionExpiredMessage('');
//     }
//   }, [location.search]);
  
//   useEffect(() => {
//     const checkAdmin = async () => {
//       try {
//         const response = await fetch(`${API_BASE_URL}/api/check-admin`);
//         const data = await response.json();
//         if (!data.adminExists && !isLoggedIn) {
//           navigate('/register?setupMode=true', { replace: true });
//         }
//       } catch (error) {
//         console.error("Error checking admin:", error);
//       }
//     };
//     checkAdmin();
//   }, [navigate, isLoggedIn]);

//   const handleLogin = async (forceLogin = false) => {
//     // Clear all error messages before attempting login
//     setRequiredFieldsError('');
//     setLoginFailedError('');
//     setAnotherSessionError('');
//     setSessionExpiredMessage('');

//     setIsLoading(true);

//     if (!userName || !password) {
//       setRequiredFieldsError('Username and password are required.');
//       setIsLoading(false);
//       return;
//     }

//     const payload = { username: userName, password, forceLogin };
//     //console.log('Sending login request:', payload);

//     try {
//       const response = await fetch(`${API_BASE_URL}/login`, {
//         method: 'POST',
//         credentials: 'include',
//         headers: { 'Content-Type': 'application/json' },
//         body: JSON.stringify(payload),
//       });

//       if (response.ok) {
//         const data = await response.json();
//         //console.log('Login response:', data);
//         localStorage.setItem('isAdmin', data.user.is_admin.toString());
//         onLogin(data.user.username, data.mustChangePassword,data.user.privilege_level);
//         if (data.mustChangePassword === true) {
//           //console.log('Navigating to /change-password');
//           navigate('/change-password', { replace: true });
//         } else {
//           //console.log('Navigating to /home');
//           navigate('/home', { replace: true });
//         }
//       } else {
//         const errorData = await response.json();
//         //console.log('Login error response:', errorData);
//         if (response.status === 409 && errorData.alreadyLoggedIn) {
//           // show modal instead of window.confirm
//           setShowSessionModal(true);
//         } else if (response.status === 401) {
//           setLoginFailedError(errorData.message || 'Invalid username or password.');
//         } else {
//           setLoginFailedError(errorData.message || 'Login failed.');
//         }
//       }
//     } catch (error) {
//       console.error('Login error:', error);
//       setLoginFailedError('An unexpected error occurred. Please try again.');
//     } finally {
//       setIsLoading(false);
//     }
//   };

//   // Handle "Continue & Logout Other Session"
//   const handleForceLogin = () => {
//     setShowSessionModal(false);
//     setForceLoginTrigger(true);
//   };

//   useEffect(() => {
//     if (forceLoginTrigger) {
//       handleLogin(true);
//       setForceLoginTrigger(false);
//     }
//   }, [forceLoginTrigger]);

//   const handleRegisterClick = () => {
//     navigate('/register');
//   };


//   const handleForgotPassword = async () => {
//     setForgotError('');
//     setForgotMessage('');
//     if (!recoveryEmail) {
//       setForgotError('Please enter admin registered email.');
//       return;
//     }
//     try {
//       setSending(true);
//       const response = await fetch(`${API_BASE_URL}/api/forgot-password`, {
//         method: 'POST',
//         headers: { 'Content-Type': 'application/json' },
//         body: JSON.stringify({ email: recoveryEmail }),
//       });
//       const data = await response.json();
//       if (response.ok) {
//         setForgotMessage('Password reset link sent to your email (valid for 15 minutes).');
//       } else {
//         setForgotError(data.error || 'Failed to send email. Check email or SMTP settings.');
//       }
//     } catch (err) {
//       console.error('Forgot password error:', err);
//       setForgotError('Server not reachable. Try again later.');
//     } finally {
//       setSending(false);
//     }
//   };
//   const generateTopology = () => {
//     if (!topologyRef.current) return;
//     const svg = topologyRef.current;
//     svg.innerHTML = '';
//     const nodes = [];
//     const numNodes = 8;
//     const radius = 80;
//     const centerX = 100;
//     const centerY = 100;

//     for (let i = 0; i < numNodes; i++) {
//       const angle = (i / numNodes) * 2 * Math.PI;
//       const x = centerX + radius * Math.cos(angle);
//       const y = centerY + radius * Math.sin(angle);
//       nodes.push({ x, y });
//       const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
//       circle.setAttribute('cx', x);
//       circle.setAttribute('cy', y);
//       circle.setAttribute('r', '8');
//       circle.setAttribute('fill', 'white');
//       svg.appendChild(circle);
//     }

//     for (let i = 0; i < nodes.length; i++) {
//       for (let j = i + 1; j < nodes.length; j++) {
//         const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
//         path.setAttribute('d', `M${nodes[i].x} ${nodes[i].y} L${nodes[j].x} ${nodes[j].y}`);
//         path.setAttribute('stroke', 'white');
//         path.setAttribute('stroke-width', '2');
//         path.setAttribute('stroke-dasharray', '10 5');
//         path.setAttribute('opacity', '0.7');
//         const animate = document.createElementNS('http://www.w3.org/2000/svg', 'animate');
//         animate.setAttribute('attributeName', 'stroke-dashoffset');
//         animate.setAttribute('from', '0');
//         animate.setAttribute('to', '-15');
//         animate.setAttribute('dur', '1.5s');
//         animate.setAttribute('repeatCount', 'indefinite');
//         path.appendChild(animate);
//         svg.appendChild(path);
//       }
//     }
//   };

//   useEffect(() => {
//     generateTopology();
//   }, []);

//   // Determine which logo to use based on dark mode state
//   const companyLogo = isDarkMode ? darkModeLogo : lightModeLogo;

//   return (
//     <div className={`min-h-screen flex items-center justify-center p-6 ${isDarkMode ? 'bg-black' : 'bg-white'}`}>
//       <style>
//         {`
//           @keyframes fadeIn {
//             from { opacity: 0; transform: scale(0.95); }
//             to { opacity: 1; transform: scale(1); }
//           }
//           .animate-fadeIn {
//             animation: fadeIn 0.20s ease-out;
//           }
//         `}
//       </style>
//       <div className={`w-full max-w-4xl transition-all duration-50 transform ${pageLoaded ? 'translate-y-0 opacity-100' : 'translate-y-8 opacity-0'} relative`}>
//         <div className={`rounded-2xl shadow-[0_0_20px_10px_rgba(0,0,0,0.3)] backdrop-blur-lg border flex overflow-hidden ${isDarkMode ? 'bg-gray-800/80 border-indigo-950' : 'bg-white/90 border-white/80'}`}>
//           <div className={`w-1/2 p-8 flex flex-col justify-between ${isDarkMode ? 'bg-gradient-to-r from-cyan-900 to-cyan-900' : 'bg-gradient-to-r from-cyan-600 to-cyan-700'}`}>
//             <div className="flex flex-col items-center">
//               <div className="w-[350px] mb-6">
//                 <img src={companyLogo} alt="Company Logo" className="w-3/4 h-16 mx-auto border-2 border-white/20 object-cover" style={{ borderRadius: '30px' }} />
//               </div>
//               <div>
//                 <h1 className="text-xl font-bold text-blue-100 text-center tracking-tight">Team Engineers Advanced Technologies India Pvt. Ltd.</h1>
//                 <p className="text-sm text-center text-blue-100 mt-2">Network Management System</p>
//               </div>
//             </div>
//             <div className="mt-8 flex justify-center">
//               <svg ref={topologyRef} className="w-3/4 h-auto" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg"></svg>
//             </div>
//             <p className="text-xs text-center text-cyan-200 mt-4">Anchoring Next Generation Networks</p>
//           </div>
//           <div className="w-1/2 p-8 relative">
//             <div className="absolute top-4 right-4 z-50">
//             </div>
//             <h2 className={`text-xl font-semibold mb-6 ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>Login</h2>

//             {sessionExpiredMessage && (
//               <div className="mb-4 p-2 bg-green-100 border border-green-400 text-green-700 rounded text-center">{sessionExpiredMessage}</div>
//             )}
//             {requiredFieldsError && (
//               <p className="mb-4 p-2 bg-orange-100 border border-red-400 text-orange-700 rounded text-center">{requiredFieldsError}</p>
//             )}
//             {loginFailedError && (
//               <p className="mb-4 p-2 bg-orange-100 border border-red-400 text-orange-700 rounded text-center">{loginFailedError}</p>
//             )}
//             {anotherSessionError && (
//               <p className="mb-4 p-2 bg-orange-100 border border-red-400 text-orange-700 rounded text-center">{anotherSessionError}</p>
//             )}
//             {isLoading && (
//               <div className="absolute top-0 left-0 h-1 bg-blue-600 animate-pulse" style={{ width: '100%' }}></div>
//             )}

//             <div className="space-y-6">
//               <div className="mb-5">
//                 <label htmlFor="username" className={`block text-sm font-medium mb-1.5 transition-colors ${isDarkMode ? 'text-gray-200' : 'text-gray-700'}`}>
//                   UserID
//                 </label>
//                 <div className="relative">
//                   <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
//                     <User size={18} className={`transition-colors ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`} />
//                   </div>
//                   <input
//                     id="username"
//                     type="text"
//                     autoComplete="off"
//                     className={`block w-full pl-10 pr-3 py-2.5 rounded-md text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:border-transparent transition-all duration-200 ${isDarkMode ? 'bg-gray-700/60 border-gray-600 focus:ring-blue-500/70 text-white placeholder-gray-500' : 'bg-white border-gray-300 focus:ring-blue-500'}`}
//                     placeholder="Enter userID"
//                     value={userName}
//                     onChange={(e) => setUserName(e.target.value)}

//                   />
//                 </div>
//               </div>
//               <div className="mb-4">
//                 <label htmlFor="password" className={`block text-sm font-medium mb-1.5 transition-colors ${isDarkMode ? 'text-gray-200' : 'text-gray-700'}`}>
//                   Password
//                 </label>
//                 <div className="relative">
//                   <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
//                     <Lock size={18} className={`transition-colors ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`} />
//                   </div>
//                   <input
//                     id="password"
//                     autoComplete="off"
//                     type={showPassword ? 'text' : 'password'}
//                     className={`block w-full pl-10 pr-10 py-2.5 rounded-md placeholder-gray-400 focus:outline-none focus:ring-2 focus:border-transparent transition-all duration-200 ${isDarkMode ? 'bg-gray-700/60 border-gray-600 focus:ring-blue-500/70 text-white placeholder-gray-500' : 'bg-white border-gray-300 focus:ring-blue-500'}`}
//                     placeholder="••••••••••"
//                     value={password}
//                     onChange={(e) => setPassword(e.target.value)}
//                   />
//                   <button
//                     type="button"
//                     className={`absolute inset-y-0 right-0 pr-3 flex items-center transition-colors ${isDarkMode ? 'text-gray-400 hover:text-gray-300' : 'text-gray-400 hover:text-gray-500'}`}
//                     onClick={() => setShowPassword(!showPassword)}
//                   >
//                     {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
//                   </button>
//                 </div>
//               </div>
//               <button
//                 onClick={() => handleLogin()}
//                 className={`w-full py-3 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white transition-all duration-300 bg-cyan-600 hover:bg-cyan-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 cursor-pointer`}
//                 disabled={isLoading}
//               >
//                 {isLoading ? (
//                   <>
//                     <svg className="animate-spin inline-block -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
//                       <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
//                       <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
//                     </svg>
//                     Authenticating...
//                   </>
//                 ) : (
//                   'Login'
//                 )}
//               </button>
//               <button
//                 onClick={handleRegisterClick}
//                 className={`w-full py-3 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium transition-all duration-300 cursor-pointer ${isDarkMode ? 'bg-gray-700 text-gray-200 hover:bg-gray-600' : 'bg-gray-300 text-gray-700 hover:bg-gray-400'}`}
//               >
//                 Register
//               </button>
//             </div>

//           <div className="text-center mt-4">
//             <button
//               type="button"
//               onClick={() => setShowForgotModal(true)}
//               className="text-sm text-cyan-600 hover:text-cyan-800 font-medium"
//             >
//               Forgot Password?
//             </button>
//           </div>

//           {/* Forgot Password Modal */}
//           {showForgotModal && (
//             <Draggable>
//                 <div className="fixed inset-0  bg-opacity-40 flex items-center justify-center z-50 cursor-move">
//     <div className="bg-white rounded-xl p-6 shadow-lg w-96">
//       <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
//         <Mail size={18} /> Reset Password (Admin Only)
//       </h3>
//       {forgotMessage && <p className="text-green-600 mb-2 text-sm">{forgotMessage}</p>}
//       {forgotError && <p className="text-red-600 mb-2 text-sm">{forgotError}</p>}
//       <input
//         type="email"
//         className="w-full border rounded-md px-3 py-2 mb-4"
//         placeholder="Enter your registered email"
//         value={recoveryEmail}
//         onChange={(e) => setRecoveryEmail(e.target.value)}
//       />
//       <div className="flex justify-end gap-2">
//         <button
//           onClick={() => setShowForgotModal(false)}
//           className="px-3 py-2 text-sm rounded-md bg-gray-300 hover:bg-gray-400 cursor-pointer"
//         >
//           Cancel
//         </button>
//         <button
//           onClick={handleForgotPassword}
//           disabled={sending}
//           className="px-3 py-2 text-sm rounded-md bg-cyan-600 text-white hover:bg-cyan-700 disabled:opacity-60 cursor-pointer"
//         >
//           {sending ? 'Sending...' : 'Send Reset Link'}
//         </button>
//       </div>
//     </div>
//   </div>
//             </Draggable>

//   )}

//             <div className={`mt-6 text-center text-xs ${isDarkMode ? 'text-black' : 'text-black'}`}>
//               <p>© 2025 Team Engineers. All rights reserved.</p>
//               <p className="mt-1">Version 11.0(Dev)</p>
//             </div>
//           </div>

//           {/* Session Modal (modern design) */}
//           {showSessionModal && (
//             <div className="fixed inset-0 bg-black/20 backdrop-blur-xs flex items-center justify-center z-50">
//               <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 relative animate-fadeIn">
//                 <button
//                   onClick={() => setShowSessionModal(false)}
//                   className="absolute top-3 right-3 text-gray-500 hover:text-gray-700"
//                 >
//                   <X size={20} />
//                 </button>
//                 <h3 className="text-lg font-semibold text-gray-800 mb-3">Active Session Detected</h3>
//                <div className="bg-gray-50 p-3 rounded-md text-sm text-gray-700 mb-4 border border-gray-200">
//                 <p className="font-medium mb-1">Possible causes you are seeing this message:</p>
//                 <ul className="list-disc ml-5 space-y-1">
//                   <li>You might have closed the browser without logging out.</li>
//                   <li>You may have signed in from another browser or device.</li>
//                 </ul>
//               </div>
//                 <div className="flex justify-end gap-3">
//                   <button
//                     onClick={() => setShowSessionModal(false)}
//                     className="px-4 py-2 rounded-md border border-gray-300 text-gray-700 hover:bg-gray-100 hover:shadow-md cursor-pointer"
//                   >
//                     Cancel
//                   </button>
//                   <button
//                     onClick={handleForceLogin}
//                     className="px-4 py-2 rounded-md bg-cyan-600 text-white hover:bg-cyan-700 hover:shadow-md cursor-pointer"
//                   >
//                     Continue & Logout Other Session
//                   </button>
//                 </div>
//               </div>
//             </div>
//           )}

//         </div>
//       </div>
//     </div>
//   );
// };

// export default Login;


import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Eye,
  EyeOff,
  Lock,
  User,
  X,
} from 'lucide-react';
import { API_BASE_URL, APP_VERSION } from '../config';

// Define logos for light and dark modes
import lightModeLogo from '../assets/logo1.png';
import darkModeLogo from '../assets/logo2.png';

const Login = ({ onLogin, isLoggedIn }) => {
  const [userName, setUserName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [sessionExpiredMessage, setSessionExpiredMessage] = useState('');
  const [requiredFieldsError, setRequiredFieldsError] = useState('');
  const [loginFailedError, setLoginFailedError] = useState('');
  const [anotherSessionError, setAnotherSessionError] = useState('');
  const [showSessionModal, setShowSessionModal] = useState(false);
  const [forceLoginTrigger, setForceLoginTrigger] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();
  const [isLoading, setIsLoading] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [pageLoaded, setPageLoaded] = useState(false);
  const topologyRef = useRef(null);

  useEffect(() => {
    if (isLoggedIn) {
      navigate('/home', { replace: true });
    }
  }, [isLoggedIn, navigate]);

  useEffect(() => {
    setTimeout(() => {
      setPageLoaded(true);
    }, 0);
  }, []);

  useEffect(() => {
    const searchParams = new URLSearchParams(location.search);
    if (searchParams.get('sessionExpired') === 'true') {
      setSessionExpiredMessage('Your session has expired. Please log in again.');
    } else if (searchParams.get('credentialChange') === 'true') {
      setSessionExpiredMessage('Your UserID or password has been successfully updated. Please log in with your new credentials.');
    } else if (searchParams.get('normalUser') === 'true') {
      setSessionExpiredMessage('Admin already exists..You have been registered as a normal user with Low Privilege. Please log in to continue.');
    } else {
      setSessionExpiredMessage('');
    }
  }, [location.search]);

  useEffect(() => {
    const checkAdmin = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/api/check-admin`);
        const data = await response.json();
        if (!data.adminExists && !isLoggedIn) {
          navigate('/register?setupMode=true', { replace: true });
        }
      } catch (error) {
        console.error("Error checking admin:", error);
      }
    };
    checkAdmin();
  }, [navigate, isLoggedIn]);

  const handleLogin = async (forceLogin = false) => {
    setRequiredFieldsError('');
    setLoginFailedError('');
    setAnotherSessionError('');
    setSessionExpiredMessage('');
    setIsLoading(true);

    if (!userName || !password) {
      setRequiredFieldsError('Username and password are required.');
      setIsLoading(false);
      return;
    }

    const payload = { username: userName, password, forceLogin };

    try {
      const response = await fetch(`${API_BASE_URL}/login`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (response.ok) {
        const data = await response.json();
        localStorage.setItem('isAdmin', data.user.is_admin.toString());
        onLogin(data.user.username, data.mustChangePassword, data.user.privilege_level);
        if (data.mustChangePassword === true) {
          navigate('/change-password', { replace: true });
        } else {
          navigate('/home', { replace: true });
        }
      } else {
        const errorData = await response.json();
        if (response.status === 409 && errorData.alreadyLoggedIn) {
          setShowSessionModal(true);
        } else if (response.status === 401) {
          setLoginFailedError(errorData.message || 'Invalid username or password.');
        } else {
          setLoginFailedError(errorData.message || 'Login failed.');
        }
      }
    } catch (error) {
      console.error('Login error:', error);
      setLoginFailedError('An unexpected error occurred. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleForceLogin = () => {
    setShowSessionModal(false);
    setForceLoginTrigger(true);
  };

  useEffect(() => {
    if (forceLoginTrigger) {
      handleLogin(true);
      setForceLoginTrigger(false);
    }
  }, [forceLoginTrigger]);

  const handleRegisterClick = () => {
    navigate('/register');
  };

  const generateTopology = () => {
    if (!topologyRef.current) return;
    const svg = topologyRef.current;
    svg.innerHTML = '';
    const nodes = [];
    const numNodes = 8;
    const radius = 80;
    const centerX = 100;
    const centerY = 100;

    for (let i = 0; i < numNodes; i++) {
      const angle = (i / numNodes) * 2 * Math.PI;
      const x = centerX + radius * Math.cos(angle);
      const y = centerY + radius * Math.sin(angle);
      nodes.push({ x, y });
      const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      circle.setAttribute('cx', x);
      circle.setAttribute('cy', y);
      circle.setAttribute('r', '8');
      circle.setAttribute('fill', 'white');
      svg.appendChild(circle);
    }

    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', `M${nodes[i].x} ${nodes[i].y} L${nodes[j].x} ${nodes[j].y}`);
        path.setAttribute('stroke', 'white');
        path.setAttribute('stroke-width', '2');
        path.setAttribute('stroke-dasharray', '10 5');
        path.setAttribute('opacity', '0.7');
        const animate = document.createElementNS('http://www.w3.org/2000/svg', 'animate');
        animate.setAttribute('attributeName', 'stroke-dashoffset');
        animate.setAttribute('from', '0');
        animate.setAttribute('to', '-15');
        animate.setAttribute('dur', '1.5s');
        animate.setAttribute('repeatCount', 'indefinite');
        path.appendChild(animate);
        svg.appendChild(path);
      }
    }
  };

  useEffect(() => {
    generateTopology();
  }, []);

  const companyLogo = isDarkMode ? darkModeLogo : lightModeLogo;

  return (
    <div className={`min-h-screen flex items-center justify-center p-6 ${isDarkMode ? 'bg-black' : 'bg-white'}`}>
      <style>
        {`
          @keyframes fadeIn {
            from { opacity: 0; transform: scale(0.95); }
            to { opacity: 1; transform: scale(1); }
          }
          .animate-fadeIn {
            animation: fadeIn 0.20s ease-out;
          }
        `}
      </style>
      <div className={`w-full max-w-4xl transition-all duration-50 transform ${pageLoaded ? 'translate-y-0 opacity-100' : 'translate-y-8 opacity-0'} relative`}>

        {/* Updated Modern Modal */}
        {showSessionModal && (
          <div className="fixed inset-0 bg-black/20 backdrop-blur-xs flex items-center justify-center z-50">
            <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 relative animate-fadeIn">
              <button
                onClick={() => setShowSessionModal(false)}
                className="absolute top-3 right-3 text-gray-500 hover:text-gray-700 cursor-pointer"
              >
                <X size={20} />
              </button>
              <h3 className="text-lg font-semibold text-gray-800 mb-3">Active Session Detected</h3>
             <div className="bg-gray-50 p-3 rounded-md text-sm text-gray-700 mb-4 border border-gray-200">
              <p className="font-medium mb-1">Possible causes you are seeing this message:</p>
              <ul className="list-disc ml-5 space-y-1">
                <li>You might have closed the browser without logging out.</li>
                <li>You may have signed in from another browser or device.</li>
              </ul>
            </div>
              <div className="flex justify-end gap-3">
                <button
                  onClick={() => setShowSessionModal(false)}
                  className="px-4 py-2 rounded-md border border-gray-300 text-gray-700 hover:bg-gray-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={handleForceLogin}
                   className="px-4 py-2 rounded-md bg-cyan-600 text-white hover:bg-cyan-700 shadow-sm hover:shadow-md cursor-pointer"
                >
                  Continue & Logout Other Session
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Login Box */}
        <div className={`rounded-2xl shadow-[0_0_20px_10px_rgba(0,0,0,0.3)] backdrop-blur-lg border flex overflow-hidden ${isDarkMode ? 'bg-gray-800/80 border-indigo-950' : 'bg-white/90 border-white/80'}`}>
          <div className={`w-1/2 p-8 flex flex-col justify-between ${isDarkMode ? 'bg-gradient-to-r from-cyan-900 to-cyan-900' : 'bg-gradient-to-r from-cyan-600 to-cyan-700'}`}>
            <div className="flex flex-col items-center">
              <div className="w-[350px] mb-6">
                <img src={companyLogo} alt="Company Logo" className="w-3/4 h-16 mx-auto border-2 border-white/20 object-cover" style={{ borderRadius: '30px' }} />
              </div>
              <div>
                <h1 className="text-xl font-bold text-blue-100 text-center tracking-tight">Team Engineers Advanced Technologies India Pvt. Ltd.</h1>
                <p className="text-sm text-center text-blue-100 mt-2">Network Management System</p>
              </div>
            </div>
            <div className="mt-8 flex justify-center">
              <svg ref={topologyRef} className="w-3/4 h-auto" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg"></svg>
            </div>
            <p className="text-xs text-center text-cyan-200 mt-4">Anchoring Next Generation Networks</p>
          </div>

          {/* Right - Login form */}
          <div className="w-1/2 p-8 relative">
            <h2 className={`text-xl font-semibold mb-6 ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>Login</h2>

            {sessionExpiredMessage && (
              <div className="mb-4 p-2 bg-green-100 border border-green-400 text-green-700 rounded text-center">{sessionExpiredMessage}</div>
            )}
            {requiredFieldsError && (
              <p className="mb-4 p-2 bg-orange-100 border border-red-400 text-orange-700 rounded text-center">{requiredFieldsError}</p>
            )}
            {loginFailedError && (
              <p className="mb-4 p-2 bg-orange-100 border border-red-400 text-orange-700 rounded text-center">{loginFailedError}</p>
            )}
            {anotherSessionError && (
              <p className="mb-4 p-2 bg-orange-100 border border-red-400 text-orange-700 rounded text-center">{anotherSessionError}</p>
            )}

            {isLoading && (
              <div className="absolute top-0 left-0 h-1 bg-blue-600 animate-pulse" style={{ width: '100%' }}></div>
            )}

            <div className="space-y-6">
              <div className="mb-5">
                <label htmlFor="username" className={`block text-sm font-medium mb-1.5 transition-colors ${isDarkMode ? 'text-gray-200' : 'text-gray-700'}`}>
                  UserID
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <User size={18} className={`${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`} />
                  </div>
                  <input
                    id="username"
                    type="text"
                    autoComplete="off"
                    className={`block w-full pl-10 pr-3 py-2.5 rounded-md text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:border-transparent transition-all duration-200 ${isDarkMode ? 'bg-gray-700/60 border-gray-600 focus:ring-blue-500/70 text-white placeholder-gray-500' : 'bg-white border-gray-300 focus:ring-blue-500'}`}
                    placeholder="Enter userID"
                    value={userName}
                    onChange={(e) => setUserName(e.target.value)}
                  />
                </div>
              </div>

              <div className="mb-4">
                <label htmlFor="password" className={`block text-sm font-medium mb-1.5 transition-colors ${isDarkMode ? 'text-gray-200' : 'text-gray-700'}`}>
                  Password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Lock size={18} className={`${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`} />
                  </div>
                  <input
                    id="password"
                    autoComplete="off"
                    type={showPassword ? 'text' : 'password'}
                    className={`block w-full pl-10 pr-10 py-2.5 rounded-md placeholder-gray-400 focus:outline-none focus:ring-2 focus:border-transparent transition-all duration-200 ${isDarkMode ? 'bg-gray-700/60 border-gray-600 focus:ring-blue-500/70 text-white placeholder-gray-500' : 'bg-white border-gray-300 focus:ring-blue-500'}`}
                    placeholder="••••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    className={`absolute inset-y-0 right-0 pr-3 flex items-center ${isDarkMode ? 'text-gray-400 hover:text-gray-300' : 'text-gray-400 hover:text-gray-500'}`}
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <button
                onClick={() => handleLogin()}
                className="w-full py-3 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-cyan-600 hover:bg-cyan-700 transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 cursor-pointer"
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <svg className="animate-spin inline-block -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Authenticating...
                  </>
                ) : (
                  'Login'
                )}
              </button>

              <button
                onClick={handleRegisterClick}
                className={`w-full py-3 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium transition-all duration-300 cursor-pointer ${isDarkMode ? 'bg-gray-700 text-gray-200 hover:bg-gray-600' : 'bg-gray-300 text-gray-700 hover:bg-gray-400'}`}
              >
                Register
              </button>
            </div>

            <div className={`mt-6 text-center text-xs ${isDarkMode ? 'text-black' : 'text-black'}`}>
              <p>© 2026 Team Engineers. All rights reserved.</p>
              <p className="mt-1">Version {APP_VERSION}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
