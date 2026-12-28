// import React, { useState, useEffect, useRef } from 'react';
// import { useNavigate, useLocation } from 'react-router-dom';
// import { toast } from 'react-toastify';
// import { Eye, EyeOff, Lock, User, AlertCircle, Moon, Sun, CheckCircle, Info } from 'lucide-react';
// import { API_BASE_URL } from '../config';

// // Define logos for light and dark modes
// import lightModeLogo from '../assets/logo1.png';
// import darkModeLogo from '../assets/logo2.png';

// const Register = () => {
//   const [userId, setUserId] = useState('');
//   const [password, setPassword] = useState('');
//   const [confirmPassword, setConfirmPassword] = useState('');
//   const [name, setName] = useState('');
//   const [showPassword, setShowPassword] = useState(false);
//   const [showConfirmPassword, setShowConfirmPassword] = useState(false);
//   const [isLoading, setIsLoading] = useState(false);
//   const [isDarkMode, setIsDarkMode] = useState(false);
//   const [error, setError] = useState('');
//   const [fieldErrors, setFieldErrors] = useState({
//     name: '',
//     userId: '',
//     password: '',
//     confirmPassword: '',
//   });
//   const [passwordStrength, setPasswordStrength] = useState(0);
//   const [isSubmitted, setIsSubmitted] = useState(false);
// const [email, setEmail] = useState('');
// const [emailError, setEmailError] = useState('');

//   const [userIdError, setUserIdError] = useState('');
//   const [passwordError, setPasswordError] = useState('');
//   const [confirmPasswordError, setConfirmPasswordError] = useState('');
//   const [nameError, setNameError] = useState('');
//   const [passwordMatchMessage, setPasswordMatchMessage] = useState('');

//   const topologyRef = useRef(null);
//   const navigate = useNavigate();
//   const location = useLocation();
//   const isSetupMode = new URLSearchParams(location.search).get('setupMode') === 'true';

//   // Validation Functions
//   const validateUserId = (uid) => {
//     if (!uid) return 'UserID is required.';
//     if (uid.includes(' ')) return 'UserID should not contain spaces.';
//     if (uid.length < 4) return 'UserID must be at least 4 characters long.';
//     return '';
//   };
// const validateEmail = (mail) => {
//   if (!mail) return 'Email is required.';
//   const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
//   if (!emailRegex.test(mail)) return 'Invalid email format.';
//   return '';
// };

//   const validatePassword = (pw) => {
//     if (!pw) return 'Password is required.';
//     if (pw.includes(' ')) return 'Password should not contain spaces.';
//     if (pw.length < 6) return 'Password must be at least 6 characters long.';
//     return '';
//   };

//   const validateConfirmPassword = (pw, cpw) => {
//     if (!cpw) return 'Confirm Password is required.';
//     if (pw !== cpw) return 'Passwords do not match.';
//     return '';
//   };

//   const validateName = (fullName) => {
//     if (!fullName) return 'Name is required.';
//     if (fullName.length > 50) return 'Name cannot be more than 50 characters long.';
//     return '';
//   };

// const handleRegister = async () => {
//   setIsSubmitted(true);

//   // Validate all fields
//   const userIdErrorMessage = validateUserId(userId);
//   const passwordErrorMessage = validatePassword(password);
//   const confirmPasswordErrorMessage = validateConfirmPassword(password, confirmPassword);
//   const nameErrorMessage = validateName(name);
// const emailErrorMessage = isSetupMode ? validateEmail(email) : '';

//   // Set individual field errors
//   setUserIdError(userIdErrorMessage);
//   setPasswordError(passwordErrorMessage);
//   setConfirmPasswordError(confirmPasswordErrorMessage);
//   setNameError(nameErrorMessage);
//   setEmailError(emailErrorMessage);
//   setPasswordMatchMessage('');
//   setError('');

//   // Stop if any validation fails
//   if (
//     userIdErrorMessage ||
//     passwordErrorMessage ||
//     confirmPasswordErrorMessage ||
//     nameErrorMessage ||
//     emailErrorMessage
//   ) {
//     return;
//   }

//   setIsLoading(true);

//   try {
//     // Check if admin exists before registering
//     const adminCheckResponse = await fetch(`${API_BASE_URL}/api/check-admin`);
//     const adminCheckData = await adminCheckResponse.json();
//     const adminExists = adminCheckData.adminExists;

//     const response = await fetch(`${API_BASE_URL}/register`, {
//       method: 'POST',
//       headers: { 'Content-Type': 'application/json' },
//       body: JSON.stringify(
//         isSetupMode
//           ? { userId, password, name, email }
//           : { userId, password, name } // omit email for normal users
//       ),   
//      });

//     const data = await response.json();

