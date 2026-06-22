import { useEffect, useState } from 'react';
import axios from 'axios';
import { SlidersHorizontal, Shield, TableProperties, ListChecks, Lock } from 'lucide-react';
import { Card, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { MetricCard } from '../components/ui/MetricCard';
import { PageHeader } from '../components/ui/PageHeader';
import { useAuth } from '../context/AuthContext';
import { API_BASE_URL } from '../lib/constants';

const globalRules = [
  { name: 'Default Email Masking', scope: 'Global', ruleType: 'Fake Value', condition: 'Any column containing email', output: 'Generate synthetic email address', status: 'Active' },
  { name: 'Default Identifier Hashing', scope: 'Global', ruleType: 'Hash', condition: 'Any column ending with _id', output: 'SHA-based irreversible hash', status: 'Active' },
  { name: 'Default Date Shift', scope: 'Global', ruleType: 'Date Shift', condition: 'DOB or birth_date columns', output: 'Shift date by random safe offset', status: 'Active' },
];

const tableRules = [
  { table: 'customer_profile', column: 'full_name', classification: 'PII', rule: 'Fake Value', override: 'Allowed', tag: 'PII' },
  { table: 'customer_profile', column: 'email', classification: 'PII', rule: 'Fake Value', override: 'Allowed', tag: 'PII' },
  { table: 'account_master', column: 'account_id', classification: 'Business Identifier', rule: 'Hash', override: 'Allowed', tag: 'IDENTIFIER' },
];

const conditionalRules = [
  { name: 'US SSN Conditional Mask', condition: 'If country = US and column = ssn', action: 'Admin Locked Rule', example: 'Admin-selected rule will be enforced for developers' },
  { name: 'Minor DOB Protection', condition: 'If age < 18 and column = date_of_birth', action: 'Date Shift', example: 'Shift DOB while preserving age band' },
  { name: 'VIP Customer Identifier', condition: 'If customer_type = VIP and column = customer_id', action: 'Hash', example: 'CUST1001 → 8-char hash' },
  { name: 'High Balance Suppression', condition: 'If account_balance > 50000', action: 'Hash account_id and fake customer details', example: 'Protect high-value customer records' },
];

export default function MaskingRulesPage() {
  const { currentUser, isAdmin } = useAuth();

  const [datasets, setDatasets] = useState([]);
  const [selectedDatasetForColumns, setSelectedDatasetForColumns] = useState('');
  const [lockedRules, setLockedRules] = useState([]);
  const [selectedColumn, setSelectedColumn] = useState('ssn');
  const [selectedRule, setSelectedRule] = useState('Partial Masking');
  const [reason, setReason] = useState('');
  const [developerCanOverride, setDeveloperCanOverride] = useState(false);
  const [saveMessage, setSaveMessage] = useState(null);
  const [loadingRules, setLoadingRules] = useState(false);

  const fetchDatasetsForColumns = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/datasets`);
      const datasetList = response.data.datasets || [];
      setDatasets(datasetList);
      if (datasetList.length > 0 && !selectedDatasetForColumns) {
        setSelectedDatasetForColumns(datasetList[0].dataset_id);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const fetchLockedRules = async () => {
    try {
      setLoadingRules(true);
      const response = await axios.get(`${API_BASE_URL}/admin-locked-rules`);
      const rules = response.data.rules || [];
      setLockedRules(rules);
      const ssnRule = rules.find((rule) => rule.column === 'ssn');
      if (ssnRule) {
        setSelectedColumn(ssnRule.column);
        setSelectedRule(ssnRule.rule);
        setReason('');
        setDeveloperCanOverride(Boolean(ssnRule.developer_can_override));
      }
      setLoadingRules(false);
    } catch (err) {
      console.error(err);
      setLoadingRules(false);
      setSaveMessage('Unable to load admin locked rules. Make sure backend is running.');
    }
  };

  useEffect(() => {
    fetchLockedRules();
    fetchDatasetsForColumns();
  }, []);

  const selectedDatasetObject = datasets.find((dataset) => dataset.dataset_id === selectedDatasetForColumns);
  const availableColumns = selectedDatasetObject?.columns || [];

  const deleteLockedRule = async (columnName) => {
    if (!isAdmin) { setSaveMessage('Only Admin users can delete locked rules.'); return; }
    const confirmDelete = window.confirm(`Are you sure you want to delete the locked rule for "${columnName}"?`);
    if (!confirmDelete) return;

    try {
      const response = await axios.delete(`${API_BASE_URL}/admin-locked-rules/${columnName}`, {
        params: { user_role: currentUser?.role || 'developer' },
      });
      if (response.data.status === 'SUCCESS') {
        setLockedRules(response.data.rules || []);
        setSaveMessage(`Locked rule for "${columnName}" deleted successfully.`);
        if (selectedColumn === columnName) {
          setSelectedColumn('');
          setSelectedRule('Partial Masking');
          setReason('');
          setDeveloperCanOverride(false);
        }
      } else {
        setSaveMessage(response.data.message || 'Unable to delete locked rule.');
      }
    } catch (err) {
      console.error(err);
      setSaveMessage('Unable to delete locked rule. Make sure backend is running.');
    }
  };

  const saveLockedRule = async () => {
    try {
      setSaveMessage(null);
      if (!isAdmin) { setSaveMessage('Only Admin users can create or update locked rules.'); return; }
      if (!selectedColumn.trim()) { setSaveMessage('Please select a column before saving the locked rule.'); return; }
      if (!reason.trim()) { setSaveMessage('Please enter a reason before saving the locked rule.'); return; }

      const response = await axios.put(`${API_BASE_URL}/admin-locked-rules`, {
        column: selectedColumn.trim().toLowerCase(),
        rule: selectedRule,
        reason,
        developer_can_override: developerCanOverride,
        enabled: true,
        user_role: currentUser?.role || 'developer',
      });

      if (response.data.status === 'SUCCESS') {
        setLockedRules(response.data.rules || []);
        setSaveMessage('Admin locked rule saved successfully.');
      } else {
        setSaveMessage(response.data.message || 'Unable to save locked rule.');
      }
    } catch (err) {
      console.error(err);
      setSaveMessage('Unable to save locked rule. Make sure backend is running.');
    }
  };

  const activeLockedRules = lockedRules.filter((rule) => rule.enabled);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Masking Rules"
        description="Manage global, table-level, column-level, conditional, and admin-locked masking rules used during anonymization."
        icon={SlidersHorizontal}
      />

      <div className="grid gap-4 md:grid-cols-4">
        <MetricCard icon={Shield} label="Global Rules" value={globalRules.length} helper="Default policies" />
        <MetricCard icon={TableProperties} label="Table Rules" value={tableRules.length + activeLockedRules.length} helper="Dataset-specific" />
        <MetricCard icon={ListChecks} label="Conditional Rules" value={conditionalRules.length} helper="Business logic" />
        <MetricCard icon={Lock} label="Admin Locked" value={activeLockedRules.length} helper="Developer restricted" />
      </div>

      <Card className="rounded-2xl shadow-sm">
        <CardContent className="p-6">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Admin Locked Rule Configuration</h2>
              <p className="text-[13px] text-slate-500">Admin can define masking rules that Developers cannot override during pipeline execution.</p>
              {!isAdmin && (
                <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[13px] text-amber-700">
                  You are logged in as Developer. Locked rules are view-only and can only be changed by Admin.
                </div>
              )}
            </div>
            <div className="flex gap-3">
              <Button variant="outline" className="rounded-xl" onClick={fetchLockedRules}>Refresh</Button>
              {isAdmin && <Button onClick={saveLockedRule} className="rounded-xl">Save Locked Rule</Button>}
            </div>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-4">
            <div>
              <label className="text-[13px] font-medium text-slate-700">Dataset</label>
              <select
                disabled={!isAdmin}
                value={selectedDatasetForColumns}
                onChange={(e) => setSelectedDatasetForColumns(e.target.value)}
                className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-[13px] outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
              >
                <option value="">Select dataset</option>
                {datasets.map((dataset) => <option key={dataset.dataset_id} value={dataset.dataset_id}>{dataset.filename}</option>)}
              </select>
            </div>

            <div>
              <label className="text-[13px] font-medium text-slate-700">Column to Lock</label>
              <select
                disabled={!isAdmin}
                value={selectedColumn}
                onChange={(e) => setSelectedColumn(e.target.value)}
                className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-[13px] outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
              >
                <option value="">Select column</option>
                {availableColumns.map((column) => <option key={column.name} value={column.name}>{column.name}</option>)}
              </select>
            </div>

            <div>
              <label className="text-[13px] font-medium text-slate-700">Locked Rule</label>
              <select
                disabled={!isAdmin}
                value={selectedRule}
                onChange={(e) => setSelectedRule(e.target.value)}
                className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-[13px] outline-none"
              >
                <option>No Masking</option>
                <option>Fake Value</option>
                <option>Partial Masking</option>
                <option>Date Shift</option>
                <option>Hash</option>
              </select>
            </div>

            <div>
              <label className="text-[13px] font-medium text-slate-700">Developer Override</label>
              <select
                disabled={!isAdmin}
                value={developerCanOverride ? 'Allowed' : 'Not Allowed'}
                onChange={(e) => setDeveloperCanOverride(e.target.value === 'Allowed')}
                className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-[13px] outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
              >
                <option>Not Allowed</option>
                <option>Allowed</option>
              </select>
            </div>

            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="text-[13px] font-medium text-slate-900">Persistence</p>
              <p className="mt-2 text-[11px] text-slate-500">Saved to backend JSON and reused after restart.</p>
            </div>
          </div>

          <div className="mt-4">
            <label className="text-[13px] font-medium text-slate-700">Reason</label>
            <textarea
              disabled={!isAdmin}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-[13px] outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
              rows="3"
              placeholder="Enter why this rule should be locked for developers"
            />
          </div>

          {saveMessage && (
            <div className={`mt-4 rounded-xl p-3 text-[13px] ${saveMessage.includes('successfully') ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
              {saveMessage}
            </div>
          )}

          <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full min-w-[1100px] text-left text-[13px]">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-medium">Column</th>
                  <th className="px-4 py-3 font-medium">Locked Rule</th>
                  <th className="px-4 py-3 font-medium">Developer Override</th>
                  <th className="px-4 py-3 font-medium">Locked By</th>
                  <th className="px-4 py-3 font-medium">Reason</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loadingRules && <tr><td colSpan="7" className="px-4 py-4 text-slate-500">Loading locked rules...</td></tr>}
                {!loadingRules && lockedRules.length === 0 && <tr><td colSpan="7" className="px-4 py-4 text-slate-500">No admin locked rules found.</td></tr>}
                {!loadingRules && lockedRules.map((rule) => (
                  <tr key={rule.column} className="bg-white">
                    <td className="px-4 py-3 font-medium text-slate-900">{rule.column}</td>
                    <td className="px-4 py-3 min-w-[160px]">
                      <span className="inline-flex w-fit whitespace-nowrap rounded-full bg-slate-900 px-3 py-1 text-[11px] font-medium text-white">{rule.rule}</span>
                    </td>
                    <td className="px-4 py-3">
                      {rule.developer_can_override ? (
                        <span className="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-medium text-emerald-700">Allowed</span>
                      ) : (
                        <span className="rounded-full bg-red-50 px-3 py-1 text-[11px] font-medium text-red-700">Not Allowed</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{rule.locked_by || 'TDM Admin'}</td>
                    <td className="px-4 py-3 text-slate-600">{rule.reason}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-3 py-1 text-[11px] font-medium ${rule.enabled ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                        {rule.enabled ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {isAdmin ? (
                        <button onClick={() => deleteLockedRule(rule.column)} className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[11px] font-medium text-red-700 transition hover:bg-red-100">Delete</button>
                      ) : (
                        <span className="text-[11px] text-slate-400">View only</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-2xl shadow-sm">
        <CardContent className="p-6">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Global Masking Rules</h2>
              <p className="text-[13px] text-slate-500">Default rules that can apply across all datasets unless overridden.</p>
            </div>
            <Button variant="outline" className="rounded-xl">Add Global Rule</Button>
          </div>
          <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full min-w-[950px] text-left text-[13px]">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-medium">Rule Name</th>
                  <th className="px-4 py-3 font-medium">Scope</th>
                  <th className="px-4 py-3 font-medium">Rule Type</th>
                  <th className="px-4 py-3 font-medium">Condition</th>
                  <th className="px-4 py-3 font-medium">Output</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {globalRules.map((rule) => (
                  <tr key={rule.name} className="bg-white">
                    <td className="px-4 py-3 font-medium text-slate-900">{rule.name}</td>
                    <td className="px-4 py-3 text-slate-700">{rule.scope}</td>
                    <td className="px-4 py-3"><span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-medium text-slate-700">{rule.ruleType}</span></td>
                    <td className="px-4 py-3 text-slate-600">{rule.condition}</td>
                    <td className="px-4 py-3 text-slate-600">{rule.output}</td>
                    <td className="px-4 py-3"><span className="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-medium text-emerald-700">{rule.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-2xl shadow-sm">
        <CardContent className="p-6">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Table / Column Rule Assignment</h2>
              <p className="text-[13px] text-slate-500">Rule assignment structure aligned with classification, override, and tags.</p>
            </div>
            <Button variant="outline" className="rounded-xl">Add Table Rule</Button>
          </div>
          <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full min-w-[1000px] text-left text-[13px]">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-medium">Table Name</th>
                  <th className="px-4 py-3 font-medium">Column Name</th>
                  <th className="px-4 py-3 font-medium">Classification</th>
                  <th className="px-4 py-3 font-medium">Assigned Rule</th>
                  <th className="px-4 py-3 font-medium">Override</th>
                  <th className="px-4 py-3 font-medium">Assigned Tag</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tableRules.map((rule) => (
                  <tr key={`${rule.table}-${rule.column}`} className="bg-white">
                    <td className="px-4 py-3 text-slate-700">{rule.table}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">{rule.column}</td>
                    <td className="px-4 py-3 text-slate-700">{rule.classification}</td>
                    <td className="px-4 py-3"><span className="rounded-full bg-slate-900 px-3 py-1 text-[11px] font-medium text-white">{rule.rule}</span></td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-3 py-1 text-[11px] font-medium ${rule.override === 'Restricted' ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'}`}>{rule.override}</span>
                    </td>
                    <td className="px-4 py-3"><span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-medium text-slate-700">{rule.tag}</span></td>
                  </tr>
                ))}
                {lockedRules.map((rule) => (
                  <tr key={`locked-${rule.column}`} className="bg-white">
                    <td className="px-4 py-3 text-slate-700">All Tables</td>
                    <td className="px-4 py-3 font-medium text-slate-900">{rule.column}</td>
                    <td className="px-4 py-3 text-slate-700">Admin Locked Sensitive Field</td>
                    <td className="px-4 py-3 min-w-[160px]"><span className="inline-flex w-fit whitespace-nowrap rounded-full bg-red-600 px-3 py-1 text-[11px] font-medium text-white">{rule.rule}</span></td>
                    <td className="px-4 py-3">
                      {rule.developer_can_override ? (
                        <span className="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-medium text-emerald-700">Allowed</span>
                      ) : (
                        <span className="rounded-full bg-red-50 px-3 py-1 text-[11px] font-medium text-red-700">Restricted</span>
                      )}
                    </td>
                    <td className="px-4 py-3"><span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-medium text-slate-700">CONFIDENTIAL</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-2xl shadow-sm">
        <CardContent className="p-6">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Conditional Transform Rules</h2>
              <p className="text-[13px] text-slate-500">Business-condition based anonymization rules for more realistic enterprise scenarios.</p>
            </div>
            <Button variant="outline" className="rounded-xl">Add Conditional Rule</Button>
          </div>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {conditionalRules.map((rule) => (
              <div key={rule.name} className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-slate-900">{rule.name}</p>
                    <p className="mt-2 text-[13px] text-slate-500">{rule.condition}</p>
                  </div>
                  <span className="rounded-full bg-amber-50 px-3 py-1 text-[11px] font-medium text-amber-700">Conditional</span>
                </div>
                <div className="mt-4 rounded-xl bg-slate-50 p-4 text-[13px] text-slate-600">
                  <p><span className="font-medium text-slate-900">Action:</span> {rule.action}</p>
                  <p className="mt-2"><span className="font-medium text-slate-900">Example:</span> {rule.example}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-5 rounded-2xl bg-slate-50 p-4 text-[13px] text-slate-600">
            <p className="font-medium text-slate-900">MVP Note</p>
            <p className="mt-1">Admin locked rules are now stored by the backend and reused across sessions. Conditional rules are still UI examples and can be connected to backend execution later.</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
