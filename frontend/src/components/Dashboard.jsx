import React, { useMemo, useState, useCallback } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  ComposedChart
} from 'recharts';
import {
  TrendingUp, TrendingDown, Target, Calendar, Users, Activity,
  Clock, Filter, Info, Gem, Briefcase, LayoutGrid, DollarSign, Trophy,
  Settings as SettingsIcon, Save, FileWarning, Edit3, RefreshCw, CheckCircle, AlertTriangle
} from 'lucide-react';
import { MONTHLY_GOAL, SHIFT_START_HOUR, SHIFT_HOURS_COUNT } from '../constants.js';
import db from '../db.js';

// Helper Functions
const isWithinRange = (dateStr, start, end) => {
  if (!dateStr || !start || !end) return false;
  return dateStr >= start && dateStr <= end;
};

const getComparisonRange = (start, end, mode) => {
  if (!start || !end) {
    const today = new Date().toISOString().split('T')[0];
    return { start: today, end: today, label: 'Today' };
  }

  const startDate = new Date(start);
  const endDate = new Date(end);

  if (mode === 'previous_period') {
    const oneDay = 1000 * 60 * 60 * 24;
    const daysLength = Math.round((endDate.getTime() - startDate.getTime()) / oneDay) + 1;

    const prevEnd = new Date(startDate);
    prevEnd.setDate(prevEnd.getDate() - 1);

    const prevStart = new Date(prevEnd);
    prevStart.setDate(prevStart.getDate() - (daysLength - 1));

    return {
      start: prevStart.toISOString().split('T')[0],
      end: prevEnd.toISOString().split('T')[0],
      label: 'Previous Period'
    };
  } else if (mode === 'prev_week') {
    const pStart = new Date(startDate);
    pStart.setDate(pStart.getDate() - 7);
    const pEnd = new Date(endDate);
    pEnd.setDate(pEnd.getDate() - 7);
    return {
      start: pStart.toISOString().split('T')[0],
      end: pEnd.toISOString().split('T')[0],
      label: 'Last Week'
    };
  } else {
    const pStart = new Date(startDate);
    pStart.setMonth(pStart.getMonth() - 1);
    const pEnd = new Date(endDate);
    pEnd.setMonth(pEnd.getMonth() - 1);
    return {
      start: pStart.toISOString().split('T')[0],
      end: pEnd.toISOString().split('T')[0],
      label: 'Last Month'
    };
  }
};

// StatCard Component
const StatCard = ({ title, value, subtext, icon: Icon, trend, tooltip, alert }) => (
  <div className={`bg-white p-6 rounded-xl shadow-sm border ${alert ? 'border-red-200 bg-red-50' : 'border-slate-100'} flex items-start justify-between relative group/card`}>
    <div>
      <div className="flex items-center gap-1.5 mb-1">
        <p className={`text-sm font-medium ${alert ? 'text-red-600' : 'text-slate-500'}`}>{title}</p>
        {tooltip && (
          <div className="relative group/tooltip">
            <Info className="w-3.5 h-3.5 text-slate-300 hover:text-blue-500 cursor-help transition-colors" />
            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-52 p-2.5 bg-slate-800 text-white text-xs leading-relaxed rounded-lg shadow-xl opacity-0 invisible group-hover/tooltip:opacity-100 group-hover/tooltip:visible transition-all duration-200 z-50 pointer-events-none">
              {tooltip}
              <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-1 border-4 border-transparent border-t-slate-800"></div>
            </div>
          </div>
        )}
      </div>
      <h3 className={`text-2xl font-bold ${alert ? 'text-red-700' : 'text-slate-800'}`}>{value}</h3>
      {subtext && (
        <p className={`text-xs mt-2 ${trend === 'up' ? 'text-green-600' : trend === 'down' ? 'text-red-500' : 'text-slate-400'}`}>
          {subtext}
        </p>
      )}
    </div>
    <div className={`p-3 rounded-lg ${alert ? 'bg-red-100 text-red-600' : trend === 'up' ? 'bg-green-50 text-green-600' : 'bg-blue-50 text-blue-600'}`}>
      <Icon className="w-5 h-5" />
    </div>
  </div>
);