//     if (response.ok) {
//       if (isSetupMode && adminExists) {
//         toast.warn(
//           'An admin has already been registered. You have been registered as a normal user with Low Privilege.'
//         );
//         navigate('/login?normalUser=true');
//       } else {
//         toast.success(data.message || 'Registration successful!');
//         navigate('/login');
//       }
//     } else {
//       switch (response.status) {
//         case 403:
//           toast.warn(data.message || 'Maximum user limit reached.');
//           setError(data.message || 'Maximum user limit reached.');
//           break;
//         case 409:
//           toast.warn(data.message || 'UserID or Email already taken.');
//           setUserIdError(data.message || 'UserID or Email already taken.');
//           break;
//         default:
//           toast.error(data.message || 'Registration failed.');
//           setError(data.message || 'Registration failed.');
//       }
//     }
//   } catch (error) {
//     console.error('Registration error:', error);
//     setError('Registration failed: An unexpected error occurred.');
//   } finally {
//     setIsLoading(false);
//   }
// };

//   const handleBackToLogin = () => {
//     navigate('/login');
//   };

//   const handleShowPasswordToggle = () => {
//     setShowPassword(!showPassword);
//   };

//   const handleShowConfirmPasswordToggle = () => {
//     setShowConfirmPassword(!showConfirmPassword);
//   };

//   const handleUserIdChange = (e) => {
//     const value = e.target.value;
//     setUserId(value);
//     setUserIdError(validateUserId(value));
//   };

//   const handlePasswordChange = (e) => {
//     const value = e.target.value;
//     setPassword(value);
//     setPasswordError(validatePassword(value));
//     setPasswordMatchMessage(validateConfirmPassword(value, confirmPassword) ? '' : 'Passwords match!');
//     if (!validateConfirmPassword(value, confirmPassword)) {
//       setConfirmPasswordError('');
//     }
//   };

//   const handleConfirmPasswordChange = (e) => {
//     const value = e.target.value;
//     setConfirmPassword(value);
//     setConfirmPasswordError(validateConfirmPassword(password, value));
//     setPasswordMatchMessage(validateConfirmPassword(password, value) ? '' : 'Passwords match!');
//   };

//   const handleNameChange = (e) => {
//     const value = e.target.value;
//     setName(value);
//     setNameError(validateName(value));
//   };

//   useEffect(() => {
//     if (!password) {
//       setPasswordStrength(0);
//       return;
//     }
//     let strength = 0;
//     if (password.length >= 6) strength += 1;
//     if (/[A-Z]/.test(password)) strength += 1;
//     if (/[a-z]/.test(password)) strength += 1;
//     if (/[0-9]/.test(password)) strength += 1;
//     if (/[^A-Za-z0-9]/.test(password)) strength += 1;
//     setPasswordStrength(strength);
//   }, [password]);

//   const getPasswordStrengthLabel = () => {
//     if (passwordStrength === 0) return '';
//     if (passwordStrength === 1) return 'Weak';
//     if (passwordStrength === 2) return 'Fair';
//     if (passwordStrength === 3) return 'Good';
//     if (passwordStrength === 4) return 'Strong';
//     return 'Very Strong';
//   };

//   const getPasswordStrengthColor = () => {
//     if (passwordStrength === 0) return 'bg-gray-200';
//     if (passwordStrength === 1) return 'bg-red-500';
//     if (passwordStrength === 2) return 'bg-orange-500';
//     if (passwordStrength === 3) return 'bg-yellow-500';
//     if (passwordStrength === 4) return 'bg-green-500';
//     return 'bg-emerald-500';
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
//   const companyLogo = isDarkMode ? darkModeLogo : lightModeLogo;

//   return (
//     <div className={`min-h-screen flex items-center justify-center p-6`} style={{ backgroundColor: isDarkMode ? 'black' : 'white' }}>
//       <div className={`w-full max-w-4xl transition-all duration-50 transform relative`}>
//         <div
//           className={`rounded-2xl shadow-[0_0_20px_10px_rgba(0,0,0,0.3)] backdrop-blur-lg border flex overflow-hidden ${
//             isDarkMode ? 'bg-gray-800/80 border-indigo-950' : 'bg-white/90 border-white/80'
//           }`}
//         >
//           {/* Left Side - Animated Topology */}
//           <div
//             className={`w-1/2 p-8 flex flex-col justify-between transition-colors duration-500 ${
//               isDarkMode ? 'bg-gradient-to-r from-cyan-900 to-cyan-900' : 'bg-gradient-to-r from-cyan-600 to-cyan-700'
//             }`}
//           >
//             <div className="flex flex-col items-center">
//               <div className="w-[350px] mb-6">
//               <img src={companyLogo} alt="Company Logo" className="w-3/4 h-16 mx-auto border-2 border-white/20 object-cover" style={{ borderRadius: '30px' }} />

