import React, { useState, useEffect, useCallback } from 'react';
import { BookOpen, Edit, Save, Plus, Trash2, ShieldCheck } from 'lucide-react';
import db from '../db.js';

const Guidelines = ({ currentUser }) => {
    const [sections, setSections] = useState([]);
    const [isEditing, setIsEditing] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState(null);

    // Permission: Admin and Project Managers can edit guidelines
    const canEdit = currentUser?.role === 'ADMIN' || 
                   currentUser?.designation === 'Ops Manager' || 
                   currentUser?.role === 'PROJECT_MANAGER';

    // Load guidelines from database
    useEffect(() => {
        const loadGuidelines = () => {
            try {
                const guidelines = db.getGuidelines() || [];
                setSections(guidelines);
                setError(null);
            } catch (err) {
                console.error('Failed to load guidelines:', err);
                setError('Failed to load guidelines. Please try refreshing the page.');
                setSections([]);
            } finally {
                setIsLoading(false);
            }
        };

        loadGuidelines();
    }, []);

    const handleSave = useCallback(() => {
        try {
            db.updateGuidelines(sections);
            setIsEditing(false);
        } catch (err) {
            console.error('Failed to save guidelines:', err);
            alert('Failed to save guidelines. Please try again.');
        }
    }, [sections]);

    const handleUpdateSection = useCallback((id, field, value) => {
        setSections(prev => prev.map(s => 
            s.id === id ? { ...s, [field]: value } : s
        ));
    }, []);

    const handleAddSection = useCallback(() => {
        const newSection = {
            id: crypto.randomUUID(),
            title: 'New Section',
            content: 'Enter details here...',
            order: sections.length,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };
        setSections(prev => [...prev, newSection]);
    }, [sections.length]);

    const handleDeleteSection = useCallback((id) => {
        if (window.confirm("Delete this section?")) {
            setSections(prev => prev.filter(s => s.id !== id));
        }
    }, []);

    const handleCancelEdit = useCallback(() => {
        if (window.confirm('Discard all changes?')) {
            const originalSections = db.getGuidelines() || [];
            setSections(originalSections);
            setIsEditing(false);
        }
    }, []);

    const handleMoveSection = useCallback((id, direction) => {
        setSections(prev => {
            const index = prev.findIndex(s => s.id === id);
            if (index === -1) return prev;
            
            const newSections = [...prev];
            if (direction === 'up' && index > 0) {
                [newSections[index], newSections[index - 1]] = 
                [newSections[index - 1], newSections[index]];
            } else if (direction === 'down' && index < newSections.length - 1) {
                [newSections[index], newSections[index + 1]] = 
                [newSections[index + 1], newSections[index]];
            }
            
            return newSections;
        });
    }, []);

    if (isLoading) {
        return (
            <div className="max-w-5xl mx-auto flex items-center justify-center h-64">
                <div className="text-center">
                    <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mb-4"></div>
                    <p className="text-slate-600">Loading guidelines...</p>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="max-w-5xl mx-auto p-6">
                <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center">
                    <div className="text-red-600 text-lg font-bold mb-2">Error Loading Guidelines</div>
                    <p className="text-red-700 mb-4">{error}</p>
                    <button 
                        onClick={() => window.location.reload()}
                        className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg font-medium"
                    >
                        Reload Page
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="max-w-5xl mx-auto space-y-6 pb-10">
            {/* Header */}
            <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div className="flex items-center gap-3">
                        <div className="bg-blue-100 p-2 rounded-lg text-blue-700">
                            <BookOpen className="w-6 h-6" />
                        </div>
                        <div>
                            <h2 className="text-xl font-bold text-slate-800">Operational Guidelines & Policy</h2>
                            <p className="text-sm text-slate-500">
                                Rules regarding Production, QA, Adherence, and Incentives.
                            </p>
                        </div>
                    </div>

                    {canEdit && (
                        <div className="flex items-center gap-2">
                            {isEditing ? (
                                <div className="flex gap-2">
                                    <button 
                                        onClick={handleCancelEdit}
                                        className="flex items-center gap-2 bg-slate-200 hover:bg-slate-300 text-slate-800 px-4 py-2 rounded-lg font-medium transition-colors"
                                    >
                                        Cancel
                                    </button>
                                    <button 
                                        onClick={handleSave} 
                                        className="flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white px-6 py-2 rounded-lg font-bold shadow-sm transition-colors"
                                    >
                                        <Save className="w-4 h-4" /> Save Changes
                                    </button>
                                </div>
                            ) : (
                                <button 
                                    onClick={() => setIsEditing(true)} 
                                    className="flex items-center gap-2 bg-blue-50 text-blue-700 hover:bg-blue-100 px-6 py-2 rounded-lg font-bold border border-blue-200 transition-colors"
                                >
                                    <Edit className="w-4 h-4" /> Edit Content
                                </button>
                            )}
                        </div>
                    )}
                </div>
            </div>

            {/* Content Area */}
            <div className="grid grid-cols-1 gap-6">
                {sections.length === 0 ? (
                    <div className="bg-white rounded-xl shadow-sm border border-slate-100 p-8 text-center">
                        <BookOpen className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                        <h3 className="text-lg font-semibold text-slate-700 mb-2">No Guidelines Available</h3>
                        <p className="text-slate-500 mb-4">
                            {canEdit ? 'Add your first guideline section to get started.' : 'Check back later for updated guidelines.'}
                        </p>
                        {canEdit && !isEditing && (
                            <button 
                                onClick={() => setIsEditing(true)}
                                className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-medium"
                            >
                                <Plus className="w-4 h-4" /> Create Guidelines
                            </button>
                        )}
                    </div>
                ) : (
                    sections.map((section, index) => (
                        <div 
                            key={section.id} 
                            className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden transition-all duration-200 hover:shadow-md"
                        >
                            <div className="bg-slate-50 px-6 py-4 border-b border-slate-200 flex justify-between items-center">
                                <div className="flex items-center gap-3 flex-1">
                                    {isEditing && (
                                        <div className="flex flex-col gap-1">
                                            <button 
                                                onClick={() => handleMoveSection(section.id, 'up')}
                                                disabled={index === 0}
                                                className={`p-1 rounded ${index === 0 ? 'text-slate-300 cursor-not-allowed' : 'text-slate-500 hover:text-blue-600 hover:bg-slate-100'}`}
                                                title="Move up"
                                            >
                                                ↑
                                            </button>
                                            <button 
                                                onClick={() => handleMoveSection(section.id, 'down')}
                                                disabled={index === sections.length - 1}
                                                className={`p-1 rounded ${index === sections.length - 1 ? 'text-slate-300 cursor-not-allowed' : 'text-slate-500 hover:text-blue-600 hover:bg-slate-100'}`}
                                                title="Move down"
                                            >
                                                ↓
                                            </button>
                                        </div>
                                    )}
                                    
                                    {isEditing ? (
                                        <input 
                                            type="text" 
                                            value={section.title}
                                            onChange={(e) => handleUpdateSection(section.id, 'title', e.target.value)}
                                            className="text-lg font-bold text-slate-800 bg-white border border-slate-300 rounded px-3 py-2 w-full outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
                                            placeholder="Section title..."
                                        />
                                    ) : (
                                        <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                                            <ShieldCheck className="w-5 h-5 text-blue-600 flex-shrink-0" />
                                            {section.title}
                                        </h3>
                                    )}
                                </div>
                                
                                {isEditing && (
                                    <button 
                                        onClick={() => handleDeleteSection(section.id)}
                                        className="text-slate-400 hover:text-red-500 p-1 rounded hover:bg-red-50 ml-2 transition-colors"
                                        title="Delete section"
                                    >
                                        <Trash2 className="w-5 h-5" />
                                    </button>
                                )}
                            </div>
                            <div className="p-6">
                                {isEditing ? (
                                    <textarea 
                                        value={section.content}
                                        onChange={(e) => handleUpdateSection(section.id, 'content', e.target.value)}
                                        className="w-full min-h-32 p-3 border border-slate-300 rounded-lg text-slate-700 font-sans text-sm leading-relaxed outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200 resize-y transition-all"
                                        placeholder="Enter section content..."
                                        rows={4}
                                    />
                                ) : (
                                    <div className="prose prose-slate max-w-none text-slate-600 leading-relaxed whitespace-pre-wrap">
                                        {section.content.split('\n').map((line, i) => (
                                            <p key={i} className="mb-3 last:mb-0">
                                                {line || <br />}
                                            </p>
                                        ))}
                                    </div>
                                )}
                                
                                {!isEditing && section.updatedAt && (
                                    <div className="mt-4 pt-4 border-t border-slate-100 text-xs text-slate-400">
                                        Last updated: {new Date(section.updatedAt).toLocaleDateString()}
                                    </div>
                                )}
                            </div>
                        </div>
                    ))
                )}

                {isEditing && (
                    <>
                        <button 
                            onClick={handleAddSection} 
                            className="flex items-center justify-center gap-2 bg-white border-2 border-dashed border-slate-300 text-slate-500 hover:text-blue-600 hover:border-blue-400 p-6 rounded-xl transition-all font-bold hover:bg-blue-50"
                        >
                            <Plus className="w-5 h-5" /> Add New Guideline Section
                        </button>
                        
                        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                            <h4 className="font-semibold text-blue-800 mb-2 flex items-center gap-2">
                                <ShieldCheck className="w-4 h-4" /> Editing Guidelines
                            </h4>
                            <p className="text-blue-700 text-sm">
                                Click and drag sections to reorder. Changes are automatically saved when you click "Save Changes".
                            </p>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
};

export default Guidelines;