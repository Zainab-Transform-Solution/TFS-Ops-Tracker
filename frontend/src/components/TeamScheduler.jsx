import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { Calendar, ChevronLeft, ChevronRight, User as UserIcon, Clock, Filter, AlertCircle, Save, X, Users, Eye, EyeOff } from 'lucide-react';
import db from '../db.js';

const TeamScheduler = ({ users = [], currentUser }) => {
    // Permission Check
    const canEdit = currentUser?.role === 'ADMIN' || 
                   currentUser?.designation === 'Asst. Project Manager' || 
                   currentUser?.designation === 'Ops Manager';
    
    // State
    const [currentWeekStart, setCurrentWeekStart] = useState(() => {
        const d = new Date();
        const day = d.getDay();
        const diff = d.getDate() - day + (day === 0 ? -6 : 1);
        return new Date(d.setDate(diff));
    });
    
    const [roster, setRoster] = useState([]);
    const [managerFilter, setManagerFilter] = useState('All');
    const [editingCell, setEditingCell] = useState(null);
    const [editForm, setEditForm] = useState({});
    const [isLoading, setIsLoading] = useState(true);
    const [showNotes, setShowNotes] = useState(true);
    const [selectedAgent, setSelectedAgent] = useState(null);

    // Load roster from database
    useEffect(() => {
        const loadRoster = () => {
            try {
                const rosterData = db.getRoster() || [];
                setRoster(rosterData);
            } catch (error) {
                console.error('Failed to load roster:', error);
            } finally {
                setIsLoading(false);
            }
        };
        loadRoster();
    }, []);

    // Helper to get week days
    const getWeekDays = useCallback((start) => {
        const days = [];
        for (let i = 0; i < 7; i++) {
            const d = new Date(start);
            d.setDate(start.getDate() + i);
            days.push(d);
        }
        return days;
    }, []);

    const weekDays = useMemo(() => getWeekDays(currentWeekStart), [currentWeekStart, getWeekDays]);

    // Navigation
    const navigateWeek = useCallback((direction) => {
        setCurrentWeekStart(prev => {
            const newStart = new Date(prev);
            newStart.setDate(newStart.getDate() + (direction === 'next' ? 7 : -7));
            return newStart;
        });
    }, []);

    const goToToday = useCallback(() => {
        const d = new Date();
        const day = d.getDay();
        const diff = d.getDate() - day + (day === 0 ? -6 : 1);
        const monday = new Date(d.setDate(diff));
        setCurrentWeekStart(monday);
    }, []);

    // Filter Agents
    const agents = useMemo(() => {
        return users
            .filter(u => u?.role === 'AGENT')
            .filter(u => {
                if (managerFilter === 'All') return true;
                return u.reportingManager === managerFilter;
            })
            .sort((a, b) => a.name?.localeCompare(b.name));
    }, [users, managerFilter]);

    const managers = useMemo(() => {
        const m = new Set();
        users
            .filter(u => u?.role === 'AGENT' && u?.reportingManager)
            .forEach(u => m.add(u.reportingManager));
        return Array.from(m).sort();
    }, [users]);

    // Edit Logic
    const handleCellClick = useCallback((agentId, dateStr) => {
        if (!canEdit) return;
        
        const entry = roster.find(r => r.agentId === agentId && r.date === dateStr);
        const agent = users.find(u => u.id === agentId);
        
        setEditingCell({ 
            agentId, 
            date: dateStr,
            agentName: agent?.name || 'Unknown Agent'
        });
        
        setEditForm(entry || { 
            status: 'WORKING', 
            shift: '9AM - 6PM', 
            notes: '' 
        });
    }, [canEdit, roster, users]);

    const handleSaveEntry = useCallback(() => {
        if (!editingCell) return;
        
        const existingEntry = roster.find(r => 
            r.agentId === editingCell.agentId && r.date === editingCell.date
        );
        
        const newEntry = {
            id: existingEntry?.id || crypto.randomUUID(),
            agentId: editingCell.agentId,
            date: editingCell.date,
            status: editForm.status,
            shift: editForm.shift || '9AM - 6PM',
            notes: editForm.notes || '',
            updatedBy: currentUser?.username || 'system',
            updatedAt: new Date().toISOString()
        };

        const updatedRoster = [
            ...roster.filter(r => !(r.agentId === editingCell.agentId && r.date === editingCell.date)),
            newEntry
        ];
        
        setRoster(updatedRoster);
        
        try {
            db.updateRoster(updatedRoster);
        } catch (error) {
            console.error('Failed to save roster:', error);
            alert('Failed to save schedule. Please try again.');
            return;
        }
        
        setEditingCell(null);
        
        // Show success feedback
        const event = new CustomEvent('showToast', {
            detail: {
                message: `Schedule updated for ${editingCell.agentName}`,
                type: 'success'
            }
        });
        window.dispatchEvent(event);
    }, [editingCell, editForm, roster, currentUser]);

    const handleDeleteEntry = useCallback(() => {
        if (!editingCell || !window.confirm('Delete this schedule entry?')) return;
        
        const updatedRoster = roster.filter(r => 
            !(r.agentId === editingCell.agentId && r.date === editingCell.date)
        );
        
        setRoster(updatedRoster);
        
        try {
            db.updateRoster(updatedRoster);
        } catch (error) {
            console.error('Failed to delete roster entry:', error);
            alert('Failed to delete entry. Please try again.');
            return;
        }
        
        setEditingCell(null);
    }, [editingCell, roster]);

    // Render Helpers
    const getStatusColor = useCallback((status) => {
        switch (status) {
            case 'WORKING': return 'bg-emerald-50 border-emerald-200 text-emerald-700';
            case 'LEAVE': return 'bg-red-50 border-red-200 text-red-700';
            case 'HALF_DAY': return 'bg-amber-50 border-amber-200 text-amber-700';
            case 'WEEKLY_OFF': return 'bg-slate-100 border-slate-200 text-slate-400';
            default: return 'bg-slate-50 border-slate-200 text-slate-600';
        }
    }, []);

    const getStatusIndicator = useCallback((status) => {
        switch (status) {
            case 'WORKING': return <div className="w-2 h-2 rounded-full bg-emerald-500"></div>;
            case 'LEAVE': return <div className="w-2 h-2 rounded-full bg-red-500"></div>;
            case 'HALF_DAY': return <div className="w-2 h-2 rounded-full bg-amber-500"></div>;
            case 'WEEKLY_OFF': return <div className="w-2 h-2 rounded-full bg-slate-400"></div>;
            default: return <div className="w-2 h-2 rounded-full bg-slate-200"></div>;
        }
    }, []);

    const getStatusCounts = useCallback(() => {
        const counts = { WORKING: 0, LEAVE: 0, HALF_DAY: 0, WEEKLY_OFF: 0 };
        agents.forEach(agent => {
            weekDays.forEach(day => {
                const dateStr = day.toISOString().split('T')[0];
                const entry = roster.find(r => r.agentId === agent.id && r.date === dateStr);
                const status = entry?.status || 'WORKING';
                counts[status] = (counts[status] || 0) + 1;
            });
        });
        return counts;
    }, [agents, weekDays, roster]);

    const statusCounts = getStatusCounts();

    if (isLoading) {
        return (
            <div className="max-w-full mx-auto flex items-center justify-center h-64">
                <div className="text-center">
                    <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mb-4"></div>
                    <p className="text-slate-600">Loading schedule...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="max-w-full mx-auto space-y-6 pb-10">
            {/* Header */}
            <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100">
                <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
                    <div className="flex items-center gap-3">
                        <div className="bg-gradient-to-br from-blue-500 to-blue-600 p-2 rounded-lg text-white shadow-md">
                            <Calendar className="w-6 h-6" />
                        </div>
                        <div>
                            <h2 className="text-xl font-bold text-slate-800">Team Scheduler</h2>
                            <p className="text-sm text-slate-500">
                                Manage weekly shifts, leaves, and availability.
                                {!canEdit && <span className="text-amber-600 ml-2">(View Only)</span>}
                            </p>
                        </div>
                    </div>
                    
                    <div className="flex flex-wrap items-center gap-3">
                        <div className="flex items-center gap-2 bg-slate-50 p-2 rounded-lg border border-slate-200">
                            <Filter className="w-4 h-4 text-slate-400" />
                            <select 
                                value={managerFilter} 
                                onChange={(e) => setManagerFilter(e.target.value)} 
                                className="bg-transparent text-sm font-semibold text-slate-700 outline-none cursor-pointer"
                            >
                                <option value="All">All Managers</option>
                                {managers.map(m => (
                                    <option key={m} value={m}>{m}</option>
                                ))}
                            </select>
                        </div>

                        <button
                            onClick={() => setShowNotes(!showNotes)}
                            className="flex items-center gap-2 px-3 py-2 bg-slate-50 hover:bg-slate-100 text-slate-700 rounded-lg border border-slate-200 transition-colors text-sm"
                            title={showNotes ? "Hide notes" : "Show notes"}
                        >
                            {showNotes ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>

                        <div className="flex items-center bg-slate-50 rounded-lg border border-slate-200 overflow-hidden">
                            <button 
                                onClick={() => navigateWeek('prev')} 
                                className="p-2 hover:bg-slate-200 text-slate-600 transition-colors border-r border-slate-200"
                            >
                                <ChevronLeft className="w-5 h-5" />
                            </button>
                            <button 
                                onClick={goToToday}
                                className="px-3 py-1.5 hover:bg-slate-200 text-slate-700 font-medium text-sm transition-colors border-x border-slate-200"
                            >
                                Today
                            </button>
                            <div className="px-4 py-2 font-bold text-slate-700 text-sm whitespace-nowrap">
                                {weekDays[0].toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} - {weekDays[6].toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                            </div>
                            <button 
                                onClick={() => navigateWeek('next')} 
                                className="p-2 hover:bg-slate-200 text-slate-600 transition-colors border-l border-slate-200"
                            >
                                <ChevronRight className="w-5 h-5" />
                            </button>
                        </div>
                    </div>
                </div>

                {/* Status Summary */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-4">
                    {Object.entries(statusCounts).map(([status, count]) => (
                        <div 
                            key={status} 
                            className={`p-2 rounded-lg border text-xs font-bold flex items-center justify-between ${getStatusColor(status)}`}
                        >
                            <div className="flex items-center gap-1.5">
                                {getStatusIndicator(status)}
                                <span>{status.replace('_', ' ')}</span>
                            </div>
                            <span className="text-lg">{count}</span>
                        </div>
                    ))}
                </div>
            </div>

            {/* Main Table */}
            <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-[1000px]">
                        <thead>
                            <tr className="bg-slate-50 border-b border-slate-200">
                                <th className="p-4 w-48 text-xs font-bold text-slate-500 uppercase tracking-wider sticky left-0 bg-slate-50 z-10 border-r border-slate-200">
                                    <div className="flex items-center gap-2">
                                        <Users className="w-4 h-4" />
                                        Agent ({agents.length})
                                    </div>
                                </th>
                                {weekDays.map(day => {
                                    const isToday = day.toDateString() === new Date().toDateString();
                                    const isWeekend = day.getDay() === 0 || day.getDay() === 6;
                                    return (
                                        <th 
                                            key={day.toISOString()} 
                                            className={`p-4 text-center text-xs font-bold uppercase tracking-wider border-r border-slate-100 ${
                                                isToday ? 'bg-blue-50/50 text-blue-700' : 
                                                isWeekend ? 'bg-slate-50 text-slate-500' : 
                                                'text-slate-500'
                                            }`}
                                        >
                                            <div className="flex flex-col items-center gap-0.5">
                                                <span className="text-[10px] font-normal">
                                                    {day.toLocaleDateString('en-US', { weekday: 'short' })}
                                                </span>
                                                <span className={`text-lg ${isToday ? 'font-bold' : 'font-semibold'}`}>
                                                    {day.getDate()}
                                                </span>
                                            </div>
                                        </th>
                                    );
                                })}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {agents.length === 0 ? (
                                <tr>
                                    <td colSpan={8} className="p-8 text-center">
                                        <div className="max-w-md mx-auto">
                                            <Users className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                                            <h3 className="text-lg font-semibold text-slate-500 mb-2">No Agents Found</h3>
                                            <p className="text-slate-400">
                                                {managerFilter === 'All' 
                                                    ? 'No agents are available for scheduling.'
                                                    : `No agents found for manager "${managerFilter}".`
                                                }
                                            </p>
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                agents.map(agent => {
                                    const isSelected = selectedAgent === agent.id;
                                    return (
                                        <tr 
                                            key={agent.id} 
                                            className={`hover:bg-slate-50/50 ${isSelected ? 'bg-blue-50/30' : ''}`}
                                        >
                                            <td 
                                                className="p-3 sticky left-0 bg-white z-10 border-r border-slate-200 cursor-pointer"
                                                onClick={() => setSelectedAgent(prev => prev === agent.id ? null : agent.id)}
                                            >
                                                <div className="flex items-center gap-2">
                                                    <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold shadow-sm ${
                                                        isSelected 
                                                            ? 'bg-blue-500 text-white' 
                                                            : 'bg-gradient-to-br from-blue-100 to-blue-200 text-blue-700'
                                                    }`}>
                                                        {agent.name?.charAt(0) || 'A'}
                                                    </div>
                                                    <div>
                                                        <p className="text-sm font-bold text-slate-800 leading-none">{agent.name}</p>
                                                        <p className="text-[10px] text-slate-400 mt-0.5">
                                                            {agent.reportingManager || 'Unassigned'}
                                                        </p>
                                                    </div>
                                                </div>
                                            </td>
                                            {weekDays.map(day => {
                                                const dateStr = day.toISOString().split('T')[0];
                                                const entry = roster.find(r => r.agentId === agent.id && r.date === dateStr);
                                                const status = entry?.status || 'WORKING';
                                                const isSaved = !!entry;
                                                const isToday = day.toDateString() === new Date().toDateString();
                                                const isWeekend = day.getDay() === 0 || day.getDay() === 6;

                                                return (
                                                    <td 
                                                        key={dateStr} 
                                                        onClick={() => handleCellClick(agent.id, dateStr)}
                                                        className={`p-2 border-r border-slate-100 relative group ${isToday ? 'bg-blue-50/10' : isWeekend ? 'bg-slate-50/30' : ''}`}
                                                    >
                                                        <div className={`h-20 rounded-lg p-2 border transition-all flex flex-col justify-between ${getStatusColor(status)} ${
                                                            !isSaved ? 'opacity-50 border-dashed' : 'shadow-sm'
                                                        } ${canEdit ? 'cursor-pointer hover:shadow-md hover:scale-[1.02]' : 'cursor-default'}`}>
                                                            <div className="flex justify-between items-start">
                                                                <span className="text-[10px] font-bold uppercase tracking-wider flex items-center gap-1">
                                                                    {getStatusIndicator(status)}
                                                                    {status.replace('_', ' ')}
                                                                </span>
                                                                {canEdit && (
                                                                    <div className="opacity-0 group-hover:opacity-100 text-slate-400 transition-opacity">
                                                                        <Clock className="w-3 h-3" />
                                                                    </div>
                                                                )}
                                                            </div>
                                                            
                                                            <div className="text-xs font-medium truncate">
                                                                {entry?.shift || (status === 'WEEKLY_OFF' ? 'OFF' : '9AM - 6PM')}
                                                            </div>

                                                            {showNotes && entry?.notes && (
                                                                <div 
                                                                    className="text-[10px] bg-white/50 px-1 py-0.5 rounded truncate text-slate-500 mt-1"
                                                                    title={entry.notes}
                                                                >
                                                                    {entry.notes}
                                                                </div>
                                                            )}
                                                        </div>
                                                    </td>
                                                );
                                            })}
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Edit Modal */}
            {editingCell && (
                <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden animate-fade-in-up">
                        <div className="bg-slate-50 px-6 py-4 border-b border-slate-100 flex justify-between items-center">
                            <div>
                                <h3 className="font-bold text-slate-800">Edit Schedule</h3>
                                <p className="text-xs text-slate-500">
                                    {editingCell.agentName} • {new Date(editingCell.date).toLocaleDateString('en-US', { 
                                        weekday: 'long', 
                                        month: 'long', 
                                        day: 'numeric' 
                                    })}
                                </p>
                            </div>
                            <button 
                                onClick={() => setEditingCell(null)} 
                                className="text-slate-400 hover:text-slate-600 p-1 rounded hover:bg-slate-200 transition-colors"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        
                        <div className="p-6 space-y-5">
                            <div>
                                <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Status</label>
                                <div className="grid grid-cols-2 gap-2">
                                    {['WORKING', 'LEAVE', 'HALF_DAY', 'WEEKLY_OFF'].map((s) => (
                                        <button 
                                            key={s}
                                            type="button"
                                            onClick={() => setEditForm(prev => ({ ...prev, status: s }))}
                                            className={`py-3 text-sm font-bold rounded-lg border transition-all flex items-center justify-center gap-2 ${
                                                editForm.status === s 
                                                    ? 'bg-blue-50 border-blue-500 text-blue-700 shadow-sm' 
                                                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                                            }`}
                                        >
                                            {getStatusIndicator(s)}
                                            {s.replace('_', ' ')}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Shift Timing</label>
                                <input 
                                    type="text" 
                                    value={editForm.shift || ''} 
                                    onChange={e => setEditForm(prev => ({ ...prev, shift: e.target.value }))}
                                    className="w-full p-3 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
                                    placeholder="e.g. 9AM - 6PM"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Notes / Project</label>
                                <textarea 
                                    value={editForm.notes || ''} 
                                    onChange={e => setEditForm(prev => ({ ...prev, notes: e.target.value }))}
                                    className="w-full p-3 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all resize-none h-20"
                                    placeholder="e.g. Assigned to MoveEasy, Special training session, etc."
                                />
                            </div>
                        </div>

                        <div className="p-4 border-t border-slate-100 bg-slate-50 flex justify-between gap-2">
                            <button 
                                onClick={handleDeleteEntry}
                                className="px-4 py-2 text-sm font-bold text-red-600 hover:text-red-800 hover:bg-red-50 rounded-lg transition-colors"
                            >
                                Delete Entry
                            </button>
                            <div className="flex gap-2">
                                <button 
                                    onClick={() => setEditingCell(null)} 
                                    className="px-4 py-2 text-sm font-bold text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors"
                                >
                                    Cancel
                                </button>
                                <button 
                                    onClick={handleSaveEntry} 
                                    className="px-6 py-2 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white text-sm font-bold rounded-lg shadow-sm flex items-center gap-2 transition-all"
                                >
                                    <Save className="w-4 h-4" /> Save
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default TeamScheduler;