//               </div>
//               <div>
//               <h1 className="text-xl font-bold text-blue-100 text-center tracking-tight">Team Engineers Advanced Technologies India Pvt. Ltd. </h1>
//               <p className="text-sm text-center text-blue-100 mt-2">Network Management System</p>
//               </div>
//             </div>
//             <div className="mt-8 flex justify-center">
//               <svg ref={topologyRef} className="w-3/4 h-auto" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg"></svg>
//             </div>
//             <p className="text-xs text-center text-blue-200 mt-4">Anchoring Next Generation Networks</p>
//           </div>

//           {/* Right Side - Register Form */}
//           <div className="w-1/2 p-6 relative">
//             <div className="absolute top-4 right-4 z-50">
//               {/* <button
//                 onClick={() => setIsDarkMode(!isDarkMode)}
//                 className={`p-2 rounded-full transition-colors cursor-pointer ${
//                   isDarkMode ? 'bg-gray-700 text-yellow-300 hover:bg-gray-600' : 'bg-indigo-100 text-indigo-800 hover:bg-indigo-200'
//                 }`}
//               >
//                 {isDarkMode ? <Moon size={20} /> : <Sun size={20} />}
//               </button> */}
//             </div>

//             <h2 className={`text-xl font-semibold mb-4 ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>Register</h2>

//             {isSetupMode && (
              
//               <div className="mb-4 p-2 text-sm font-medium bg-yellow-100 text-yellow-700 border border-yellow-200 rounded text-center dark:bg-blue-900 dark:text-blue-200">
                
//                 NMS is in Setup Mode: Register the Admin
//               </div>
//             )}

//             {isLoading && (
//               <div className="absolute top-0 left-0 h-1 bg-blue-600 animate-pulse" style={{ width: '100%' }}></div>
//             )}
//             {error && (
//               <div className="mb-3 rounded-md p-2 flex items-start transition-all duration-300 animate-fadeIn border border-red-200 bg-red-50 dark:bg-red-900/20 dark:border-red-800/30">
//                 <AlertCircle size={16} className="text-red-500 dark:text-red-400 mt-0.5 mr-2 flex-shrink-0" />
//                 <p className="text-red-700 dark:text-red-300 text-xs">{error}</p>
//               </div>
//             )}

//             <div className="space-y-3">
//               <div className="mb-3">
//                 <label
//                   htmlFor="name"
//                   className={`block text-sm font-medium mb-1 transition-colors ${isDarkMode ? 'text-gray-200' : 'text-gray-700'}`}
//                 >
//                   Name
//                 </label>
//                 <div className="relative">
//                   <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
//                     <User size={18} className={`transition-colors ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`} />
//                   </div>
//                   <input
//                     id="name"
//                     type="text"
//                     className={`block w-full pl-10 pr-3 py-2 rounded-md placeholder-gray-400 focus:outline-none focus:ring-2 focus:border-transparent transition-all duration-200 ${
//                       isDarkMode
//                         ? 'bg-gray-700/60 border-gray-600 focus:ring-blue-500/70 text-white placeholder-gray-500'
//                         : 'bg-white border-gray-300 focus:ring-blue-500'
//                     }`}
//                     placeholder="Enter your name"
//                     value={name}
//                     onChange={handleNameChange}
//                   />
//                   {nameError && <p className="text-red-500 text-sm mt-1">{nameError}</p>}
//                 </div>
//               </div>

//               <div className="mb-3">
//                 <label
//                   htmlFor="userId"
//                   className={`block text-sm font-medium mb-1 transition-colors ${isDarkMode ? 'text-gray-200' : 'text-gray-700'}`}
//                 >
//                   UserID
//                 </label>
//                 <div className="relative">
//                   <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
//                     <User size={18} className={`transition-colors ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`} />
//                   </div>
//                   <input
//                     id="userId"
//                     type="text"
//                     className={`block w-full pl-10 pr-3 py-2 rounded-md placeholder-gray-400 focus:outline-none focus:ring-2 focus:border-transparent transition-all duration-200 ${
//                       isDarkMode
//                         ? 'bg-gray-700/60 border-gray-600 focus:ring-blue-500/70 text-white placeholder-gray-500'
//                         : 'bg-white border-gray-300 focus:ring-blue-500'
//                     }`}
//                     placeholder="Enter user ID"
//                     value={userId}
//                     onChange={handleUserIdChange}
//                   />
//                   {userIdError && <p className="text-red-500 text-sm mt-1">{userIdError}</p>}
//                 </div>
//               </div>
//               {isSetupMode && (
//                 <div className="mb-3">
//                   <label
//                     htmlFor="email"
//                     className={`block text-sm font-medium mb-1 transition-colors ${isDarkMode ? 'text-gray-200' : 'text-gray-700'}`}
//                   >
//                     Email Address
//                   </label>
//                   <div className="relative">
//                     <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
//                       <User size={18} className={`transition-colors ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`} />
//                     </div>
//                     <input
//                       id="email"
//                       type="email"
//                       className={`block w-full pl-10 pr-3 py-2 rounded-md placeholder-gray-400 focus:outline-none focus:ring-2 focus:border-transparent transition-all duration-200 ${
//                         isDarkMode
//                           ? 'bg-gray-700/60 border-gray-600 focus:ring-blue-500/70 text-white placeholder-gray-500'
//                           : 'bg-white border-gray-300 focus:ring-blue-500'
//                       }`}
//                       placeholder="Enter your email"
//                       value={email}
//                       onChange={(e) => setEmail(e.target.value)}
//                     />
//                     {emailError && <p className="text-red-500 text-sm mt-1">{emailError}</p>}
//                   </div>
//                 </div>
//               )}


