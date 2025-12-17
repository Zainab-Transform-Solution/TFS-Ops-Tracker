import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { Calendar, Save, Award, Search, CheckCircle, AlertTriangle, Info, BarChart2 } from 'lucide-react';

const QualityPortal = ({ logs = [], qcRecords = [], onUpdateQCRecords, currentUser, users = [] }) => {
  const today = new Date().toISOString().split('T')[0];
  const [activeTab, setActiveTab] = useState('entry'); // 'entry' or 'report'
  const [selectedDate, setSelectedDate] = useState(today);
  const [searchTerm, setSearchTerm] = useState('');
  const [pendingChanges, setPendingChanges] = useState({});
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  
  // For Monthly Report
  const currentMonth = new Date().toISOString().substring(0, 7);
  const [reportMonth, setReportMonth] = useState(currentMonth);

  // Clear pending changes when date changes
  useEffect(() => {
    setPendingChanges({});
    setHasUnsavedChanges(false);
  }, [selectedDate]);

  // Find all agents active on selected date
  const activeAgentsData = useMemo(() => {
    const dailyLogs = logs.filter(l => l?.date === selectedDate);
    const agentMap = new Map();

    dailyLogs.forEach(log => {
      if (!log?.agentName) return;
      
      if (!agentMap.has(log.agentName)) {
        agentMap.set(log.agentName, { 
          name: log.agentName, 
          totalProduction: 0, 
          totalRawHours: 0,
          projects: new Set(),
          entriesCount: 0
        });
      }
      
      const data = agentMap.get(log.agentName);
      data.totalProduction += (log.totalProduction || 0);
      const activeHrs = log.entries?.filter(e => e?.count > 0).length || 0;
      data.totalRawHours += activeHrs;
      data.entriesCount += (log.entries?.length || 0);
      if (log.projectName) data.projects.add(log.projectName);
    });

    return Array.from(agentMap.values())
      .sort((a, b) => a.name.localeCompare(b.name))
      .filter(agent => agent.totalRawHours > 0); // Only show agents with actual hours
  }, [logs, selectedDate]);

  // Merge with existing QC records and pending changes
  const agentRows = useMemo(() => {
    return activeAgentsData.map(agent => {
      const existingRecord = qcRecords.find(r => 
        r?.date === selectedDate && r?.agentName === agent.name
      );
      
      const isPending = pendingChanges.hasOwnProperty(agent.name);
      const currentScore = isPending 
        ? pendingChanges[agent.name] 
        : (existingRecord ? existingRecord.score : 100);
      
      return {
        ...agent,
        currentScore: Math.min(100, Math.max(0, currentScore)), // Clamp between 0-100
        isPending,
        recordId: existingRecord ? existingRecord.id : null,
        userData: users.find(u => u.name === agent.name)
      };
    }).filter(agent => 
      agent.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      Array.from(agent.projects).some(project => 
        project.toLowerCase().includes(searchTerm.toLowerCase())
      )
    );
  }, [activeAgentsData, qcRecords, selectedDate, searchTerm, pendingChanges, users]);

  // Generate Monthly Report Data
  const monthlyReportData = useMemo(() => {
    if (activeTab !== 'report') return [];
    
    const recordsInMonth = qcRecords.filter(r => r.date && r.date.startsWith(reportMonth));
    const agentStats = new Map();
    
    // Initialize with all agents who have logged hours this month
    const logsInMonth = logs.filter(l => l.date && l.date.startsWith(reportMonth));
    logsInMonth.forEach(l => {
        if (!agentStats.has(l.agentName)) {
            const user = users.find(u => u.name === l.agentName);
            agentStats.set(l.agentName, {
                name: l.agentName,
                manager: user?.reportingManager || '-',
                totalScore: 0,
                daysCounted: 0,
                perfectDays: 0,
                penaltyDays: 0
            });
        }
    });

    // Process QC Records
    recordsInMonth.forEach(r => {
        if (agentStats.has(r.agentName)) {
            const stats = agentStats.get(r.agentName);
            stats.totalScore += r.score;
            stats.daysCounted += 1;
            if (r.score >= 98) stats.perfectDays += 1;
            else stats.penaltyDays += 1;
        }
    });

    return Array.from(agentStats.values())
        .map(stat => ({
            ...stat,
            avgScore: stat.daysCounted > 0 ? stat.totalScore / stat.daysCounted : 100 // Default to 100 if no QC record implies perfect
        }))
        .sort((a, b) => a.avgScore - b.avgScore); // Lowest scores first
  }, [qcRecords, reportMonth, activeTab, logs, users]);

  // Handle score change
  const handleScoreChange = useCallback((agentName, newScoreStr) => {
    const val = parseInt(newScoreStr);
    if (isNaN(val)) return;
    
    const clampedVal = Math.min(100, Math.max(0, val));
    setPendingChanges(prev => ({ ...prev, [agentName]: clampedVal }));
    setHasUnsavedChanges(true);
  }, []);

  // Calculate adjusted hours
  const calculateAdjustedHours = useCallback((rawHours, score) => {
    if (score < 98) {
      return (rawHours * (score / 100)).toFixed(1);
    }
    return rawHours.toFixed(1);
  }, []);

  // Save changes
  const handleSaveChanges = useCallback(async () => {
    if (Object.keys(pendingChanges).length === 0) return;
    
    setIsSaving(true);
    
    try {
      // Simulate API call delay
      await new Promise(resolve => setTimeout(resolve, 500));
      
      let newRecords = [...qcRecords];
      const timestamp = Date.now();
      const username = currentUser?.username || 'system';

      Object.entries(pendingChanges).forEach(([agentName, score]) => {
        const existingIndex = newRecords.findIndex(r => 
          r?.date === selectedDate && r?.agentName === agentName
        );
        
        if (existingIndex >= 0) {
          newRecords[existingIndex] = {
            ...newRecords[existingIndex],
            score,
            updatedBy: username,
            timestamp,
            previousScore: newRecords[existingIndex].score
          };
        } else {
          newRecords.push({
            id: crypto.randomUUID(),
            date: selectedDate,
            agentName,
            score,
            updatedBy: username,
            timestamp,
            previousScore: null
          });
        }
      });

      onUpdateQCRecords(newRecords);
      setPendingChanges({});
      setHasUnsavedChanges(false);
      
      // Show success feedback
      const event = new CustomEvent('showToast', {
        detail: {
          message: `Saved ${Object.keys(pendingChanges).length} QC scores for ${selectedDate}`,
          type: 'success'
        }
      });
      window.dispatchEvent(event);
    } catch (error) {
      console.error('Failed to save QC records:', error);
      const event = new CustomEvent('showToast', {
        detail: {
          message: 'Failed to save changes. Please try again.',
          type: 'error'
        }
      });
      window.dispatchEvent(event);
    } finally {
      setIsSaving(false);
    }
  }, [pendingChanges, qcRecords, selectedDate, currentUser, onUpdateQCRecords]);

  // Handle date navigation
  const handleDateChange = useCallback((increment) => {
    const date = new Date(selectedDate);
    date.setDate(date.getDate() + increment);
    setSelectedDate(date.toISOString().split('T')[0]);
  }, [selectedDate]);

  // Reset all pending changes
  const handleResetChanges = useCallback(() => {
    if (window.confirm('Discard all unsaved changes?')) {
      setPendingChanges({});
      setHasUnsavedChanges(false);
    }
  }, []);

  // Get score color based on value
  const getScoreColor = useCallback((score) => {
    if (score >= 98) return 'text-blue-600 bg-blue-50 border-blue-200';
    if (score >= 95) return 'text-yellow-600 bg-yellow-50 border-yellow-200';
    return 'text-red-600 bg-red-50 border-red-200';
  }, []);

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-10">
      {/* Header */}
      <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
          <div className="flex items-center gap-3">
            <div className="bg-gradient-to-br from-blue-500 to-blue-600 p-2 rounded-lg text-white shadow-md">
              <Award className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-800">Quality Control Portal</h2>
              <p className="text-sm text-slate-500">
                Manage daily quality scores and view monthly reports.
              </p>
            </div>
          </div>

          <div className="flex items-center bg-slate-100 p-1 rounded-lg">
             <button
               onClick={() => setActiveTab('entry')}
               className={`px-4 py-2 rounded-md text-sm font-bold transition-all ${activeTab === 'entry' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
             >
               Daily Entry
             </button>
             <button
               onClick={() => setActiveTab('report')}
               className={`px-4 py-2 rounded-md text-sm font-bold transition-all ${activeTab === 'report' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
             >
               Monthly Report
             </button>
          </div>
        </div>
      </div>

      {activeTab === 'entry' && (
        <>
            <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
                <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-2 bg-slate-50 px-3 py-2 rounded-lg border border-slate-200">
                    <button 
                        onClick={() => handleDateChange(-1)}
                        className="text-slate-500 hover:text-slate-700 px-1"
                        title="Previous day"
                    >
                        ←
                    </button>
                    <div className="flex items-center gap-2">
                        <Calendar className="w-4 h-4 text-slate-500" />
                        <input 
                        type="date" 
                        value={selectedDate}
                        onChange={e => setSelectedDate(e.target.value)}
                        max={today}
                        className="bg-transparent text-sm font-semibold text-slate-700 outline-none cursor-pointer"
                        />
                    </div>
                    <button 
                        onClick={() => handleDateChange(1)}
                        disabled={selectedDate >= today}
                        className="text-slate-500 hover:text-slate-700 px-1 disabled:opacity-30 disabled:cursor-not-allowed"
                        title="Next day"
                    >
                        →
                    </button>
                    </div>
                    
                    <div className="relative group">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input 
                        type="text" 
                        placeholder="Search agent or project..." 
                        value={searchTerm}
                        onChange={e => setSearchTerm(e.target.value)}
                        className="pl-9 pr-4 py-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none w-48 transition-all hover:border-slate-300"
                    />
                    </div>
                    
                    <button
                    onClick={() => setShowHelp(!showHelp)}
                    className="p-2 text-slate-400 hover:text-blue-500 rounded-lg hover:bg-slate-50 transition-colors"
                    title="Show help"
                    >
                    <Info className="w-4 h-4" />
                    </button>
                </div>

                {hasUnsavedChanges && (
                <div className="flex gap-2">
                    <button 
                    onClick={handleResetChanges}
                    className="flex items-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-2 rounded-lg text-sm font-medium transition-colors"
                    disabled={isSaving}
                    >
                    Discard
                    </button>
                    <button 
                    onClick={handleSaveChanges}
                    disabled={isSaving}
                    className="flex items-center gap-2 bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white px-4 py-2 rounded-lg text-sm font-bold shadow-md transition-all disabled:opacity-70 disabled:cursor-not-allowed"
                    >
                    {isSaving ? (
                        <>
                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                        Saving...
                        </>
                    ) : (
                        <>
                        <Save className="w-4 h-4" /> Save All Changes
                        </>
                    )}
                    </button>
                </div>
                )}
            </div>

            {/* Help Panel */}
            {showHelp && (
                <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 animate-fade-in">
                <h3 className="font-bold text-blue-800 mb-2 flex items-center gap-2">
                    <Info className="w-4 h-4" /> How QC Scores Work
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm text-blue-700">
                    <div>
                    <div className="font-semibold mb-1">Perfect (100-98)</div>
                    <p>Full hours retained. No adjustment.</p>
                    </div>
                    <div>
                    <div className="font-semibold mb-1">Penalty (97-0)</div>
                    <p>Hours reduced by percentage. e.g., 95% score = 5% reduction.</p>
                    </div>
                    <div>
                    <div className="font-semibold mb-1">Scoring Guidelines</div>
                    <p>Based on accuracy, completeness, and compliance metrics.</p>
                    </div>
                </div>
                </div>
            )}

            {/* Summary Stats */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
                <div className="text-xs text-slate-500 uppercase font-bold tracking-wider mb-1">Agents Today</div>
                <div className="text-2xl font-bold text-slate-800">{agentRows.length}</div>
                </div>
                <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
                <div className="text-xs text-slate-500 uppercase font-bold tracking-wider mb-1">Pending Changes</div>
                <div className={`text-2xl font-bold ${Object.keys(pendingChanges).length > 0 ? 'text-yellow-600' : 'text-slate-800'}`}>
                    {Object.keys(pendingChanges).length}
                </div>
                </div>
                <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
                <div className="text-xs text-slate-500 uppercase font-bold tracking-wider mb-1">Avg Score</div>
                <div className="text-2xl font-bold text-blue-600">
                    {agentRows.length > 0 
                    ? Math.round(agentRows.reduce((sum, a) => sum + a.currentScore, 0) / agentRows.length)
                    : 0}%
                </div>
                </div>
                <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
                <div className="text-xs text-slate-500 uppercase font-bold tracking-wider mb-1">Date</div>
                <div className="text-lg font-bold text-slate-800">
                    {new Date(selectedDate).toLocaleDateString('en-US', { 
                    weekday: 'short', 
                    month: 'short', 
                    day: 'numeric' 
                    })}
                </div>
                </div>
            </div>

            {/* Main Table */}
            <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden">
                <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                    <tr>
                        <th className="px-6 py-4">Agent Name</th>
                        <th className="px-6 py-4">Projects</th>
                        <th className="px-6 py-4 text-center">Raw Billable Hrs</th>
                        <th className="px-6 py-4 text-center w-48">QC Score (0-100)</th>
                        <th className="px-6 py-4 text-center">Adjusted Hours Impact</th>
                        <th className="px-6 py-4 text-center">Status</th>
                    </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                    {agentRows.map(agent => {
                        const adjusted = calculateAdjustedHours(agent.totalRawHours, agent.currentScore);
                        const isPenalty = agent.currentScore < 98;
                        const isPending = agent.isPending;
                        const retentionPct = isPenalty ? agent.currentScore : 100;
                        const user = agent.userData;
                        
                        return (
                        <tr 
                            key={agent.name} 
                            className={`hover:bg-slate-50/50 transition-colors ${isPending ? 'bg-yellow-50/50' : ''}`}
                        >
                            <td className="px-6 py-4">
                            <div className="font-medium text-slate-800">{agent.name}</div>
                            {user?.designation && (
                                <div className="text-xs text-slate-500 mt-0.5">{user.designation}</div>
                            )}
                            </td>
                            <td className="px-6 py-4 text-slate-600">
                            <div className="flex flex-wrap gap-1 max-w-xs">
                                {Array.from(agent.projects).map(project => (
                                <span 
                                    key={project} 
                                    className="inline-block border border-slate-200 bg-slate-50 px-2 py-1 rounded text-xs hover:bg-slate-100 transition-colors cursor-default"
                                    title={project}
                                >
                                    {project.length > 15 ? `${project.substring(0, 15)}...` : project}
                                </span>
                                ))}
                            </div>
                            </td>
                            <td className="px-6 py-4 text-center">
                            <div className="font-bold text-slate-700">{agent.totalRawHours}</div>
                            <div className="text-xs text-slate-400 mt-0.5">
                                {agent.entriesCount} entries
                            </div>
                            </td>
                            <td className="px-6 py-4 text-center">
                            <div className="relative inline-block">
                                <input 
                                type="number" 
                                min="0" 
                                max="100"
                                value={agent.currentScore}
                                onChange={(e) => handleScoreChange(agent.name, e.target.value)}
                                className={`w-20 text-center font-bold border rounded-lg py-2 outline-none focus:ring-2 transition-all text-lg ${getScoreColor(agent.currentScore)} ${isPending ? 'ring-2 ring-yellow-400 ring-offset-1' : ''}`}
                                disabled={isSaving}
                                />
                                {isPending && (
                                <div className="absolute -top-2 -right-2 w-4 h-4 bg-yellow-500 rounded-full animate-pulse"></div>
                                )}
                            </div>
                            </td>
                            <td className="px-6 py-4">
                            <div className="max-w-[180px] mx-auto space-y-2">
                                {/* Visual Bar */}
                                <div className="flex items-center justify-between">
                                <span className="text-xs font-medium text-slate-500">Adjusted</span>
                                <span className={`font-mono font-bold text-lg ${isPenalty ? 'text-red-600' : 'text-green-600'}`}>
                                    {adjusted}
                                </span>
                                </div>
                                
                                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                                <div 
                                    style={{ width: `${retentionPct}%` }} 
                                    className={`h-full rounded-full transition-all duration-700 ${isPenalty ? 'bg-gradient-to-r from-red-400 to-red-500' : 'bg-gradient-to-r from-green-400 to-green-500'}`}
                                />
                                </div>
                                
                                <div className="flex justify-between text-xs">
                                <span className="text-slate-400">
                                    Raw: {agent.totalRawHours}
                                </span>
                                <span className={`font-bold ${isPenalty ? 'text-red-500' : 'text-green-500'}`}>
                                    {isPenalty ? `-${100 - agent.currentScore}%` : '100%'}
                                </span>
                                </div>
                            </div>
                            </td>
                            <td className="px-6 py-4 text-center">
                            {isPending ? (
                                <span className="inline-flex items-center gap-1 text-xs font-bold text-yellow-600 bg-yellow-50 px-3 py-1.5 rounded-full border border-yellow-200">
                                <AlertTriangle className="w-3 h-3" /> Unsaved
                                </span>
                            ) : isPenalty ? (
                                <span className="inline-flex items-center gap-1 text-xs font-bold text-red-600 bg-red-50 px-3 py-1.5 rounded-full border border-red-200">
                                Penalty Applied
                                </span>
                            ) : (
                                <span className="inline-flex items-center gap-1 text-xs font-bold text-green-600 bg-green-50 px-3 py-1.5 rounded-full border border-green-200">
                                <CheckCircle className="w-3 h-3" /> Perfect
                                </span>
                            )}
                            </td>
                        </tr>
                        );
                    })}
                    
                    {agentRows.length === 0 && (
                        <tr>
                        <td colSpan={6} className="p-8 text-center">
                            <div className="max-w-md mx-auto">
                            <Award className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                            <h3 className="text-lg font-semibold text-slate-500 mb-2">No Activity Found</h3>
                            <p className="text-slate-400 mb-4">
                                {searchTerm 
                                ? `No agents or projects match "${searchTerm}" for ${selectedDate}`
                                : `No production entries found for ${selectedDate}`
                                }
                            </p>
                            {searchTerm && (
                                <button
                                onClick={() => setSearchTerm('')}
                                className="text-blue-600 hover:text-blue-700 text-sm font-medium"
                                >
                                Clear search
                                </button>
                            )}
                            </div>
                        </td>
                        </tr>
                    )}
                    </tbody>
                </table>
                </div>
            </div>
        </>
      )}

      {activeTab === 'report' && (
        <div className="space-y-6 animate-fade-in">
            {/* Filter */}
            <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <label className="text-sm font-bold text-slate-600">Report Month</label>
                    <input 
                        type="month" 
                        value={reportMonth}
                        onChange={(e) => setReportMonth(e.target.value)}
                        className="border border-slate-300 rounded px-2 py-1 text-sm outline-none focus:border-blue-500"
                    />
                </div>
                <div className="text-sm text-slate-500">
                    Showing aggregated performance for all agents.
                </div>
            </div>

            {/* Report Table */}
            <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden">
                <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                        <tr>
                            <th className="px-6 py-4">Agent Name</th>
                            <th className="px-6 py-4">Manager</th>
                            <th className="px-6 py-4 text-center">QC Days</th>
                            <th className="px-6 py-4 text-center">Perfect Days</th>
                            <th className="px-6 py-4 text-center">Penalty Days</th>
                            <th className="px-6 py-4 text-right">Avg Score</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {monthlyReportData.map((row, idx) => (
                            <tr key={idx} className="hover:bg-slate-50">
                                <td className="px-6 py-4 font-bold text-slate-800">{row.name}</td>
                                <td className="px-6 py-4 text-slate-500 text-xs">{row.manager}</td>
                                <td className="px-6 py-4 text-center">{row.daysCounted}</td>
                                <td className="px-6 py-4 text-center text-green-600 font-medium">{row.perfectDays}</td>
                                <td className="px-6 py-4 text-center text-red-600 font-medium">{row.penaltyDays}</td>
                                <td className="px-6 py-4 text-right">
                                    <span className={`font-bold ${
                                        row.avgScore >= 98 ? 'text-green-600' : 
                                        row.avgScore >= 95 ? 'text-yellow-600' : 
                                        'text-red-600'
                                    }`}>
                                        {row.avgScore.toFixed(1)}%
                                    </span>
                                </td>
                            </tr>
                        ))}
                        {monthlyReportData.length === 0 && (
                            <tr>
                                <td colSpan={6} className="p-8 text-center text-slate-400 italic">
                                    No quality records found for {reportMonth}.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
      )}
    </div>
  );
};

export default QualityPortal;