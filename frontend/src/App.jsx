import React, { useState, useEffect } from "react";

import { 
  LayoutDashboard, 
  PenTool, 
  Database, 
  LogOut, 
  Settings, 
  Award, 
  CalendarClock, 
  BookOpen 
} from "lucide-react";

import EntryForm from "./components/EntryForm.jsx";
import Dashboard from "./components/Dashboard.jsx";
import Login from "./components/Login.jsx";
import AdminPanel from "./components/AdminPanel.jsx";
import QualityPortal from "./components/QualityPortal.jsx";
import TeamScheduler from "./components/TeamScheduler.jsx";
import Guidelines from "./components/Guidelines.jsx";

import { ViewState } from "./constants.js";
import db from "./db.js";

const App = () => {
  const [currentView, setCurrentView] = useState(ViewState.LOGIN);
  const [currentUser, setCurrentUser] = useState(null);

  const [logs, setLogs] = useState([]);
  const [users, setUsers] = useState([]);
  const [projects, setProjects] = useState([]);
  const [qcRecords, setQcRecords] = useState([]);
  const [lastUpdated, setLastUpdated] = useState(new Date());

  useEffect(() => {
    setUsers(db.getUsers());
    setProjects(db.getProjects());
    setLogs(db.getLogs());
    setQcRecords(db.getQCRecords());

    const handleDbUpdate = () => {
      setLogs(db.getLogs());
      setLastUpdated(new Date());
    };

    window.addEventListener("db_update_logs", handleDbUpdate);

    const interval = setInterval(() => {
      const currentLogs = db.getLogs();
      if (currentLogs.length !== logs.length) {
        setLogs(currentLogs);
        setLastUpdated(new Date());
      }
    }, 2000);

    return () => {
      window.removeEventListener("db_update_logs", handleDbUpdate);
      clearInterval(interval);
    };
  }, []);

  const handleLogin = (user) => {
    setCurrentUser(user);
    if (user.role === "AGENT") {
      setCurrentView(ViewState.ENTRY);
    } else {
      setCurrentView(ViewState.DASHBOARD);
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setCurrentView(ViewState.LOGIN);
  };

  const handleSaveLog = (newLog) => {
    db.addLog(newLog);
    setLogs(db.getLogs());
  };

  const handleUpdateUsers = (newUsers) => {
    db.updateUsers(newUsers);
    setUsers(newUsers);
  };

  const handleUpdateProjects = (newProjects) => {
    db.updateProjects(newProjects);
    setProjects(newProjects);
  };

  const handleUpdateQCRecords = (newRecords) => {
    db.updateQCRecords(newRecords);
    setQcRecords(newRecords);
  };

  if (!currentUser || currentView === ViewState.LOGIN) {
    return <Login users={users} onLogin={handleLogin} />;
  }

  const isQA = currentUser.designation === "QA";
  const isAgent = currentUser.role === "AGENT";

  const canAccessManage =
    currentUser.role === "ADMIN" ||
    currentUser.role === "PROJECT_MANAGER" ||
    currentUser.role === "FINANCE_HR";

  const canAccessEntry =
    isAgent ||
    ((currentUser.role === "ADMIN" ||
      currentUser.role === "PROJECT_MANAGER") &&
      !isQA);

  const canAccessQuality =
    currentUser.role === "ADMIN" ||
    currentUser.role === "PROJECT_MANAGER" ||
    isQA;

  const renderNavButton = (view, label, Icon) => (
    <button
      key={view}
      onClick={() => setCurrentView(view)}
      className={`flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
        currentView === view
          ? "bg-blue-50 text-blue-700"
          : "text-slate-600 hover:bg-slate-50"
      }`}
    >
      <Icon className="w-4 h-4" />
      <span className="hidden sm:inline">{label}</span>
    </button>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      <nav className="bg-white border-b border-slate-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center gap-2">
              <div className="bg-blue-700 p-2 rounded-lg">
                <Database className="w-5 h-5 text-white" />
              </div>
              <div className="flex flex-col">
                <span className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-700 to-slate-800 leading-none">
                  TFS Ops Tracker
                </span>
                <span className="text-xs text-slate-400 font-medium">
                  {currentUser.role.replace("_", " ")} VIEW
                </span>
              </div>
            </div>

            <div className="flex space-x-1 items-center">

              {isAgent && (
                <>
                  {renderNavButton(ViewState.ENTRY, "Data Entry", PenTool)}
                  {renderNavButton(ViewState.DASHBOARD, "Analytics", LayoutDashboard)}
                  {renderNavButton(ViewState.SCHEDULER, "Roster", CalendarClock)}
                  {renderNavButton(ViewState.GUIDELINES, "Guidelines", BookOpen)}
                </>
              )}

              {!isAgent && (
                <>
                  {renderNavButton(ViewState.DASHBOARD, "Analytics", LayoutDashboard)}
                  {canAccessQuality && renderNavButton(ViewState.QUALITY, "Quality", Award)}
                  {renderNavButton(ViewState.SCHEDULER, "Scheduler", CalendarClock)}
                  {canAccessManage && renderNavButton(ViewState.ADMIN_PANEL, "Manage", Settings)}
                  {renderNavButton(ViewState.GUIDELINES, "Guidelines", BookOpen)}
                  {canAccessEntry &&
                    renderNavButton(ViewState.ENTRY, "Data Entry (Test)", PenTool)}
                </>
              )}

              <div className="w-px h-6 bg-slate-200 mx-2"></div>

              <div className="flex items-center gap-3 pl-2">
                <div className="text-right hidden sm:block">
                  <p className="text-sm font-bold text-slate-700">
                    {currentUser.name}
                  </p>
                  <p className="text-xs text-slate-400">
                    {currentUser.designation || currentUser.role}
                  </p>
                </div>
                <button
                  onClick={handleLogout}
                  className="p-2 hover:bg-red-50 text-slate-400 hover:text-red-500 rounded-lg transition-colors"
                  title="Logout"
                >
                  <LogOut className="w-5 h-5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </nav>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="animate-fade-in-up">
          {currentView === ViewState.ENTRY && canAccessEntry && (
            <EntryForm
              onSave={handleSaveLog}
              currentUser={currentUser}
              users={users}
              projects={projects}
            />
          )}

          {currentView === ViewState.DASHBOARD && (
            <Dashboard
              logs={logs}
              lastUpdated={lastUpdated}
              currentUser={currentUser}
              projects={projects}
              users={users}
              qcRecords={qcRecords}
            />
          )}

          {currentView === ViewState.QUALITY && canAccessQuality && (
            <QualityPortal
              logs={logs}
              qcRecords={qcRecords}
              onUpdateQCRecords={handleUpdateQCRecords}
              currentUser={currentUser}
              users={users}
            />
          )}

          {currentView === ViewState.SCHEDULER && (
            <TeamScheduler users={users} currentUser={currentUser} />
          )}

          {currentView === ViewState.ADMIN_PANEL && canAccessManage && (
            <AdminPanel
              users={users}
              projects={projects}
              onUpdateUsers={handleUpdateUsers}
              onUpdateProjects={handleUpdateProjects}
              currentUser={currentUser}
            />
          )}

          {currentView === ViewState.GUIDELINES && (
            <Guidelines currentUser={currentUser} />
          )}
        </div>
      </main>

      <footer className="bg-white border-t border-slate-200 py-6">
        <div className="max-w-7xl mx-auto px-4 text-center text-slate-400 text-sm">
          © {new Date().getFullYear()} TFS Ops Tracker. Logged in as{" "}
          {currentUser.name}.
        </div>
      </footer>
    </div>
  );
};

export default App;
