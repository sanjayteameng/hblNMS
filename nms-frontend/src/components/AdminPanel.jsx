  import React, { useEffect, useState, useMemo, useRef } from 'react';
  import { useNavigate } from 'react-router-dom';
  import { saveAs } from 'file-saver';
  import { toast } from 'react-toastify';
  import { API_BASE_URL } from '../config';
  import { Settings, User, Clock, Search, Activity, X, ChevronUp, ChevronDown, Download } from 'lucide-react';
  import NavigationTabs from './NavigationTabs';
  import Draggable from 'react-draggable';
  import UserActivityLog from './UserActivityLog'; // Import UserActivityLog
  import ArchiveAlarms from './ArchiveAlarms'; // Import ArchiveAlarms

  // CSS for animations
  const styles = `
  @keyframes fadeIn {
    from { opacity: 0; transform: translateY(10px); }
    to { opacity: 1; transform: translateY(0); }
  }
  .animate-row {
    animation: fadeIn 0.3s ease-out forwards;
  }
  `;

  const AdminPanel = ({ userName, isAdmin }) => {
    const [activeTab, setActiveTab] = useState('admin'); // State to manage active tab
    const [users, setUsers] = useState([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [showDeleteModal, setShowDeleteModal] = useState(null);
    const [showResetModal, setShowResetModal] = useState(null);
    const [showToggleModal, setShowToggleModal] = useState(null);
    const [showPrivilegeModal, setShowPrivilegeModal] = useState(null);
    const [adminPassword, setAdminPassword] = useState('');
    const [newUserId, setNewUserId] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [newPrivilege, setNewPrivilege] = useState('');
    const [isLoading, setIsLoading] = useState(true);
    const [sortConfig, setSortConfig] = useState({ key: 'userId', direction: 'asc' });
    const [columnWidths, setColumnWidths] = useState({
      userId: '20%',
      full_name: '20%',
      privilege_level: '10%',
      is_active: '20%',
      actions: '30%',
    });
    const [isResizing, setIsResizing] = useState(null);
    const resizeRef = useRef({ column: null, startX: 0, startWidth: 0 });
    const adminPasswordRef = useRef(null);
    const navigate = useNavigate();

    // Inject CSS for animations
    useEffect(() => {
      const styleSheet = document.createElement('style');
      styleSheet.textContent = styles;
      document.head.appendChild(styleSheet);
      return () => document.head.removeChild(styleSheet);
    }, []);

    // Handle column resizing
    useEffect(() => {
      const handleMouseMove = (e) => {
        if (isResizing) {
          const deltaX = e.clientX - resizeRef.current.startX;
          const tableWidth = resizeRef.current.column.parentElement.offsetWidth;
          const newWidthPx = Math.max(50, resizeRef.current.startWidth + deltaX);
          const newPercentage = `${(newWidthPx / tableWidth) * 100}%`;
          setColumnWidths((prev) => ({ ...prev, [isResizing]: newPercentage }));
        }
      };
      const handleMouseUp = () => setIsResizing(null);
      if (isResizing) {
        document.addEventListener('mousemove', handleMouseMove);
        document.addEventListener('mouseup', handleMouseUp);
      }
      return () => {
        document.removeEventListener('mousemove', handleMouseMove);
        document.removeEventListener('mouseup', handleMouseUp);
      };
    }, [isResizing]);

    const startResizing = (e, columnKey) => {
      e.preventDefault();
      const columnElement = e.target.parentElement;
      const startWidth = columnElement.offsetWidth;
      setIsResizing(columnKey);
      resizeRef.current = { column: columnElement, startX: e.clientX, startWidth };
    };

    // Notification with toast
    const showNotification = (message, type = 'success') => {
      if (type === 'success') toast.success(message);
      else if (type === 'error') toast.error(message);
      else if (type === 'warning') toast.warn(message);
    };

    // Fetch users (only for Admin Panel tab)
    useEffect(() => {
      if (activeTab !== 'admin') return;
      const fetchUsers = async () => {
        try {
          setIsLoading(true);
          const response = await fetch(`${API_BASE_URL}/api/admin/users`, {
            credentials: 'include',
          });
          if (response.status === 401 || response.status === 403) {
            showNotification('Session expired or unauthorized access. Redirecting....', 'error');
            navigate('/login?sessionExpired=true');
            return;
          }
          const data = await response.json();
          setUsers(Array.isArray(data) ? data : []);
        } catch (error) {
          console.error('Error fetching users:', error);
          showNotification('Failed to load users.', 'error');
          setUsers([]);
        } finally {
          setIsLoading(false);
        }
      };
      fetchUsers();
    }, [navigate, activeTab]);

    // Focus admin password input
    useEffect(() => {
      if (showDeleteModal || showResetModal || showToggleModal || showPrivilegeModal) {
        adminPasswordRef.current?.focus();
      }
    }, [showDeleteModal, showResetModal, showToggleModal, showPrivilegeModal]);

    const isSelf = (userId) => userId === userName;
  const isSystemUser = (userId) => userId === 'production';

    // Handle reset user credentials
    const handleResetUser = async (userId) => {
      if (!adminPassword) {
        showNotification('Please enter your admin password to proceed.', 'warning');
        return;
      }

      const targetUser = users.find((u) => u.id === userId);
      if (isSelf(targetUser?.userId)) {
        if (!newUserId && !newPassword) {
          showNotification('Please provide new UserID or password to update your credentials.', 'warning');
          return;
        }
        try {
          const response = await fetch(`${API_BASE_URL}/api/admin/reset-user`, {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId, newUserId, newPassword, adminPassword }),
          });
          const data = await response.json();
          if (response.status === 401) {
            if (data.message.includes('Incorrect admin password')) {
              showNotification('Invalid admin password.', 'error');
              setAdminPassword('');
              adminPasswordRef.current?.focus();
            } else {
              showNotification('Session expired. Redirecting to login.', 'error');
              navigate('/login?sessionExpired=true');
            }
            return;
          }
          if (response.ok) {
            showNotification(`Your credentials have been updated successfully! New UserID: ${newUserId || targetUser.userId}`);
            setUsers(users.map((u) => (u.id === userId ? { ...u, userId: newUserId || u.userId } : u)));
            setShowResetModal(null);
            resetForm();
          } else {
            showNotification(`Failed to reset your credentials: ${data.message}`, 'error');
          }
        } catch (error) {
          console.error('Error resetting credentials:', error);
          showNotification('An unexpected error occurred while resetting your credentials.', 'error');
        }
        return;
      }

      if (!newUserId && !newPassword) {
        showNotification('Please provide at least a new UserID or password to reset.', 'warning');
        return;
      }
      try {
        const response = await fetch(`${API_BASE_URL}/api/admin/reset-user`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId, newUserId, newPassword, adminPassword }),
        });
        const data = await response.json();
        if (response.status === 401) {
          if (data.message.includes('Incorrect admin password')) {
            showNotification('Invalid admin password.', 'error');
            setAdminPassword('');
            adminPasswordRef.current?.focus();
          } else {
            showNotification('Session expired. Redirecting to login.', 'error');
            navigate('/login?sessionExpired=true');
          }
          return;
        }
        if (response.ok) {
          showNotification(`Credentials for ${targetUser.userId} reset successfully! New UserID: ${newUserId || targetUser.userId}`);
          setUsers(users.map((u) => (u.id === userId ? { ...u, userId: newUserId || u.userId } : u)));
          setShowResetModal(null);
          resetForm();
        } else {
          showNotification(`Failed to reset credentials for ${targetUser.userId}: ${data.message}`, 'error');
        }
      } catch (error) {
        console.error('Error resetting user:', error);
        showNotification(`An unexpected error occurred while resetting credentials for ${targetUser.userId}.`, 'error');
      }
    };

    // Handle toggle active status
    const handleToggleActive = async (userId, isActive) => {
      const targetUser = users.find((u) => u.id === userId);
      if (isSelf(targetUser?.userId)) {
        showNotification('You cannot toggle your own active status.', 'error');
        return;
      }

      if (!adminPassword) {
        showNotification('Please enter your admin password to proceed.', 'warning');
        return;
      }

      try {
        const response = await fetch(`${API_BASE_URL}/api/admin/toggle-user-active/${userId}`, {
          method: 'PATCH',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ adminPassword }),
        });
        const data = await response.json();
        if (response.status === 401) {
          if (data.message.includes('Incorrect admin password')) {
            showNotification('Invalid admin password.', 'error');
            setAdminPassword('');
            adminPasswordRef.current?.focus();
          } else {
            showNotification('Session expired. Redirecting to login.', 'error');
            navigate('/login?sessionExpired=true');
          }
          return;
        }
        if (response.ok) {
          showNotification(`${targetUser.userId} has been ${isActive ? 'deactivated' : 'activated'} successfully!`);
          setUsers(users.map((u) => (u.id === userId ? { ...u, is_active: !isActive } : u)));
          setShowToggleModal(null);
          resetForm();
        } else {
          showNotification(`Failed to toggle status for ${targetUser.userId}: ${data.message}`, 'error');
        }
      } catch (error) {
        console.error('Error toggling user status:', error);
        showNotification(`An unexpected error occurred while toggling status for ${targetUser.userId}.`, 'error');
      }
    };

    // Handle delete user
    const handleDeleteUser = async (userId) => {
      const targetUser = users.find((u) => u.id === userId);
      if (isSelf(targetUser?.userId)) {
        showNotification('You cannot delete your own account.', 'error');
        return;
      }

      if (!adminPassword) {
        showNotification('Please enter your admin password to proceed.', 'warning');
        return;
      }

      try {
        const response = await fetch(`${API_BASE_URL}/api/admin/delete-user`, {
          method: 'DELETE',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId, adminPassword }),
        });
        let data;
        try {
          data = await response.json();
        } catch (jsonError) {
          console.error('Error parsing JSON response:', jsonError);
          data = { message: 'Unknown error' };
        }

        if (response.status === 401) {
          if (data.message === 'Incorrect admin password') {
            showNotification('Invalid admin password.', 'error');
            setAdminPassword('');
            adminPasswordRef.current?.focus();
          } else {
            showNotification('Session expired. Redirecting to login.', 'error');
            navigate('/login?sessionExpired=true');
          }
          return;
        }
        if (response.ok) {
          showNotification(`${targetUser.userId} has been deleted successfully!`);
          setUsers(users.filter((u) => u.id !== userId));
          setShowDeleteModal(null);
          resetForm();
        } else {
          showNotification(`Failed to delete ${targetUser.userId}: ${data.message || 'Unknown error'}`, 'error');
        }
      } catch (error) {
        console.error('Error deleting user:', error);
        showNotification(`An unexpected error occurred while deleting ${targetUser.userId}.`, 'error');
      }
    };

    // Handle update privilege
    const handleUpdatePrivilege = async (userId) => {
      const targetUser = users.find((u) => u.id === userId);
      if (isSelf(targetUser?.userId)) {
        showNotification('You cannot change your own privilege level.', 'error');
        return;
      }

      if (!adminPassword) {
        showNotification('Please enter your admin password to proceed.', 'warning');
        return;
      }
      if (!newPrivilege) {
        showNotification('Please select a new privilege level to update.', 'warning');
        return;
      }

      try {
        const response = await fetch(`${API_BASE_URL}/api/admin/update-privilege/${userId}`, {
          method: 'PATCH',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ privilegeLevel: newPrivilege, adminPassword }),
        });
        const data = await response.json();
        if (response.status === 401) {
          if (data.message.includes('Incorrect admin password')) {
            showNotification('Invalid admin password.', 'error');
            setAdminPassword('');
            adminPasswordRef.current?.focus();
          } else {
            showNotification('Session expired. Redirecting to login.', 'error');
            navigate('/login?sessionExpired=true');
          }
          return;
        }
        if (response.ok) {
          showNotification(`Privilege level for ${targetUser.userId} updated to ${newPrivilege} successfully!`);
          setUsers(users.map((u) => (u.id === userId ? { ...u, privilege_level: newPrivilege } : u)));
          setShowPrivilegeModal(null);
          resetForm();
        } else {
          showNotification(`Failed to update privilege for ${targetUser.userId}: ${data.message}`, 'error');
        }
      } catch (error) {
        console.error('Error updating privilege:', error);
        showNotification(`An unexpected error occurred while updating privilege for ${targetUser.userId}.`, 'error');
      }
    };

    // Reset form fields
    const resetForm = () => {
      setAdminPassword('');
      setNewUserId('');
      setNewPassword('');
      setNewPrivilege('');
    };

    // Export users as CSV
    const exportUsers = () => {
      const headers = ['UserID,Full Name,Privilege,Status'];
      const rows = filteredUsers.map((user) =>
        [user.userId, user.full_name, user.privilege_level, user.is_active ? 'Active' : 'Inactive'].join(',')
      );
      const csvData = [headers, ...rows].join('\n');
      const blob = new Blob([csvData], { type: 'text/csv;charset=utf-8;' });
      saveAs(blob, `users-${new Date().toISOString().split('T')[0]}.csv`);
      toast.success(`Exported ${filteredUsers.length} users as CSV`);
    };

    // Sort and filter users
    const filteredUsers = useMemo(() => {
      return users.filter(
        (u) =>
          u.userId?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          u.full_name?.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }, [users, searchTerm]);

    const sortedUsers = useMemo(() => {
      return [...filteredUsers].sort((a, b) => {
        const aVal = a[sortConfig.key] || '';
        const bVal = b[sortConfig.key] || '';
        if (sortConfig.direction === 'asc') return aVal > bVal ? 1 : -1;
        return aVal < bVal ? 1 : -1;
      });
    }, [filteredUsers, sortConfig]);

    const handleSort = (key) => {
      setSortConfig({
        key,
        direction: sortConfig.key === key && sortConfig.direction === 'asc' ? 'desc' : 'asc',
      });
    };

    // Stats for cards
    const stats = [
      { label: 'Total Users', value: users.length, icon: User, gradientClass: 'bg-gradient-to-r from-blue-500 to-cyan-600' },
      {
        label: 'Active Users',
        value: users.filter((u) => u.is_active).length,
        icon: Activity,
        gradientClass: 'bg-gradient-to-r from-green-500 to-green-600',
      },
      {
        label: 'Users with HP(High Privileges)',
        value: users.filter((u) => u.privilege_level === 'HP').length,
        icon: Settings,
        gradientClass: 'bg-gradient-to-r from-cyan-600 to-cyan-600',
      },
    ];

    // Render content based on active tab
    const renderContent = () => {
      switch (activeTab) {
        case 'activity':
          return <UserActivityLog userName={userName} />;
        case 'alarms':
          return <ArchiveAlarms userName={userName} isAdmin={isAdmin} />;
        case 'admin':
        default:
          return (
            <>
              {/* Admin Panel Content */}
              <div className="bg-white/80 backdrop-blur-lg rounded-2xl shadow-xl border border-white/20 p-6">
                <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
                  <div className="space-y-2">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-gradient-to-r from-cyan-600 to-cyan-600 rounded-xl">
                        <Settings className="w-8 h-8 text-white" />
                      </div>
                      <h1 className="text-4xl py-3 font-bold bg-gradient-to-r from-cyan-600 to-cyan-600 bg-clip-text text-transparent">
                        User Management
                      </h1>
                    </div>
                    <div className="flex items-center gap-4 text-sm text-gray-600">
                      <div className="flex items-center gap-2">
                        <User className="w-4 h-4" />
                        <span className="font-medium">{userName}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Clock className="w-4 h-4" />
                        <span>Last updated: {new Date().toLocaleTimeString()}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={exportUsers}
                      className="flex items-center gap-2 px-4 py-2 bg-white text-cyan-600 border border-purple-200 rounded-xl cursor-pointer font-medium hover:bg-purple-50 transition-all"
                      aria-label="Export users as CSV"
                    >
                      <Download className="w-4 h-4" />
                      Export Users
                    </button>
                  </div>
                </div>
              </div>

              {/* Stats Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {stats.map((stat, index) => {
                  const IconComponent = stat.icon;
                  return (
                    <div
                      key={index}
                      className="bg-white/80 backdrop-blur-lg rounded-2xl shadow-xl border border-white/20 p-6 hover:shadow-2xl transition-all duration-300 group"
                    >
                      <div className="flex items-center justify-between">
                        <div className="space-y-2">
                          <p className="text-sm font-medium text-gray-600">{stat.label}</p>
                          <p className="text-3xl font-bold text-gray-900">{stat.value.toLocaleString()}</p>
                        </div>
                        <div className={`p-3 rounded-xl ${stat.gradientClass} group-hover:scale-110 transition-transform duration-300`}>
                          <IconComponent className="w-6 h-6 text-white" />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Search Bar */}
              <div className="bg-white/90 backdrop-blur-sm rounded-3xl shadow-xl border border-white/30 p-3">
                <div className="relative max-w-md mx-auto">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Search users..."
                    autoComplete="off"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-10 p-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                    aria-label="Search users by ID or name"
                  />
                </div>
              </div>

              {/* Users Table */}
              <div className="overflow-hidden rounded-2xl shadow-lg bg-white/80 backdrop-blur-lg border border-white/20">
                <div className="overflow-auto" style={{ maxHeight: '60vh' }}>
                  <div className="sticky top-0 z-10 bg-gradient-to-r from-cyan-600 to-cyan-600 text-white">
                    <div className="flex">
                      {[
                        { key: 'userId', label: 'UserID' },
                        { key: 'full_name', label: 'Full Name' },
                        { key: 'privilege_level', label: 'Privilege' },
                        { key: 'is_active', label: 'Status' },
                        { key: 'actions', label: 'Actions' },
                      ].map(({ key, label }) => (
                        <div
                          key={key}
                          className="px-4 py-2 font-semibold text-left cursor-pointer flex items-center relative"
                          style={{ width: columnWidths[key] }}
                          onClick={() => key !== 'actions' && handleSort(key)}
                        >
                          {label}
                          {sortConfig.key === key && key !== 'actions' && (
                            sortConfig.direction === 'asc' ? (
                              <ChevronUp className="w-4 h-4 inline ml-1" />
                            ) : (
                              <ChevronDown className="w-4 h-4 inline ml-1" />
                            )
                          )}
                          {key !== 'actions' && (
                            <div
                              className="absolute right-0 top-0 h-full w-2 cursor-ew-resize bg-gray-500"
                              onMouseDown={(e) => startResizing(e, key)}
                            />
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                  {sortedUsers.length > 0 ? (
                    sortedUsers.map((user, index) => (
                      <div
                        key={`${user.id}-${index}`}
                        className="flex border-b border-gray-200 hover:bg-gray-100 animate-row"
                      >
                        <div className="px-4 py-2 truncate text-sm text-gray-700" style={{ width: columnWidths.userId }}>
                          {user.userId}
                        </div>
                        <div className="px-4 py-2 truncate text-sm text-gray-700" style={{ width: columnWidths.full_name }}>
                          {user.full_name}
                        </div>
                        <div className="px-4 py-2 truncate text-sm text-gray-700" style={{ width: columnWidths.privilege_level }}>
                          {user.privilege_level}
                        </div>
                        <div className="px-4 py-2 truncate text-sm text-gray-700" style={{ width: columnWidths.is_active }}>
                          <span
                            className={`inline-flex items-center gap-2 px-2 py-1 rounded-full text-xs font-medium ${
                              user.is_active
                                ? 'bg-green-100 text-green-800 border-green-200'
                                : 'bg-red-100 text-red-800 border-red-200'
                            }`}
                          >
                            {user.is_active ? <Activity className="w-4 h-4" /> : <X className="w-4 h-4" />}
                            {user.is_active ? 'Active' : 'Inactive'}
                          </span>
                        </div>
                      <div className="px-4 py-2 truncate text-sm text-gray-700 flex gap-2 flex-wrap" style={{ width: columnWidths.actions }}>
                        {/* Reset - allow for everyone including production */}
                        <button
                          onClick={() => setShowResetModal(user.id)}
                          className="px-2 py-1 bg-gradient-to-r from-orange-500 to-orange-600 text-white text-xs hover:shadow-lg transition-all cursor-pointer"
                        >
                          Reset
                        </button>

                        {/* Privilege - disable for self and system user */}
                        {/* Privilege */}
                        <button
                          onClick={() =>
                            !isSelf(user.userId) &&
                            !isSystemUser(user.userId) &&
                            !(userName === 'production' && user.is_admin) &&
                            setShowPrivilegeModal(user.id)
                          }
                          className={`px-2 py-1 bg-gradient-to-r from-cyan-600 to-cyan-600 text-white text-xs hover:shadow-lg transition-all ${
                            isSelf(user.userId) ||
                            isSystemUser(user.userId) ||
                            (userName === 'production' && user.is_admin)
                              ? 'opacity-50 cursor-not-allowed'
                              : 'cursor-pointer'
                          }`}
                          disabled={
                            isSelf(user.userId) ||
                            isSystemUser(user.userId) ||
                            (userName === 'production' && user.is_admin)
                          }
                        >
                          Privilege
                        </button>

                        {/* Activate / Deactivate */}
                        <button
                          onClick={() =>
                            !isSelf(user.userId) &&
                            !isSystemUser(user.userId) &&
                            !(userName === 'production' && user.is_admin) &&
                            setShowToggleModal({ id: user.id, isActive: user.is_active })
                          }
                          className={`px-2 py-1 text-white text-xs hover:shadow-lg transition-all ${
                            user.is_active
                              ? 'bg-gradient-to-r from-red-500 to-red-600'
                              : 'bg-gradient-to-r from-green-500 to-green-600'
                          } ${
                            isSelf(user.userId) ||
                            isSystemUser(user.userId) ||
                            (userName === 'production' && user.is_admin)
                              ? 'opacity-50 cursor-not-allowed'
                              : 'cursor-pointer'
                          }`}
                          disabled={
                            isSelf(user.userId) ||
                            isSystemUser(user.userId) ||
                            (userName === 'production' && user.is_admin)
                          }
                        >
                          {user.is_active ? 'Deactivate' : 'Activate'}
                        </button>

                        {/* Delete */}
                        <button
                          onClick={() =>
                            !isSelf(user.userId) &&
                            !isSystemUser(user.userId) &&
                            !(userName === 'production' && user.is_admin) &&
                            setShowDeleteModal(user.id)
                          }
                          className={`px-2 py-1 bg-gradient-to-r from-red-700 to-red-800 text-white text-xs hover:shadow-lg transition-all ${
                            isSelf(user.userId) ||
                            isSystemUser(user.userId) ||
                            (userName === 'production' && user.is_admin)
                              ? 'opacity-50 cursor-not-allowed'
                              : 'cursor-pointer'
                          }`}
                          disabled={
                            isSelf(user.userId) ||
                            isSystemUser(user.userId) ||
                            (userName === 'production' && user.is_admin)
                          }
                        >
                          Delete
                        </button>
                      </div>
                      </div>
                    ))
                  ) : (
                    <div className="flex items-center justify-center p-8">
                      <X className="w-12 h-12 text-gray-400 mr-4" />
                      <p className="text-gray-600 font-medium">No users found.</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Modals */}
              {showResetModal && (
                <Draggable>
                  <div className="fixed inset-0 flex items-center justify-center z-50 cursor-move">
                    <div className="bg-white/90 backdrop-blur-sm rounded-2xl p-6 max-w-md w-full mx-4 shadow-xl border border-white/30">
                      <div className="flex justify-between items-center mb-4">
                        <h2 className="text-xl font-bold text-gray-900">Reset User Credentials</h2>
                        <button
                          onClick={() => {
                            setShowResetModal(null);
                            resetForm();
                          }}
                          className="text-gray-600 hover:text-gray-800 cursor-pointer"
                          aria-label="Close reset modal"
                        >
                          <X className="w-6 h-6" />
                        </button>
                      </div>
                      <p className="text-gray-700 mb-4">
                        Reset credentials for user{' '}
                        <strong>{users.find((u) => u.id === showResetModal)?.userId}</strong>.
                      </p>
                      <label className="block text-sm font-medium text-gray-700 mb-2">New UserID (optional):</label>
                      <input
                        type="text"
                        autoComplete="off"
                        value={newUserId}
                        onChange={(e) => setNewUserId(e.target.value)}
                        className="w-full p-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                        placeholder="Leave blank to keep current"
                        aria-label="New UserID"
                      />
                      <label className="block text-sm font-medium text-gray-700 mb-2 mt-4">New Password (optional):</label>
                      <input
                        type="password"
                        autoComplete="off"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="w-full p-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                        placeholder="Leave blank to keep current"
                        aria-label="New Password"
                      />
                      <label className="block text-sm font-medium text-gray-700 mb-2 mt-4">Admin Password:</label>
                      <input
                        type="password"
                        autoComplete="off"
                        value={adminPassword}
                        onChange={(e) => setAdminPassword(e.target.value)}
                        className="w-full p-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                        placeholder="Enter your admin password"
                        ref={adminPasswordRef}
                        aria-label="Admin Password"
                      />
                      <div className="flex justify-end gap-2 mt-6">
                        <button
                          onClick={() => {
                            setShowResetModal(null);
                            resetForm();
                          }}
                          className="px-4 py-2 bg-gray-100 text-gray-700 rounded-xl font-semibold hover:bg-gray-200 transition-all cursor-pointer"
                          aria-label="Cancel reset"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={() => handleResetUser(showResetModal)}
                          className="px-4 py-2 bg-gradient-to-r from-cyan-600 to-cyan-600 text-white rounded-xl font-semibold hover:shadow-lg cursor-pointer transition-all"
                          aria-label="Confirm reset"
                        >
                          Reset
                        </button>
                      </div>
                    </div>
                  </div>
                </Draggable>
              )}
              {showToggleModal && (
                <Draggable>
                  <div className="fixed inset-0 flex items-center justify-center z-50 cursor-move">
                    <div className="bg-white/90 backdrop-blur-sm rounded-2xl p-6 max-w-md w-full mx-4 shadow-xl border border-white/30">
                      <div className="flex justify-between items-center mb-4">
                        <h2 className="text-xl font-bold text-gray-900">
                          {showToggleModal.isActive ? 'Deactivate' : 'Activate'} User
                        </h2>
                        <button
                          onClick={() => {
                            setShowToggleModal(null);
                            resetForm();
                          }}
                          className="text-gray-600 hover:text-gray-800 cursor-pointer"
                          aria-label="Close toggle modal"
                        >
                          <X className="w-6 h-6" />
                        </button>
                      </div>
                      <p className="text-gray-700 mb-4">
                        Are you sure you want to {showToggleModal.isActive ? 'deactivate' : 'activate'} user{' '}
                        <strong>{users.find((u) => u.id === showToggleModal.id)?.userId}</strong>?
                      </p>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Admin Password:</label>
                      <input
                        type="password"
                        autoComplete="off"
                        value={adminPassword}
                        onChange={(e) => setAdminPassword(e.target.value)}
                        className="w-full p-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                        placeholder="Enter your admin password"
                        ref={adminPasswordRef}
                        aria-label="Admin Password"
                      />
                      <div className="flex justify-end gap-2 mt-6">
                        <button
                          onClick={() => {
                            setShowToggleModal(null);
                            resetForm();
                          }}
                          className="px-4 py-2 bg-gray-100 text-gray-700 rounded-xl font-semibold hover:bg-gray-200 transition-all cursor-pointer"
                          aria-label="Cancel toggle"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={() => handleToggleActive(showToggleModal.id, showToggleModal.isActive)}
                          className={`px-4 py-2 rounded-xl text-white font-semibold hover:shadow-lg cursor-pointer transition-all ${
                            showToggleModal.isActive
                              ? 'bg-gradient-to-r from-red-500 to-red-600'
                              : 'bg-gradient-to-r from-green-500 to-green-600'
                          }`}
                          aria-label={showToggleModal.isActive ? 'Deactivate user' : 'Activate user'}
                        >
                          {showToggleModal.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                      </div>
                    </div>
                  </div>
                </Draggable>
              )}
              {showDeleteModal && (
                <Draggable>
                  <div className="fixed inset-0 flex items-center justify-center z-50 cursor-move">
                    <div className="bg-white/90 backdrop-blur-sm rounded-2xl p-6 max-w-md w-full mx-4 shadow-xl">
                      <div className="flex justify-between items-center mb-4">
                        <h2 className="text-xl font-bold text-gray-900">Confirm Deletion</h2>
                        <button
                          onClick={() => {
                            setShowDeleteModal(null);
                            resetForm();
                          }}
                          className="text-gray-600 hover:text-gray-800 cursor-pointer"
                          aria-label="Close delete modal"
                        >
                          <X className="w-6 h-6" />
                        </button>
                      </div>
                      <p className="text-gray-700 mb-4">
                        Are you sure you want to delete user{' '}
                        <strong>{users.find((u) => u.id === showDeleteModal)?.userId}</strong>? This action cannot be undone.
                      </p>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Admin Password:</label>
                      <input
                        type="password"
                        autoComplete="off"
                        value={adminPassword}
                        onChange={(e) => setAdminPassword(e.target.value)}
                        className="w-full p-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                        placeholder="Enter your admin password"
                        ref={adminPasswordRef}
                        aria-label="Admin Password"
                      />
                      <div className="flex justify-end gap-2 mt-6">
                        <button
                          onClick={() => {
                            setShowDeleteModal(null);
                            resetForm();
                          }}
                          className="px-4 py-2 bg-gray-100 text-gray-700 rounded-xl font-semibold hover:bg-gray-200 transition-all cursor-pointer"
                          aria-label="Cancel delete"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={() => handleDeleteUser(showDeleteModal)}
                          className="px-4 py-2 bg-gradient-to-r from-red-700 to-red-800 text-white rounded-xl font-semibold hover:shadow-lg transition-all cursor-pointer"
                          aria-label="Confirm delete"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                </Draggable>
              )}
              {showPrivilegeModal && (
                <Draggable>
                  <div className="fixed inset-0 flex items-center justify-center z-50 cursor-move">
                    <div className="bg-white/90 backdrop-blur-sm rounded-2xl p-6 max-w-md w-full mx-4 shadow-xl border border-white/30">
                      <div className="flex justify-between items-center mb-4">
                        <h2 className="text-xl font-bold text-gray-900">Change User Privilege</h2>
                        <button
                          onClick={() => {
                            setShowPrivilegeModal(null);
                            resetForm();
                          }}
                          className="text-gray-600 hover:text-gray-800 cursor-pointer"
                          aria-label="Close privilege modal"
                        >
                          <X className="w-6 h-6" />
                        </button>
                      </div>
                      <p className="text-gray-700 mb-4">
                        Change privilege for user{' '}
                        <strong>{users.find((u) => u.id === showPrivilegeModal)?.userId}</strong>.
                      </p>
                      <label className="block text-sm font-medium text-gray-700 mb-2">New Privilege Level:</label>
                      <select
                        value={newPrivilege}
                        onChange={(e) => setNewPrivilege(e.target.value)}
                        className="w-full p-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                        aria-label="Select new privilege level"
                      >
                        <option value="">Select Privilege</option>
                        <option value="LP">Low Privilege (LP)</option>
                        <option value="HP">High Privilege (HP)</option>
                      </select>
                      <label className="block text-sm font-medium text-gray-700 mb-2 mt-4">Admin Password:</label>
                      <input
                        type="password"
                        autoComplete="off"
                        value={adminPassword}
                        onChange={(e) => setAdminPassword(e.target.value)}
                        className="w-full p-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                        placeholder="Enter your admin password"
                        ref={adminPasswordRef}
                        aria-label="Admin Password"
                      />
                      <div className="flex justify-end gap-2 mt-6">
                        <button
                          onClick={() => {
                            setShowPrivilegeModal(null);
                            resetForm();
                          }}
                          className="px-4 py-2 bg-gray-100 text-gray-700 rounded-xl font-semibold hover:bg-gray-200 transition-all cursor-pointer"
                          aria-label="Cancel privilege change"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={() => handleUpdatePrivilege(showPrivilegeModal)}
                          className="px-4 py-2 bg-gradient-to-r from-cyan-600 to-cyan-600 text-white rounded-xl font-semibold hover:shadow-lg transition-all cursor-pointer"
                          aria-label="Confirm privilege change"
                        >
                          Update Privilege
                        </button>
                      </div>
                    </div>
                  </div>
                </Draggable>
              )}
            </>
          );
      }
    };

    // Loading state
    if (isLoading && activeTab === 'admin') {
      return (
        <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 flex items-center justify-center">
          <div className="text-center space-y-4">
            <div className="relative">
              <div className="w-16 h-16 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin"></div>
              <div
                className="absolute inset-0 w-16 h-16 border-4 border-transparent border-t-purple-600 rounded-full animate-spin"
                style={{ animationDirection: 'reverse', animationDuration: '1.5s' }}
              ></div>
            </div>
            <p className="text-gray-600 font-medium">Loading Users...</p>
          </div>
        </div>
      );
    }

    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 transition-all duration-500">
        <div className="max-w-7xl mx-auto p-6 space-y-6">
          <NavigationTabs
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            userName={userName}
            isAdmin={isAdmin}
          />
          {renderContent()}
        </div>
      </div>
    );
  };

  export default AdminPanel;