//               <div className="mb-3">
//                 <label
//                   htmlFor="password"
//                   className={`block text-sm font-medium mb-1 transition-colors ${isDarkMode ? 'text-gray-200' : 'text-gray-700'}`}
//                 >
//                   Password
//                 </label>
//                 <div className="relative">
//                   <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
//                     <Lock size={18} className={`transition-colors ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`} />
//                   </div>
//                   <input
//                     id="password"
//                     type={showPassword ? 'text' : 'password'}
//                     className={`block w-full pl-10 pr-10 py-2 rounded-md placeholder-gray-400 focus:outline-none focus:ring-2 focus:border-transparent transition-all duration-200 ${
//                       isDarkMode
//                         ? 'bg-gray-700/60 border-gray-600 focus:ring-blue-500/70 text-white placeholder-gray-500'
//                         : 'bg-white border-gray-300 focus:ring-blue-500'
//                     }`}
//                     placeholder="••••••••••"
//                     title="Very strong Password contains Atleast 1 Uppercase, 1 Lowercase, 1 Number, 1 Special Character and minimum 6 characters."
//                     value={password}
//                     onChange={handlePasswordChange}
//                   />
//                   <button
//                     type="button"
//                     className={`absolute inset-y-0 right-0 pr-3 flex items-center transition-colors ${
//                       isDarkMode ? 'text-gray-400 hover:text-gray-300' : 'text-gray-400 hover:text-gray-500'
//                     }`}
//                     onClick={handleShowPasswordToggle}
//                   >
//                     {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
//                   </button>
//                 </div>
//                 {password && (
//                   <div className="mt-1">
//                     <div className="h-1 w-full rounded-full overflow-hidden bg-gray-200 dark:bg-gray-700">
//                       <div
//                         className={`h-full ${getPasswordStrengthColor()} transition-all duration-300`}
//                         style={{ width: `${(passwordStrength / 5) * 100}%` }}
//                       ></div>
//                     </div>
//                     <p className={`text-xs mt-1 ${isDarkMode ? 'text-gray-400' : 'text-gray-600'}`}>
//                       {getPasswordStrengthLabel()}
//                     </p>
//                   </div>
//                 )}
//                 {passwordError && <p className="text-red-500 text-sm mt-1">{passwordError}</p>}
//               </div>

//               <div className="mb-3">
//                 <label
//                   htmlFor="confirmPassword"
//                   className={`block text-sm font-medium mb-1 transition-colors ${isDarkMode ? 'text-gray-200' : 'text-gray-700'}`}
//                 >
//                   Confirm Password
//                 </label>
//                 <div className="relative">
//                   <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
//                     <Lock size={18} className={`transition-colors ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`} />
//                   </div>
//                   <input
//                     id="confirmPassword"
//                     type={showConfirmPassword ? 'text' : 'password'}
//                     className={`block w-full pl-10 pr-10 py-2 rounded-md placeholder-gray-400 focus:outline-none focus:ring-2 focus:border-transparent transition-all duration-200 ${
//                       isDarkMode
//                         ? 'bg-gray-700/60 border-gray-600 focus:ring-blue-500/70 text-white placeholder-gray-500'
//                         : 'bg-white border-gray-300 focus:ring-blue-500'
//                     }`}
//                     placeholder="••••••••••"
//                     value={confirmPassword}
//                     onChange={handleConfirmPasswordChange}
//                   />
//                   <button
//                     type="button"
//                     className={`absolute inset-y-0 right-0 pr-3 flex items-center transition-colors ${
//                       isDarkMode ? 'text-gray-400 hover:text-gray-300' : 'text-gray-400 hover:text-gray-500'
//                     }`}
//                     onClick={handleShowConfirmPasswordToggle}
//                   >
//                     {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
//                   </button>
//                 </div>
//                 {confirmPasswordError && <p className="text-red-500 text-sm mt-1">{confirmPasswordError}</p>}
//                 {passwordMatchMessage && !confirmPasswordError && (
//                   <p className="text-green-500 text-sm mt-1">{passwordMatchMessage}</p>
//                 )}
//               </div>

//               {!isSetupMode && (
//                 <div
//                     className={`mb-3 p-2 rounded flex items-start ${
//                       isDarkMode
//                         ? 'bg-yellow-900/20 text-yellow-300 border border-yellow-800/30'
//                         : 'bg-yellow-100 text-yellow-700 border border-yellow-200'
//                     }`}
//                   >
//                     <Info size={16} className={`mt-0.5 mr-2 flex-shrink-0 ${isDarkMode ? 'text-yellow-400' : 'text-yellow-600'}`} />
//                     <p className="text-xs">
//                       Your account will be registered with Low Privilege (LP) access by default. Contact an admin for High Privilege (HP) access.
//                     </p>
//                   </div>
//               )}

//               <button
//                 onClick={handleRegister}
//                 className={`w-full py-2.5 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white transition-all duration-300 bg-cyan-600 hover:bg-cyan-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 cursor-pointer`}
//                 disabled={isLoading}
//               >
//                 {isLoading ? (
//                   <>
//                     <svg
//                       className="animate-spin inline-block -ml-1 mr-2 h-4 w-4 text-white"
//                       xmlns="http://www.w3.org/2000/svg"
//                       fill="none"
//                       viewBox="0 0 24 24"
//                     >
//                       <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
//                       <path
//                         className="opacity-75"
//                         fill="currentColor"
//                         d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
//                       ></path>
//                     </svg>
//                     Registering...
//                   </>
//                 ) : (
//                   'Register'
//                 )}
//               </button>

//               <button
//                 onClick={handleBackToLogin}
//                 className={`w-full py-2.5 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium transition-all duration-300 cursor-pointer ${
//                   isDarkMode ? 'bg-gray-700 text-gray-200 hover:bg-gray-600' : 'bg-gray-300 text-gray-700 hover:bg-gray-400'
//                 }`}
//               >
//                 Back to Login
//               </button>
//             </div>

//             <div className={`mt-4 text-center text-xs ${isDarkMode ? 'text-black' : 'text-black'}`}>
//               <p>© 2025 Team Engineers. All rights reserved.</p>
//               <p className="mt-1">Version 11.0(Dev)</p>
//             </div>
//           </div>
//         </div>
//       </div>
//     </div>
//   );
// };

// export default Register;


import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { toast } from 'react-toastify';
import { Eye, EyeOff, Lock, User, AlertCircle, Moon, Sun, CheckCircle, Info } from 'lucide-react';
import { API_BASE_URL, APP_VERSION } from '../config';

// Define logos for light and dark modes
import lightModeLogo from '../assets/logo1.png';
import darkModeLogo from '../assets/logo2.png';