// ReportingAdherence Component
const ReportingAdherence = ({ logs, dateRange, users, currentUser }) => {
  const [managerFilter, setManagerFilter] = useState('All');

  const data = useMemo(() => {
    if (!logs || !dateRange?.start || !dateRange?.end) return [];

    const filteredLogs = logs.filter((l) =>
      l?.date && isWithinRange(l.date, dateRange.start, dateRange.end)
    );

    const dailyMap = new Map();

    filteredLogs.forEach((log) => {
      if (!log?.agentName || !log?.date) return;

      const key = `${log.date}-${log.agentName}`;
      if (!dailyMap.has(key)) {
        const user = users?.find((u) => u.name === log.agentName);
        const manager = user?.reportingManager || 'Unassigned';
        dailyMap.set(key, {
          date: log.date,
          agentName: log.agentName,
          manager,
          activeHours: new Set()
        });
      }

      const entry = dailyMap.get(key);
      if (log.entries) {
        log.entries.forEach(e => {
          if (e?.count > 0) entry.activeHours.add(e.hour);
        });
      }
    });

    return Array.from(dailyMap.values())
      .map(item => ({
        ...item,
        hourCount: item.activeHours.size,
        isCompliant: item.activeHours.size >= 7
      }))
      .filter(item => {
        if (managerFilter !== 'All') return item.manager === managerFilter;
        return true;
      })
      .sort((a, b) => a.date.localeCompare(b.date) || a.agentName.localeCompare(b.agentName));
  }, [logs, dateRange, users, managerFilter]);

  const managers = useMemo(() => {
    const mSet = new Set();
    users?.forEach((u) => {
      if (u?.reportingManager) mSet.add(u.reportingManager);
    });
    return Array.from(mSet).sort();
  }, [users]);

  const totalEntries = data.length;
  const flaggedEntries = data.filter(d => !d.isCompliant).length;
  const adherenceRate = totalEntries > 0 ? ((totalEntries - flaggedEntries) / totalEntries) * 100 : 100;

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="bg-slate-800 text-white p-6 rounded-xl shadow-lg flex flex-col md:flex-row justify-between items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <FileWarning className="w-6 h-6 text-orange-400" />
            Reporting Adherence
          </h2>
          <p className="text-slate-300 mt-1">
            Agents with less than 7 active hours per day are flagged.
          </p>
        </div>
        <div className="flex items-center gap-4">
          <div className="bg-slate-700/50 px-4 py-2 rounded-lg border border-slate-600">
            <span className="text-xs font-bold text-slate-400 uppercase">Compliance Rate</span>
            <span className={`text-2xl font-bold block ${adherenceRate < 90 ? 'text-red-400' : 'text-green-400'}`}>
              {adherenceRate.toFixed(1)}%
            </span>
          </div>
          <div className="bg-slate-700/50 px-4 py-2 rounded-lg border border-slate-600">
            <span className="text-xs font-bold text-slate-400 uppercase">Flagged Days</span>
            <span className="text-2xl font-bold block text-white">{flaggedEntries}</span>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="p-4 border-b border-slate-100 bg-slate-50 flex justify-between items-center">
          <h3 className="font-bold text-slate-800">Daily Compliance Log</h3>
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-slate-400" />
            <select
              value={managerFilter}
              onChange={(e) => setManagerFilter(e.target.value)}
              className="bg-white border border-slate-300 text-slate-700 text-sm rounded px-2 py-1 outline-none"
            >
              <option value="All">All Managers</option>
              {managers.map(m => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wider font-semibold">
              <tr>
                <th className="px-6 py-4">Date</th>
                <th className="px-6 py-4">Agent Name</th>
                <th className="px-6 py-4">Reporting Manager</th>
                <th className="px-6 py-4 text-center">Active Hours</th>
                <th className="px-6 py-4 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.map((row, idx) => (
                <tr key={idx} className={`hover:bg-slate-50 ${!row.isCompliant ? 'bg-red-50/30' : ''}`}>
                  <td className="px-6 py-4 font-mono text-slate-500">{row.date}</td>
                  <td className="px-6 py-4 font-bold text-slate-800">{row.agentName}</td>
                  <td className="px-6 py-4 text-slate-600">{row.manager}</td>
                  <td className="px-6 py-4 text-center font-mono font-medium">
                    {row.hourCount} / 13
                  </td>
                  <td className="px-6 py-4 text-center">
                    {row.isCompliant ? (
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-green-100 text-green-700 text-xs font-bold border border-green-200">
                        <CheckCircle className="w-3 h-3" /> Compliant
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-red-100 text-red-700 text-xs font-bold border border-red-200 animate-pulse">
                        <AlertTriangle className="w-3 h-3" /> Flagged
                      </span>
                    )}
                  </td>
                </tr>
              ))}
              {data.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-slate-400 italic">
                    No records found for this period.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// AgentIncentives Component
const AgentIncentives = ({
  logs,
  dateRange,
  users,
  hideFinancials = false,
  qcRecords,
  currentUser
}) => {
  const [config, setConfig] = useState(() => db.getIncentiveConfig());
  const [showConfig, setShowConfig] = useState(false);
  const canEditConfig = ['ADMIN', 'PROJECT_MANAGER', 'FINANCE_HR'].includes(currentUser?.role || '');

  const handleSaveConfig = useCallback(() => {
    if (window.confirm("Are you sure you want to update the incentive calculations? This will affect all reports.")) {
      db.updateIncentiveConfig(config);
      setShowConfig(false);
    }
  }, [config]);

  const handleSlabUpdate = useCallback((index, field, value) => {
    const num = parseInt(value) || 0;
    const newSlabs = [...config.slabs];
    newSlabs[index] = { ...newSlabs[index], [field]: num };
    setConfig({ ...config, slabs: newSlabs });
  }, [config]);

  const payoutData = useMemo(() => {
    if (!logs || !dateRange?.start || !dateRange?.end || !users) return [];

    const rangeLogs = logs.filter(l =>
      l?.date && isWithinRange(l.date, dateRange.start, dateRange.end)
    );

    const agentDailyData = new Map();

    rangeLogs.forEach(log => {
      if (!log?.agentName || !log?.date) return;

      if (!agentDailyData.has(log.agentName)) {
        agentDailyData.set(log.agentName, new Map());
      }

      const dateMap = agentDailyData.get(log.agentName);
      const current = dateMap.get(log.date) || 0;
      const activeHrs = log.entries?.filter(e => e?.count > 0).length || 0;
      dateMap.set(log.date, current + activeHrs);
    });

    const processed = Array.from(agentDailyData.entries()).map(([agentName, dateMap]) => {
      let totalAdjustedBillable = 0;
      let consistencyDays = 0;

      dateMap.forEach((rawHours, date) => {
        const qc = qcRecords?.find(r => r.agentName === agentName && r.date === date);
        const score = qc ? qc.score : 100;
        let adjusted = rawHours;
        if (score < 98) {
          adjusted = rawHours * (score / 100);
        }
        totalAdjustedBillable += adjusted;
        if (adjusted >= config.minDailyHours) {
          consistencyDays++;
        }
      });

      const user = users?.find(u => u.name === agentName);
      const salary = user?.salary || 0;
      const hourlyRate = (config.workingDays > 0) ? salary / (config.workingDays * 9) : 0;
      const otHours = Math.max(0, totalAdjustedBillable - config.otThreshold);
      const otAmount = otHours * hourlyRate;
      const consistencyPct = (config.workingDays > 0) ? (consistencyDays / config.workingDays) * 100 : 0;

      let incentiveAmount = 0;
      let slabName = 'None';
      let slabColor = 'text-slate-400';

      const hrs = totalAdjustedBillable;
      const sortedSlabs = [...config.slabs].sort((a, b) => b.threshold - a.threshold);

      let matchedSlab = false;
      for (const slab of sortedSlabs) {
        if (hrs >= slab.threshold) {
          slabName = `Slab (${slab.threshold}+)`;
          slabColor = 'text-blue-700';
          if (consistencyPct >= 75) {
            incentiveAmount = slab.incentive75;
          } else if (consistencyPct >= 50) {
            incentiveAmount = slab.incentive50;
          }
          matchedSlab = true;
          break;
        }
      }

      if (!matchedSlab && hrs >= config.otThreshold) {
        slabName = `Base (${config.otThreshold}+)`;
        slabColor = 'text-slate-600';
      }

      const totalPayout = salary + otAmount + incentiveAmount;

      return {
        name: agentName,
        salary,
        billableHours: parseFloat(totalAdjustedBillable.toFixed(1)),
        consistencyDays,
        consistencyPct: parseFloat(consistencyPct.toFixed(1)),
        otHours: parseFloat(otHours.toFixed(1)),
        otAmount: parseFloat(otAmount.toFixed(2)),
        slabName,
        slabColor,
        incentiveAmount: parseFloat(incentiveAmount.toFixed(2)),
        totalPayout: parseFloat(totalPayout.toFixed(2))
      };
    });

    return processed.sort((a, b) => b.incentiveAmount - a.incentiveAmount);
  }, [logs, dateRange, users, qcRecords, config]);

  const totalPayoutSum = useMemo(() =>
    payoutData.reduce((acc, curr) => acc + curr.totalPayout, 0),
    [payoutData]
  );

  const totalIncentiveSum = useMemo(() =>
    payoutData.reduce((acc, curr) => acc + curr.incentiveAmount, 0),
    [payoutData]
  );

  const totalOTSum = useMemo(() =>
    payoutData.reduce((acc, curr) => acc + curr.otAmount, 0),
    [payoutData]
  );

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header with Configuration */}
      <div className="bg-slate-900 text-white p-6 rounded-xl shadow-lg relative overflow-hidden">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 relative z-10">
          <div>
            <h2 className="text-2xl font-bold flex items-center gap-2">
              <Trophy className="w-6 h-6 text-blue-300" />
              Agent Incentives & OT
            </h2>
            <p className="text-slate-300 mt-1">
              OT Base: {config.otThreshold} Hrs • Incentive Cons: ≥{config.minDailyHours} Hrs/Day
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            {canEditConfig && (
              <button
                onClick={() => setShowConfig(!showConfig)}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-bold border transition-colors ${showConfig ? 'bg-blue-600 border-blue-500 text-white' : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'}`}
              >
                <SettingsIcon className="w-4 h-4" />
                Config
              </button>
            )}
            <div className="bg-slate-800/50 p-2 rounded-lg border border-slate-700 flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-300">Working Days:</span>
              <span className="font-bold text-white px-2">{config.workingDays}</span>
            </div>
            {!hideFinancials && (
              <div className="text-right ml-2">
                <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">
                  Total Payout Est.
                </p>
                <p className="text-2xl font-bold text-white">
                  ${totalPayoutSum.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                </p>
              </div>
            )}
          </div>
        </div>

        {showConfig && canEditConfig && (
          <div className="mt-6 bg-slate-800 rounded-lg p-4 border border-slate-700 animate-fade-in">
            <div className="flex justify-between items-center mb-4 pb-2 border-b border-slate-700">
              <div className="flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-blue-400" />
                <h3 className="text-sm font-bold text-blue-100">
                  Incentive Configuration (Current Month)
                </h3>
              </div>
              <button
                onClick={handleSaveConfig}
                className="bg-green-600 hover:bg-green-700 text-white px-4 py-1.5 rounded-lg text-xs font-bold flex items-center gap-2"
              >
                <Save className="w-3 h-3" /> Save Configuration
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-4">
              <div>
                <label className="block text-xs text-slate-400 mb-1">OT Threshold (Hrs)</label>
                <input
                  type="number"
                  value={config.otThreshold}
                  onChange={(e) => setConfig({ ...config, otThreshold: parseInt(e.target.value) || 0 })}
                  className="w-full bg-slate-900 border border-slate-600 text-white rounded px-2 py-1 text-sm outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Min Daily Hrs (Consistency)</label>
                <input
                  type="number"
                  value={config.minDailyHours}
                  onChange={(e) => setConfig({ ...config, minDailyHours: parseInt(e.target.value) || 0 })}
                  className="w-full bg-slate-900 border border-slate-600 text-white rounded px-2 py-1 text-sm outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Total Working Days</label>
                <input
                  type="number"
                  value={config.workingDays}
                  onChange={(e) => setConfig({ ...config, workingDays: parseInt(e.target.value) || 0 })}
                  className="w-full bg-slate-900 border border-slate-600 text-white rounded px-2 py-1 text-sm outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div>
              <p className="text-xs text-slate-400 mb-2 font-bold uppercase">Slab Definitions</p>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="text-slate-500 font-semibold bg-slate-900/50">
                    <tr>
                      <th className="px-2 py-2">Threshold (Hrs)</th>
                      <th className="px-2 py-2">Reward @ 50%</th>
                      <th className="px-2 py-2">Reward @ 75%</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-700">
                    {config.slabs.map((slab, idx) => (
                      <tr key={idx}>
                        <td className="px-2 py-2">
                          <input
                            type="number"
                            value={slab.threshold}
                            onChange={(e) => handleSlabUpdate(idx, 'threshold', e.target.value)}
                            className="w-20 bg-slate-900 border border-slate-600 text-white rounded px-1 py-0.5 text-center"
                          />
                        </td>
                        <td className="px-2 py-2">
                          <input
                            type="number"
                            value={slab.incentive50}
                            onChange={(e) => handleSlabUpdate(idx, 'incentive50', e.target.value)}
                            className="w-24 bg-slate-900 border border-slate-600 text-white rounded px-1 py-0.5 text-right"
                          />
                        </td>
                        <td className="px-2 py-2">
                          <input
                            type="number"
                            value={slab.incentive75}
                            onChange={(e) => handleSlabUpdate(idx, 'incentive75', e.target.value)}
                            className="w-24 bg-slate-900 border border-slate-600 text-white rounded px-1 py-0.5 text-right"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
        <DollarSign className="absolute right-[-20px] bottom-[-20px] w-48 h-48 text-white opacity-5 pointer-events-none" />
      </div>

      {/* Summary Cards */}
      <div className={`grid grid-cols-1 ${hideFinancials ? 'md:grid-cols-2' : 'md:grid-cols-3'} gap-6`}>
        {!hideFinancials && (
          <div className="bg-white p-6 rounded-xl border border-slate-100 shadow-sm">
            <p className="text-slate-500 text-xs font-bold uppercase tracking-wider mb-1">
              Total OT Paid
            </p>
            <p className="text-3xl font-bold text-slate-800">
              ${totalOTSum.toLocaleString(undefined, { maximumFractionDigits: 0 })}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              For Hours {config.otThreshold}
            </p>
          </div>
        )}
        <div className="bg-white p-6 rounded-xl border border-slate-100 shadow-sm">
          <p className="text-slate-500 text-xs font-bold uppercase tracking-wider mb-1">
            Total Incentives
          </p>
          <p className="text-3xl font-bold text-green-600">
            ${totalIncentiveSum.toLocaleString(undefined, { maximumFractionDigits: 0 })}
          </p>
          <p className="text-xs text-slate-400 mt-1">
            Slab + Consistency Bonus
          </p>
        </div>
        <div className="bg-white p-6 rounded-xl border border-slate-100 shadow-sm">
          <p className="text-slate-500 text-xs font-bold uppercase tracking-wider mb-1">
            Avg Consistency
          </p>
          <p className="text-3xl font-bold text-blue-600">
            {payoutData.length > 0
              ? (payoutData.reduce((a, b) => a + b.consistencyPct, 0) / payoutData.length).toFixed(1)
              : 0}%
          </p>
          <p className="text-xs text-slate-400 mt-1">
            Days with {config.minDailyHours}+ Hours
          </p>
        </div>
      </div>

      {/* Detailed Table */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wider font-semibold">
              <tr>
                <th className="px-4 py-4">Agent</th>
                {!hideFinancials && <th className="px-4 py-4 text-right">Gross Salary</th>}
                <th className="px-4 py-4 text-center">Adj. Billable Hrs</th>
                <th className="px-4 py-4 text-center">Consistency</th>
                <th className="px-4 py-4 text-center">Slab Tier</th>
                {!hideFinancials && <th className="px-4 py-4 text-right">OT Amount</th>}
                <th className="px-4 py-4 text-right">Incentive</th>
                {!hideFinancials && <th className="px-4 py-4 text-right">Total Payout</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {payoutData.map((row, index) => (
                <tr key={index} className="hover:bg-slate-50 transition-colors">
                  <td className="px-4 py-4 font-medium text-slate-800">{row.name}</td>
                  {!hideFinancials && (
                    <td className="px-4 py-4 text-right text-slate-500 font-mono">
                      ${row.salary.toLocaleString()}
                    </td>
                  )}
                  <td className="px-4 py-4 text-center font-bold text-slate-700">
                    {row.billableHours}
                  </td>
                  <td className="px-4 py-4 text-center">
                    <div className="flex flex-col items-center">
                      <span className="font-bold text-slate-700">{row.consistencyDays} Days</span>
                      <span className={`text-[10px] px-1.5 rounded-full ${row.consistencyPct >= 50 ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                        {row.consistencyPct}%
                      </span>
                    </div>
                  </td>
                  <td className={`px-4 py-4 text-center font-bold text-xs ${row.slabColor}`}>
                    {row.slabName}
                  </td>
                  {!hideFinancials && (
                    <td className="px-4 py-4 text-right font-mono text-slate-600">
                      {row.otAmount > 0 ? `$${row.otAmount.toFixed(0)}` : '-'}
                    </td>
                  )}
                  <td className="px-4 py-4 text-right font-mono font-bold text-green-600">
                    {row.incentiveAmount > 0 ? `+${row.incentiveAmount.toLocaleString()}` : '-'}
                  </td>
                  {!hideFinancials && (
                    <td className="px-4 py-4 text-right font-mono font-bold text-blue-700 text-lg border-l border-slate-100 bg-blue-50/10">
                      ${row.totalPayout.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                    </td>
                  )}
                </tr>
              ))}
              {payoutData.length === 0 && (
                <tr>
                  <td colSpan={hideFinancials ? 5 : 8} className="px-6 py-8 text-center text-slate-400 italic">
                    No data available.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// ManagementIncentives Component
const ManagementIncentives = ({ logs, users, projects }) => {
  const [incentivePoolInput, setIncentivePoolInput] = useState(100000);
  const [activeIncentivePool, setActiveIncentivePool] = useState(100000);
  const [isDirty, setIsDirty] = useState(false);

  const currentMonth = new Date().toISOString().substring(0, 7);
  const monthName = new Date().toLocaleString('default', { month: 'long', year: 'numeric' });

  const contributors = useMemo(() =>
    users?.filter((u) => ['Asst. Project Manager', 'QA'].includes(u.designation || '')) || [],
    [users]
  );

  const leaders = useMemo(() =>
    users?.filter((u) => ['Ops Manager'].includes(u.designation || '')) || [],
    [users]
  );

  const calculateUserStats = useCallback((user) => {
    let baseWeight = 0;
    let myProjects = [];

    if (user.designation === 'Asst. Project Manager') {
      baseWeight = 1.2;
      myProjects = projects.filter((p) => p.apmOwner === user.name || p.teamOwner === user.name);
    } else if (user.designation === 'QA') {
      baseWeight = 0.6;
      myProjects = projects.filter((p) => p.qaOwner === user.name);
    }

    let totalTarget = 0, totalBilled = 0;
    myProjects.forEach(p => {
      totalTarget += (p.monthlyHoursTarget || 0);
      const projectLogs = logs.filter((l) => l.projectName === p.name && l.date?.startsWith(currentMonth));
      const billed = projectLogs.reduce((acc, log) => acc + (log.entries?.filter(e => e.count > 0).length || 0), 0);
      totalBilled += billed;
    });

    const utilization = totalTarget > 0 ? (totalBilled / totalTarget) * 100 : 0;
    let perfMultiplier = 0, multiplierLabel = '0x (<95%)';

    if (utilization >= 105) {
      perfMultiplier = 1.2;
      multiplierLabel = '1.2x (≥105%)';
    } else if (utilization >= 100) {
      perfMultiplier = 1.0;
      multiplierLabel = '1.0x (100-105%)';
    } else if (utilization >= 95) {
      perfMultiplier = 0.75;
      multiplierLabel = '0.75x (95-100%)';
    }

    return {
      name: user.name,
      designation: user.designation,
      projectCount: myProjects.length,
      totalTarget,
      totalBilled,
      utilization,
      baseWeight,
      perfMultiplier,
      multiplierLabel,
      finalWeight: baseWeight * perfMultiplier,
      isLeader: false
    };
  }, [logs, projects, currentMonth]);

  const contributorStats = useMemo(() =>
    contributors.map(calculateUserStats),
    [contributors, calculateUserStats]
  );

  const leaderStats = useMemo(() =>
    leaders.map((leader) => {
      const myAPMs = contributorStats.filter(c => {
        const userRecord = users?.find((u) => u.name === c.name);
        return c.designation === 'Asst. Project Manager' && userRecord?.reportingManager === leader.name;
      });

      let avgMultiplier = 0;
      if (myAPMs.length > 0) {
        const sumMultipliers = myAPMs.reduce((acc, curr) => acc + curr.perfMultiplier, 0);
        avgMultiplier = sumMultipliers / myAPMs.length;
      }

      const baseWeight = 1.5;
      const finalWeight = baseWeight * avgMultiplier;
      const allProjects = projects;
      let totalTarget = 0, totalBilled = 0;

      allProjects.forEach((p) => {
        totalTarget += (p.monthlyHoursTarget || 0);
        const projectLogs = logs.filter((l) => l.projectName === p.name && l.date?.startsWith(currentMonth));
        const billed = projectLogs.reduce((acc, log) => acc + (log.entries?.filter(e => e.count > 0).length || 0), 0);
        totalBilled += billed;
      });

      const utilization = totalTarget > 0 ? (totalBilled / totalTarget) * 100 : 0;

      return {
        name: leader.name,
        designation: leader.designation,
        projectCount: allProjects.length,
        totalTarget,
        totalBilled,
        utilization,
        baseWeight,
        perfMultiplier: avgMultiplier,
        multiplierLabel: `Avg of ${myAPMs.length} APMs (${avgMultiplier.toFixed(2)}x)`,
        finalWeight,
        isLeader: true
      };
    }),
    [contributorStats, users, logs, projects, currentMonth, leaders]
  );

  const allStats = useMemo(() =>
    [...leaderStats, ...contributorStats],
    [leaderStats, contributorStats]
  );

  const totalWeight = useMemo(() =>
    allStats.reduce((acc, curr) => acc + curr.finalWeight, 0),
    [allStats]
  );

  const data = useMemo(() =>
    allStats.map(d => ({
      ...d,
      share: totalWeight > 0 ? (d.finalWeight / totalWeight) * activeIncentivePool : 0
    })).sort((a, b) => b.share - a.share),
    [allStats, totalWeight, activeIncentivePool]
  );

  const handleUpdatePool = useCallback(() => {
    setActiveIncentivePool(incentivePoolInput);
    setIsDirty(false);
  }, [incentivePoolInput]);

  const totalDistributed = useMemo(() =>
    data.reduce((a, b) => a + b.share, 0),
    [data]
  );

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="bg-gradient-to-r from-slate-900 to-blue-900 text-white p-6 rounded-xl shadow-lg relative overflow-hidden flex flex-col md:flex-row justify-between items-center gap-4">
        <div className="relative z-10">
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <Briefcase className="w-6 h-6 text-blue-300" />
            Management Incentives
          </h2>
          <p className="text-blue-100 mt-1">
            Weighted Pool Distribution for {monthName}
          </p>
        </div>
        <div className="relative z-10 flex items-center gap-4 bg-blue-800/50 p-3 rounded-xl border border-blue-700">
          <label className="text-sm font-semibold text-blue-200">
            Total Incentive Pool:
          </label>
          <div className="relative flex items-center gap-2">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 font-bold">$</span>
            <input
              type="number"
              value={incentivePoolInput}
              onChange={(e) => {
                setIncentivePoolInput(parseInt(e.target.value) || 0);
                setIsDirty(true);
              }}
              className="pl-7 pr-4 py-2 w-40 rounded-lg bg-white text-slate-800 font-bold outline-none focus:ring-2 focus:ring-blue-400"
            />
            {isDirty && (
              <button
                onClick={handleUpdatePool}
                className="bg-green-500 hover:bg-green-600 text-white p-2 rounded-lg font-bold shadow-sm transition-all animate-pulse"
                title="Update Calculations"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
        <Gem className="absolute right-0 bottom-[-20px] w-48 h-48 text-white opacity-5 pointer-events-none" />
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wider font-semibold">
              <tr>
                <th className="px-6 py-4">Stakeholder</th>
                <th className="px-6 py-4">Designation</th>
                <th className="px-6 py-4 text-center">Projects Managed</th>
                <th className="px-6 py-4 text-right">Target Hrs</th>
                <th className="px-6 py-4 text-right">Billed Hrs</th>
                <th className="px-6 py-4 text-center">Utilization</th>
                <th className="px-6 py-4 text-center">Perf. Multiplier</th>
                <th className="px-6 py-4 text-right">Est. Incentive</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.map((row, idx) => (
                <tr key={idx} className={`hover:bg-slate-50 ${row.isLeader ? 'bg-blue-50/30' : ''}`}>
                  <td className="px-6 py-4 font-bold text-slate-800">{row.name}</td>
                  <td className="px-6 py-4 text-slate-500">
                    <span className={`px-2 py-0.5 rounded text-xs font-bold border ${row.designation === 'Ops Manager' ? 'bg-slate-100 text-slate-800 border-slate-200' :
                        row.designation === 'Asst. Project Manager' ? 'bg-blue-50 text-blue-700 border-blue-100' :
                          'bg-sky-50 text-sky-700 border-sky-100'
                      }`}>
                      {row.designation}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-center font-medium">{row.projectCount}</td>
                  <td className="px-6 py-4 text-right font-mono text-slate-500">{row.totalTarget}</td>
                  <td className="px-6 py-4 text-right font-mono font-bold text-slate-700">{row.totalBilled}</td>
                  <td className="px-6 py-4 text-center">
                    <span className={`font-bold ${row.utilization >= 95 ? 'text-green-600' :
                        row.utilization >= 80 ? 'text-blue-600' :
                          'text-red-500'
                      }`}>
                      {row.utilization.toFixed(1)}%
                    </span>
                  </td>
                  <td className="px-6 py-4 text-center">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-bold ${row.perfMultiplier > 0 ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                      }`}>
                      {row.multiplierLabel}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right font-mono font-bold text-green-600 text-lg">
                    ${row.share.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                  </td>
                </tr>
              ))}
              {data.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-6 py-8 text-center text-slate-400 italic">
                    No eligible stakeholders found.
                  </td>
                </tr>
              )}
            </tbody>
            <tfoot className="bg-slate-50 font-bold text-slate-700">
              <tr>
                <td colSpan={7} className="px-6 py-4 text-right">
                  TOTAL DISTRIBUTED:
                </td>
                <td className="px-6 py-4 text-right text-blue-700">
                  ${totalDistributed.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
};

// Main Dashboard Component
const Dashboard = ({ logs = [], projects = [], currentUser, users = [], qcRecords = [] }) => {
  const [selectedAgent, setSelectedAgent] = useState(null);
  const todayStr = new Date().toISOString().split('T')[0];
  const [dateRange, setDateRange] = useState({ start: todayStr, end: todayStr });
  const [selectedTask, setSelectedTask] = useState('All');
  const [comparisonMode, setComparisonMode] = useState('previous_period');
  const [activeTab, setActiveTab] = useState('overview');

  const allTasks = useMemo(() => {
    const tasks = new Set();
    projects.forEach(p => p.tasks?.forEach(t => tasks.add(t.name)));
    return Array.from(tasks).sort();
  }, [projects]);

  const isAgent = currentUser?.role === 'AGENT';
  const canViewIncentivesTab = ['ADMIN', 'FINANCE_HR', 'PROJECT_MANAGER'].includes(currentUser?.role || '');
  const shouldMaskFinancials = currentUser?.role === 'PROJECT_MANAGER';
  const canViewAdherence = ['ADMIN', 'PROJECT_MANAGER'].includes(currentUser?.role || '') || currentUser?.designation === 'QA';

  const analytics = useMemo(() => {
    const prevRange = getComparisonRange(dateRange.start, dateRange.end, comparisonMode);

    const filterLogs = (s, e) =>
      logs.filter(l =>
        (isAgent ? l.agentName === currentUser?.name : true) &&
        isWithinRange(l.date, s, e) &&
        (selectedTask === 'All' || l.taskName === selectedTask)
      );

    const currentLogs = filterLogs(dateRange.start, dateRange.end);
    const prevLogs = filterLogs(prevRange.start, prevRange.end);

    const prodCurrent = currentLogs.reduce((acc, curr) => acc + (curr.totalProduction || 0), 0);
    const prodPrevious = prevLogs.reduce((acc, curr) => acc + (curr.totalProduction || 0), 0);
    const diff = prodCurrent - prodPrevious;

    // Agent Stats
    const agentMap = new Map();
    currentLogs.forEach(l => {
      if (!l?.agentName) return;

      if (!agentMap.has(l.agentName)) {
        agentMap.set(l.agentName, {
          name: l.agentName,
          total: 0,
          totalTarget: 0,
          projects: new Set(),
          dates: new Set(),
          timestamps: []
        });
      }

      const e = agentMap.get(l.agentName);
      e.total += (l.totalProduction || 0);
      e.totalTarget += (SHIFT_HOURS_COUNT * (l.targetPerHour || 0));
      if (l.projectName) e.projects.add(l.projectName);
      if (l.date) e.dates.add(l.date);
      if (l.timestamp) e.timestamps.push(l.timestamp);
    });

    const agentStats = Array.from(agentMap.values()).map((a) => ({
      ...a,
      dailyAvg: a.dates.size > 0 ? a.total / a.dates.size : 0,
      adherence: a.totalTarget > 0 ? (a.total / a.totalTarget) * 100 : 0,
      isOnline: a.timestamps.length > 0 && (Date.now() - Math.max(...a.timestamps)) < 3600000
    })).sort((a, b) => b.total - a.total);

    const endMonthStart = dateRange.end.substring(0, 7) + '-01';
    const monthLogs = logs.filter(l =>
      (isAgent ? l.agentName === currentUser?.name : true) &&
      isWithinRange(l.date, endMonthStart, dateRange.end) &&
      (selectedTask === 'All' || l.taskName === selectedTask)
    );

    const monthTotal = monthLogs.reduce((acc, curr) => acc + (curr.totalProduction || 0), 0);
    const effectiveGoal = isAgent ?
      (selectedTask === 'All' ? MONTHLY_GOAL / 5 : MONTHLY_GOAL / 15) :
      (selectedTask === 'All' ? MONTHLY_GOAL : MONTHLY_GOAL / 3);

    const goalProgress = effectiveGoal > 0 ? Math.min((monthTotal / effectiveGoal) * 100, 100) : 0;

    return {
      prodCurrent,
      prodPrevious,
      trendText: `${diff > 0 ? '+' : ''}${(prodPrevious > 0 ? ((diff / prodPrevious) * 100) : 0).toFixed(1)}%`,
      trendDir: diff >= 0 ? 'up' : 'down',
      monthTotal,
      goalProgress,
      effectiveGoal,
      agentStats,
      prevRange,
      agentComplianceAlerts: 0
    };
  }, [logs, dateRange, selectedTask, isAgent, currentUser, comparisonMode]);

  const hourlyChartData = useMemo(() => {
    const data = Array.from({ length: SHIFT_HOURS_COUNT }, (_, i) => ({
      hour: SHIFT_START_HOUR + i,
      label: (SHIFT_START_HOUR + i) > 12 ?
        `${(SHIFT_START_HOUR + i) - 12} PM` :
        `${SHIFT_START_HOUR + i} AM`,
      production: 0,
      target: 0
    }));

    const filtered = logs.filter(l =>
      l?.date &&
      isWithinRange(l.date, dateRange.start, dateRange.end) &&
      (isAgent ? l.agentName === currentUser?.name : true) &&
      (selectedTask === 'All' || l.taskName === selectedTask)
    );

    filtered.forEach(log => {
      log.entries?.forEach(entry => {
        const hourIdx = entry.hour - SHIFT_START_HOUR;
        if (hourIdx >= 0 && hourIdx < SHIFT_HOURS_COUNT) {
          data[hourIdx].production += (entry.count || 0);
          data[hourIdx].target += (log.targetPerHour || 0);
        }
      });
    });

    return data;
  }, [logs, dateRange, isAgent, currentUser, selectedTask]);

  const handleAgentSelect = useCallback((agentName) => {
    setSelectedAgent(agentName);
  }, []);

  const handleDateRangeChange = useCallback((field, value) => {
    setDateRange(prev => ({ ...prev, [field]: value }));
  }, []);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-10">
      {/* Filter Bar */}
      <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-100 flex flex-col lg:flex-row justify-between items-center gap-4">
        <div className="flex items-center gap-2 text-slate-700 font-semibold">
          <Filter className="w-5 h-5 text-blue-600" />
          <span>{isAgent ? 'My Analytics' : 'Organization Analytics'}</span>
        </div>
        <div className="flex flex-col xl:flex-row items-center gap-4 w-full lg:w-auto">
          <div className="flex items-center gap-2 bg-slate-50 p-1.5 rounded-lg border border-slate-200 w-full sm:w-auto">
            <Clock className="w-4 h-4 text-slate-500 ml-2" />
            <select
              value={selectedTask}
              onChange={(e) => setSelectedTask(e.target.value)}
              className="bg-slate-50 text-slate-700 text-sm font-medium outline-none cursor-pointer py-1 w-full sm:w-40"
            >
              <option value="All">All Tasks</option>
              {allTasks.map(task => (
                <option key={task} value={task}>{task}</option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-2 bg-slate-50 p-1.5 rounded-lg border border-slate-200 w-full sm:w-auto">
            <Activity className="w-4 h-4 text-slate-500 ml-2" />
            <select
              value={comparisonMode}
              onChange={(e) => setComparisonMode(e.target.value)}
              className="bg-slate-50 text-slate-700 text-sm font-medium outline-none cursor-pointer py-1 w-full sm:w-32"
            >
              <option value="previous_period">Prev Period</option>
              <option value="prev_week">Last Week</option>
              <option value="prev_month">Last Month</option>
            </select>
          </div>
          <div className="flex items-center gap-2 bg-slate-50 p-1.5 rounded-lg border border-slate-200 w-full sm:w-auto">
            <div className="flex items-center gap-2 px-2 flex-1 sm:flex-none">
              <span className="text-xs text-slate-500 uppercase font-bold">From</span>
              <input
                type="date"
                value={dateRange.start}
                onChange={(e) => handleDateRangeChange('start', e.target.value)}
                className="bg-white border border-slate-300 text-slate-700 text-sm rounded px-2 py-1 outline-none focus:border-blue-500 w-full sm:w-auto"
              />
            </div>
            <div className="w-px h-6 bg-slate-300 hidden sm:block"></div>
            <div className="flex items-center gap-2 px-2 flex-1 sm:flex-none">
              <span className="text-xs text-slate-500 uppercase font-bold">To</span>
              <input
                type="date"
                value={dateRange.end}
                onChange={(e) => handleDateRangeChange('end', e.target.value)}
                className="bg-white border border-slate-300 text-slate-700 text-sm rounded px-2 py-1 outline-none focus:border-blue-500 w-full sm:w-auto"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-2">
        <button
          onClick={() => setActiveTab('overview')}
          className={`px-5 py-2.5 rounded-lg text-sm font-bold flex items-center gap-2 transition-all whitespace-nowrap ${activeTab === 'overview' ?
              'bg-blue-600 text-white shadow-lg shadow-blue-200' :
              'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200'
            }`}
        >
          <LayoutGrid className="w-4 h-4" /> Overview
        </button>
        {!isAgent && (
          <button
            onClick={() => setActiveTab('bookings')}
            className={`px-5 py-2.5 rounded-lg text-sm font-bold flex items-center gap-2 transition-all whitespace-nowrap ${activeTab === 'bookings' ?
                'bg-blue-600 text-white shadow-lg shadow-blue-200' :
                'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200'
              }`}
          >
            <Briefcase className="w-4 h-4" /> Project Bookings
          </button>
        )}
        <button
          onClick={() => setActiveTab('agents')}
          className={`px-5 py-2.5 rounded-lg text-sm font-bold flex items-center gap-2 transition-all whitespace-nowrap ${activeTab === 'agents' ?
              'bg-blue-600 text-white shadow-lg shadow-blue-200' :
              'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200'
            }`}
        >
          <Users className="w-4 h-4" /> Agent Performance
        </button>
        {canViewAdherence && (
          <button
            onClick={() => setActiveTab('adherence')}
            className={`px-5 py-2.5 rounded-lg text-sm font-bold flex items-center gap-2 transition-all whitespace-nowrap ${activeTab === 'adherence' ?
                'bg-blue-600 text-white shadow-lg shadow-blue-200' :
                'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200'
              }`}
          >
            <FileWarning className="w-4 h-4" /> Reporting Adherence
          </button>
        )}
        {canViewIncentivesTab && (
          <button
            onClick={() => setActiveTab('incentives')}
            className={`px-5 py-2.5 rounded-lg text-sm font-bold flex items-center gap-2 transition-all whitespace-nowrap ${activeTab === 'incentives' ?
                'bg-blue-600 text-white shadow-lg shadow-blue-200' :
                'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200'
              }`}
          >
            <DollarSign className="w-4 h-4" /> Agent Incentives
          </button>
        )}
        {!isAgent && (
          <button
            onClick={() => setActiveTab('mgmt_incentives')}
            className={`px-5 py-2.5 rounded-lg text-sm font-bold flex items-center gap-2 transition-all whitespace-nowrap ${activeTab === 'mgmt_incentives' ?
                'bg-blue-600 text-white shadow-lg shadow-blue-200' :
                'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200'
              }`}
          >
            <Gem className="w-4 h-4" /> Management Incentives
          </button>
        )}
      </div>

      {activeTab === 'overview' && (
        <div className="space-y-6 animate-fade-in">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <StatCard
              title="Production (Selected)"
              value={analytics.prodCurrent.toLocaleString()}
              subtext={analytics.trendText}
              icon={Activity}
              trend={analytics.trendDir}
              tooltip="Total production volume in range."
            />
            <StatCard
              title={`Production (${analytics.prevRange.label})`}
              value={analytics.prodPrevious.toLocaleString()}
              subtext="Vs Previous"
              icon={Calendar}
              trend="neutral"
              tooltip="Comparison period volume."
            />
            <StatCard
              title="MTD Progress"
              value={`${analytics.goalProgress.toFixed(1)}%`}
              subtext={`Target: ${analytics.effectiveGoal.toLocaleString()}`}
              icon={Target}
              trend="neutral"
              tooltip="% of Monthly Target achieved."
            />
            <StatCard
              title={isAgent ? "Reporting Compliance" : "Active Agents"}
              value={isAgent ? (analytics.agentComplianceAlerts > 0 ? `${analytics.agentComplianceAlerts} Flags` : 'Perfect') : analytics.agentStats.length}
              subtext={isAgent ? (analytics.agentComplianceAlerts > 0 ? 'Issues Found' : 'No Issues') : "In range"}
              icon={Users}
              trend="neutral"
              alert={isAgent && analytics.agentComplianceAlerts > 0}
              tooltip="Agent Activity count or Compliance status."
            />
          </div>

          {/* Hourly Production Chart */}
          <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100">
            <div className="flex justify-between items-center mb-6">
              <h3 className="font-bold text-slate-800 flex items-center gap-2">
                <Clock className="w-5 h-5 text-blue-600" />
                Hourly Production vs Target
              </h3>
              <div className="text-xs text-slate-500 bg-slate-50 px-2 py-1 rounded border border-slate-200">
                Aggregated for selected range
              </div>
            </div>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={hourlyChartData}
                  margin={{ top: 10, right: 30, left: 0, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 12, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 12, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#1e293b',
                      border: 'none',
                      borderRadius: '8px',
                      color: '#fff'
                    }}
                    itemStyle={{ color: '#fff' }}
                  />
                  <Legend />
                  <Bar
                    dataKey="production"
                    name="Actual Production"
                    fill="#3b82f6"
                    radius={[4, 4, 0, 0]}
                    barSize={20}
                  />
                  <Bar
                    dataKey="target"
                    name="Target"
                    fill="#94a3b8"
                    radius={[4, 4, 0, 0]}
                    barSize={20}
                    opacity={0.5}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'bookings' && !isAgent && (
        <div className="p-6 bg-white rounded-xl shadow-sm border border-slate-100">
          <h3 className="font-bold text-slate-800 mb-4">Project Bookings</h3>
          <p className="text-slate-500 text-sm">
            Use the Admin Panel to manage Project Owners and Targets.
          </p>
        </div>
      )}

      {activeTab === 'agents' && (
        <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-600 font-semibold">
              <tr>
                <th className="px-6 py-4">Agent Name</th>
                <th className="px-6 py-4 text-right">Total Production</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {analytics.agentStats.map((a, i) => (
                <tr
                  key={i}
                  onClick={() => handleAgentSelect(a.name)}
                  className="cursor-pointer hover:bg-slate-50 transition-colors"
                >
                  <td className="px-6 py-4 font-medium">{a.name}</td>
                  <td className="px-6 py-4 text-right font-bold text-blue-600">
                    {a.total.toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'adherence' && canViewAdherence && (
        <ReportingAdherence
          logs={logs}
          dateRange={dateRange}
          users={users}
          currentUser={currentUser}
        />
      )}

      {activeTab === 'incentives' && canViewIncentivesTab && (
        <AgentIncentives
          logs={logs}
          dateRange={dateRange}
          users={users}
          hideFinancials={shouldMaskFinancials}
          qcRecords={qcRecords}
          currentUser={currentUser}
        />
      )}

      {activeTab === 'mgmt_incentives' && !isAgent && (
        <ManagementIncentives
          logs={logs}
          users={users}
          projects={projects}
        />
      )}

      {selectedAgent && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white p-6 rounded-lg max-w-lg w-full max-h-[80vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold">{selectedAgent} Details</h2>
              <button
                onClick={() => setSelectedAgent(null)}
                className="bg-slate-200 hover:bg-slate-300 px-4 py-2 rounded transition-colors"
              >
                Close
              </button>
            </div>
            <p className="text-slate-600">
              Detailed view for {selectedAgent}. Add more information here as needed.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;