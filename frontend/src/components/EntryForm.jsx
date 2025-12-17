import React, { useState, useEffect, useMemo } from 'react';
import { PlusCircle, Save, RotateCcw, Calendar, FileText, Lock } from 'lucide-react';
import { SHIFT_START_HOUR, SHIFT_HOURS_COUNT } from '../constants.js';

const EntryForm = ({ onSave, currentUser, users, projects }) => {
  const [selectedAgent, setSelectedAgent] = useState('');
  const [selectedProject, setSelectedProject] = useState('');
  const [selectedTask, setSelectedTask] = useState('');
  const [hourlyData, setHourlyData] = useState(new Array(SHIFT_HOURS_COUNT).fill(0));
  const [notification, setNotification] = useState(null);
  const [isDraftLoaded, setIsDraftLoaded] = useState(false);
  const [entryDate, setEntryDate] = useState(new Date().toISOString().split('T')[0]);
  const [manualTarget, setManualTarget] = useState('');

  // Lock Agent Name for Agents
  const isAgent = currentUser?.role === 'AGENT';

  // Set agent name for agents on component mount
  useEffect(() => {
    if (isAgent && currentUser?.name) {
      setSelectedAgent(currentUser.name);
    }
  }, [currentUser, isAgent]);

  // Derived Projects List based on Assignment
  const filteredProjects = useMemo(() => {
    // If user is Admin/Manager, show all
    if (!isAgent) return projects || [];
    
    // If user has specific assignments, filter projects
    const assignments = currentUser?.assignedTasks || [];
    if (assignments.length > 0) {
      const allowedProjectIds = new Set(assignments.map(a => a.projectId));
      return (projects || []).filter(p => allowedProjectIds.has(p.id));
    }
    
    // Fallback: If no assignments, show all (legacy behavior to prevent lockout)
    return projects || [];
  }, [projects, isAgent, currentUser]);

  // Derived state for Task Options
  const taskOptions = useMemo(() => {
    if (!selectedProject || !projects) return [];
    
    const project = projects.find(p => p.name === selectedProject);
    if (!project) return [];

    // Filter tasks if agent has assignments
    if (isAgent) {
      const assignments = currentUser?.assignedTasks || [];
      if (assignments.length > 0) {
        const allowedTaskIds = new Set(
          assignments
            .filter(a => a.projectId === project.id)
            .map(a => a.taskId)
        );
        return project.tasks.filter(t => allowedTaskIds.has(t.id));
      }
    }

    return project.tasks || [];
  }, [selectedProject, projects, isAgent, currentUser]);

  // Derived state for Standard Target
  const currentTarget = useMemo(() => {
    if (!selectedTask || taskOptions.length === 0) return 0;
    
    const task = taskOptions.find(t => t.name === selectedTask);
    return task ? task.targetPerHour : 0;
  }, [taskOptions, selectedTask]);

  // Derived Agents List (Only 'AGENT' role)
  const agentList = useMemo(() => 
    (users || []).filter(u => u.role === 'AGENT'), 
    [users]
  );

  // Auto-Save / Restore Logic
  useEffect(() => {
    if (!currentUser?.id) return;
    
    const savedDraft = localStorage.getItem(`entry_form_draft_${currentUser.id}`);
    if (savedDraft) {
      try {
        const data = JSON.parse(savedDraft);
        
        // Only restore if user matches (handled by key), and overwrite agent only if not strictly locked
        if (!isAgent && data.selectedAgent) {
          setSelectedAgent(data.selectedAgent);
        }
        if (data.selectedProject) setSelectedProject(data.selectedProject);
        if (data.selectedTask) setSelectedTask(data.selectedTask);
        if (data.entryDate) setEntryDate(data.entryDate);
        if (data.manualTarget !== undefined) setManualTarget(data.manualTarget);
        if (data.hourlyData && Array.isArray(data.hourlyData)) {
          setHourlyData(data.hourlyData);
        }
        
        setIsDraftLoaded(true);
        setTimeout(() => setIsDraftLoaded(false), 3000);
      } catch (e) {
        console.error("Failed to restore draft", e);
      }
    }
  }, [currentUser, isAgent]);

  // Auto-save draft
  useEffect(() => {
    if (!currentUser?.id) return;
    
    const timeoutId = setTimeout(() => {
      const draft = {
        selectedAgent,
        selectedProject,
        selectedTask,
        entryDate,
        manualTarget,
        hourlyData
      };
      localStorage.setItem(`entry_form_draft_${currentUser.id}`, JSON.stringify(draft));
    }, 500);

    return () => clearTimeout(timeoutId);
  }, [selectedAgent, selectedProject, selectedTask, entryDate, manualTarget, hourlyData, currentUser?.id]);

  const handleHourlyChange = (index, value) => {
    const numValue = parseInt(value) || 0;
    const newData = [...hourlyData];
    newData[index] = numValue;
    setHourlyData(newData);
  };

  const handleReset = () => {
    if (!isAgent) setSelectedAgent('');
    setSelectedProject('');
    setSelectedTask('');
    setManualTarget('');
    setHourlyData(new Array(SHIFT_HOURS_COUNT).fill(0));
    
    if (currentUser?.id) {
      localStorage.removeItem(`entry_form_draft_${currentUser.id}`);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!selectedAgent || !selectedProject || !selectedTask) {
      setNotification('Please fill in all dropdown fields.');
      setTimeout(() => setNotification(null), 3000);
      return;
    }

    // Calculate effective target
    let effectiveTarget;
    if (isAgent) {
      effectiveTarget = currentTarget;
    } else {
      effectiveTarget = typeof manualTarget === 'number' 
        ? manualTarget 
        : parseInt(manualTarget) || 0;
    }

    // Prepare hourly entries
    const entries = hourlyData.map((count, idx) => ({
      hour: SHIFT_START_HOUR + idx,
      count
    }));

    const totalProduction = hourlyData.reduce((a, b) => a + b, 0);

    // Create new log entry
    const newLog = {
      id: crypto.randomUUID(),
      date: entryDate,
      agentName: selectedAgent,
      projectName: selectedProject,
      taskName: selectedTask,
      targetPerHour: effectiveTarget,
      entries,
      totalProduction,
      timestamp: Date.now()
    };

    onSave(newLog);
    setNotification('Entry saved successfully!');
    setTimeout(() => setNotification(null), 3000);
    handleReset();
  };

  const formatTime = (hour) => {
    const period = hour >= 12 ? 'PM' : 'AM';
    const h = hour > 12 ? hour - 12 : hour === 0 ? 12 : hour;
    return `${h} ${period}`;
  };

  return (
    <div className="max-w-4xl mx-auto bg-white rounded-xl shadow-md border border-slate-100 overflow-hidden">
      <div className="bg-blue-700 p-6 text-white flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2">
            <PlusCircle className="w-6 h-6" />
            New Production Entry
          </h2>
          <div className="flex items-center gap-2 mt-1">
            <p className="text-blue-100 text-sm">
              Log output as <strong>{currentUser?.name || 'User'}</strong>
            </p>
            {isDraftLoaded && (
              <span className="text-xs bg-blue-500/50 px-2 py-0.5 rounded-full flex items-center gap-1 animate-fade-in">
                <FileText className="w-3 h-3" /> Draft restored
              </span>
            )}
          </div>
        </div>
        <div className="text-right">
          <label className="block text-xs uppercase tracking-wider opacity-75 mb-1 cursor-pointer flex items-center justify-end gap-1">
            <Calendar className="w-3 h-3" /> Date
          </label>
          <input 
            type="date" 
            value={entryDate}
            onChange={(e) => setEntryDate(e.target.value)}
            className="bg-blue-800/50 hover:bg-blue-800 text-white font-mono font-bold text-lg border border-blue-500 rounded px-3 py-1 focus:outline-none focus:ring-2 focus:ring-white/50 transition-all text-right cursor-pointer w-full md:w-auto"
          />
        </div>
      </div>

      <form onSubmit={handleSubmit} className="p-6 space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* Agent Name */}
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-600 flex items-center gap-1">
              Agent Name
            </label>
            {isAgent ? (
              <div className="w-full p-2.5 bg-slate-100 border border-slate-300 rounded-lg text-slate-500 font-medium flex items-center gap-2 select-none">
                <Lock className="w-3 h-3 text-slate-400" />
                {currentUser?.name || 'Agent'}
              </div>
            ) : (
              <select
                value={selectedAgent}
                onChange={(e) => setSelectedAgent(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 transition-all outline-none"
              >
                <option value="">Select Agent</option>
                {agentList.map(agent => (
                  <option key={agent.id} value={agent.name}>
                    {agent.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Project Name */}
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-600">Project Name</label>
            <select
              value={selectedProject}
              onChange={(e) => {
                setSelectedProject(e.target.value);
                setSelectedTask('');
                setManualTarget('');
              }}
              className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 transition-all outline-none"
            >
              <option value="">Select Project</option>
              {filteredProjects.map(proj => (
                <option key={proj.id} value={proj.name}>
                  {proj.name}
                </option>
              ))}
            </select>
          </div>

          {/* Task Name */}
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-600">Task Name</label>
            <select
              value={selectedTask}
              onChange={(e) => {
                const newTask = e.target.value;
                setSelectedTask(newTask);
                const task = taskOptions.find(t => t.name === newTask);
                if (task) {
                  setManualTarget(task.targetPerHour.toString());
                } else {
                  setManualTarget('');
                }
              }}
              disabled={!selectedProject}
              className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 transition-all outline-none disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <option value="">Select Task</option>
              {taskOptions.map(task => (
                <option key={task.id} value={task.name}>
                  {task.name}
                </option>
              ))}
            </select>
          </div>

          {/* Target */}
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-600">
              {isAgent ? 'Target / Hour' : 'Target (Std / Override)'}
            </label>
            {isAgent ? (
              <div 
                className="w-full p-2.5 bg-blue-50 border border-blue-200 rounded-lg text-blue-700 font-bold text-center select-none flex items-center justify-center gap-2"
                title="Standard Target per Hour (Fixed)"
              >
                {isAgent && <Lock className="w-3 h-3 text-blue-400" />}
                {currentTarget > 0 ? currentTarget : '-'}
              </div>
            ) : (
              <div className="flex gap-2">
                <div 
                  className="w-1/2 p-2.5 bg-blue-50 border border-blue-200 rounded-lg text-blue-400 font-bold text-center select-none"
                  title="Standard Target per Hour"
                >
                  {currentTarget > 0 ? currentTarget : '-'}
                </div>
                <input
                  type="number"
                  min="0"
                  value={manualTarget}
                  onChange={(e) => {
                    const value = e.target.value;
                    setManualTarget(value === '' ? '' : value);
                  }}
                  onBlur={(e) => {
                    const value = e.target.value;
                    setManualTarget(value === '' ? '' : parseInt(value) || 0);
                  }}
                  placeholder="Custom"
                  className="w-1/2 p-2.5 bg-slate-50 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 transition-all outline-none font-semibold text-blue-700 text-center"
                />
              </div>
            )}
          </div>
        </div>

        <hr className="border-slate-100" />

        {/* Hourly Production Log */}
        <div>
          <h3 className="text-md font-semibold text-slate-700 mb-4">
            Hourly Production Log ({SHIFT_START_HOUR > 12 ? SHIFT_START_HOUR - 12 : SHIFT_START_HOUR} {SHIFT_START_HOUR >= 12 ? 'PM' : 'AM'} - {SHIFT_START_HOUR + SHIFT_HOURS_COUNT - 1 > 12 ? (SHIFT_START_HOUR + SHIFT_HOURS_COUNT - 1 - 12) : (SHIFT_START_HOUR + SHIFT_HOURS_COUNT - 1)} {SHIFT_START_HOUR + SHIFT_HOURS_COUNT - 1 >= 12 ? 'PM' : 'AM'})
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-7 gap-4">
            {hourlyData.map((count, index) => {
              const hour = SHIFT_START_HOUR + index;
              return (
                <div key={hour} className="space-y-1">
                  <label className="text-xs text-slate-500 block text-center font-medium">
                    {formatTime(hour)}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={count === 0 ? '' : count}
                    onChange={(e) => handleHourlyChange(index, e.target.value)}
                    onBlur={(e) => {
                      const value = e.target.value;
                      handleHourlyChange(index, value === '' ? '0' : value);
                    }}
                    placeholder="0"
                    className="w-full text-center p-2 border border-slate-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-between pt-4 gap-4">
          <button
            type="button"
            onClick={handleReset}
            className="flex items-center gap-2 px-5 py-2.5 text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors font-medium w-full sm:w-auto justify-center"
          >
            <RotateCcw className="w-4 h-4" /> Reset
          </button>
          
          <div className="flex flex-col sm:flex-row items-center gap-4 w-full sm:w-auto">
            {notification && (
              <span className={`text-sm font-medium animate-fade-in ${notification.includes('error') || notification.includes('Please') ? 'text-red-600' : 'text-green-600'}`}>
                {notification}
              </span>
            )}
            <button
              type="submit"
              className="flex items-center gap-2 px-8 py-2.5 text-white bg-blue-700 hover:bg-blue-800 shadow-lg shadow-blue-200 rounded-lg transition-all transform hover:-translate-y-0.5 font-bold w-full sm:w-auto justify-center"
            >
              <Save className="w-4 h-4" /> Save Entry
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};

export default EntryForm;