const Register = () => {
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [name, setName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({
    name: '',
    userId: '',
    password: '',
    confirmPassword: '',
  });
  const [passwordStrength, setPasswordStrength] = useState(0);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const [userIdError, setUserIdError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [confirmPasswordError, setConfirmPasswordError] = useState('');
  const [nameError, setNameError] = useState('');
  const [passwordMatchMessage, setPasswordMatchMessage] = useState('');

  const topologyRef = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();
  const isSetupMode = new URLSearchParams(location.search).get('setupMode') === 'true';

  // Validation Functions
  const validateUserId = (uid) => {
    if (!uid) return 'UserID is required.';
    if (uid.includes(' ')) return 'UserID should not contain spaces.';
    if (uid.length < 4) return 'UserID must be at least 4 characters long.';
    return '';
  };

  const validatePassword = (pw) => {
    if (!pw) return 'Password is required.';
    if (pw.includes(' ')) return 'Password should not contain spaces.';
    if (pw.length < 6) return 'Password must be at least 6 characters long.';
    return '';
  };

  const validateConfirmPassword = (pw, cpw) => {
    if (!cpw) return 'Confirm Password is required.';
    if (pw !== cpw) return 'Passwords do not match.';
    return '';
  };

  const validateName = (fullName) => {
    if (!fullName) return 'Name is required.';
    if (fullName.length > 50) return 'Name cannot be more than 50 characters long.';
    return '';
  };

const handleRegister = async () => {
  setIsSubmitted(true);
  const userIdErrorMessage = validateUserId(userId);
  const passwordErrorMessage = validatePassword(password);
  const confirmPasswordErrorMessage = validateConfirmPassword(password, confirmPassword);
  const nameErrorMessage = validateName(name);

  setUserIdError(userIdErrorMessage);
  setPasswordError(passwordErrorMessage);
  setConfirmPasswordError(confirmPasswordErrorMessage);
  setNameError(nameErrorMessage);
  setPasswordMatchMessage('');
  setError('');

  if (userIdErrorMessage || passwordErrorMessage || confirmPasswordErrorMessage || nameErrorMessage) {
    return;
  }

  setIsLoading(true);
  try {
    // Check if an admin exists before registering
    const adminCheckResponse = await fetch(`${API_BASE_URL}/api/check-admin`);
    const adminCheckData = await adminCheckResponse.json();
    const adminExists = adminCheckData.adminExists;

    const response = await fetch(`${API_BASE_URL}/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        userId,
        password,
        name,
      }),
    });

    const data = await response.json();

    if (response.ok) {
      if (isSetupMode && adminExists) {
        // Race condition: user expected admin but registered as normal
        toast.warn('An admin has already been registered. You have been registered as a normal user with Low Privilege.');
        navigate('/login?normalUser=true');
      } else {
        toast.success(data.message || 'Registration successful!');
        navigate('/login');
      }
    } else {
      switch (response.status) {
        case 403:
          toast.warn(data.message || 'Maximum user limit reached.');
          setError(data.message || 'Maximum user limit reached.');
          break;
        case 409:
          toast.warn(data.message || 'UserID already taken.');
          setUserIdError(data.message || 'UserID already taken.');
          break;
        default:
          toast.error(data.message || 'Registration failed.');
          setError(data.message || 'Registration failed.');
      }
    }
  } catch (error) {
    console.error('Registration error:', error);
    // toast.error('Registration failed: An unexpected error occurred.');
    setError('Registration failed: An unexpected error occurred.');
  } finally {
    setIsLoading(false);
  }
};
  const handleBackToLogin = () => {
    navigate('/login');
  };

  const handleShowPasswordToggle = () => {
    setShowPassword(!showPassword);
  };

  const handleShowConfirmPasswordToggle = () => {
    setShowConfirmPassword(!showConfirmPassword);
  };

  const handleUserIdChange = (e) => {
    const value = e.target.value;
    setUserId(value);
    setUserIdError(validateUserId(value));
  };

  const handlePasswordChange = (e) => {
    const value = e.target.value;
    setPassword(value);
    setPasswordError(validatePassword(value));
    setPasswordMatchMessage(validateConfirmPassword(value, confirmPassword) ? '' : 'Passwords match!');
    if (!validateConfirmPassword(value, confirmPassword)) {
      setConfirmPasswordError('');
    }
  };

  const handleConfirmPasswordChange = (e) => {
    const value = e.target.value;
    setConfirmPassword(value);
    setConfirmPasswordError(validateConfirmPassword(password, value));
    setPasswordMatchMessage(validateConfirmPassword(password, value) ? '' : 'Passwords match!');
  };

  const handleNameChange = (e) => {
    const value = e.target.value;
    setName(value);
    setNameError(validateName(value));
  };

  useEffect(() => {
    if (!password) {
      setPasswordStrength(0);
      return;
    }
    let strength = 0;
    if (password.length >= 6) strength += 1;
    if (/[A-Z]/.test(password)) strength += 1;
    if (/[a-z]/.test(password)) strength += 1;
    if (/[0-9]/.test(password)) strength += 1;
    if (/[^A-Za-z0-9]/.test(password)) strength += 1;
    setPasswordStrength(strength);
  }, [password]);

  const getPasswordStrengthLabel = () => {
    if (passwordStrength === 0) return '';
    if (passwordStrength === 1) return 'Weak';
    if (passwordStrength === 2) return 'Fair';
    if (passwordStrength === 3) return 'Good';
    if (passwordStrength === 4) return 'Strong';
    return 'Very Strong';
  };

  const getPasswordStrengthColor = () => {
    if (passwordStrength === 0) return 'bg-gray-200';
    if (passwordStrength === 1) return 'bg-red-500';
    if (passwordStrength === 2) return 'bg-orange-500';
    if (passwordStrength === 3) return 'bg-yellow-500';
    if (passwordStrength === 4) return 'bg-green-500';
    return 'bg-emerald-500';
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
    <div className={`min-h-screen flex items-center justify-center p-6`} style={{ backgroundColor: isDarkMode ? 'black' : 'white' }}>
      <div className={`w-full max-w-4xl transition-all duration-50 transform relative`}>
        <div
          className={`rounded-2xl shadow-[0_0_20px_10px_rgba(0,0,0,0.3)] backdrop-blur-lg border flex overflow-hidden ${
            isDarkMode ? 'bg-gray-800/80 border-indigo-950' : 'bg-white/90 border-white/80'
          }`}
        >
          {/* Left Side - Animated Topology */}
          <div
            className={`w-1/2 p-8 flex flex-col justify-between transition-colors duration-500 ${
              isDarkMode ? 'bg-gradient-to-r from-cyan-900 to-cyan-900' : 'bg-gradient-to-r from-cyan-600 to-cyan-700'
            }`}
          >
            <div className="flex flex-col items-center">
              <div className="w-[350px] mb-6">
              <img src={companyLogo} alt="Company Logo" className="w-3/4 h-16 mx-auto border-2 border-white/20 object-cover" style={{ borderRadius: '30px' }} />

              </div>
              <div>
              <h1 className="text-xl font-bold text-blue-100 text-center tracking-tight">Team Engineers Advanced Technologies India Pvt. Ltd. </h1>
              <p className="text-sm text-center text-blue-100 mt-2">Network Management System</p>
              </div>
            </div>
            <div className="mt-8 flex justify-center">
              <svg ref={topologyRef} className="w-3/4 h-auto" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg"></svg>
            </div>
            <p className="text-xs text-center text-blue-200 mt-4">Anchoring Next Generation Networks</p>
          </div>

          {/* Right Side - Register Form */}
          <div className="w-1/2 p-6 relative">
            <div className="absolute top-4 right-4 z-50">
              {/* <button
                onClick={() => setIsDarkMode(!isDarkMode)}
                className={`p-2 rounded-full transition-colors cursor-pointer ${
                  isDarkMode ? 'bg-gray-700 text-yellow-300 hover:bg-gray-600' : 'bg-indigo-100 text-indigo-800 hover:bg-indigo-200'
                }`}
              >
                {isDarkMode ? <Moon size={20} /> : <Sun size={20} />}
              </button> */}
            </div>

            <h2 className={`text-xl font-semibold mb-4 ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>Register</h2>

            {isSetupMode && (
              
              <div className="mb-4 p-2 text-sm font-medium bg-yellow-100 text-yellow-700 border border-yellow-200 rounded text-center dark:bg-blue-900 dark:text-blue-200">
                
                NMS is in Setup Mode: Register the Admin
              </div>
            )}

            {isLoading && (
              <div className="absolute top-0 left-0 h-1 bg-blue-600 animate-pulse" style={{ width: '100%' }}></div>
            )}
            {error && (
              <div className="mb-3 rounded-md p-2 flex items-start transition-all duration-300 animate-fadeIn border border-red-200 bg-red-50 dark:bg-red-900/20 dark:border-red-800/30">
                <AlertCircle size={16} className="text-red-500 dark:text-red-400 mt-0.5 mr-2 flex-shrink-0" />
                <p className="text-red-700 dark:text-red-300 text-xs">{error}</p>
              </div>
            )}

            <div className="space-y-3">
              <div className="mb-3">
                <label
                  htmlFor="name"
                  className={`block text-sm font-medium mb-1 transition-colors ${isDarkMode ? 'text-gray-200' : 'text-gray-700'}`}
                >
                  Name
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <User size={18} className={`transition-colors ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`} />
                  </div>
                  <input
                    id="name"
                    type="text"
                    className={`block w-full pl-10 pr-3 py-2 rounded-md placeholder-gray-400 focus:outline-none focus:ring-2 focus:border-transparent transition-all duration-200 ${
                      isDarkMode
                        ? 'bg-gray-700/60 border-gray-600 focus:ring-blue-500/70 text-white placeholder-gray-500'
                        : 'bg-white border-gray-300 focus:ring-blue-500'
                    }`}
                    placeholder="Enter your name"
                    value={name}
                    onChange={handleNameChange}
                  />
                  {nameError && <p className="text-red-500 text-sm mt-1">{nameError}</p>}
                </div>
              </div>

              <div className="mb-3">
                <label
                  htmlFor="userId"
                  className={`block text-sm font-medium mb-1 transition-colors ${isDarkMode ? 'text-gray-200' : 'text-gray-700'}`}
                >
                  UserID
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <User size={18} className={`transition-colors ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`} />
                  </div>
                  <input
                    id="userId"
                    type="text"
                    className={`block w-full pl-10 pr-3 py-2 rounded-md placeholder-gray-400 focus:outline-none focus:ring-2 focus:border-transparent transition-all duration-200 ${
                      isDarkMode
                        ? 'bg-gray-700/60 border-gray-600 focus:ring-blue-500/70 text-white placeholder-gray-500'
                        : 'bg-white border-gray-300 focus:ring-blue-500'
                    }`}
                    placeholder="Enter user ID"
                    value={userId}
                    onChange={handleUserIdChange}
                  />
                  {userIdError && <p className="text-red-500 text-sm mt-1">{userIdError}</p>}
                </div>
              </div>

              <div className="mb-3">
                <label
                  htmlFor="password"
                  className={`block text-sm font-medium mb-1 transition-colors ${isDarkMode ? 'text-gray-200' : 'text-gray-700'}`}
                >
                  Password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Lock size={18} className={`transition-colors ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`} />
                  </div>
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    className={`block w-full pl-10 pr-10 py-2 rounded-md placeholder-gray-400 focus:outline-none focus:ring-2 focus:border-transparent transition-all duration-200 ${
                      isDarkMode
                        ? 'bg-gray-700/60 border-gray-600 focus:ring-blue-500/70 text-white placeholder-gray-500'
                        : 'bg-white border-gray-300 focus:ring-blue-500'
                    }`}
                    placeholder="••••••••••"
                    title="Very strong Password contains Atleast 1 Uppercase, 1 Lowercase, 1 Number, 1 Special Character and minimum 6 characters."
                    value={password}
                    onChange={handlePasswordChange}
                  />
                  <button
                    type="button"
                    className={`absolute inset-y-0 right-0 pr-3 flex items-center transition-colors ${
                      isDarkMode ? 'text-gray-400 hover:text-gray-300' : 'text-gray-400 hover:text-gray-500'
                    }`}
                    onClick={handleShowPasswordToggle}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                {password && (
                  <div className="mt-1">
                    <div className="h-1 w-full rounded-full overflow-hidden bg-gray-200 dark:bg-gray-700">
                      <div
                        className={`h-full ${getPasswordStrengthColor()} transition-all duration-300`}
                        style={{ width: `${(passwordStrength / 5) * 100}%` }}
                      ></div>
                    </div>
                    <p className={`text-xs mt-1 ${isDarkMode ? 'text-gray-400' : 'text-gray-600'}`}>
                      {getPasswordStrengthLabel()}
                    </p>
                  </div>
                )}
                {passwordError && <p className="text-red-500 text-sm mt-1">{passwordError}</p>}
              </div>

              <div className="mb-3">
                <label
                  htmlFor="confirmPassword"
                  className={`block text-sm font-medium mb-1 transition-colors ${isDarkMode ? 'text-gray-200' : 'text-gray-700'}`}
                >
                  Confirm Password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Lock size={18} className={`transition-colors ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`} />
                  </div>
                  <input
                    id="confirmPassword"
                    type={showConfirmPassword ? 'text' : 'password'}
                    className={`block w-full pl-10 pr-10 py-2 rounded-md placeholder-gray-400 focus:outline-none focus:ring-2 focus:border-transparent transition-all duration-200 ${
                      isDarkMode
                        ? 'bg-gray-700/60 border-gray-600 focus:ring-blue-500/70 text-white placeholder-gray-500'
                        : 'bg-white border-gray-300 focus:ring-blue-500'
                    }`}
                    placeholder="••••••••••"
                    value={confirmPassword}
                    onChange={handleConfirmPasswordChange}
                  />
                  <button
                    type="button"
                    className={`absolute inset-y-0 right-0 pr-3 flex items-center transition-colors ${
                      isDarkMode ? 'text-gray-400 hover:text-gray-300' : 'text-gray-400 hover:text-gray-500'
                    }`}
                    onClick={handleShowConfirmPasswordToggle}
                  >
                    {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                {confirmPasswordError && <p className="text-red-500 text-sm mt-1">{confirmPasswordError}</p>}
                {passwordMatchMessage && !confirmPasswordError && (
                  <p className="text-green-500 text-sm mt-1">{passwordMatchMessage}</p>
                )}
              </div>

              {!isSetupMode && (
                <div
                    className={`mb-3 p-2 rounded flex items-start ${
                      isDarkMode
                        ? 'bg-yellow-900/20 text-yellow-300 border border-yellow-800/30'
                        : 'bg-yellow-100 text-yellow-700 border border-yellow-200'
                    }`}
                  >
                    <Info size={16} className={`mt-0.5 mr-2 flex-shrink-0 ${isDarkMode ? 'text-yellow-400' : 'text-yellow-600'}`} />
                    <p className="text-xs">
                      Your account will be registered with Low Privilege (LP) access by default. Contact an admin for High Privilege (HP) access.
                    </p>
                  </div>
              )}

              <button
                onClick={handleRegister}
                className={`w-full py-2.5 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white transition-all duration-300 bg-cyan-600 hover:bg-cyan-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 cursor-pointer`}
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <svg
                      className="animate-spin inline-block -ml-1 mr-2 h-4 w-4 text-white"
                      xmlns="http://www.w3.org/2000/svg"
                      fill="none"
                      viewBox="0 0 24 24"
                    >
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                      ></path>
                    </svg>
                    Registering...
                  </>
                ) : (
                  'Register'
                )}
              </button>

              <button
                onClick={handleBackToLogin}
                className={`w-full py-2.5 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium transition-all duration-300 cursor-pointer ${
                  isDarkMode ? 'bg-gray-700 text-gray-200 hover:bg-gray-600' : 'bg-gray-300 text-gray-700 hover:bg-gray-400'
                }`}
              >
                Back to Login
              </button>
            </div>

            <div className={`mt-4 text-center text-xs ${isDarkMode ? 'text-black' : 'text-black'}`}>
              <p>© 2026 Team Engineers. All rights reserved.</p>
              <p className="mt-1">Version {APP_VERSION}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Register;
