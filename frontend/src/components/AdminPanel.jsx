import React, { useState, useMemo, useEffect } from 'react';
import { 
  Trash2, Plus, UserPlus, Briefcase, Settings, Edit, X, 
  CheckSquare, Square, Lock, RefreshCw, Save, XCircle, 
  Mail, Key, Award, Clock, Users 
} from 'lucide-react';

// Assuming db.js is in the same structure or adjust path
import db from '../db.js';

const AdminPanel = ({ users, projects, onUpdateUsers, onUpdateProjects, currentUser }) => {
  const activeTabClass = "px-6 py-3 font-medium text-sm transition-colors border-b-2 border-blue-600 text-blue-700";
  const inactiveTabClass = "px-6 py-3 font-medium text-sm transition-colors border-b-2 border-transparent text-slate-500 hover:text-slate-700";
  
  const [activeTab, setActiveTab] = useState('users');
  const [assigningUser, setAssigningUser] = useState(null);
  const [isAssigningNewUser, setIsAssigningNewUser] = useState(false);
  
  // Password Requests State
  const [requests, setRequests] = useState(db.getPasswordRequests() || []);

  // Edit State
  const [editingUserId, setEditingUserId] = useState(null);
  const [editForm, setEditForm] = useState({});

  // New User Form
  const [newUser, setNewUser] = useState({ 
    role: 'AGENT', 
    password: '', 
    salary: 15000, 
    designation: 'Agent', 
    empId: '', 
    reportingManager: '', 
    email: '', 
    name: '',
    username: '',
    assignedTasks: [] 
  });

  // Project Form
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectHours, setNewProjectHours] = useState('');
  const [newProjectOwner, setNewProjectOwner] = useState('');
  const [newProjectAPM, setNewProjectAPM] = useState('');
  const [newProjectQA, setNewProjectQA] = useState('');

  // Permissions Logic
  const isSuperAdmin = currentUser?.role === 'ADMIN' || currentUser?.designation === 'Ops Manager';
  const canViewSalary = currentUser?.role === 'ADMIN' || currentUser?.role === 'FINANCE_HR';
  const canEditProjects = currentUser?.role === 'ADMIN' || currentUser?.role === 'PROJECT_MANAGER';
  const canManagePasswords = isSuperAdmin;

  // Refresh requests on component mount
  useEffect(() => {
    const passwordRequests = db.getPasswordRequests();
    setRequests(passwordRequests || []);
  }, []);

  // Derived user lists for dropdowns
  const potentialOwners = useMemo(() => 
    users.filter(u => u.role === 'ADMIN' || u.role === 'PROJECT_MANAGER'), 
    [users]
  );
  
  const potentialAPMs = useMemo(() => 
    users.filter(u => u.designation === 'Asst. Project Manager'), 
    [users]
  );
  
  const potentialQAs = useMemo(() => 
    users.filter(u => u.designation === 'QA'), 
    [users]
  );
  
  const potentialManagers = useMemo(() => 
    users.filter(u => 
      ['Ops Manager', 'Asst. Project Manager', 'CEO', 'Project Manager'].includes(u.designation || '') || 
      u.role === 'ADMIN' || 
      u.role === 'PROJECT_MANAGER'
    ), 
    [users]
  );
  
  const pendingRequests = useMemo(() => 
    requests
      .filter(r => r.status === 'PENDING')
      .sort((a, b) => b.timestamp - a.timestamp), 
    [requests]
  );

  // User Management Functions
  const handleAddUser = () => {
    if (!newUser.name || !newUser.username) {
      alert('Name and username are required');
      return;
    }

    const user = {
      id: crypto.randomUUID(),
      empId: newUser.empId || '',
      name: newUser.name.trim(),
      username: newUser.username.trim(),
      email: newUser.email || '',
      role: newUser.role,
      designation: newUser.designation || 'Agent',
      reportingManager: newUser.reportingManager || '',
      password: newUser.password || '123',
      salary: newUser.salary || 0,
      assignedTasks: newUser.assignedTasks || []
    };

    onUpdateUsers([...users, user]);
    
    if (newUser.email) {
      alert(`Invite email sent to ${newUser.email}`);
    }
    
    // Reset form
    setNewUser({ 
      role: 'AGENT', 
      password: '', 
      name: '', 
      username: '', 
      email: '', 
      salary: 15000, 
      designation: 'Agent', 
      empId: '', 
      reportingManager: '', 
      assignedTasks: [] 
    });
  };

  const handleDeleteUser = (id) => {
    if (window.confirm('Are you sure? This will not delete their historical logs.')) {
      onUpdateUsers(users.filter(u => u.id !== id));
    }
  };

  const handleEditUser = (user) => {
    setEditingUserId(user.id);
    setEditForm({ ...user, password: '' });
  };

  const handleSaveUser = () => {
    if (!editingUserId || !editForm) return;
    
    const updatedUsers = users.map(u => {
      if (u.id === editingUserId) {
        const updated = { ...u, ...editForm };
        if (!editForm.password) {
          updated.password = u.password;
        }
        return updated;
      }
      return u;
    });
    
    onUpdateUsers(updatedUsers);
    setEditingUserId(null);
    setEditForm({});
  };

  const handleCancelEdit = () => {
    setEditingUserId(null);
    setEditForm({});
  };

  const handleSendInvite = (email) => {
    if (!email) return;
    alert(`Simulated: Portal invite sent to ${email}`);
  };

  const handleResolveRequest = (req) => {
    if (window.confirm(`Reset password for ${req.username} and send notification to ${req.email}?`)) {
      // 1. Reset Password to default '123'
      const updatedUsers = users.map(u => 
        u.id === req.userId ? { ...u, password: '123' } : u
      );
      onUpdateUsers(updatedUsers);
      
      // 2. Resolve Request in DB
      db.resolvePasswordRequest(req.id);
      setRequests(db.getPasswordRequests() || []);
      
      // 3. Simulate Email
      alert(`Password reset to '123'. Notification sent to ${req.email}`);
    }
  };

  const handleToggleTaskAssignment = (projectId, taskId) => {
    if (!assigningUser) return;
    
    const currentAssignments = assigningUser.assignedTasks || [];
    const exists = currentAssignments.some(a => 
      a.projectId === projectId && a.taskId === taskId
    );
    
    let newAssignments;
    if (exists) {
      newAssignments = currentAssignments.filter(a => 
        !(a.projectId === projectId && a.taskId === taskId)
      );
    } else {
      newAssignments = [...currentAssignments, { projectId, taskId }];
    }
    
    setAssigningUser({ ...assigningUser, assignedTasks: newAssignments });
    
    const updatedUsers = users.map(u => 
      u.id === assigningUser.id ? { ...u, assignedTasks: newAssignments } : u
    );
    
    onUpdateUsers(updatedUsers);
  };

  const handleToggleNewUserTask = (projectId, taskId) => {
    const currentAssignments = newUser.assignedTasks || [];
    const exists = currentAssignments.some(a => 
      a.projectId === projectId && a.taskId === taskId
    );
    
    let newAssignments;
    if (exists) {
      newAssignments = currentAssignments.filter(a => 
        !(a.projectId === projectId && a.taskId === taskId)
      );
    } else {
      newAssignments = [...currentAssignments, { projectId, taskId }];
    }
    
    setNewUser({ ...newUser, assignedTasks: newAssignments });
  };

  const handleFactoryReset = () => {
    if (window.confirm("WARNING: This will wipe ALL data and restore the default seed values. This cannot be undone. Are you sure?")) {
      db.reset();
      window.location.reload(); // Reload to reflect changes
    }
  };

  // Project Management Functions
  const handleAddProject = () => {
    if (!newProjectName.trim()) {
      alert('Project name is required');
      return;
    }

    const project = {
      id: crypto.randomUUID(),
      name: newProjectName.trim(),
      monthlyHoursTarget: newProjectHours ? parseInt(newProjectHours) : 0,
      teamOwner: newProjectOwner,
      apmOwner: newProjectAPM,
      qaOwner: newProjectQA,
      tasks: []
    };

    onUpdateProjects([...projects, project]);
    
    // Reset form
    setNewProjectName('');
    setNewProjectHours('');
    setNewProjectOwner('');
    setNewProjectAPM('');
    setNewProjectQA('');
  };

  const handleDeleteProject = (id) => {
    if (window.confirm('Delete project?')) {
      onUpdateProjects(projects.filter(p => p.id !== id));
    }
  };

  const handleUpdateProjectField = (id, field, value) => {
    const updated = projects.map(p => 
      p.id === id ? { ...p, [field]: value } : p
    );
    onUpdateProjects(updated);
  };

  const handleAddTask = (projectId, taskName, target) => {
    if (!taskName.trim() || !target) {
      alert('Task name and target are required');
      return;
    }

    const updatedProjects = projects.map(p => {
      if (p.id === projectId) {
        return {
          ...p,
          tasks: [
            ...p.tasks,
            { 
              id: crypto.randomUUID(),
              name: taskName.trim(),
              targetPerHour: parseInt(target)
            }
          ]
        };
      }
      return p;
    });
    
    onUpdateProjects(updatedProjects);
  };

  const handleDeleteTask = (projectId, taskId) => {
    const updatedProjects = projects.map(p => {
      if (p.id === projectId) {
        return {
          ...p,
          tasks: p.tasks.filter(t => t.id !== taskId)
        };
      }
      return p;
    });
    
    onUpdateProjects(updatedProjects);
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-100 text-blue-700 rounded-lg">
              <Settings className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-800">Administration & Management</h2>
              <p className="text-sm text-slate-500">Manage organization resources, users, and targets.</p>
            </div>
          </div>
          
          {isSuperAdmin && (
            <button 
              onClick={handleFactoryReset}
              className="flex items-center gap-2 px-4 py-2 bg-red-50 text-red-600 hover:bg-red-100 border border-red-200 rounded-lg text-sm font-bold transition-colors"
              title="Clear all data and restore initial seed values"
            >
              <RefreshCw className="w-4 h-4" />
              Factory Reset DB
            </button>
          )}
        </div>

        {/* Tabs */}
        <div className="flex border-b border-slate-200 mb-6">
          <button 
            onClick={() => setActiveTab('users')}
            className={activeTab === 'users' ? activeTabClass : inactiveTabClass}
          >
            User Management
            {pendingRequests.length > 0 && (
              <span className="ml-2 bg-red-500 text-white text-[10px] px-1.5 py-0.5 rounded-full">
                {pendingRequests.length}
              </span>
            )}
          </button>
          <button 
            onClick={() => setActiveTab('projects')}
            className={activeTab === 'projects' ? activeTabClass : inactiveTabClass}
          >
            Projects & Targets
          </button>
        </div>

        {/* USERS VIEW */}
        {activeTab === 'users' && (
          <div className="space-y-8 animate-fade-in">
            {/* Password Requests Section */}
            {canManagePasswords && pendingRequests.length > 0 && (
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-6">
                <h3 className="text-sm font-bold text-yellow-800 mb-2 flex items-center gap-2">
                  <Key className="w-4 h-4" /> Pending Password Reset Requests
                </h3>
                <div className="space-y-2">
                  {pendingRequests.map(req => (
                    <div key={req.id} className="flex items-center justify-between bg-white p-2 rounded border border-yellow-100 shadow-sm">
                      <div className="text-xs">
                        <span className="font-bold text-slate-700">{req.username}</span> 
                        <span className="text-slate-500 mx-1">•</span>
                        <span className="text-blue-600 underline">{req.email}</span>
                        <span className="text-slate-400 ml-2">
                          {new Date(req.timestamp).toLocaleString()}
                        </span>
                      </div>
                      <button 
                        onClick={() => handleResolveRequest(req)}
                        className="bg-blue-600 hover:bg-blue-700 text-white text-xs px-3 py-1.5 rounded font-bold transition-colors"
                      >
                        Reset & Notify
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Add User Form */}
            <div className="bg-slate-50 p-4 rounded-lg border border-slate-200">
              <h3 className="text-sm font-bold text-slate-700 mb-3 uppercase flex items-center gap-2">
                <UserPlus className="w-4 h-4" /> Add New User
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-7 gap-4 items-end">
                <div className="col-span-1">
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Emp ID</label>
                  <input 
                    type="text" 
                    className="w-full p-2 border rounded text-sm outline-none focus:border-blue-500" 
                    placeholder="e.g. 1150" 
                    value={newUser.empId} 
                    onChange={e => setNewUser({...newUser, empId: e.target.value})} 
                  />
                </div>
                <div className="col-span-1">
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Full Name</label>
                  <input 
                    type="text" 
                    className="w-full p-2 border rounded text-sm outline-none focus:border-blue-500" 
                    placeholder="e.g. John Doe" 
                    value={newUser.name} 
                    onChange={e => setNewUser({...newUser, name: e.target.value})}
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Username</label>
                  <input 
                    type="text" 
                    className="w-full p-2 border rounded text-sm outline-none focus:border-blue-500" 
                    placeholder="jdoe" 
                    value={newUser.username} 
                    onChange={e => setNewUser({...newUser, username: e.target.value})}
                    required
                  />
                </div>
                <div className="col-span-1">
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Email</label>
                  <input 
                    type="email" 
                    className="w-full p-2 border rounded text-sm outline-none focus:border-blue-500" 
                    placeholder="user@co.com" 
                    value={newUser.email} 
                    onChange={e => setNewUser({...newUser, email: e.target.value})} 
                  />
                </div>
                <div className="col-span-1">
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Manager Name</label>
                  <select 
                    className="w-full p-2 border rounded text-sm outline-none focus:border-blue-500" 
                    value={newUser.reportingManager} 
                    onChange={e => setNewUser({...newUser, reportingManager: e.target.value})}
                  >
                    <option value="">Select Manager</option>
                    {potentialManagers.map(u => (
                      <option key={u.id} value={u.name}>{u.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Role</label>
                  <select 
                    className="w-full p-2 border rounded text-sm outline-none focus:border-blue-500" 
                    value={newUser.role} 
                    onChange={e => setNewUser({...newUser, role: e.target.value})}
                    disabled={!isSuperAdmin && newUser.role !== 'AGENT'} 
                  >
                    <option value="AGENT">Agent</option>
                    {isSuperAdmin && (
                      <>
                        <option value="PROJECT_MANAGER">PM</option>
                        <option value="FINANCE_HR">Fin/HR</option>
                        <option value="ADMIN">Admin</option>
                      </>
                    )}
                  </select>
                </div>
                <div className="flex gap-2">
                  {newUser.role === 'AGENT' && (
                    <button 
                      onClick={() => setIsAssigningNewUser(true)}
                      className="bg-blue-50 text-blue-700 border border-blue-200 px-3 py-2 rounded text-sm font-bold hover:bg-blue-100 flex-1 whitespace-nowrap"
                    >
                      Tasks ({newUser.assignedTasks?.length || 0})
                    </button>
                  )}
                  <button 
                    onClick={handleAddUser}
                    disabled={!newUser.name || !newUser.username}
                    className="bg-blue-600 text-white px-6 py-2 rounded text-sm font-bold hover:bg-blue-700 disabled:opacity-50 flex-1 whitespace-nowrap"
                  >
                    Create
                  </button>
                </div>
              </div>
            </div>

            {/* Users List */}
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-slate-600 font-semibold">
                  <tr>
                    <th className="px-4 py-3">Emp ID</th>
                    <th className="px-4 py-3">Name / Email</th>
                    <th className="px-4 py-3">Designation</th>
                    <th className="px-4 py-3">Reporting To</th>
                    {canViewSalary && <th className="px-4 py-3">Salary</th>}
                    <th className="px-4 py-3">Role</th>
                    {canManagePasswords && <th className="px-4 py-3">Password</th>}
                    <th className="px-4 py-3 text-center">Tasks</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map(u => {
                    const isEditing = editingUserId === u.id;
                    const canModifyUser = isSuperAdmin || u.role === 'AGENT';

                    return (
                      <tr key={u.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 text-slate-500 font-mono text-xs">
                          {isEditing ? (
                            <input 
                              value={editForm.empId || ''} 
                              onChange={e => setEditForm({...editForm, empId: e.target.value})} 
                              className="w-16 border rounded px-1" 
                            />
                          ) : u.empId}
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-800">
                          {u.name}
                          <div className="text-xs text-slate-400 font-normal">@{u.username}</div>
                          <div className="text-xs text-blue-600/80 mt-0.5">
                            {isEditing ? (
                              <input 
                                value={editForm.email || ''} 
                                onChange={e => setEditForm({...editForm, email: e.target.value})} 
                                className="w-full border rounded px-1" 
                                placeholder="Email" 
                              />
                            ) : (
                              u.email ? u.email : <span className="text-slate-300 italic">No Email</span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {isEditing ? (
                            <input 
                              value={editForm.designation || ''} 
                              onChange={e => setEditForm({...editForm, designation: e.target.value})} 
                              className="w-full border rounded px-1" 
                            />
                          ) : u.designation}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {isEditing ? (
                            <select 
                              value={editForm.reportingManager || ''} 
                              onChange={e => setEditForm({...editForm, reportingManager: e.target.value})} 
                              className="w-full border rounded px-1"
                            >
                              <option value="">Select Manager</option>
                              {potentialManagers.map(m => (
                                <option key={m.id} value={m.name}>{m.name}</option>
                              ))}
                            </select>
                          ) : u.reportingManager}
                        </td>
                        {canViewSalary && (
                          <td className="px-4 py-3 text-xs font-mono text-slate-600">
                            {isEditing ? (
                              <input 
                                type="number" 
                                value={editForm.salary || 0} 
                                onChange={e => setEditForm({...editForm, salary: parseInt(e.target.value) || 0})} 
                                className="w-20 border rounded px-1" 
                              />
                            ) : u.salary}
                          </td>
                        )}
                        <td className="px-4 py-3">
                          {isEditing ? (
                            <select 
                              value={editForm.role} 
                              onChange={e => setEditForm({...editForm, role: e.target.value})} 
                              className="border rounded px-1 text-xs"
                              disabled={!isSuperAdmin}
                            >
                              <option value="AGENT">Agent</option>
                              {isSuperAdmin && (
                                <>
                                  <option value="PROJECT_MANAGER">PM</option>
                                  <option value="FINANCE_HR">Fin/HR</option>
                                  <option value="ADMIN">Admin</option>
                                </>
                              )}
                            </select>
                          ) : (
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                              u.role === 'ADMIN' ? 'bg-slate-800 text-white' :
                              u.role === 'PROJECT_MANAGER' ? 'bg-blue-700 text-white' :
                              u.role === 'FINANCE_HR' ? 'bg-sky-600 text-white' : 
                              'bg-slate-200 text-slate-700'
                            }`}>
                              {u.role.replace('_', ' ')}
                            </span>
                          )}
                        </td>
                        {canManagePasswords && (
                          <td className="px-4 py-3 text-xs">
                            {isEditing ? (
                              <input 
                                type="text" 
                                placeholder="New Password" 
                                value={editForm.password || ''} 
                                onChange={e => setEditForm({...editForm, password: e.target.value})} 
                                className="w-24 border rounded px-1 border-blue-300 focus:ring-1 focus:ring-blue-500" 
                              />
                            ) : (
                              <span className="text-slate-400">******</span>
                            )}
                          </td>
                        )}
                        <td className="px-4 py-3 text-center">
                          {u.role === 'AGENT' && (
                            <button 
                              onClick={() => setAssigningUser(u)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-900 bg-blue-50 hover:bg-blue-100 px-2 py-1 rounded transition-colors"
                            >
                              <Edit className="w-3 h-3" /> Assign ({u.assignedTasks?.length || 0})
                            </button>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {isEditing ? (
                            <div className="flex items-center justify-end gap-2">
                              <button 
                                onClick={handleSaveUser}
                                className="text-green-600 hover:text-green-800"
                              >
                                <Save className="w-4 h-4" />
                              </button>
                              <button 
                                onClick={handleCancelEdit}
                                className="text-red-500 hover:text-red-700"
                              >
                                <XCircle className="w-4 h-4" />
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center justify-end gap-2">
                              {!isEditing && u.email && (
                                <button 
                                  onClick={() => handleSendInvite(u.email)}
                                  className="text-slate-400 hover:text-blue-600"
                                  title="Send Portal Invite"
                                >
                                  <Mail className="w-4 h-4" />
                                </button>
                              )}
                              {canModifyUser && (
                                <>
                                  <button 
                                    onClick={() => handleEditUser(u)}
                                    className="text-blue-500 hover:text-blue-700"
                                  >
                                    <Edit className="w-4 h-4" />
                                  </button>
                                  <button 
                                    onClick={() => handleDeleteUser(u.id)}
                                    className="text-red-400 hover:text-red-600"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* PROJECTS VIEW */}
        {activeTab === 'projects' && (
          <div className="space-y-8 animate-fade-in">
            {/* Add Project Form */}
            {canEditProjects ? (
              <div className="flex flex-col md:flex-row gap-2 bg-slate-50 p-4 rounded-lg border border-slate-200">
                <div className="flex-1">
                  <label className="block text-xs font-bold text-slate-500 mb-1">PROJECT NAME</label>
                  <input 
                    type="text" 
                    placeholder="e.g. MoveEasy" 
                    value={newProjectName} 
                    onChange={e => setNewProjectName(e.target.value)} 
                    className="w-full p-2 border rounded-lg text-sm outline-none focus:border-blue-500" 
                  />
                </div>
                <div className="w-full md:w-32">
                  <label className="block text-xs font-bold text-slate-500 mb-1">TEAM OWNER</label>
                  <select 
                    value={newProjectOwner} 
                    onChange={e => setNewProjectOwner(e.target.value)} 
                    className="w-full p-2 border rounded-lg text-sm outline-none focus:border-blue-500"
                  >
                    <option value="">Select PM</option>
                    {potentialOwners.map(u => (
                      <option key={u.id} value={u.name}>{u.name}</option>
                    ))}
                  </select>
                </div>
                <div className="w-full md:w-32">
                  <label className="block text-xs font-bold text-slate-500 mb-1">APM</label>
                  <select 
                    value={newProjectAPM} 
                    onChange={e => setNewProjectAPM(e.target.value)} 
                    className="w-full p-2 border rounded-lg text-sm outline-none focus:border-blue-500"
                  >
                    <option value="">Select APM</option>
                    {potentialAPMs.map(u => (
                      <option key={u.id} value={u.name}>{u.name}</option>
                    ))}
                  </select>
                </div>
                <div className="w-full md:w-32">
                  <label className="block text-xs font-bold text-slate-500 mb-1">QA</label>
                  <select 
                    value={newProjectQA} 
                    onChange={e => setNewProjectQA(e.target.value)} 
                    className="w-full p-2 border rounded-lg text-sm outline-none focus:border-blue-500"
                  >
                    <option value="">Select QA</option>
                    {potentialQAs.map(u => (
                      <option key={u.id} value={u.name}>{u.name}</option>
                    ))}
                  </select>
                </div>
                <div className="w-full md:w-24">
                  <label className="block text-xs font-bold text-slate-500 mb-1">PROJ. HRS</label>
                  <input 
                    type="number" 
                    placeholder="720" 
                    value={newProjectHours} 
                    onChange={e => setNewProjectHours(e.target.value)} 
                    className="w-full p-2 border rounded-lg text-sm outline-none focus:border-blue-500" 
                  />
                </div>
                <div className="flex items-end">
                  <button 
                    onClick={handleAddProject}
                    className="bg-blue-600 text-white px-6 py-2 rounded-lg text-sm font-bold hover:bg-blue-700 flex items-center justify-center gap-2 h-10"
                  >
                    <Plus className="w-4 h-4" /> Add
                  </button>
                </div>
              </div>
            ) : (
              <div className="bg-yellow-50 p-3 rounded-lg border border-yellow-200 text-yellow-800 text-sm flex items-center gap-2">
                <Lock className="w-4 h-4" /> Read-Only Mode: View only.
              </div>
            )}

            <div className="grid grid-cols-1 gap-6">
              {projects.map(proj => (
                <ProjectCard 
                  key={proj.id} 
                  project={proj} 
                  readOnly={!canEditProjects}
                  potentialOwners={potentialOwners}
                  potentialAPMs={potentialAPMs}
                  potentialQAs={potentialQAs}
                  onDeleteProject={handleDeleteProject}
                  onUpdateTarget={(id, v) => handleUpdateProjectField(id, 'monthlyHoursTarget', v)}
                  onUpdateOwner={(id, v) => handleUpdateProjectField(id, 'teamOwner', v)}
                  onUpdateAPM={(id, v) => handleUpdateProjectField(id, 'apmOwner', v)}
                  onUpdateQA={(id, v) => handleUpdateProjectField(id, 'qaOwner', v)}
                  onUpdateName={(id, v) => handleUpdateProjectField(id, 'name', v)}
                  onAddTask={handleAddTask}
                  onDeleteTask={handleDeleteTask}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Task Assignment Modal */}
      {(assigningUser || isAssigningNewUser) && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden animate-fade-in-up">
            <div className="p-4 bg-blue-800 text-white flex justify-between items-center shrink-0">
              <div>
                <h2 className="text-lg font-bold flex items-center gap-2">
                  <Briefcase className="w-5 h-5 text-blue-300" />
                  Assign Tasks
                </h2>
                <p className="text-blue-200 text-xs">
                  For Agent: <strong>{assigningUser ? assigningUser.name : (newUser.name || 'New User')}</strong>
                </p>
              </div>
              <button 
                onClick={() => { setAssigningUser(null); setIsAssigningNewUser(false); }}
                className="p-1 hover:bg-white/10 rounded-full transition-colors"
              >
                <X className="w-5 h-5 text-white" />
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-6 bg-slate-50">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {projects.map(proj => (
                  <div key={proj.id} className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-sm">
                    <div className="bg-slate-100 px-3 py-2 border-b border-slate-200 font-bold text-slate-700 text-sm">
                      {proj.name}
                    </div>
                    <div className="p-2 space-y-1">
                      {proj.tasks.length > 0 ? (
                        proj.tasks.map(task => {
                          const currentAssignedTasks = assigningUser 
                            ? (assigningUser.assignedTasks || []) 
                            : (newUser.assignedTasks || []);
                          
                          const isAssigned = currentAssignedTasks.some(a => 
                            a.projectId === proj.id && a.taskId === task.id
                          );
                          
                          return (
                            <div 
                              key={task.id} 
                              onClick={() => {
                                if (assigningUser) {
                                  handleToggleTaskAssignment(proj.id, task.id);
                                } else {
                                  handleToggleNewUserTask(proj.id, task.id);
                                }
                              }}
                              className={`flex items-center gap-2 px-2 py-1.5 rounded cursor-pointer text-sm transition-colors ${
                                isAssigned ? 'bg-blue-50 text-blue-700' : 'hover:bg-slate-50 text-slate-600'
                              }`}
                            >
                              {isAssigned ? (
                                <CheckSquare className="w-4 h-4 text-blue-600" />
                              ) : (
                                <Square className="w-4 h-4 text-slate-300" />
                              )}
                              <span className={isAssigned ? 'font-medium' : ''}>
                                {task.name}
                              </span>
                            </div>
                          );
                        })
                      ) : (
                        <div className="text-xs text-slate-400 italic px-2">No tasks</div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-4 border-t border-slate-200 bg-white flex justify-end">
              <button 
                onClick={() => { setAssigningUser(null); setIsAssigningNewUser(false); }}
                className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg font-bold text-sm transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ProjectCard Component
const ProjectCard = ({ 
  project, 
  readOnly, 
  potentialOwners, 
  potentialAPMs, 
  potentialQAs, 
  onDeleteProject, 
  onUpdateTarget, 
  onUpdateOwner, 
  onUpdateAPM, 
  onUpdateQA, 
  onUpdateName, 
  onAddTask, 
  onDeleteTask 
}) => {
  const [newTask, setNewTask] = useState('');
  const [newTarget, setNewTarget] = useState('');
  const [editingHours, setEditingHours] = useState(false);
  const [editingOwner, setEditingOwner] = useState(false);
  const [editingAPM, setEditingAPM] = useState(false);
  const [editingQA, setEditingQA] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [tempHours, setTempHours] = useState(project.monthlyHoursTarget || 0);
  const [tempOwner, setTempOwner] = useState(project.teamOwner || '');
  const [tempAPM, setTempAPM] = useState(project.apmOwner || '');
  const [tempQA, setTempQA] = useState(project.qaOwner || '');
  const [tempName, setTempName] = useState(project.name);

  const saveHours = () => { 
    onUpdateTarget(project.id, parseInt(tempHours)); 
    setEditingHours(false); 
  };
  
  const saveOwner = () => { 
    onUpdateOwner(project.id, tempOwner); 
    setEditingOwner(false); 
  };
  
  const saveAPM = () => { 
    onUpdateAPM(project.id, tempAPM); 
    setEditingAPM(false); 
  };
  
  const saveQA = () => { 
    onUpdateQA(project.id, tempQA); 
    setEditingQA(false); 
  };
  
  const saveName = () => { 
    onUpdateName(project.id, tempName); 
    setEditingName(false); 
  };
  
  const addTask = () => { 
    onAddTask(project.id, newTask, newTarget); 
    setNewTask(''); 
    setNewTarget(''); 
  };

  return (
    <div className="border border-slate-200 rounded-lg overflow-hidden">
      <div className="bg-slate-50 px-4 py-3 border-b border-slate-200 flex flex-col md:flex-row md:justify-between md:items-center gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 flex-1">
          <div className="flex items-center gap-2 font-bold text-slate-800">
            <Briefcase className="w-4 h-4 text-slate-500" />
            {editingName && !readOnly ? (
              <div className="flex items-center gap-1">
                <input 
                  type="text" 
                  value={tempName} 
                  onChange={e => setTempName(e.target.value)} 
                  className="p-1 border rounded text-sm" 
                  autoFocus 
                />
                <button 
                  onClick={saveName} 
                  className="text-green-600 text-xs uppercase hover:bg-green-50 p-1 rounded"
                >
                  <Save className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div 
                className={`flex items-center gap-2 group ${!readOnly ? 'cursor-pointer' : ''}`} 
                onClick={() => !readOnly && setEditingName(true)}
              >
                {project.name}
                {!readOnly && (
                  <Edit className="w-3 h-3 text-slate-300 opacity-0 group-hover:opacity-100" />
                )}
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <div className="flex items-center gap-2 text-xs text-slate-500 bg-white px-2 py-1 rounded border border-slate-200">
              <Clock className="w-3 h-3" /> 
              <span className="font-semibold">Target:</span>
              {editingHours && !readOnly ? (
                <div className="flex items-center gap-1">
                  <input 
                    type="number" 
                    value={tempHours} 
                    onChange={e => setTempHours(e.target.value)} 
                    className="w-16 p-0.5 border rounded text-xs" 
                    autoFocus 
                  /> 
                  <button onClick={saveHours} className="text-green-600">
                    <Save className="w-3 h-3"/>
                  </button>
                </div>
              ) : (
                <div 
                  className={`flex items-center gap-2 ${!readOnly ? 'cursor-pointer' : ''}`} 
                  onClick={() => !readOnly && setEditingHours(true)}
                >
                  <span>{project.monthlyHoursTarget || 0} Hrs</span>
                </div>
              )}
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-500 bg-white px-2 py-1 rounded border border-slate-200">
              <Users className="w-3 h-3" /> 
              <span className="font-semibold">PM:</span>
              {editingOwner && !readOnly ? (
                <div className="flex items-center gap-1">
                  <select 
                    value={tempOwner} 
                    onChange={e => setTempOwner(e.target.value)} 
                    className="w-24 p-0.5 border rounded text-xs" 
                    autoFocus
                  >
                    <option value="">-</option>
                    {potentialOwners.map(u => (
                      <option key={u.id} value={u.name}>{u.name}</option>
                    ))}
                  </select> 
                  <button onClick={saveOwner} className="text-green-600">
                    <Save className="w-3 h-3"/>
                  </button>
                </div>
              ) : (
                <div 
                  className={`flex items-center gap-2 ${!readOnly ? 'cursor-pointer' : ''}`} 
                  onClick={() => !readOnly && setEditingOwner(true)}
                >
                  <span>{project.teamOwner || '-'}</span>
                </div>
              )}
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-500 bg-white px-2 py-1 rounded border border-slate-200">
              <Users className="w-3 h-3" /> 
              <span className="font-semibold">APM:</span>
              {editingAPM && !readOnly ? (
                <div className="flex items-center gap-1">
                  <select 
                    value={tempAPM} 
                    onChange={e => setTempAPM(e.target.value)} 
                    className="w-24 p-0.5 border rounded text-xs" 
                    autoFocus
                  >
                    <option value="">-</option>
                    {potentialAPMs.map(u => (
                      <option key={u.id} value={u.name}>{u.name}</option>
                    ))}
                  </select> 
                  <button onClick={saveAPM} className="text-green-600">
                    <Save className="w-3 h-3"/>
                  </button>
                </div>
              ) : (
                <div 
                  className={`flex items-center gap-2 ${!readOnly ? 'cursor-pointer' : ''}`} 
                  onClick={() => !readOnly && setEditingAPM(true)}
                >
                  <span>{project.apmOwner || '-'}</span>
                </div>
              )}
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-500 bg-white px-2 py-1 rounded border border-slate-200">
              <Users className="w-3 h-3" /> 
              <span className="font-semibold">QA:</span>
              {editingQA && !readOnly ? (
                <div className="flex items-center gap-1">
                  <select 
                    value={tempQA} 
                    onChange={e => setTempQA(e.target.value)} 
                    className="w-24 p-0.5 border rounded text-xs" 
                    autoFocus
                  >
                    <option value="">-</option>
                    {potentialQAs.map(u => (
                      <option key={u.id} value={u.name}>{u.name}</option>
                    ))}
                  </select> 
                  <button onClick={saveQA} className="text-green-600">
                    <Save className="w-3 h-3"/>
                  </button>
                </div>
              ) : (
                <div 
                  className={`flex items-center gap-2 ${!readOnly ? 'cursor-pointer' : ''}`} 
                  onClick={() => !readOnly && setEditingQA(true)}
                >
                  <span>{project.qaOwner || '-'}</span>
                </div>
              )}
            </div>
          </div>
        </div>
        {!readOnly && (
          <button 
            onClick={() => onDeleteProject(project.id)}
            className="text-red-400 hover:text-red-600"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>
      
      {/* Task Table */}
      <div className="p-4 bg-white">
        <div className="mb-4">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-slate-500 border-b border-slate-100">
                <th className="text-left py-2">Task Name</th>
                <th className="text-right py-2">Target / Hr</th>
                <th className="text-right py-2 w-10"></th>
              </tr>
            </thead>
            <tbody>
              {project.tasks.map((t) => (
                <tr key={t.id} className="group hover:bg-slate-50">
                  <td className="py-2 text-slate-700 px-2">{t.name}</td>
                  <td className="py-2 text-right font-mono text-blue-600">{t.targetPerHour}</td>
                  <td className="py-2 text-right px-2">
                    {!readOnly && (
                      <button 
                        onClick={() => onDeleteTask(project.id, t.id)}
                        className="text-slate-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        
        {!readOnly && (
          <div className="flex gap-2 items-center bg-slate-50 p-2 rounded">
            <input 
              className="flex-1 text-xs p-1.5 border rounded outline-none focus:border-blue-500" 
              placeholder="New Task Name" 
              value={newTask} 
              onChange={e => setNewTask(e.target.value)} 
            />
            <input 
              className="w-20 text-xs p-1.5 border rounded outline-none focus:border-blue-500 text-center" 
              placeholder="Target" 
              type="number" 
              value={newTarget} 
              onChange={e => setNewTarget(e.target.value)} 
            />
            <button 
              onClick={addTask} 
              disabled={!newTask || !newTarget}
              className="text-blue-600 hover:text-blue-800 disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminPanel;